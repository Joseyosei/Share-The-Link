import { beforeEach,afterEach,describe,it,expect,vi } from "vitest";
import { readFileSync } from "node:fs";
const f=vi.hoisted(()=>({role:"super_admin" as string|null,storage:true,failTable:"",finishFail:false,reads:[] as any[],writes:[] as any[],runs:[] as any[],actions:[] as any[]}));
vi.mock("../api/_lib/auth.js",()=>({
 verifyAuth:async()=>f.role===null?null:{userId:"00000000-0000-4000-8000-000000000001",email:""},
 unauthorized:(res:any)=>res.status(401).json({error:"Unauthorized"}),
}));
vi.mock("../api/_lib/cors.js",()=>({handleCors:()=>false}));
vi.mock("../api/_lib/rate-limit.js",()=>({isRateLimited:()=>false,getClientIp:()=>"fixture",tooManyRequests:(res:any)=>res.status(429).json({error:"limited"})}));
vi.mock("../api/_lib/agents/runtime.js",()=>({supabaseAdmin:{from:(table:string)=>query(table)}}));
import { agentsHandler } from "../api/_lib/agents/handler";
function query(table:string){
 let mode="read",payload:any,columns="",head=false,cap:number|undefined;
 const filters:[string,string,any][]=[];
 const run=()=>{
   if(table==="admin_users")return {data:{role:f.role},error:null};
   if(["agent_runs","agent_actions"].includes(table)&&!f.storage)return {data:null,error:{code:"PGRST205"}};
   const rows=table==="agent_runs"?f.runs:f.actions;
   if(mode==="insert"){
     if(f.runs.some(r=>r.user_id===payload.user_id&&r.workflow===payload.workflow&&r.request_id===payload.request_id))return {data:null,error:{code:"23505"}};
     const row={...payload,id:"00000000-0000-4000-8000-000000000011",created_at:"2027-01-01T00:00:00Z",tokens_in:0,tokens_out:0};
     f.writes.push({table,mode,payload});rows.push(row);return {data:row,error:null};
   }
   const match=(r:any)=>filters.every(([op,key,val])=>op!=="eq"||r[key]===val);
   if(mode==="update"){
     if(f.finishFail&&table==="agent_runs")return {data:null,error:{code:"failed"}};
     const row=rows.find(match);
     if(!row)return {data:null,error:null};
     Object.assign(row,payload);f.writes.push({table,mode,payload});return {data:row,error:null};
   }
   f.reads.push({table,columns,head,cap,filters});
   if(f.failTable===table)return {data:null,error:{code:"query_failed"}};
   if(head)return {count:3,error:null};
   if(cap===0)return {data:[],error:null};
   return {data:rows.filter(match),error:null};
 };
 const q:any={
  select(c:string,options:any={}){columns=c;head=options.head===true;return q;},
  insert(p:any){mode="insert";payload=p;return q;},
  update(p:any){mode="update";payload=p;return q;},
  eq(k:string,v:any){filters.push(["eq",k,v]);return q;},
  in(k:string,v:any){filters.push(["in",k,v]);return q;},
  lt(k:string,v:any){filters.push(["lt",k,v]);return q;},
  lte(k:string,v:any){filters.push(["lte",k,v]);return q;},
  gte(k:string,v:any){filters.push(["gte",k,v]);return q;},
  is(k:string,v:any){filters.push(["is",k,v]);return q;},
  limit(n:number){cap=n;return q;},order(){return q;},
  single(){return Promise.resolve(run());},
  maybeSingle(){const r=run();return Promise.resolve(Array.isArray(r.data)?{...r,data:r.data[0]||null}:r);},
  then(resolve:any,reject:any){return Promise.resolve(run()).then(resolve,reject);},
 };
 return q;
}
const RID="00000000-0000-4000-8000-000000000021";
const AID="00000000-0000-4000-8000-000000000031";
async function call(op:string,body:any={},method="GET",headers:any={}){
 const res={statusCode:0,body:null as any,setHeader:vi.fn(),status(n:number){this.statusCode=n;return this;},json(v:any){this.body=v;return this;}};
 await agentsHandler({query:{op},body,method,headers} as never,res as never);
 return res;
}
beforeEach(()=>{f.role="super_admin";f.storage=true;f.failTable="";f.finishFail=false;f.reads=[];f.writes=[];f.runs=[];f.actions=[];vi.stubGlobal("fetch",vi.fn(()=>{throw Error("network forbidden");}));});
afterEach(()=>vi.unstubAllGlobals());
describe("real agent API handler with isolated fixture",()=>{
 it("diagnoses missing storage without pretending empty history or starting workflows",async()=>{
   f.storage=false;
   const list=await call("list");
   expect(list.body.storage.code).toBe("AGENT_STORAGE_MISSING");
   expect(list.body.workflows).toHaveLength(6);
   expect(list.body.workflows.every((w:any)=>!w.previewAvailable&&!w.executionAvailable)).toBe(true);
   expect((await call("runs")).statusCode).toBe(503);
   expect((await call("pending")).statusCode).toBe(503);
   expect((await call("preview",{workflow:"stream-janitor",request_id:RID},"POST")).statusCode).toBe(503);
   expect(f.writes).toEqual([]);
 });
 it("requires verified super admin for admin previews and proposals",async()=>{
   f.role="editor";
   expect((await call("list")).body.workflows).toHaveLength(2);
   for(const op of ["preview","run","decide"])expect((await call(op,{workflow:"stream-janitor",request_id:RID,action_id:AID,decision:"reject"},"POST")).statusCode).toBe(403);
   expect((await call("pending")).statusCode).toBe(403);
   f.role=null;expect((await call("list")).statusCode).toBe(401);
   expect(f.writes).toEqual([]);
 });
 it("creates exactly one durable read-only preview for a request id, no customer actions",async()=>{
   const body={workflow:"stream-janitor",request_id:RID};
   const first=await call("preview",body,"POST");
   expect(first.body.run).toMatchObject({mode:"preview",status:"succeeded"});
   expect(first.body.run.summary).toContain("No streams ended");
   const again=await call("preview",body,"POST");
   expect(again.body.run.id).toBe(first.body.run.id);
   expect(f.writes.map(r=>r.table)).toEqual(["agent_runs","agent_runs"]);
   expect(f.reads.filter(r=>r.table==="streams")).toHaveLength(2);
   expect(f.reads.filter(r=>r.table==="streams").every(r=>r.head&&r.columns==="id")).toBe(true);
   expect(fetch).not.toHaveBeenCalled();
 });
 it("preview failure is logged as failure; unverifiable finish is never success",async()=>{
   f.failTable="support_tickets";
   expect((await call("preview",{workflow:"support-triage",request_id:RID},"POST")).body.run.status).toBe("failed");
   f.finishFail=true;
   expect((await call("preview",{workflow:"moderation",request_id:RID},"POST")).statusCode).toBe(503);
   expect(fetch).not.toHaveBeenCalled();
 });
 it("refuses live runs, unknown workflow and approval; only pending rejection can change one proposal",async()=>{
   expect((await call("run",{workflow:"stream-janitor"},"POST")).statusCode).toBe(503);
   expect((await call("run",{workflow:"go-live-prep"},"POST")).statusCode).toBe(503);
   expect((await call("preview",{workflow:"__proto__",request_id:RID},"POST")).statusCode).toBe(400);
   expect((await call("preview",{workflow:"moderation",request_id:"bad"},"POST")).statusCode).toBe(400);
   f.actions.push({id:AID,status:"pending",action:"fixture_only"});
   expect((await call("decide",{action_id:AID,decision:"approve"},"POST")).statusCode).toBe(503);
   expect(f.writes).toHaveLength(0);
   expect((await call("decide",{action_id:AID,decision:"reject"},"POST")).body.action.status).toBe("rejected");
   expect((await call("decide",{action_id:AID,decision:"reject"},"POST")).statusCode).toBe(409);
   expect(f.writes.map(x=>x.table)).toEqual(["agent_actions"]);
   const old=process.env.CRON_SECRET;
   process.env.CRON_SECRET="fixture-cron-secret";try{expect((await call("cron")).statusCode).toBe(401);expect((await call("cron",{},"GET",{authorization:"Bearer fixture-cron-secret"})).statusCode).toBe(503);}finally{if(old===undefined)delete process.env.CRON_SECRET;else process.env.CRON_SECRET=old;}
   expect(fetch).not.toHaveBeenCalled();
 });
 it("all admin previews use bounded aggregate HEAD queries, never message or payment fields",async()=>{
   for(const [i,workflow] of ["support-triage","moderation","daily-digest"].entries()){
     const req=RID.slice(0,-1)+(i+2);
     expect((await call("preview",{workflow,request_id:req},"POST")).body.run.status).toBe("succeeded");
   }
   const customerReads=f.reads.filter(r=>!["agent_runs","agent_actions"].includes(r.table));
   expect(customerReads.every(r=>r.head&&r.columns==="id")).toBe(true);
   expect(f.writes.every(w=>w.table==="agent_runs")).toBe(true);
   expect(fetch).not.toHaveBeenCalled();
 });
});
it("manual replay finalization has no agent invocation or unverified metadata fields",()=>{
 const upload=readFileSync(new URL("../api/_lib/recording-upload.ts",import.meta.url),"utf8");
 expect(upload).not.toContain("runWorkflow");
 expect(upload).not.toContain('ai_status: "pending"');
 expect(upload).not.toContain("size_bytes:");
 expect(upload).toContain('aiMetadataStatus: "unavailable"');
});
