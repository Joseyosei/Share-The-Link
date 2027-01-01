import type { VercelRequest, VercelResponse } from "@vercel/node";
import { handleCors } from "../cors.js";
import { verifyAuth, unauthorized } from "../auth.js";
import { isRateLimited, getClientIp, tooManyRequests } from "../rate-limit.js";
import { isValidUUID } from "../validate.js";
import { supabaseAdmin } from "./runtime.js";
import { PREVIEW_WORKFLOWS, LIVE_EXECUTION_PAUSED, RUN_FIELDS, getStorageStatus, runAdminPreview, storageError } from "./preview.js";

export async function agentsHandler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control","private, no-store");
  const action=String(req.query.op||"");
  if(action==="cron"){
    if(req.method!=="GET")return res.status(405).json({error:"Method not allowed"});
    const secret=process.env.CRON_SECRET;
    if(!secret||req.headers.authorization!==`Bearer ${secret}`)return res.status(401).json({error:"Unauthorized"});
    return res.status(503).json({ok:false,code:"LIVE_EXECUTION_PAUSED",error:LIVE_EXECUTION_PAUSED});
  }
  if(handleCors(req,res))return;
  if(isRateLimited(getClientIp(req),30))return tooManyRequests(res);
  const auth=await verifyAuth(req);
  if(!auth)return unauthorized(res);
  try{
    const role=await supabaseAdmin.from("admin_users").select("role").eq("user_id",auth.userId).maybeSingle();
    if(role.error)return res.status(503).json({code:"AGENT_AUTH_UNAVAILABLE",error:"Unable to verify founder access."});
    const admin=role.data?.role==="super_admin";
    if(!["list","run","preview","runs","pending","decide"].includes(action))return res.status(400).json({error:"Unknown agent operation"});
    const post=["run","preview","decide"].includes(action);
    if(req.method!==(post?"POST":"GET"))return res.status(405).json({error:"Method not allowed"});
    if(["preview","pending","decide"].includes(action)&&!admin)return res.status(403).json({error:"Founder access required"});
    if(action==="list"){
      const storage=await getStorageStatus(supabaseAdmin);
      return res.status(200).json({
        storage, liveExecution:false, scheduled:false,
        workflows:PREVIEW_WORKFLOWS.filter(w=>w.audience==="creator"||admin)
          .map(w=>({...w,scheduled:false,previewAvailable:w.audience==="admin"&&admin&&storage.ready,executionAvailable:false})),
      });
    }
    if(action==="run"){
      const wf=PREVIEW_WORKFLOWS.find(w=>w.id===req.body?.workflow);
      if(!wf)return res.status(400).json({error:"Unknown workflow"});
      if(wf.audience==="admin"&&!admin)return res.status(403).json({error:"Founder access required"});
      // The existing creator and admin run routes remain mounted, but must
      // never execute legacy tools or automatic writes before audited activation.
      return res.status(503).json({code:"LIVE_EXECUTION_PAUSED",error:LIVE_EXECUTION_PAUSED,requirements:wf.requirements});
    }
    if(action==="preview"){
      const wf=PREVIEW_WORKFLOWS.find(w=>w.id===req.body?.workflow&&w.audience==="admin");
      if(!wf||!isValidUUID(req.body?.request_id))return res.status(400).json({error:"Valid admin workflow and request_id required"});
      const storage=await getStorageStatus(supabaseAdmin);
      if(!storage.ready)return res.status(503).json(storage);
      if(isRateLimited("agent-preview:"+auth.userId,6))return tooManyRequests(res);
      const run=await runAdminPreview(supabaseAdmin,auth.userId,wf.id,req.body.request_id);
      return res.status(200).json({run,mode:"preview",liveExecution:false});
    }
    if(action==="runs"){
      const requested=Number(req.query.limit);
      const limit=Number.isSafeInteger(requested)&&requested>0?Math.min(requested,100):30;
      let q=supabaseAdmin.from("agent_runs").select(RUN_FIELDS).order("created_at",{ascending:false}).limit(limit);
      if(!admin)q=q.eq("audience","creator").eq("user_id",auth.userId);
      const {data,error}=await q;
      if(error)return res.status(503).json(storageError(error));
      return res.status(200).json({runs:data||[]});
    }
    if(action==="pending"){
      const {data,error}=await supabaseAdmin.from("agent_actions").select("id,action,status,created_at").eq("status","pending").order("created_at",{ascending:false}).limit(100);
      if(error)return res.status(503).json(storageError(error));
      return res.status(200).json({actions:data||[],approvalExecution:false});
    }
    const id=req.body?.action_id,decision=req.body?.decision;
    if(!isValidUUID(id)||!["approve","reject"].includes(decision))return res.status(400).json({error:"Invalid decision"});
    if(decision==="approve")return res.status(503).json({code:"APPROVAL_EXECUTION_PAUSED",error:"Taking action on users is not enabled. Review and reject pending proposals while executors are validated."});
    const result=await supabaseAdmin.from("agent_actions").update({status:"rejected",decided_by:auth.userId,decided_at:new Date().toISOString()})
      .eq("id",id).eq("status","pending").select("id,action,status").maybeSingle();
    if(result.error)return res.status(503).json(storageError(result.error));
    if(!result.data)return res.status(409).json({error:"Action is no longer pending."});
    return res.status(200).json({action:result.data});
  }catch{
    return res.status(503).json({code:"AGENT_PREVIEW_UNAVAILABLE",error:"Agent operation could not be confirmed. No live workflow is enabled."});
  }
}
