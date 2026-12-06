import {randomBytes,randomUUID} from "node:crypto";
import type {VercelRequest,VercelResponse} from "@vercel/node";
import {verifyAuth,unauthorized} from "./auth.js";
import {handleCors} from "./cors.js";
import {entitlementDb,resolveFeaturePlan,consumeBuilder} from "./entitlements.js";
import {getClientIp,isRateLimited,tooManyRequests} from "./rate-limit.js";
import {digest,sealToken,openToken,sendLinkedIn,validMember} from "./share-agent-linkedin.js";
import {shareUrl,shareChannels} from "../../src/lib/share-agent.js";
import {providerConfig} from "./creator-ai-provider.js";

function configuration() {
  const {SHARE_LINKEDIN_ENABLED,SHARE_LINKEDIN_CLIENT_ID,SHARE_LINKEDIN_CLIENT_SECRET,SHARE_LINKEDIN_TOKEN_KEY,SHARE_LINKEDIN_REDIRECT_URI} = process.env;
  if (SHARE_LINKEDIN_ENABLED!=="true" || !SHARE_LINKEDIN_CLIENT_ID || !SHARE_LINKEDIN_CLIENT_SECRET || !/^[\da-f]{64}$/i.test(SHARE_LINKEDIN_TOKEN_KEY||"") || !SHARE_LINKEDIN_REDIRECT_URI) return null;
  try {
    const url = new URL(SHARE_LINKEDIN_REDIRECT_URI);
    if (url.protocol!=="https:" || url.pathname!=="/dashboard/share-linkedin/callback" || url.username || url.password || url.search || url.hash) return null;
    return {clientId:SHARE_LINKEDIN_CLIENT_ID,secret:SHARE_LINKEDIN_CLIENT_SECRET,key:Buffer.from(SHARE_LINKEDIN_TOKEN_KEY!,"hex"),callback:url.href};
  } catch { return null; }
}

const allowed = shareChannels as readonly string[];

export async function shareAgent(req:VercelRequest,res:VercelResponse) {
  res.setHeader("Cache-Control","private, no-store");
  if (handleCors(req,res)) return;
  if (req.method!=="POST") return res.status(405).json({error:"Method not allowed."});
  const auth=await verifyAuth(req);
  if (!auth) return unauthorized(res);
  const b=req.body||{};
  if (b.expectedUserId!==auth.userId) return res.status(403).json({error:"Account changed. Reload Links."});
  if (isRateLimited("share-agent:"+auth.userId,30)||isRateLimited("share-agent-ip:"+getClientIp(req),70)) return tooManyRequests(res);
  const uid=auth.userId;
  const config=configuration();
  const aiReady=process.env.CREATOR_AI_ENABLED==="true" && !!providerConfig();
  try{
    if (b.op==="polish") {
      if (!aiReady) return res.status(503).json({error:"AI writing is not configured. Your starter copy is still editable."});
      if (typeof b.brief!=="string"||!b.brief.trim()||b.brief.length>1500||typeof b.title!=="string"||b.title.length>200||!allowed.includes(b.channel)) return res.status(400).json({error:"Invalid draft request."});
      const {tier}=await resolveFeaturePlan(uid,auth.email);
      if (!await consumeBuilder(uid,tier)) return res.status(429).json({error:"AI allowance reached. You can still edit the starter copy."});
      const p=providerConfig()!;
      const scrub=(s:string)=>s.replace(/https?:\/\/\S+/gi,"[link]");
      const r=await fetch(p.url,{method:"POST",redirect:"error",signal:AbortSignal.timeout(16000),headers:{"Authorization":"Bearer "+p.key,"Content-Type":"application/json"},
        body:JSON.stringify({model:p.model,temperature:.4,max_tokens:350,messages:[
          {role:"system",content:"Write only one short social caption for the requested channel. Follow the user's tone and audience. Never invent details or include URLs, scheduling claims, or claims that anything was sent. The app appends the verified link. For Instagram or TikTok write a caption without promising visitors a clickable caption link."},
          {role:"user",content:JSON.stringify({channel:b.channel, title:scrub(b.title),brief:scrub(b.brief)})},
        ]})});
      if (!r.ok) throw Error("draft");
      const result=(await r.json()).choices?.[0];
      const candidate=result?.message?.content;
      if (result?.finish_reason!=="stop"||typeof candidate!=="string"||!candidate.trim()||candidate.length>1500||/https?:\/\/|\[link\]/i.test(candidate)) throw Error("draft");
      return res.json({copy:candidate.trim()});
    }
    if (b.op==="status"&&!config) return res.json({configured:false,aiReady,account:null});
    if (!config) return res.status(503).json({error:"LinkedIn publishing has not been configured."});
    const db=entitlementDb();
    const connection=()=>db.from("share_agent_linkedin").select("member_id, display_name, encrypted_token, expires_at, connection_id").eq("user_id",uid).maybeSingle();
    if (b.op==="status") {
      const {data,error}=await connection();
      if (error) throw Error("database");
      return res.json({configured:true,aiReady,account:data?{name:data.display_name,id:data.connection_id,expired:Date.parse(data.expires_at)<=Date.now()}:null});
    }
    if (b.op==="connect") {
      const raw=randomBytes(32).toString("base64url");
      const {error}=await db.from("share_agent_oauth").upsert({user_id:uid,state_hash:digest(raw),expires_at:new Date(Date.now()+600000).toISOString()});
      if (error) throw Error("database");
      const authorize=new URL("https://www.linkedin.com/oauth/v2/authorization");
      authorize.search=new URLSearchParams({response_type:"code",client_id:config.clientId,redirect_uri:config.callback,state:raw,scope:"openid profile w_member_social"}).toString();
      return res.json({authorize:authorize.href});
    }
    if (b.op==="callback") {
      if (typeof b.state!=="string"||!/^[\w-]{43}$/.test(b.state)||typeof b.code!=="string"||!b.code||b.code.length>2048) return res.status(400).json({error:"Invalid connection response. Try Connect again."});
      const {data:state,error}=await db.from("share_agent_oauth").delete().eq("user_id",uid).eq("state_hash",digest(b.state)).gt("expires_at",new Date().toISOString()).select("user_id").maybeSingle();
      if (error) throw Error("database");
      if (!state) return res.status(409).json({error:"Connection expired or belongs to a different account. Try Connect again."});
      const grant=await fetch("https://www.linkedin.com/oauth/v2/accessToken",{method:"POST",redirect:"error",signal:AbortSignal.timeout(10000),headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({grant_type:"authorization_code",code:b.code,redirect_uri:config.callback,client_id:config.clientId,client_secret:config.secret})});
      if (!grant.ok) throw Error("oauth");
      const token=await grant.json();
      if (typeof token.access_token!=="string"||!token.access_token||typeof token.expires_in!=="number"||token.expires_in<=0||token.expires_in>31536000) throw Error("oauth");
      if (typeof token.scope==="string"&&!token.scope.split(/[ ,]+/).includes("w_member_social")) throw Error("oauth");
      const account=await fetch("https://api.linkedin.com/v2/userinfo",{redirect:"error",signal:AbortSignal.timeout(10000),headers:{Authorization:"Bearer "+token.access_token}});
      if (!account.ok) throw Error("oauth");
      const member=await account.json();
      if (!validMember(member.sub) || typeof member.name!=="string" || !member.name.trim()) throw Error("oauth");
      const {error:saveError}=await db.from("share_agent_linkedin").upsert({user_id:uid,member_id:member.sub,display_name:member.name.trim().slice(0,150),encrypted_token:sealToken(config.key,uid,member.sub,token.access_token),expires_at:new Date(Date.now()+token.expires_in*1000).toISOString(),connection_id:randomUUID()});
      if (saveError) throw Error("database");
      return res.json({connected:true});
    }
    if (b.op==="disconnect") {
      const {error}=await db.from("share_agent_oauth").delete().eq("user_id",uid);
      if (error) throw Error("database");
      const {error:e}=await db.from("share_agent_linkedin").delete().eq("user_id",uid);
      if (e) throw Error("database");
      return res.json({connected:false});
    }
    if (b.op==="publish") {
      if (b.approved!==true || typeof b.copy!=="string" || !b.copy.trim() || b.copy.length>2000 || typeof b.url!=="string") return res.status(400).json({error:"Review and approve the exact post before publishing."});
      let url:string;try{url=shareUrl(b.url);}catch{return res.status(400).json({error:"Invalid post link."});}
      const id=b.id;
      if (typeof id!=="string"||!/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(id)) return res.status(400).json({error:"Invalid publishing request."});
      const {data,error}=await connection();
      if (error) throw Error("database");
      if (!data||data.connection_id!==b.connectionId||Date.parse(data.expires_at)<=Date.now()) return res.status(409).json({error:"LinkedIn account changed or expired. Reconnect and review the destination."});
      const token=openToken(config.key,uid,data.member_id,data.encrypted_token);
      const copy=b.copy.trim();
      const fingerprint=digest(JSON.stringify([url,copy]));
      const {error:claim}=await db.from("share_agent_posts").insert({user_id:uid,id,member_id:data.member_id,fingerprint});
      if (claim?.code==="23505") {
        const byId=await db.from("share_agent_posts").select("status, provider_id, fingerprint, member_id").eq("user_id",uid).eq("id",id).maybeSingle();
        if (byId.error) throw Error("database");
        if (byId.data && (byId.data.fingerprint!==fingerprint||byId.data.member_id!==data.member_id)) return res.status(409).json({error:"Start a new publishing request after editing."});
        const previous=byId.data || (await db.from("share_agent_posts").select("status,provider_id").eq("user_id",uid).eq("member_id",data.member_id).eq("fingerprint",fingerprint).in("status",["sending","published","unknown"]).maybeSingle()).data;
        return res.json({status:previous?.status||"unknown",id:previous?.provider_id||null,duplicate:true});
      }
      if (claim) throw Error("database");
      const outcome=await sendLinkedIn(data.member_id,token,copy,url);
      await db.from("share_agent_posts").update({status:outcome.status,provider_id:outcome.id}).eq("user_id",uid).eq("id",id);
      return res.json(outcome);
    }
    return res.status(400).json({error:"Unknown sharing action."});
  }catch{
    return res.status(503).json({error:b.op==="publish"?"Publishing status could not be checked. Look on LinkedIn before trying again.":b.op==="polish"?"AI writing was unavailable. You can still edit your starter copy.":"Sharing service unavailable. Check setup or try again."});
  }
}
