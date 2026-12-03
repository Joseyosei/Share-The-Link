import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { authFetch } from "@/lib/auth-fetch";

interface Usage {
  productsUsed:number; productsLimit:number; builderUsed:number; builderLimit:number;
  policy:{name:string;feeBps:number};
}

const unavailable = "Usage counts are temporarily unavailable. Your subscription is unchanged.";

export function PlanUsage() {
  const [data, setData] = useState<Usage|null>(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const request=new AbortController();
    setError("");
    setData(null);
    void (async()=>{
      try {
        const response=await authFetch("/api/check-subscription",{
          method:"POST",body:JSON.stringify({action:"usage"}),signal:request.signal,
        });
        const usage=await response.json();
        if (!response.ok) {
          if (!request.signal.aborted) setError(usage?.code==="PLAN_VERIFICATION_UNAVAILABLE"
            ? "We couldn’t verify your plan right now. Your subscription is unchanged."
            : unavailable);
          return;
        }
        if (!usage || typeof usage.policy?.name!=="string" || !Number.isFinite(usage.policy.feeBps) ||
            ![usage.productsUsed,usage.productsLimit,usage.builderUsed,usage.builderLimit].every(n=>Number.isFinite(n)&&n>=0)) {
          if (!request.signal.aborted) setError(unavailable);
          return;
        }
        if (!request.signal.aborted) setData(usage);
      } catch {
        if (!request.signal.aborted) setError(unavailable);
      }
    })();
    return ()=>request.abort();
  },[retry]);

  return <Card><CardContent className="space-y-3 p-5">
    <h2 className="font-semibold">Your plan and usage</h2>
    {data ? <>
      <p className="text-lg font-bold">{data.policy.name}</p>
      {([["Digital products",data.productsUsed,data.productsLimit],["AI creator requests",data.builderUsed,data.builderLimit]] as const).map(([label,used,cap])=>
        <div key={label}><div className="flex justify-between text-sm"><span>{label}</span><span>{used}/{cap}</span></div>
          <div className="mt-1 h-2 rounded-full bg-muted"><div className="h-2 rounded-full bg-primary" style={{width:(cap?Math.min(100,used/cap*100):0)+"%"}}/></div>
        </div>)}
      <p className="text-xs text-muted-foreground">AI quota resets each UTC calendar month. Digital-sale test fee: {data.policy.feeBps/100}%.</p>
      <Button asChild size="sm" variant="outline"><Link to="/pricing">Compare plans</Link></Button>
    </> : error ? <div role="status" className="text-sm text-muted-foreground">{error} <Button variant="ghost" size="sm" onClick={()=>setRetry(n=>n+1)}>Retry</Button></div>
      : <p role="status" className="text-sm text-muted-foreground">Checking your allowances…</p>}
  </CardContent></Card>;
}
