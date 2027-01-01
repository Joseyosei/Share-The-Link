import {beforeEach,afterEach,describe,it,expect,vi} from "vitest";
const state=vi.hoisted(()=>({owned:true,lookupError:false,existing:null as any,writes:[] as any[]}));
vi.mock("../api/_lib/auth.js",()=>({verifyAuth:async()=>({userId:"00000000-0000-4000-8000-000000000001"}),unauthorized:(r:any)=>r.status(401).json({error:"Unauthorized"})}));
vi.mock("../api/_lib/cors.js",()=>({handleCors:()=>false}));
vi.mock("../api/_lib/rate-limit.js",()=>({isRateLimited:()=>false,getClientIp:()=>"fixture",tooManyRequests:(r:any)=>r.status(429).json({error:"limited"})}));
vi.mock("@vercel/blob/client",()=>({handleUpload:()=>{throw Error("Blob calls forbidden for finalize fixture");}}));
vi.mock("../api/_lib/agents/runtime.js",()=>({supabaseAdmin:{from:(table:string)=>fake(table)}}));
import {recordingUploadHandler} from "../api/_lib/recording-upload";
const creator="00000000-0000-4000-8000-000000000001";
const stream="00000000-0000-4000-8000-000000000010";
const video=`https://fixture.public.blob.vercel-storage.com/recordings/${creator}/sample.webm`;
function fake(table:string){
 let mode="select",row:any;
 const q:any={select(){return q;},eq(){return q;},insert(r:any){mode="insert";row=r;return q;},update(r:any){mode="update";row=r;return q;},
  maybeSingle:async()=>{
    if(mode==="update"){state.writes.push({table,row});return {data:{id:stream},error:null};}
    if(table==="streams")return {data:state.owned?{id:stream}:null,error:null};
    if(table==="stream_recordings")return {data:state.existing,error:state.lookupError?{code:"PGRST116"}:null};
    throw Error("unexpected read");
  },
  single:async()=>{if(mode!=="insert"||table!=="stream_recordings")throw Error("unexpected write");state.writes.push({table,row});return {data:{...row,id:"recording-fixture"},error:null};}
 };
 return q;
}
async function finalize(body:any={}){
 const res={statusCode:0,body:null as any,status(n:number){this.statusCode=n;return this;},json(v:any){this.body=v;return this;}};
 await recordingUploadHandler({method:"POST",query:{action:"finalize"},body:{stream_id:stream,video_url:video,title:"Fixture",description:"Synthetic",duration:20,...body}} as never,res as never);
 return res;
}
beforeEach(()=>{state.owned=true;state.lookupError=false;state.existing=null;state.writes=[];vi.stubGlobal("fetch",vi.fn(()=>{throw Error("network forbidden");}));});
afterEach(()=>vi.unstubAllGlobals());
describe("actual manual finalize handler without agent execution",()=>{
 it("saves baseline recording fields without absent AI columns or agent writes",async()=>{
   const result=await finalize();
   expect(result.statusCode).toBe(200);expect(result.body).toMatchObject({success:true,streamLinked:true,aiMetadataStatus:"unavailable"});
   expect(state.writes.map(w=>w.table)).toEqual(["stream_recordings","streams"]);
   expect(state.writes[0].row).not.toHaveProperty("ai_status");
   expect(state.writes[0].row).not.toHaveProperty("size_bytes");
   expect(fetch).not.toHaveBeenCalled();
 });
 it("private existing replay retry does not modify metadata or relink it",async()=>{
   state.existing={id:"old",video_url:video,visibility:"private",title:"Existing title",description:"Existing description"};
   const result=await finalize();
   expect(result.statusCode).toBe(200);expect(result.body.recording.title).toBe("Existing title");expect(result.body.streamLinked).toBe(false);
   expect(state.writes).toHaveLength(0);
 });
 it("denies cross-owner and ambiguous or conflicting recording without writes",async()=>{
   state.owned=false;expect((await finalize()).statusCode).toBe(404);
   state.owned=true;state.lookupError=true;expect((await finalize()).statusCode).toBe(409);
   state.lookupError=false;state.existing={id:"old",video_url:"different",visibility:"public"};
   expect((await finalize()).statusCode).toBe(409);expect(state.writes).toHaveLength(0);
 });
});
