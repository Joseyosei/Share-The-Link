import {useState,useEffect,useRef} from "react";
import {useAuth} from "@/contexts/AuthContext";
import {authFetch} from "@/lib/auth-fetch";
import {Button} from "@/components/ui/button";
import {Card,CardContent} from "@/components/ui/card";

const testLink="https://sharethelink.app/";
async function request(userId:string,body:Record<string,unknown>){
  const response=await authFetch("/api/ai-agent?action=whatsapp-stage",{method:"POST",body:JSON.stringify({...body,expectedUserId:userId})});
  const data=await response.json().catch(()=>null);
  if(!response.ok||!data)throw Error(data?.error||"Could not confirm the result. Check your WhatsApp before retrying.");
  return data;
}
function Tester({uid}:{uid:string}){
  const [number,setNumber]=useState(""),[error,setError]=useState(""),[message,setMessage]=useState("");
  const [approved,setApproved]=useState<"hello"|"link"|null>(null),[finished,setFinished]=useState<string[]>([]);
  const [busy,setBusy]=useState(false);
  const lock=useRef(false);
  useEffect(()=>{
    let current=true;
    request(uid,{op:"status"}).then(v=>{if(current)setNumber(v.recipientLast4);}).catch(e=>{if(current)setError(e.message);});
    return()=>{current=false;};
  },[uid]);
  async function send(){
    if(!approved||lock.current||finished.includes(approved))return;
    const kind=approved;
    lock.current=true;setBusy(true);setError("");setMessage("");setApproved(null);
    try{
      const outcome=await request(uid,{op:"send",kind,approved:true});
      if(outcome.state==="accepted"){setFinished(f=>[...f,kind]);setMessage("Meta accepted the message. Check your WhatsApp to confirm it arrived.");}
      else if(outcome.state==="rejected"){setError(outcome.reason);}
      else{setFinished(f=>[...f,kind]);setError("Meta did not confirm the result. Check your WhatsApp before attempting another send.");}
    }catch(e){setFinished(f=>[...f,kind]);setError(e instanceof Error?e.message:"Check your WhatsApp before attempting another send.");}
    finally{lock.current=false;setBusy(false);}
  }
  return <main className="mx-auto max-w-xl space-y-4 p-5 sm:pt-14">
    <header><p className="text-sm font-semibold text-primary">Share The Link · Staging</p><h1 className="text-3xl font-bold">WhatsApp test</h1>
      <p className="text-sm text-muted-foreground">This sends only to one verified test recipient. No customers, contacts or automations are involved.</p></header>
    {number&&<Card><CardContent className="space-y-5 p-5">
      <p className="text-sm">Verified test recipient ending in <strong>{number}</strong></p>
      <div className="space-y-2"><h2 className="font-semibold">1. Receive the Hello World template</h2><p className="text-sm">Check that it arrives, then reply to the test sender in WhatsApp before trying step 2.</p>
        <Button variant="outline" disabled={busy||finished.includes("hello")} onClick={()=>setApproved("hello")}>Review Hello World test</Button></div>
      <div className="space-y-2"><h2 className="font-semibold">2. Receive a Share The Link URL</h2><p className="text-sm break-all">This sends a single test link: {testLink}</p>
        <Button variant="outline" disabled={busy||finished.includes("link")} onClick={()=>setApproved("link")}>Review link test</Button></div>
      {approved&&<div className="space-y-2 rounded-lg border p-3"><p className="text-sm">Send {approved==="hello"?"Meta’s Hello World template":"the Share The Link test URL"} to the verified number ending in {number}?</p>
        <Button disabled={busy} onClick={()=>void send()}>Send test message</Button>{" "}
        <Button variant="ghost" onClick={()=>setApproved(null)}>Cancel</Button></div>}
      {message&&<p role="status" className="text-sm">{message}</p>}
    </CardContent></Card>}
    {!number&&!error&&<p role="status" className="text-sm">Checking staging access…</p>}
    {error&&<p role="alert" className="text-sm text-destructive">{error}</p>}
  </main>;
}
export default function WhatsAppStage(){
  const {user}=useAuth();
  return user?<Tester key={user.id} uid={user.id}/>:null;
}
