import { useState, useEffect, useCallback, useRef } from "react";
import { Mail, Users, Search, Link2, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Sidebar } from "@/components/dashboard/Sidebar";
import { MobileSidebar } from "@/components/dashboard/MobileSidebar";
import { supabase } from "@/integrations/supabase/client";
import { authFetch } from "@/lib/auth-fetch";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { CAMPAIGN_CHANNELS, CAMPAIGN_CATEGORIES, campaignAttribution, campaignLink, subscriberConsentState, type CampaignChannel, type CampaignCategory, type SubscriberConsentRecord } from "@/lib/subscriber-consent";

const PAGE_SIZE=100;
const FIELDS="id,email,name,source,subscribed_at,is_active,unsubscribed_at,consent_requested_at,consent_version,consent_creator_username,campaign_channel,campaign_category";
const DashboardSubscribers = () => {
  const { user, isLoaded } = useAuth();
  if (!isLoaded || !user) return <p role="status">Loading your workspace…</p>;
  // An auth identity change unmounts all previous account state before the new workspace renders.
  return <SubscriberWorkspace key={user.id} ownerId={user.id}/>;
};
const SubscriberWorkspace = ({ownerId}:{ownerId:string}) => {
  const { toast } = useToast();
  const [profileUsername,setProfileUsername]=useState<string|null>(null);
  const [subscribers, setSubscribers] = useState<SubscriberConsentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState<number|null>(null);
  const [busy, setBusy] = useState<string|null>(null);
  const [refresh, setRefresh] = useState(0);
  const [channel, setChannel] = useState<CampaignChannel>("instagram");
  const [category, setCategory] = useState<CampaignCategory>("launch");
  const mounted = useRef(false);
  useEffect(()=>{mounted.current=true;return ()=>{mounted.current=false;};},[]);
  const link = profileUsername ? campaignLink(profileUsername, channel, category) : null;

  useEffect(() => {
    let cancelled=false;
    setSubscribers([]); setTotal(null); setError(""); setLoading(true);
    void (async()=>{
      try {
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (!user || authError || user.id!==ownerId) throw new Error("Account changed");
        const {data:profile,error:profileError}=await supabase.from("profiles").select("username").eq("user_id",ownerId).maybeSingle();
        if (!cancelled) setProfileUsername(profileError ? null : profile?.username??null);
        const { data, error: queryError, count } = await (supabase.from("subscribers") as any)
          .select(FIELDS,{count:"exact"}).eq("creator_id",ownerId)
          .order("subscribed_at",{ascending:false}).order("id",{ascending:true})
          .range(page*PAGE_SIZE,(page+1)*PAGE_SIZE-1);
        if (queryError) throw queryError;
        if (!cancelled) { setSubscribers(data||[]); setTotal(typeof count==="number"?count:null); }
      } catch {
        if (!cancelled) setError("Subscriber reporting is unavailable. The consent schema may not yet be configured.");
      } finally { if (!cancelled) setLoading(false); }
    })();
    return ()=>{cancelled=true;};
  },[page,refresh,ownerId]);

  const withdraw = useCallback(async (id: string) => {
    if (!window.confirm("Mark this request as withdrawn? It will remain in the list as a suppression record and cannot be reactivated by a public submission.")) return;
    setBusy(id);
    try {
      const {data:{user},error:authError}=await supabase.auth.getUser();
      if (!mounted.current || authError || user?.id!==ownerId) throw new Error("Account changed");
      const response=await authFetch("/api/track-event?scope=subscribers",{method:"POST",body:JSON.stringify({action:"withdraw",id,expectedOwner:ownerId})});
      const result=await response.json();
      if (!response.ok || result.success!==true) throw new Error("Withdraw failed");
      if (!mounted.current) return;
      toast({title:"Request withdrawn",description:"Suppression record retained."});
      setRefresh(x=>x+1);
    } catch { if(mounted.current) toast({title:"Unable to withdraw",description:"No withdrawal was confirmed. Try again.",variant:"destructive"}); }
    finally {if(mounted.current) setBusy(null);}
  },[toast,ownerId]);
  const filtered=subscribers.filter(s=>(s.email+" "+(s.name||"")).toLowerCase().includes(search.toLowerCase()));
  const requests=subscribers.filter(s=>subscriberConsentState(s)==="Request recorded (unverified)");
  const withdrawn=subscribers.filter(s=>subscriberConsentState(s)==="Withdrawn");
  const campaignCounts=new Map<string,number>();
  for (const s of requests) {
    const campaign=campaignAttribution(s.campaign_channel,s.campaign_category,true);
    if (!campaign) continue;
    const label=campaign.channel+" / "+campaign.category;
    campaignCounts.set(label,(campaignCounts.get(label)||0)+1);
  }

  return (
    <div className="min-h-screen bg-muted liquid-glass-muted overflow-x-hidden">
      <Sidebar/><MobileSidebar/>
      <main className="lg:ml-64 px-4 sm:px-6 lg:px-8 pb-8 pt-20 lg:pt-8">
        <div className="max-w-5xl mx-auto space-y-6">
          <header><h1 className="text-2xl sm:text-3xl font-bold flex items-center gap-3"><Mail className="w-7 h-7 text-primary" aria-hidden="true"/> Email Subscriber Requests</h1>
            <p className="mt-2 text-sm text-muted-foreground">Review requests made to your own creator page. Legacy records have unknown consent; new requests have not verified email ownership. No recipients are send-ready, and campaign sending/export is not enabled.</p></header>
          <Card><CardHeader><CardTitle className="text-base flex gap-2 items-center"><Link2 className="w-4 h-4" aria-hidden="true"/> Campaign link builder</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">Create a shareable profile URL using fixed, non-personal campaign labels. Attribution is recorded only if a visitor explicitly agrees when requesting email updates.</p>
              <div className="grid sm:grid-cols-2 gap-3">
                <label className="text-sm">Channel<select className="block mt-1 w-full border rounded-md p-2 bg-background" value={channel} onChange={e=>setChannel(e.target.value as CampaignChannel)}>{CAMPAIGN_CHANNELS.map(x=><option key={x}>{x}</option>)}</select></label>
                <label className="text-sm">Campaign<select className="block mt-1 w-full border rounded-md p-2 bg-background" value={category} onChange={e=>setCategory(e.target.value as CampaignCategory)}>{CAMPAIGN_CATEGORIES.map(x=><option key={x}>{x}</option>)}</select></label>
              </div>
              {link ? <div className="flex flex-wrap gap-2 items-center"><code className="text-xs break-all flex-1">{link}</code><Button variant="outline" onClick={async()=>{try{await navigator.clipboard.writeText(link);toast({title:"Campaign link copied"});}catch{toast({title:"Copy unavailable",description:"Select the displayed link and copy it manually.",variant:"destructive"});}}}><Copy className="w-4 h-4 mr-2"/> Copy link</Button></div> : <p className="text-sm text-muted-foreground">Complete your profile to build a campaign link.</p>}
            </CardContent>
          </Card>
          {loading && <p role="status" className="text-sm">Loading subscriber records…</p>}
          {error && <div role="alert" className="rounded-md border p-4 text-sm">{error} <Button variant="outline" size="sm" onClick={()=>setRefresh(x=>x+1)}>Retry</Button></div>}
          {!loading&&!error&&<>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Card><CardContent className="pt-6"><Users className="w-5 h-5 text-primary mb-2" aria-hidden="true"/><p className="text-2xl font-bold">{total??"—"}</p><p className="text-xs text-muted-foreground">All records</p></CardContent></Card>
              <Card><CardContent className="pt-6"><p className="text-2xl font-bold">{requests.length}</p><p className="text-xs text-muted-foreground">Unverified requests on this page</p></CardContent></Card>
              <Card><CardContent className="pt-6"><p className="text-2xl font-bold">{withdrawn.length}</p><p className="text-xs text-muted-foreground">Withdrawn on this page</p></CardContent></Card>
            </div>
            <Card><CardHeader><CardTitle className="text-base">Unwithdrawn campaign requests (this page)</CardTitle></CardHeader>
              <CardContent>{campaignCounts.size ? [...campaignCounts].map(([label,count])=><div key={label} className="flex justify-between border-b py-2 text-sm"><span>{label}</span><strong>{count}</strong></div>) : <p className="text-sm text-muted-foreground">No attributed, unverified requests in these records.</p>}
              <p className="mt-3 text-xs text-muted-foreground">Counts show unwithdrawn recorded requests, not subscribers or a conversion rate. No historical campaign attribution has been inferred.</p></CardContent></Card>
            <div className="relative"><Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden="true"/><input aria-label="Search this page of records" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search this page…" className="w-full pl-10 pr-4 py-3 rounded-xl border bg-background text-sm"/></div>
            <Card><CardHeader><CardTitle className="text-base">Records ({filtered.length} shown)</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                {!filtered.length&&<p className="text-sm text-muted-foreground">No records match this page and search.</p>}
                {filtered.map(s=><div key={s.id} className="flex flex-col sm:flex-row sm:justify-between gap-3 border-b py-3">
                  <div className="min-w-0 break-words"><p className="font-medium text-sm">{s.name||s.email}</p>{s.name&&<p className="text-xs text-muted-foreground">{s.email}</p>}
                    <p className="text-xs mt-1">{s.consent_requested_at ? "Requested "+new Date(s.consent_requested_at).toLocaleString()+" · "+s.consent_version : "Recorded consent unavailable"}</p>
                    {s.consent_creator_username&&<p className="text-xs text-muted-foreground">For @{s.consent_creator_username}</p>}
                    {s.unsubscribed_at&&<p className="text-xs text-muted-foreground">Withdrawn: {new Date(s.unsubscribed_at).toLocaleString()}</p>}
                  </div>
                  <div className="flex flex-wrap gap-2 items-center"><Badge variant="outline">{subscriberConsentState(s)}</Badge>
                    {!s.unsubscribed_at&&<Button variant="outline" size="sm" disabled={busy!==null} onClick={()=>void withdraw(s.id)}>Mark withdrawn</Button>}
                  </div>
                </div>)}
                <div className="flex gap-2 items-center justify-between"><Button variant="outline" size="sm" disabled={page===0} onClick={()=>{setPage(p=>p-1);setSearch("");}}>Previous</Button><p className="text-xs">Page {page+1}</p><Button variant="outline" size="sm" disabled={total===null ? subscribers.length<PAGE_SIZE : (page+1)*PAGE_SIZE>=total} onClick={()=>{setPage(p=>p+1);setSearch("");}}>Next</Button></div>
              </CardContent></Card>
          </>}
        </div>
      </main>
    </div>
  );
};
export default DashboardSubscribers;
