import { useEffect,useState } from "react";
import { Button } from "@/components/ui/button";
import { TIP_TEST_ACTIONS,validTipTestAmount,validTipTestCurrency,validTipTestUsername,validTipTestUuid,validTipTestToken,validTipTestCheckoutUrl,validTipTestStatus,formattedTestAmount,type TipTestCurrency,type TipTestStatus } from "@/lib/tip-test-contract";

type Catalog={username:string;currency:TipTestCurrency;amounts:number[]};
type Attempt={id:string;token:string;amount:number;currency:TipTestCurrency};
type Receipt={id:string;token:string};
type ReceiptResult={status:TipTestStatus;amount:number;currency:TipTestCurrency};
const envUsername=import.meta.env.VITE_TIP_JAR_TEST_USERNAME;
const storageKey="stl-tip-test-attempt-v1";

export function showTipTestPanel(){
  if(typeof window==="undefined")return false;
  return import.meta.env.VITE_TIP_JAR_TEST_ENABLED==="true"&&validTipTestUsername(envUsername)&&
    import.meta.env.VITE_TIP_JAR_TEST_APP_URL===window.location.origin&&
    !["sharethelink.app","www.sharethelink.app","share-the-link.vercel.app","sharethelink.com","www.sharethelink.com"].includes(window.location.hostname);
}

async function testCall(action:string,body:Record<string,unknown>){
  const response=await fetch("/api/connect-store?action="+encodeURIComponent(action),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),cache:"no-store",credentials:"same-origin"});
  if(!response.ok)throw Error("Test Tip Jar is not available or configured. No payment is confirmed.");
  const data=await response.json();
  if(!data||data.testOnly!==true)throw Error("Invalid test response. No payment is confirmed.");
  return data;
}
function readAttempt():Attempt|null{
  try{const a=JSON.parse(sessionStorage.getItem(storageKey)||"null");return a&&validTipTestUuid(a.id)&&validTipTestToken(a.token)&&validTipTestAmount(a.amount)&&validTipTestCurrency(a.currency)?a:null;}catch{return null;}
}
function newAttempt(amount:number,currency:TipTestCurrency){
  const bytes=crypto.getRandomValues(new Uint8Array(32));
  const a:Attempt={id:crypto.randomUUID(),token:[...bytes].map(b=>b.toString(16).padStart(2,"0")).join(""),amount,currency};
  try{sessionStorage.setItem(storageKey,JSON.stringify(a));}catch{/* in-memory attempt still works */}
  return a;
}
function readReturn():Receipt|null{
  const id=new URLSearchParams(window.location.search).get("testReceipt");
  const key=new URLSearchParams(window.location.hash.slice(1)).get("testTipKey");
  return validTipTestUuid(id)&&validTipTestToken(key)?{id,token:key}:null;
}

export function TipJarTestPanel(){
  const [catalog,setCatalog]=useState<Catalog|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState("");
  const [attempt,setAttempt]=useState<Attempt|null>(()=>readAttempt());
  const [receipt,setReceipt]=useState<Receipt|null>(()=>readReturn());
  const [status,setStatus]=useState<ReceiptResult|null>(null);
  const [amount,setAmount]=useState<number|null>(null);
  const [retry,setRetry]=useState(0);
  useEffect(()=>{
    let cancelled=false;
    setCatalog(null);setError("");
    testCall(TIP_TEST_ACTIONS.catalog,{username:envUsername}).then(data=>{
      if(data.username!==envUsername||!validTipTestCurrency(data.currency)||!Array.isArray(data.amounts)||data.amounts.length<1||data.amounts.length>4||!data.amounts.every(validTipTestAmount))throw Error("Invalid test catalog");
      if(!cancelled){setCatalog(data);setAmount(data.amounts[0]);}
    }).catch(()=>{if(!cancelled)setError("Test configuration is unavailable. No checkout is enabled.");});
    return()=>{cancelled=true;};
  },[retry]);

  const checkReceipt=async()=>{
    if(!receipt||busy)return;
    setBusy(true);setError("");setStatus(null);
    try{const data=await testCall(TIP_TEST_ACTIONS.receipt,receipt);
      if(!validTipTestStatus(data.status)||!validTipTestAmount(data.amount)||!validTipTestCurrency(data.currency))throw Error("Invalid receipt");
      setStatus(data);
    }catch{setError("Test receipt is unavailable. No payment is confirmed.");}
    finally{setBusy(false);}
  };
  const checkout=async()=>{
    if(!catalog||busy||receipt)return;
    const a=attempt|| (amount!==null?newAttempt(amount,catalog.currency):null);
    if(!a||a.currency!==catalog.currency||!catalog.amounts.includes(a.amount)){setError("The existing attempt no longer matches the test configuration.");return;}
    setAttempt(a);setBusy(true);setError("");
    try{const data=await testCall(TIP_TEST_ACTIONS.checkout,{username:catalog.username,...a});
      if(!validTipTestCheckoutUrl(data.url))throw Error("Invalid test checkout");
      window.location.assign(data.url);
    }catch{setError("Test checkout could not be opened. Retry the same attempt; no payment is confirmed.");setBusy(false);}
  };
  const resume=()=>{
    // Checkout cancellation is not a signed payment state. Retain the attempt and
    // permit the tester to resume the same open session without creating a duplicate.
    setReceipt(null);setStatus(null);setError("");
    const url=new URL(window.location.href);url.searchParams.delete("testReceipt");url.hash="";
    window.history.replaceState(window.history.state,"",url);
  };
  const clear=()=>{
    // The receipt remains in the test ledger. Only clear local test navigation data.
    setReceipt(null);setStatus(null);setAttempt(null);setError("");
    try{sessionStorage.removeItem(storageKey);}catch{/* no session storage */}
    const url=new URL(window.location.href);url.searchParams.delete("testReceipt");url.hash="";
    window.history.replaceState(window.history.state,"",url);
  };

  return <section className="mb-6 rounded-xl border-2 border-amber-500/60 bg-card p-4 space-y-3" aria-label="Tip Jar test sandbox">
    <p className="text-xs uppercase tracking-wide font-bold text-amber-700 dark:text-amber-300">Test environment only · not live</p>
    <h2 className="text-lg font-semibold">Profile Tip Jar checkout pilot</h2>
    <p className="text-sm text-muted-foreground">For the explicitly configured fictional creator and Stripe test account. Only test card data. No real payment, payout or historic tip record will be created.</p>
    {error&&<p role="alert" className="text-sm text-destructive">{error}</p>}
    {receipt?<div className="space-y-3">
      <p className="text-sm">Returning from checkout does not confirm payment. Check the signed test receipt.</p>
      <Button type="button" onClick={checkReceipt} disabled={busy}>{busy?"Checking…":"Check test receipt"}</Button>
      {status&&<p role="status" className="text-sm">{status.status==="paid"?"Signed test payment recorded, not a payout.":status.status==="pending"?"Waiting for signed test payment confirmation.":status.status==="revoked"?"Test payment refunded or disputed, not confirmed.":status.status==="failed"?"Test payment failed.": "Test checkout expired."} {formattedTestAmount(status.amount,status.currency)} (test only).</p>}
      {status&&status.status!=="pending"&&<Button type="button" variant="outline" onClick={clear}>Start another test</Button>}
      {attempt&&(!status||status.status==="pending")&&<Button type="button" variant="outline" onClick={resume}>Resume same test checkout</Button>}
    </div>:catalog?<div className="space-y-3">
      <p className="text-sm">Fixture: <strong>@{catalog.username}</strong></p>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Test tip amount">{catalog.amounts.map(value=><Button key={value} type="button" variant={(attempt?.amount??amount)===value?"default":"outline"} disabled={busy||!!attempt} aria-pressed={(attempt?.amount??amount)===value} onClick={()=>setAmount(value)}>{formattedTestAmount(value,catalog.currency)}</Button>)}</div>
      <Button type="button" onClick={checkout} disabled={busy||amount===null}>{busy?"Opening test checkout…":attempt?"Retry same test checkout":"Open Stripe test checkout"}</Button>
      {attempt&&<p className="text-xs text-muted-foreground">Retry preserves the same test checkout reference. Maximum five new attempts per UTC day.</p>}
    </div>:<Button type="button" variant="outline" onClick={()=>setRetry(v=>v+1)}>Check test configuration</Button>}
  </section>;
}
