/** Founder workflow previews: aggregate counts only, with truthful durable logs. */
import { useCallback, useEffect, useRef, useState } from "react";
import { Bot, Eye, X, Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { authFetch } from "@/lib/auth-fetch";
import { useToast } from "@/hooks/use-toast";

interface WorkflowInfo { id:string; title:string; audience:"creator"|"admin"; description:string; requirements:string; previewAvailable:boolean; executionAvailable:boolean; }
interface AgentRun { id:string; workflow:string; mode:"preview"|"live"; status:"running"|"succeeded"|"failed"; summary:string|null; error:string|null; created_at:string; }
interface PendingAction { id:string; action:string; status:string; created_at:string; }
const API="/api/ai-agent?action=agents";
async function api(op:string,init?:RequestInit){
  const res=await authFetch(`${API}&op=${op}`,init);
  const json=await res.json().catch(()=>null);
  if(!res.ok||!json)throw Error(json?.error||"Agent service unavailable.");
  return json;
}

export function AgentOpsPanel(){
  const {toast}=useToast();
  const [workflows,setWorkflows]=useState<WorkflowInfo[]>([]);
  const [runs,setRuns]=useState<AgentRun[]|null>(null);
  const [pending,setPending]=useState<PendingAction[]|null>(null);
  const [storage,setStorage]=useState<{ready:boolean;error?:string}|null>(null);
  const [listError,setListError]=useState("");
  const [runError,setRunError]=useState("");
  const [pendingError,setPendingError]=useState("");
  const [loading,setLoading]=useState(true);
  const [running,setRunning]=useState<string|null>(null);
  const [deciding,setDeciding]=useState<string|null>(null);
  const [lastPreview,setLastPreview]=useState<AgentRun|null>(null);
  const requestIds=useRef(new Map<string,string>());
  const previewLock=useRef(false);

  const load=useCallback(async()=>{
    setLoading(true);setListError("");setRunError("");setPendingError("");
    setStorage(null);setRuns(null);setPending(null);
    try{
      const [w,r,p]=await Promise.allSettled([api("list"),api("runs&limit=40"),api("pending")]);
      if(w.status==="fulfilled"&&Array.isArray(w.value.workflows)){
        setWorkflows(w.value.workflows);setStorage(w.value.storage?.ready===true?{ready:true}:{ready:false,error:w.value.storage?.error||"Storage not configured."});
      } else {
        setWorkflows([]);setListError(w.status==="rejected"?w.reason.message:"Workflow list unavailable.");
      }
      if(r.status==="fulfilled"&&Array.isArray(r.value.runs))setRuns(r.value.runs);
      else setRunError(r.status==="rejected"?r.reason.message:"Run log unavailable.");
      if(p.status==="fulfilled"&&Array.isArray(p.value.actions))setPending(p.value.actions);
      else setPendingError(p.status==="rejected"?p.reason.message:"Proposal log unavailable.");
    }finally{setLoading(false);}
  },[]);
  useEffect(()=>{void load();},[load]);

  const preview=async(w:WorkflowInfo)=>{
    if(!storage?.ready||!w.previewAvailable||previewLock.current)return;
    previewLock.current=true;setRunning(w.id);setLastPreview(null);
    try{
      let id=requestIds.current.get(w.id);
      if(!id){id=crypto.randomUUID();requestIds.current.set(w.id,id);}
      const result=await api("preview",{method:"POST",body:JSON.stringify({workflow:w.id,request_id:id})});
      const run=result.run as AgentRun|undefined;
      if(!run||run.mode!=="preview"||!run.id||!["running","succeeded","failed"].includes(run.status))throw Error("Preview result could not be verified.");
      setLastPreview(run);
      if(run.status!=="running")requestIds.current.delete(w.id);
      toast({title:run.status==="succeeded"?"Read-only preview completed":run.status==="running"?"Preview still running":"Preview failed",
        description:run.summary||run.error||"Refresh the run log to check status.",
        variant:run.status==="failed"?"destructive":"default"});
    }catch(e){toast({title:"Preview unavailable",description:e instanceof Error?e.message:"The preview could not be confirmed.",variant:"destructive"});}
    finally{previewLock.current=false;setRunning(null);void load();}
  };

  const reject=async(id:string)=>{
    if(deciding)return;setDeciding(id);
    try{
      const result=await api("decide",{method:"POST",body:JSON.stringify({action_id:id,decision:"reject"})});
      if(result.action?.status!=="rejected")throw Error("Rejection was not confirmed.");
      toast({title:"Proposal rejected"});
    }catch(e){toast({title:"Could not reject proposal",description:e instanceof Error?e.message:"Try refreshing.",variant:"destructive"});}
    finally{setDeciding(null);void load();}
  };

  return <div className="space-y-8">
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div><h2 className="text-xl font-bold flex items-center gap-2"><Bot className="w-5 h-5"/> AI Agents</h2>
      <p className="text-sm text-muted-foreground">Read-only workflow previews. Live execution, model calls, scheduling and action approval are paused.</p></div>
      <Button variant="outline" size="sm" onClick={()=>void load()} disabled={loading||!!running}><RefreshCw className={`w-4 h-4 mr-2 ${loading?"animate-spin":""}`}/>Refresh</Button>
    </header>
    {loading&&<p role="status">Checking workflow storage and run history…</p>}
    {listError&&<p role="alert" className="text-destructive">{listError}</p>}
    {storage&&!storage.ready&&<Card><CardContent className="p-4 space-y-2">
      <Badge variant="destructive">Setup required</Badge><p role="alert" className="text-sm">{storage.error}</p>
      <p className="text-sm text-muted-foreground">Preview commands stay disabled until the reviewed database setup is available. This does not mean a workflow ran or failed.</p>
    </CardContent></Card>}
    {storage?.ready&&<p role="status" className="text-sm">Run storage available. Previews count records only; they do not use AI, read message bodies, send messages, publish, moderate or change user records.</p>}
    <section><h3 className="font-semibold mb-3">Workflows</h3>
      <div className="grid md:grid-cols-2 gap-3">
        {workflows.map(w=><Card key={w.id}><CardContent className="p-4 space-y-3">
          <div className="flex flex-wrap gap-2 items-center"><p className="font-medium">{w.title}</p>
            <Badge variant="outline">{w.audience==="creator"?"Creator · paused":w.previewAvailable?"Preview ready":"Setup required"}</Badge></div>
          <p className="text-sm text-muted-foreground">{w.description}</p>
          <p className="text-xs text-muted-foreground">{w.requirements}</p>
          {w.audience==="admin"&&<Button size="sm" variant="outline" aria-label={`Preview ${w.title}`} disabled={loading||!storage?.ready||!w.previewAvailable||!!running} onClick={()=>void preview(w)}>
            {running===w.id?<Loader2 className="w-4 h-4 mr-2 animate-spin"/>:<Eye className="w-4 h-4 mr-2"/>} Preview</Button>}
        </CardContent></Card>)}
      </div>
    </section>
    {lastPreview&&<Card><CardContent className="p-4"><p className="font-medium" role="status">Latest preview: {lastPreview.status}</p><p className="text-sm mt-2">{lastPreview.summary||lastPreview.error||"Awaiting a confirmed result."}</p></CardContent></Card>}
    <section><h3 className="font-semibold mb-3">Stored preview runs</h3>
      {runError?<p role="alert" className="text-sm text-destructive">{runError}</p>:runs===null?<p role="status">Checking run history…</p>:!runs.length?<p className="text-sm text-muted-foreground">Run storage is reachable. No runs recorded.</p>:
        <div className="space-y-2">{runs.map(r=><Card key={r.id}><CardContent className="p-4 space-y-2"><div className="flex flex-wrap items-center gap-2"><span className="font-medium">{r.workflow}</span><Badge variant="outline">{r.mode==="preview"?"Read-only preview":"Historical run"}</Badge><Badge>{r.status}</Badge><span className="text-xs text-muted-foreground">{new Date(r.created_at).toLocaleString()}</span></div>
          <p className="text-sm whitespace-pre-wrap">{r.summary||"No summary recorded."}</p>{r.error&&<p className="text-sm text-destructive">{r.error}</p>}</CardContent></Card>)}</div>}
    </section>
    <section><h3 className="font-semibold mb-3">Stored proposals</h3>
      <p className="text-sm text-muted-foreground mb-3">Action execution is disabled. Existing pending proposals can be rejected, not approved or executed.</p>
      {pendingError?<p role="alert" className="text-sm text-destructive">{pendingError}</p>:pending===null?<p role="status">Checking proposal storage…</p>:!pending.length?<p className="text-sm text-muted-foreground">No pending proposals recorded.</p>:
        <div className="space-y-2">{pending.map(a=><Card key={a.id}><CardContent className="p-4 flex flex-wrap justify-between items-center gap-3"><span>{a.action} · {a.status}</span><Button variant="outline" size="sm" disabled={!!deciding} onClick={()=>void reject(a.id)}><X className="w-4 h-4 mr-1"/>Reject proposal</Button></CardContent></Card>)}</div>}
    </section>
  </div>;
}
export default AgentOpsPanel;
