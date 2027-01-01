import type { SupabaseClient } from "@supabase/supabase-js";

export const PREVIEW_WORKFLOWS = [
  { id:"stream-janitor", title:"Stream janitor", audience:"admin", description:"Inspect aggregate stale-stream and unlinked replay counts. Ends nothing.", requirements:"A verified heartbeat, owner-safe replay checks and separately approved server-only cleanup are required for live execution." },
  { id:"support-triage", title:"Support triage", audience:"admin", description:"Count the open support queue without reading messages or changing priority.", requirements:"A verified provider, bounded ticket access and approval-bound draft replies are required." },
  { id:"moderation", title:"Content moderation", audience:"admin", description:"Count recent chat and public replay records. Does not evaluate or remove content.", requirements:"A reviewed moderation policy, bounded content access and human-approved action execution are required." },
  { id:"daily-digest", title:"Daily digest", audience:"admin", description:"Display aggregate platform counts in the admin panel. No message is sent.", requirements:"Verified metrics and separate scheduling/delivery approval are required for automated execution." },
  { id:"post-stream", title:"Replay publisher", audience:"creator", description:"Creator replay metadata generation is paused. Manual upload is separate.", requirements:"Additive replay metadata schema, owner-bound drafts, verified model and explicit publish approval are required." },
  { id:"go-live-prep", title:"Go-live assistant", audience:"creator", description:"AI title suggestions are paused. Manual stream creation remains available.", requirements:"A verified model and bounded creator context are required before enabling suggestions." },
] as const;
export type PreviewWorkflow = typeof PREVIEW_WORKFLOWS[number];
export const LIVE_EXECUTION_PAUSED = "Live agent execution is paused. Only read-only admin previews can run after the run-log setup is validated.";
export const RUN_FIELDS="id,workflow,audience,trigger,mode,status,summary,error,tokens_in,tokens_out,created_at";
const MISSING = new Set(["42P01","42703","PGRST205","PGRST204"]);
export function storageError(error: unknown) {
  const code=(error as {code?:string}|null)?.code;
  return MISSING.has(code||"") ? {code:"AGENT_STORAGE_MISSING",error:"Agent run storage is not configured. Apply the reviewed, non-destructive staging setup first."} :
    {code:"AGENT_STORAGE_UNAVAILABLE",error:"Agent run storage could not be reached. No successful run can be confirmed."};
}
export async function getStorageStatus(db: SupabaseClient) {
  try {
    const checks=await Promise.all([
      db.from("agent_runs").select("id,mode,request_id").limit(0),
      db.from("agent_actions").select("id,status").limit(0),
    ]);
    const errors=checks.map(c=>c.error).filter(Boolean);
    return errors.length ? {ready:false,...storageError(errors[0])} : {ready:true,code:null,error:null};
  } catch { return {ready:false,...storageError(null)}; }
}
type CountFilter = (q:any)=>any;
export async function previewCounts(db: SupabaseClient, workflow: string, now=new Date()) {
  const hour=(h:number)=>new Date(now.getTime()-h*3600000).toISOString();
  const count=async(table:string, filter?:CountFilter)=>{
    let q=db.from(table).select("id",{head:true,count:"exact"});
    if(filter) q=filter(q);
    const result=await q;
    if(result.error || !Number.isSafeInteger(result.count)||result.count<0) throw Error("Aggregate query unavailable.");
    return result.count as number;
  };
  // Only exact counts via HEAD. Never retrieve message bodies, names, IDs,
  // payment details or model inputs. No tool can write to customer records.
  switch(workflow){
    case "stream-janitor":{
      const [stale,unlinked]=await Promise.all([
        count("streams",q=>q.eq("status","live").lt("updated_at",hour(3/60))),
        count("streams",q=>q.eq("status","ended").gte("ended_at",hour(48)).lte("ended_at",hour(1)).is("recording_url",null)),
      ]);
      return `Read-only preview: ${stale} live stream record(s) with a heartbeat older than 3 minutes; ${unlinked} ended stream record(s) without a recording URL (last 48h, excluding last hour). No streams ended and no replay changed.`;
    }
    case "support-triage":{
      const [open,inProgress]=await Promise.all([count("support_tickets",q=>q.eq("status","open")),count("support_tickets",q=>q.eq("status","in_progress"))]);
      return `Read-only preview: ${open} open ticket(s), ${inProgress} in progress. No messages read, triage decision made, priority changed or reply sent.`;
    }
    case "moderation":{
      const [chat,replays]=await Promise.all([count("stream_chat",q=>q.eq("message_type","message").gte("created_at",hour(24))),count("stream_recordings",q=>q.eq("visibility","public").gte("created_at",hour(24)))]);
      return `Read-only preview: ${chat} chat message record(s) and ${replays} public replay record(s) in the last 24h. No content evaluated and no moderation action proposed or executed.`;
    }
    case "daily-digest":{
      const [profiles,streams,replays,tips,tickets,failed]=await Promise.all([
        count("profiles",q=>q.gte("created_at",hour(24))),
        count("streams",q=>q.gte("started_at",hour(24))),
        count("stream_recordings",q=>q.gte("created_at",hour(24))),
        count("stream_tips",q=>q.gte("created_at",hour(24))),
        count("support_tickets",q=>q.in("status",["open","in_progress"])),
        count("agent_runs",q=>q.eq("status","failed").gte("created_at",hour(24))),
      ]);
      return `Read-only digest: last 24h: ${profiles} new profile record(s), ${streams} stream(s) started, ${replays} replay record(s), ${tips} recorded stream tip entries (not verified payment value), ${failed} failed agent run(s). Open/in-progress tickets: ${tickets}. Nothing sent.`;
    }
    default: throw Error("This workflow has no admin preview.");
  }
}

export async function runAdminPreview(db:SupabaseClient,userId:string,workflow:string,requestId:string){
  const insert=await db.from("agent_runs").insert({workflow,audience:"admin",user_id:userId,trigger:"manual",mode:"preview",request_id:requestId,status:"running"}).select(RUN_FIELDS).single();
  if(insert.error?.code==="23505"){
    const exists=await db.from("agent_runs").select(RUN_FIELDS).eq("user_id",userId).eq("workflow",workflow).eq("request_id",requestId).eq("mode","preview").maybeSingle();
    if(exists.error||!exists.data) throw Error("Unable to verify existing preview.");
    return exists.data;
  }
  if(insert.error||!insert.data?.id) throw Error("Unable to create a confirmed preview log.");
  const id=insert.data.id;
  let status="succeeded",summary:string,error:string|null=null;
  try { summary=await previewCounts(db,workflow); }
  catch { status="failed"; summary="Read-only preview failed. No actions were performed."; error="A required aggregate query was unavailable."; }
  const result=await db.from("agent_runs").update({status,summary,error,output:{},steps:[{type:"preview",name:workflow,result:summary}],tokens_in:0,tokens_out:0,finished_at:new Date().toISOString()})
    .eq("id",id).eq("user_id",userId).eq("mode","preview").eq("status","running").select(RUN_FIELDS).maybeSingle();
  if(result.error||!result.data) throw Error("Preview completion was not verified in the run log.");
  return result.data;
}
