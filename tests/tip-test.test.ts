import { describe,it,expect,vi } from "vitest";
import Stripe from "stripe";
import { createHash } from "node:crypto";
import { Readable } from "node:stream";
import { readFileSync } from "node:fs";
import { tipTestConfig,tipTestHttp,tipTestWebhook,handleTipTestAction,handleTipTestEvent } from "../api/_lib/tip-test";
import { TIP_TEST_ACTIONS,validTipTestCheckoutUrl } from "../src/lib/tip-test-contract";

const env={
  VERCEL_ENV:"preview",VERCEL_URL:"stl-fixture.vercel.app",TIP_JAR_TEST_ENABLED:"true",
  TIP_JAR_TEST_APP_URL:"https://stl-fixture.vercel.app",TIP_JAR_TEST_DB_URL:"https://disposable-fixture.supabase.co",
  TIP_JAR_PRODUCTION_DB_URL:"https://prod-fixture.supabase.co",TIP_JAR_TEST_DB_SERVICE_ROLE_KEY:"synthetic-not-a-key",
  TIP_JAR_TEST_STRIPE_KEY:"rk_test_"+"x".repeat(24),TIP_JAR_TEST_WEBHOOK_SECRET:"whsec_"+"z".repeat(24),
  TIP_JAR_TEST_USERNAME:"tip-test-creator",TIP_JAR_TEST_CREATOR_ID:"11111111-1111-4111-8111-111111111111",
  TIP_JAR_TEST_ACCOUNT_ID:"acct_fixtureA",TIP_JAR_TEST_MARKER:"22222222-2222-4222-8222-222222222222",
};
const cfg=tipTestConfig(env)!;
const id="33333333-3333-4333-8333-333333333333",token="a".repeat(64),claim_hash=createHash("sha256").update(token).digest("hex");
const sessionId="cs_test_fixtureCheckout",paymentId="pi_fixtureIntent";
const body={username:cfg.username,id,token,amount:500,currency:"gbp"};
const meta={tip_test:"1",tip_test_receipt_id:id};
const rawFile=(file:string)=>readFileSync(new URL("../"+file,import.meta.url),"utf8");
function fixture(){
  const ready={creator_id:cfg.creatorId,username:cfg.username,connected_account:cfg.accountId,sandbox_marker:cfg.marker,enabled:true,currency:"gbp",amounts:[300,500,1000]};
  const initial={...ready,id,amount:500,claim_hash,stripe_session_id:null,payment_intent_id:null,status:"pending",livemode:false};
  let r:any={...initial};
  let session:any={id:sessionId,mode:"payment",status:"open",livemode:false,amount_total:500,currency:"gbp",payment_status:"unpaid",payment_intent:null,metadata:meta,client_reference_id:id,url:"https://checkout.stripe.com/g/pay/"+sessionId+"#fixture"};
  const intent:any={id:paymentId,livemode:false,amount:500,amount_received:500,currency:"gbp",status:"succeeded",metadata:meta,latest_charge:{id:"ch_fixture",livemode:false,amount:500,currency:"gbp",status:"succeeded",paid:true,payment_intent:paymentId,amount_refunded:0,disputed:false}};
  const stripeSdk=new Stripe(env.TIP_JAR_TEST_STRIPE_KEY);
  const seen=new Set<string>();
  const runtime:any={
    store:{
      fixture:vi.fn(async()=>ready), reserve:vi.fn(async()=>({...r})),receipt:vi.fn(async()=>({...r})),
      attach:vi.fn(async(_id,s)=>{r.stripe_session_id=s;return {...r};}),
      apply:vi.fn(async(_r,event,state,intent)=>{if(!seen.has(event)){seen.add(event);if(r.status!=="revoked"&&(state==="paid"||state==="revoked"||r.status==="pending")){r.status=state;if(intent)r.payment_intent_id=intent;}}return {...r};})
    },
    stripe:{
      account:vi.fn(async()=>({id:cfg.accountId,metadata:{user_id:cfg.creatorId,commerce:"test"},charges_enabled:true,payouts_enabled:true,details_submitted:true,capabilities:{card_payments:"active",transfers:"active"}})),
      create:vi.fn(async()=>session),session:vi.fn(async()=>session),intent:vi.fn(async()=>intent),
      signature:(raw,sig)=>stripeSdk.webhooks.constructEvent(raw,sig,env.TIP_JAR_TEST_WEBHOOK_SECRET),
    }
  };
  const paid=()=>{r.stripe_session_id=sessionId;session={...session,status:"complete",payment_status:"paid",payment_intent:paymentId};};
  const event=(type="checkout.session.completed",overrides={})=>({id:"evt_fixtureComplete",type,livemode:false,account:cfg.accountId,data:{object:session},...overrides}) as any;
  const request=(event:any,secret=env.TIP_JAR_TEST_WEBHOOK_SECRET)=>{
    const raw=JSON.stringify(event);
    const req:any=Readable.from([Buffer.from(raw)]);req.method="POST";req.headers={host:new URL(cfg.origin).host,"stripe-signature":stripeSdk.webhooks.generateTestHeaderString({payload:raw,secret})};req.query={scope:"tip-test"};
    return req;
  };
  return {runtime,ready,paid,event,request,intent,seen,row:()=>r,session:()=>session,setSession:s=>{session=s},setRow:x=>{r=x}};
}
function response(){const res:any={setHeader:vi.fn(),status:vi.fn(),json:vi.fn()};res.status.mockReturnValue(res);res.json.mockReturnValue(res);return res;}
const checkout=(runtime:any,input:any=body)=>handleTipTestAction(TIP_TEST_ACTIONS.checkout,input,cfg,runtime);
const receipt=(runtime:any,t=token)=>handleTipTestAction(TIP_TEST_ACTIONS.receipt,{id,token:t},cfg,runtime);

describe("isolated test-tip integration",()=>{
 it("fails closed for production, missing env, live/shared key, same DB, wrong origin and signing secret",()=>{
   expect(cfg).toBeTruthy();
   for(const overrides of [
    {VERCEL_ENV:"production"},{VERCEL_ENV:undefined},{TIP_JAR_TEST_ENABLED:"false"},{STL_LIVE_SUBSCRIPTIONS:"true"},
    {TIP_JAR_TEST_STRIPE_KEY:"rk_live_"+"x".repeat(24)},{TIP_JAR_TEST_STRIPE_KEY:undefined},{TIP_JAR_TEST_WEBHOOK_SECRET:undefined},
    {STRIPE_SECRET_KEY:env.TIP_JAR_TEST_STRIPE_KEY},{STRIPE_CONNECT_WEBHOOK_SECRET:env.TIP_JAR_TEST_WEBHOOK_SECRET},
    {TIP_JAR_TEST_DB_URL:env.TIP_JAR_PRODUCTION_DB_URL},{TIP_JAR_TEST_DB_URL:undefined},{TIP_JAR_TEST_APP_URL:"https://sharethelink.app"},{VERCEL_URL:"other.vercel.app"}
   ])expect(tipTestConfig({...env,...overrides})).toBeNull();
 });
 it("denies disabled deployment and origin before constructing a DB or provider",async()=>{
   const factory=vi.fn(()=>fixture().runtime);
   const request:any={method:"POST",query:{action:TIP_TEST_ACTIONS.catalog},body:{username:cfg.username},headers:{host:new URL(cfg.origin).host,origin:cfg.origin}};
   let res=response();
   await tipTestHttp(request,res,{...env,VERCEL_ENV:"production"},factory);
   expect(res.status).toHaveBeenCalledWith(503);
   res=response();await tipTestHttp({...request,headers:{...request.headers,origin:"https://evil.invalid"}},res,env,factory);
   expect(res.status).toHaveBeenCalledWith(503);expect(factory).not.toHaveBeenCalled();
 });
 it("rejects unconfigured profile, amount, currency, caller-supplied account and non-test redirects",async()=>{
   const {runtime}=fixture();
   for(const x of [{...body,username:"other-creator"},{...body,amount:50},{...body,amount:500.1},{...body,amount:5100},{...body,currency:"jpy"},{...body,connected_account:"acct_other"}])expect((await checkout(runtime,x)).status).toBe(400);
   expect(runtime.stripe.create).not.toHaveBeenCalled();
   expect((await checkout(runtime,{...body,amount:600})).status).toBe(400);
   expect(validTipTestCheckoutUrl("https://checkout.stripe.com/c/pay/cs_live_fixtureCheckout")).toBe(false);
   expect(validTipTestCheckoutUrl("https://checkout.stripe.com.evil.invalid/g/pay/"+sessionId)).toBe(false);
   expect(validTipTestCheckoutUrl("https://checkout.stripe.com/c/pay/"+sessionId)).toBe(true);
 });
 it("requires exact owned, active test seller",async()=>{
   const f=fixture();
   f.runtime.stripe.account.mockResolvedValueOnce({id:cfg.accountId,metadata:{user_id:"other",commerce:"test"},charges_enabled:true,payouts_enabled:true,details_submitted:true,capabilities:{card_payments:"active",transfers:"active"}});
   expect((await checkout(f.runtime)).status).toBe(503);
   f.runtime.store.fixture.mockResolvedValueOnce({...f.ready,connected_account:"acct_other"});
   expect((await checkout(f.runtime)).status).toBe(404);
   f.runtime.stripe.account.mockResolvedValueOnce({id:cfg.accountId,metadata:{user_id:cfg.creatorId,commerce:"test"},charges_enabled:false,payouts_enabled:true,details_submitted:true,capabilities:{card_payments:"inactive",transfers:"active"}});
   expect((await checkout(f.runtime)).status).toBe(503);
   expect(f.runtime.store.reserve).not.toHaveBeenCalled();expect(f.runtime.stripe.create).not.toHaveBeenCalled();
 });
 it("builds and persists the direct test Checkout attempt and retries without a second provider session",async()=>{
   const f=fixture();
   const out=await checkout(f.runtime);expect(out.status).toBe(200);
   expect(out.body).toEqual({testOnly:true,url:f.session().url});
   expect(f.runtime.stripe.create).toHaveBeenCalledWith(expect.objectContaining({mode:"payment",line_items:[{price_data:{currency:"gbp",unit_amount:500,product_data:{name:"Test creator tip (sandbox only)"}},quantity:1}],success_url:cfg.origin+"/dashboard/tip-jar?testReceipt="+id+"#testTipKey="+token,metadata:meta,payment_intent_data:{metadata:meta}}),"stl-tip-test:"+id);
   expect(f.runtime.stripe.create.mock.calls[0][0]).not.toHaveProperty("payment_method_types");
   expect(f.runtime.stripe.create.mock.calls[0][0].payment_intent_data).not.toHaveProperty("transfer_data");
   expect(f.runtime.store.attach).toHaveBeenCalledExactlyOnceWith(id,sessionId);
   expect((await checkout(f.runtime)).status).toBe(200);expect(f.runtime.stripe.create).toHaveBeenCalledTimes(1);
   expect((await receipt(f.runtime)).body.status).toBe("pending");
   expect((await receipt(f.runtime,"b".repeat(64))).status).toBe(404);
 });
 it("failed persistence never returns a checkout URL; invalid/livemode provider response rejected",async()=>{
   const f=fixture();
   f.runtime.stripe.create.mockResolvedValueOnce({...f.session(),livemode:true});
   expect((await checkout(f.runtime)).status).toBe(503);
   f.runtime.store.attach.mockResolvedValueOnce({...f.row(),stripe_session_id:"cs_test_otherCheckout"});
   expect((await checkout(f.runtime)).status).toBe(503);
 });
 it("raw signed webhook rejects missing/invalid signatures, other account and live mode",async()=>{
   const f=fixture();f.paid();const factory=()=>f.runtime;
   let res=response(),req=f.request(f.event(),"whsec_"+"y".repeat(24));await tipTestWebhook(req,res,env,factory);
   expect(res.status).toHaveBeenCalledWith(400);
   res=response();req=f.request(f.event());delete req.headers["stripe-signature"];await tipTestWebhook(req,res,env,factory);
   expect(res.status).toHaveBeenCalledWith(400);
   res=response();await tipTestWebhook(f.request(f.event("checkout.session.completed",{account:"acct_other"})),res,env,factory);expect(res.status).toHaveBeenCalledWith(400);
   res=response();await tipTestWebhook(f.request(f.event("checkout.session.completed",{livemode:true})),res,env,factory);expect(res.status).toHaveBeenCalledWith(400);
   expect(f.runtime.store.apply).not.toHaveBeenCalled();
 });
 it("return before webhook stays pending; legitimate signed paid webhook, replay and refund/dispute",async()=>{
   const f=fixture();f.paid();
   expect((await receipt(f.runtime)).body.status).toBe("pending");
   const factory=()=>f.runtime;
   let res=response();await tipTestWebhook(f.request(f.event()),res,env,factory);expect(res.status).toHaveBeenCalledWith(200);
   expect((await receipt(f.runtime)).body.status).toBe("paid");
   res=response();await tipTestWebhook(f.request(f.event()),res,env,factory);expect(res.status).toHaveBeenCalledWith(200);expect(f.seen.size).toBe(1);
   f.intent.latest_charge.amount_refunded=500;
   expect((await receipt(f.runtime)).body.status).toBe("revoked"); // fresh check before refund webhook
   const refund=f.event("charge.refunded",{id:"evt_fixtureRefund",data:{object:{livemode:false,payment_intent:paymentId}}});
   res=response();await tipTestWebhook(f.request(refund),res,env,factory);expect(res.status).toHaveBeenCalledWith(200);expect(f.row().status).toBe("revoked");
   f.intent.latest_charge.amount_refunded=0;
   await handleTipTestEvent(f.event("checkout.session.completed",{id:"evt_fixtureReplay"}),cfg,f.runtime);
   expect(f.row().status).toBe("revoked");
 });
 it("unpaid and mismatch events never confer paid receipt; async failure/expiry acknowledged",async()=>{
   const f=fixture();
   expect((await handleTipTestEvent(f.event(),cfg,f.runtime)).status).toBe(503); // session not persisted
   f.setRow({...f.row(),stripe_session_id:sessionId});
   expect((await handleTipTestEvent(f.event(),cfg,f.runtime)).status).toBe(200);expect(f.runtime.store.apply).not.toHaveBeenCalled();
   await handleTipTestEvent(f.event("checkout.session.async_payment_failed",{id:"evt_fixtureFailed"}),cfg,f.runtime);expect(f.row().status).toBe("failed");
   f.paid();f.intent.amount_received=499;await expect(handleTipTestEvent(f.event("checkout.session.async_payment_succeeded"),cfg,f.runtime)).rejects.toThrow("Payment not verified");
   expect(f.row().status).not.toBe("paid");
 });
 it("keeps existing function budget, public TipJar unavailable and existing webhook routing intact",()=>{
  expect(rawFile("api/connect-store.ts")).toContain('action.startsWith("tip-test-")');
  expect(rawFile("api/webhooks/stripe.ts")).toContain('if(req.query?.scope==="tip-test")return tipTestWebhook(req,res)');
  expect(rawFile("api/webhooks/stripe.ts")).toContain('if(event.account){ await commerceWebhook(event)');
  expect(rawFile("src/components/profile/TipJar.tsx")).toContain("Tip payments are not available");
  expect(rawFile("src/pages/DashboardTipJar.tsx")).toContain("showTipTestPanel() &&");
  expect(rawFile("docs/sql/tip-jar-test-preview.sql")).not.toMatch(/create table public\.(?:tips|tip_settings)\s*\(/i);
 });
});
