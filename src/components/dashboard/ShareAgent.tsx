import {useEffect,useRef,useState} from "react";
import {ArrowUpRight,Send,Sparkles} from "lucide-react";
import {Button} from "@/components/ui/button";
import {Card,CardContent} from "@/components/ui/card";
import {Textarea} from "@/components/ui/textarea";
import {authFetch} from "@/lib/auth-fetch";
import {manualComposer,postText,readSharePrompt,shareChannels,SHARE_CHANNELS,starterCopy,type SavedShareLink,type ShareChannel} from "@/lib/share-agent";

type Account = {name:string;id:string;expired:boolean};
type Config = {configured:boolean; aiReady:boolean; account:Account|null};
type Plan = ReturnType<typeof readSharePrompt>;
async function request(uid:string,body:Record<string,unknown>) {
  const response=await authFetch("/api/ai-agent?action=share",{method:"POST",body:JSON.stringify({...body,expectedUserId:uid})});
  const value=await response.json().catch(()=>null);
  if (!response.ok||!value) throw Error(value?.error||"Sharing service unavailable.");
  return value;
}

export function ShareAgent({uid,links}:{uid:string;links:SavedShareLink[]}) {
  const [prompt,setPrompt]=useState(""),[linkId,setLinkId]=useState(""),[channels,setChannels]=useState<ShareChannel[]>([]);
  const [plan,setPlan]=useState<Plan|null>(null),[copies,setCopies]=useState<Partial<Record<ShareChannel,string>>>({});
  const [config,setConfig]=useState<Config|null>(null),[setupError,setSetupError]=useState("");
  const [busy,setBusy]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState("");
  const [review,setReview]=useState<Account|null>(null),[pubId,setPubId]=useState("");
  const [sentId,setSentId]=useState("");
  const [blocked,setBlocked]=useState(false);
  const lock=useRef(false);
  const attempted=useRef(false);

  useEffect(()=>{
    if(attempted.current)return;
    attempted.current=true;
    const params=new URLSearchParams(location.search);
    const state=params.get("state"),code=params.get("code"),oauthError=params.get("error");
    if(location.pathname==="/dashboard/share-linkedin/callback"){
      history.replaceState(history.state,"","/dashboard/links#share-agent");
      if (state&&code&&!oauthError) {
        lock.current=true;setBusy(true);
        request(uid,{op:"callback",state,code}).then(()=>setMessage("LinkedIn account connected. You can now prepare a post.")).catch(e=>setError(e.message))
          .finally(()=>{lock.current=false;setBusy(false);void refresh();});
      } else {setError("LinkedIn connection wasn’t completed.");void refresh();}
    } else void refresh();
    // A one-time callback must never be replayed on render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[uid]);

  async function refresh() {
    setSetupError("");
    try {setConfig(await request(uid,{op:"status"}));}
    catch(e){setConfig(null);setSetupError(e instanceof Error?e.message:"Could not check connection.");}
  }

  function reset(){
    setPlan(null);setReview(null);setCopies({});setError("");setMessage("");setSentId("");setBlocked(false);setPubId("");
  }
  function prepare(){
    if(lock.current)return;
    reset();
    try{
      if(!prompt.trim())throw Error("Describe what you want to share.");
      const next=readSharePrompt(prompt,links,linkId,channels);
      setPlan(next);
      setCopies(Object.fromEntries(next.channels.map(c=>[c,starterCopy(c,next.title,prompt)])));
    }catch(e){setError(e instanceof Error?e.message:"Could not prepare drafts.");}
  }
  function edit(channel:ShareChannel,copy:string) {
    setCopies(current=>({...current,[channel]:copy}));
    if(channel==="linkedin"){setReview(null);setSentId("");setPubId("");setBlocked(false);}
    setError("");setMessage("");
  }
  async function run(fn:()=>Promise<void>){
    if(lock.current)return;
    lock.current=true;setBusy(true);setError("");setMessage("");
    try{await fn();}catch(e){setError(e instanceof Error?e.message:"The request failed.");}
    finally{lock.current=false;setBusy(false);}
  }
  const linkedin=config?.account;
  async function publish(){
    if(!review||!plan||plan.needsTimingReview||!copies.linkedin?.trim()||blocked)return;
    const id=pubId||crypto.randomUUID();
    setPubId(id);
    await run(async()=>{
      let result;
      try {result=await request(uid,{op:"publish",id,connectionId:review.id,approved:true,copy:copies.linkedin,url:plan.url});}
      catch(e){setBlocked(true);setReview(null);throw e;}
      if (result.status==="published"){
        setBlocked(true);setReview(null);setSentId(result.id);
        setMessage(result.duplicate?"This exact post was already published. No duplicate was sent.":"Published to "+review.name+"’s LinkedIn profile.");
      } else if (result.status==="rejected"){
        setReview(null);setPubId("");
        throw Error("LinkedIn rejected the post. Check the connected account or edit the draft before trying again.");
      } else {
        setBlocked(true);setReview(null);
        throw Error("LinkedIn hasn’t confirmed the result. Check your LinkedIn feed before trying again. No automatic retry will run.");
      }
    });
  }

  return <Card id="share-agent" className="scroll-mt-24">
    <CardContent className="space-y-4 p-4 sm:p-6">
      <div><h2 className="flex items-center gap-2 text-xl font-bold"><Sparkles className="h-5 w-5 text-primary"/>Share Agent</h2>
      <p className="text-sm text-muted-foreground">Tell it which link to share and where. Review the drafts before anything is posted.</p></div>
      <form className="space-y-3" onSubmit={e=>{e.preventDefault();prepare();}}>
        <label className="block text-sm font-medium">What would you like to share?
          <Textarea rows={3} required maxLength={1500} disabled={busy} value={prompt}
            placeholder="Share my Workshop Booking link on LinkedIn and X. Keep it friendly."
            onChange={e=>{setPrompt(e.target.value);reset();}}/>
        </label>
        <label className="block text-sm font-medium">Use a saved link (optional)
          <select className="mt-1 block w-full rounded-md border bg-background p-2" value={linkId} disabled={busy}
            onChange={e=>{setLinkId(e.target.value);reset();}}>
            <option value="">Find the link in my prompt</option>
            {links.map(l=><option key={l.id} value={l.id}>{l.title}</option>)}
          </select>
        </label>
        <fieldset disabled={busy}><legend className="text-sm font-medium">Platforms (optional override)</legend>
          <div className="flex flex-wrap gap-x-4 gap-y-2 pt-1">
          {shareChannels.map(c=><label key={c} className="flex items-center gap-1.5 text-sm">
            <input type="checkbox" checked={channels.includes(c)} onChange={e=>{
              setChannels(current=>e.target.checked?[...current,c]:current.filter(x=>x!==c));reset();
            }}/>{SHARE_CHANNELS[c]}
          </label>)}
          </div>
        </fieldset>
        <Button type="submit" disabled={busy||!prompt.trim()}>Prepare posts</Button>
      </form>
      <div className="space-y-2 rounded-lg border p-3">
        <p className="text-sm font-medium">LinkedIn direct publishing</p>
        {setupError?<><p className="text-sm text-muted-foreground">{setupError}</p><Button variant="outline" size="sm" disabled={busy} onClick={()=>void refresh()}>Check connection again</Button></>
        :!config?<p className="text-sm text-muted-foreground">Checking publishing setup…</p>
        :!config.configured?<p className="text-sm text-muted-foreground">Direct publishing is not configured. Drafts and manual sharing still work.</p>
        :<div className="space-y-2"><p className="text-sm">{linkedin?`Personal profile: ${linkedin.name}${linkedin.expired?" (connection expired)":""}`:"Connect a personal LinkedIn profile. Company Pages aren’t supported yet."}</p>
          <div className="flex flex-wrap gap-2">
          {(!linkedin||linkedin.expired)&&<Button variant="outline" size="sm" disabled={busy} onClick={()=>void run(async()=>{
            const r=await request(uid,{op:"connect"});
            const u=new URL(r.authorize);
            if(u.origin!=="https://www.linkedin.com"||u.pathname!=="/oauth/v2/authorization")throw Error("Could not open LinkedIn authorization.");
            location.assign(u.href);
          })}>{linkedin?"Reconnect LinkedIn":"Connect LinkedIn"}</Button>}
          {linkedin&&<Button variant="outline" size="sm" disabled={busy} onClick={()=>void run(async()=>{
            await request(uid,{op:"disconnect"});setReview(null);setMessage("Disconnected from Share The Link. Revoke LinkedIn access in LinkedIn settings if desired.");await refresh();
          })}>Disconnect</Button>}
          </div>
        </div>}
      </div>
      {plan&&<div className="space-y-3">
        <p className="break-all text-sm"><strong>Link:</strong> {plan.url}</p>
        {plan.needsTimingReview&&<p role="status" className="text-sm">This prompt mentions timing. These are drafts only. The agent won’t schedule or publish them now.</p>}
        {plan.channels.map(channel=>{
          const copy=copies[channel]||"";
          const composer=manualComposer(channel,plan.url,copy);
          return <section key={channel} className="space-y-2 rounded-lg border p-3">
            <h3 className="font-semibold">{SHARE_CHANNELS[channel]}</h3>
            <label className="block text-sm">Post copy<Textarea rows={3} maxLength={2000} disabled={busy} value={copy} onChange={e=>edit(channel,e.target.value)}/></label>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" disabled={busy} onClick={()=>void run(async()=>{await navigator.clipboard.writeText(postText(copy,plan.url));setMessage("Draft and link copied. Nothing was posted.");})}>Copy draft and link</Button>
              {config?.aiReady&&<Button size="sm" variant="outline" disabled={busy} onClick={()=>void run(async()=>{const r=await request(uid,{op:"polish",channel,title:plan.title,brief:prompt});edit(channel,r.copy);setMessage("AI draft ready to review.");})}>Rewrite with AI</Button>}
              {composer&&!plan.needsTimingReview&&<Button size="sm" variant="outline" asChild><a href={composer} target="_blank" rel="noopener noreferrer">Open manual share <ArrowUpRight className="ml-1 h-3 w-3"/></a></Button>}
              {channel==="linkedin"&&linkedin&&!linkedin.expired&&!blocked&&!review&&!plan.needsTimingReview&&<Button size="sm" disabled={busy||!copy.trim()} onClick={()=>{setReview(linkedin);setError("");setMessage("");}}>Review LinkedIn post</Button>}
            </div>
            {channel==="linkedin"&&review&&<div className="space-y-2 rounded-md bg-muted p-3">
              <p className="text-sm"><strong>Public LinkedIn post as {review.name}</strong></p>
              <p className="whitespace-pre-wrap break-words text-sm">{postText(copy,plan.url)}</p>
              <Button size="sm" disabled={busy} onClick={()=>void publish()}><Send className="mr-1 h-4 w-4"/>Publish now</Button>
              <Button size="sm" variant="ghost" disabled={busy} onClick={()=>setReview(null)}>Cancel</Button>
            </div>}
            {!composer&&<p className="text-xs text-muted-foreground">Draft only. Add the required media or choose the destination in that platform.</p>}
          </section>;
        })}
        {config?.aiReady&&<p className="text-xs text-muted-foreground">Rewrite with AI sends the brief and title to the configured AI provider and uses your AI allowance. Don’t include sensitive information.</p>}
      </div>}
      {error&&<p role="alert" className="text-sm text-destructive">{error}</p>}
      {message&&<p role="status" className="text-sm">{message} {sentId&&<a className="underline" href={`https://www.linkedin.com/feed/update/${encodeURIComponent(sentId)}/`} target="_blank" rel="noopener noreferrer">View post</a>}</p>}
    </CardContent>
  </Card>;
}
