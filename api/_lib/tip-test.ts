import type { VercelRequest,VercelResponse } from "@vercel/node";
import { createClient } from "@supabase/supabase-js";
import Stripe from "stripe";
import { createHash,timingSafeEqual } from "node:crypto";
import { TIP_TEST_ACTIONS,validTipTestAmount,validTipTestCurrency,validTipTestUuid,validTipTestUsername,validTipTestToken,validTipTestSession,validTipTestCheckoutUrl,validTipTestStatus,type TipTestCurrency,type TipTestStatus } from "../../src/lib/tip-test-contract.js";
import { isRateLimited,getClientIp } from "./rate-limit.js";

type Env = Record<string,string|undefined>;
type Config={origin:string; dbUrl:string; dbKey:string; stripeKey:string; signingSecret:string; username:string; creatorId:string; accountId:string; marker:string};
type Fixture={creator_id:string; username:string; connected_account:string; sandbox_marker:string; enabled:boolean; currency:TipTestCurrency; amounts:number[]};
type Receipt={id:string; creator_id:string; username:string; connected_account:string; amount:number; currency:TipTestCurrency; claim_hash:string; stripe_session_id:string|null; payment_intent_id:string|null; status:TipTestStatus; livemode:false};
type Store={
  fixture:()=>Promise<Fixture|null>;
  reserve:(id:string,amount:number,currency:TipTestCurrency,hash:string)=>Promise<Receipt>;
  attach:(id:string,session:string)=>Promise<Receipt>;
  receipt:(id:string)=>Promise<Receipt|null>;
  apply:(r:Receipt,eventId:string,state:Exclude<TipTestStatus,"pending">,intent:string|null)=>Promise<Receipt>;
};
type Provider={
  account:()=>Promise<Stripe.Account>;
  create:(args:Stripe.Checkout.SessionCreateParams,key:string)=>Promise<Stripe.Checkout.Session>;
  session:(id:string)=>Promise<Stripe.Checkout.Session>;
  intent:(id:string)=>Promise<Stripe.PaymentIntent>;
  signature:(raw:Buffer,sig:string)=>Stripe.Event;
};
type Runtime={store:Store;stripe:Provider};

const hash=(value:string)=>createHash("sha256").update(value).digest("hex");
const sameHash=(secret:string,token:string)=>validTipTestToken(secret)&&validTipTestToken(token)&&timingSafeEqual(Buffer.from(secret,"hex"),Buffer.from(hash(token),"hex"));
const accountId=(x:unknown):x is string=>typeof x==="string"&&/^acct_[A-Za-z0-9]{6,80}$/.test(x);
const intentId=(x:unknown):x is string=>typeof x==="string"&&/^pi_[A-Za-z0-9]{6,200}$/.test(x);
const eventId=(x:unknown):x is string=>typeof x==="string"&&/^evt_[A-Za-z0-9]{6,200}$/.test(x);

function originOnly(value:string|undefined){
  const u=new URL(value||"");
  if(u.username||u.password||u.pathname!=="/"||u.search||u.hash)throw Error("Invalid origin");
  return u;
}
export function tipTestConfig(env:Env=process.env):Config|null{
  // No unset environment fallback, no live key, no fallback to shared billing secrets or DB.
  if(env.TIP_JAR_TEST_ENABLED!=="true"||!["preview","development"].includes(env.VERCEL_ENV||"")||env.STL_LIVE_SUBSCRIPTIONS==="true")return null;
  try{
    const app=originOnly(env.TIP_JAR_TEST_APP_URL), db=originOnly(env.TIP_JAR_TEST_DB_URL), prod=originOnly(env.TIP_JAR_PRODUCTION_DB_URL);
    if(app.hostname==="sharethelink.app"||app.hostname.endsWith(".sharethelink.app")||app.hostname==="sharethelink.com"||app.hostname==="www.sharethelink.com"||app.hostname==="share-the-link.vercel.app")return null;
    if(env.VERCEL_ENV==="preview"&&(app.protocol!=="https:"||!app.hostname.endsWith(".vercel.app")||app.host!==env.VERCEL_URL))return null;
    if(env.VERCEL_ENV==="development"&&(!["localhost","127.0.0.1"].includes(app.hostname)||!["http:","https:"].includes(app.protocol)))return null;
    if(prod.protocol!=="https:"||!prod.hostname.endsWith(".supabase.co")||db.hostname===prod.hostname)return null;
    if(!(db.protocol==="https:"&&db.hostname.endsWith(".supabase.co"))&&!(env.VERCEL_ENV==="development"&&db.protocol==="http:"&&["localhost","127.0.0.1"].includes(db.hostname)))return null;
    const { TIP_JAR_TEST_DB_SERVICE_ROLE_KEY:dbKey,TIP_JAR_TEST_STRIPE_KEY:stripeKey,TIP_JAR_TEST_WEBHOOK_SECRET:signingSecret,TIP_JAR_TEST_USERNAME:username,TIP_JAR_TEST_CREATOR_ID:creatorId,TIP_JAR_TEST_ACCOUNT_ID:account,TIP_JAR_TEST_MARKER:marker }=env;
    if(!dbKey||!stripeKey||!/^rk_test_[A-Za-z0-9]{12,}$/.test(stripeKey)||!signingSecret||!/^whsec_[A-Za-z0-9]{12,}$/.test(signingSecret)||!validTipTestUsername(username)||!validTipTestUuid(creatorId)||!accountId(account)||!validTipTestUuid(marker))return null;
    // Dedicated test signing secret and API key must not be the shared billing credentials.
    if([env.STRIPE_SECRET_KEY,env.STL_SUBSCRIPTION_STRIPE_KEY].includes(stripeKey)||[env.STRIPE_WEBHOOK_SECRET,env.STRIPE_CONNECT_WEBHOOK_SECRET].includes(signingSecret))return null;
    return {origin:app.origin,dbUrl:db.origin,dbKey,stripeKey,signingSecret,username,creatorId,accountId:account,marker};
  }catch{return null;}
}

function checked<T>(result:{data:T;error:any}):T { if(result.error)throw result.error;return result.data; }
function one<T>(data:T|T[]|null):T { if(Array.isArray(data)){if(data.length!==1)throw Error("Expected one result");return data[0];}if(!data)throw Error("Missing result");return data; }

export function buildTipTestRuntime(cfg:Config):Runtime{
  const db=createClient(cfg.dbUrl,cfg.dbKey,{auth:{persistSession:false,autoRefreshToken:false}});
  // Keep the repository-pinned Stripe SDK; read existing v1 sandbox account only, no provisioning.
  const stripe=new Stripe(cfg.stripeKey,{apiVersion:"2025-04-30.basil" as any});
  return {
    store:{
      fixture:async()=>{
        const publicRows=checked(await db.rpc("get_public_profile",{lookup_username:cfg.username}));
        if(!Array.isArray(publicRows)||publicRows.length!==1||publicRows[0]?.username!==cfg.username)return null;
        const profile=checked(await db.from("profiles").select("username,user_id").eq("username",cfg.username).maybeSingle());
        if(!profile||profile.user_id!==cfg.creatorId||profile.username!==cfg.username)return null;
        return checked(await db.from("tip_test_config").select("creator_id,username,connected_account,sandbox_marker,enabled,currency,amounts").eq("creator_id",cfg.creatorId).maybeSingle()) as Fixture|null;
      },
      reserve:async(id,amount,currency,claim)=>one(checked(await db.rpc("tip_test_reserve",{p_id:id,p_creator:cfg.creatorId,p_username:cfg.username,p_account:cfg.accountId,p_marker:cfg.marker,p_amount:amount,p_currency:currency,p_hash:claim})) as Receipt|Receipt[]),
      attach:async(id,session)=>one(checked(await db.rpc("tip_test_attach_session",{p_id:id,p_creator:cfg.creatorId,p_account:cfg.accountId,p_session:session})) as Receipt|Receipt[]),
      receipt:async(id)=>checked(await db.from("tip_test_receipts").select("id,creator_id,username,connected_account,amount,currency,claim_hash,stripe_session_id,payment_intent_id,status,livemode").eq("id",id).maybeSingle()) as Receipt|null,
      apply:async(r,event,state,intent)=>one(checked(await db.rpc("tip_test_apply_event",{p_id:r.id,p_creator:r.creator_id,p_account:r.connected_account,p_session:r.stripe_session_id,p_amount:r.amount,p_currency:r.currency,p_event:event,p_state:state,p_intent:intent})) as Receipt|Receipt[]),
    },
    stripe:{
      account:()=>stripe.accounts.retrieve(cfg.accountId),
      create:(args,key)=>stripe.checkout.sessions.create(args,{stripeAccount:cfg.accountId,idempotencyKey:key}),
      session:id=>stripe.checkout.sessions.retrieve(id,{stripeAccount:cfg.accountId}),
      intent:id=>stripe.paymentIntents.retrieve(id,{expand:["latest_charge"]},{stripeAccount:cfg.accountId}),
      signature:(raw,sig)=>stripe.webhooks.constructEvent(raw,sig,cfg.signingSecret),
    },
  };
}

function fixtureMatches(f:Fixture|null,c:Config):f is Fixture{
  return !!f&&f.enabled===true&&f.creator_id===c.creatorId&&f.username===c.username&&f.connected_account===c.accountId&&f.sandbox_marker===c.marker&&validTipTestCurrency(f.currency)&&Array.isArray(f.amounts)&&f.amounts.length>=1&&f.amounts.length<=4&&f.amounts.every(validTipTestAmount)&&new Set(f.amounts).size===f.amounts.length;
}
function readyAccount(a:Stripe.Account,c:Config){
  // Test fixture only: explicit existing Commerce test seller ownership, never client account IDs.
  return a.id===c.accountId&&a.metadata?.user_id===c.creatorId&&a.metadata?.commerce==="test"&&a.charges_enabled===true&&a.payouts_enabled===true&&a.details_submitted===true&&a.capabilities?.card_payments==="active"&&a.capabilities?.transfers==="active";
}
function receiptMatches(r:Receipt|null,c:Config,id:string):r is Receipt{
  return !!r&&r.id===id&&r.creator_id===c.creatorId&&r.connected_account===c.accountId&&r.username===c.username&&r.livemode===false&&validTipTestAmount(r.amount)&&validTipTestCurrency(r.currency)&&validTipTestStatus(r.status);
}
function sessionMatches(s:Stripe.Checkout.Session,r:Receipt){
  return validTipTestSession(s.id)&&s.id===r.stripe_session_id&&s.livemode===false&&s.mode==="payment"&&s.amount_total===r.amount&&s.currency===r.currency&&s.metadata?.tip_test_receipt_id===r.id&&s.metadata?.tip_test==="1"&&s.client_reference_id===r.id;
}
async function currentState(s:Stripe.Checkout.Session,r:Receipt,runtime:Runtime){
  if(!sessionMatches(s,r))throw Error("Receipt session mismatch");
  if(s.payment_status!=="paid")return {state:"pending" as const,intent:null};
  if(!intentId(s.payment_intent))throw Error("Missing payment intent");
  const p=await runtime.stripe.intent(s.payment_intent);
  const charge=p.latest_charge;
  if(p.id!==s.payment_intent||p.livemode!==false||p.metadata?.tip_test_receipt_id!==r.id||p.metadata?.tip_test!=="1"||p.status!=="succeeded"||p.amount_received!==r.amount||p.currency!==r.currency||p.amount!==r.amount||!charge||typeof charge==="string"||charge.livemode!==false||charge.amount!==r.amount||charge.currency!==r.currency||charge.status!=="succeeded"||!charge.paid||charge.payment_intent!==p.id)throw Error("Payment not verified");
  return {state:(charge.amount_refunded>0||charge.disputed?"revoked":"paid") as "paid"|"revoked",intent:p.id};
}

type HttpResult={status:number;body:Record<string,unknown>};
const result=(status:number,body:Record<string,unknown>):HttpResult=>({status,body});
const unavailable=()=>result(503,{error:"Test Tip Jar is unavailable. No payment is confirmed."});
const invalid=()=>result(400,{error:"Invalid test-tip request"});
const notFound=()=>result(404,{error:"Test receipt or profile unavailable"});
const allowedKeys=(body:unknown,keys:string[])=>!!body&&typeof body==="object"&&!Array.isArray(body)&&Object.keys(body).length===keys.length&&keys.every(key=>Object.prototype.hasOwnProperty.call(body,key));

export async function handleTipTestAction(action:unknown,body:any,cfg:Config,runtime:Runtime):Promise<HttpResult>{
  if(action===TIP_TEST_ACTIONS.receipt){
    if(!allowedKeys(body,["id","token"])||!validTipTestUuid(body.id)||!validTipTestToken(body.token))return invalid();
    const row=await runtime.store.receipt(body.id);
    if(!receiptMatches(row,cfg,body.id)||!sameHash(row.claim_hash,body.token))return notFound();
    // Signed webhook is required to record paid. Fresh Stripe verification also prevents
    // falsely displaying a stale paid receipt while a refund/dispute event is in flight.
    if(row.status==="paid"){
      if(!validTipTestSession(row.stripe_session_id))return unavailable();
      const latest=await currentState(await runtime.stripe.session(row.stripe_session_id),row,runtime);
      if(latest.state==="pending")return unavailable();
      return result(200,{testOnly:true,status:latest.state,amount:row.amount,currency:row.currency});
    }
    return result(200,{testOnly:true,status:row.status,amount:row.amount,currency:row.currency});
  }

  if(action!==TIP_TEST_ACTIONS.catalog&&action!==TIP_TEST_ACTIONS.checkout)return invalid();
  const keys=action===TIP_TEST_ACTIONS.catalog?["username"]:["username","amount","currency","id","token"];
  if(!allowedKeys(body,keys)||!validTipTestUsername(body.username)||body.username!==cfg.username)return invalid();
  if(action===TIP_TEST_ACTIONS.checkout&&(!validTipTestAmount(body.amount)||!validTipTestCurrency(body.currency)||!validTipTestUuid(body.id)||!validTipTestToken(body.token)))return invalid();
  const f=await runtime.store.fixture();
  if(!fixtureMatches(f,cfg))return notFound();
  if(!readyAccount(await runtime.stripe.account(),cfg))return unavailable();
  if(action===TIP_TEST_ACTIONS.catalog)return result(200,{testOnly:true,username:f.username,currency:f.currency,amounts:f.amounts});
  if(body.currency!==f.currency||!f.amounts.includes(body.amount))return invalid();
  const row=await runtime.store.reserve(body.id,body.amount,f.currency,hash(body.token));
  if(!receiptMatches(row,cfg,body.id)||row.amount!==body.amount||row.currency!==f.currency||!sameHash(row.claim_hash,body.token)||row.status!=="pending")return result(409,{error:"Test receipt is no longer pending"});
  // Idempotency: same attempt UUID and secret produce identical parameters. A new
  // request must not open a duplicate provider session after a network timeout.
  const back=cfg.origin+"/dashboard/tip-jar?testReceipt="+row.id+"#testTipKey="+body.token;
  const meta={tip_test:"1",tip_test_receipt_id:row.id};
  const session=validTipTestSession(row.stripe_session_id)?await runtime.stripe.session(row.stripe_session_id):await runtime.stripe.create({
    mode:"payment",client_reference_id:row.id,line_items:[{price_data:{currency:row.currency,unit_amount:row.amount,product_data:{name:"Test creator tip (sandbox only)"}},quantity:1}],
    metadata:meta,payment_intent_data:{metadata:meta},success_url:back,cancel_url:back,
  },"stl-tip-test:"+row.id);
  if(!validTipTestSession(session.id)||!validTipTestCheckoutUrl(session.url)||!new URL(session.url).pathname.endsWith("/"+session.id)||!sessionMatches(session,{...row,stripe_session_id:session.id})||(row.stripe_session_id&&row.stripe_session_id!==session.id)||session.status!=="open")return unavailable();
  const saved=await runtime.store.attach(row.id,session.id);
  if(!receiptMatches(saved,cfg,row.id)||saved.stripe_session_id!==session.id||saved.status!=="pending")return unavailable();
  return result(200,{testOnly:true,url:session.url});
}

export async function handleTipTestEvent(event:Stripe.Event,cfg:Config,runtime:Runtime):Promise<HttpResult>{
  if(!eventId(event.id)||event.livemode!==false||event.account!==cfg.accountId)return invalid();
  let id:string|undefined;
  let expectedSession:string|undefined;
  let expectedIntent:string|undefined;
  if(["checkout.session.completed","checkout.session.async_payment_succeeded","checkout.session.async_payment_failed","checkout.session.expired"].includes(event.type)){
    const s=event.data.object as Stripe.Checkout.Session;
    if(s.metadata?.tip_test!=="1")return result(200,{received:true,ignored:true});
    if(!validTipTestSession(s.id)||!validTipTestUuid(s.metadata.tip_test_receipt_id)||s.livemode!==false)return invalid();
    id=s.metadata.tip_test_receipt_id;expectedSession=s.id;
  }else if(["charge.refunded","charge.dispute.created"].includes(event.type)){
    const charge=event.data.object as Stripe.Charge|Stripe.Dispute;
    if(charge.livemode!==false||!intentId(charge.payment_intent))return invalid();
    const p=await runtime.stripe.intent(charge.payment_intent);
    if(p.metadata?.tip_test!=="1")return result(200,{received:true,ignored:true});
    if(p.id!==charge.payment_intent||p.livemode!==false||!validTipTestUuid(p.metadata.tip_test_receipt_id))return invalid();
    id=p.metadata.tip_test_receipt_id;expectedIntent=p.id;
  }else return result(200,{received:true,ignored:true});
  const r=await runtime.store.receipt(id);
  // A webhook may beat session persistence: retry instead of acknowledging fulfillment.
  if(!receiptMatches(r,cfg,id)||!validTipTestSession(r.stripe_session_id))return unavailable();
  if(expectedSession&&r.stripe_session_id!==expectedSession)return invalid();
  const session=await runtime.stripe.session(r.stripe_session_id);
  if(!sessionMatches(session,r)||(expectedIntent&&session.payment_intent!==expectedIntent))return invalid();
  const verified=await currentState(session,r,runtime);
  if(verified.state!=="pending"){
    await runtime.store.apply(r,event.id,verified.state,verified.intent);
  }else if(event.type==="checkout.session.expired"&&session.status==="expired"){
    await runtime.store.apply(r,event.id,"expired",null);
  }else if(event.type==="checkout.session.async_payment_failed"){
    // Signed failure plus current unpaid session, never downgrade a previously paid receipt.
    await runtime.store.apply(r,event.id,"failed",null);
  }
  return result(200,{received:true});
}

const reply=(res:VercelResponse,out:HttpResult)=>res.status(out.status).json(out.body);
const exactHost=(req:VercelRequest,cfg:Config)=>req.headers.host===new URL(cfg.origin).host;
export async function tipTestHttp(req:VercelRequest,res:VercelResponse,env:Env=process.env,factory:(cfg:Config)=>Runtime=buildTipTestRuntime){
  res.setHeader("Cache-Control","private, no-store");
  const cfg=tipTestConfig(env);
  if(!cfg||!exactHost(req,cfg)||req.headers.origin!==cfg.origin)return reply(res,unavailable());
  if(req.method!=="POST")return res.status(405).json({error:"Method not allowed"});
  if(isRateLimited("tip-test:"+getClientIp(req),12))return res.status(429).json({error:"Test request limit reached"});
  if(typeof req.headers["content-length"]==="string"&&Number(req.headers["content-length"])>2048)return reply(res,invalid());
  try{return reply(res,await handleTipTestAction(req.query.action,req.body,cfg,factory(cfg)));}
  catch(e){if((e as any)?.message==="TEST_LIMIT")return res.status(429).json({error:"Daily test checkout limit reached"});return reply(res,unavailable());}
}
export async function tipTestWebhook(req:VercelRequest,res:VercelResponse,env:Env=process.env,factory:(cfg:Config)=>Runtime=buildTipTestRuntime){
  res.setHeader("Cache-Control","private, no-store");
  const cfg=tipTestConfig(env);
  if(!cfg||!exactHost(req,cfg))return reply(res,unavailable());
  if(req.method!=="POST")return res.status(405).json({error:"Method not allowed"});
  const sig=req.headers["stripe-signature"];
  if(typeof sig!=="string"||!sig||sig.length>2048)return reply(res,invalid());
  let raw:Buffer;
  try{
    let size=0;const chunks:Buffer[]=[];
    for await(const chunk of req){const bytes=Buffer.isBuffer(chunk)?chunk:Buffer.from(chunk);size+=bytes.length;if(size>262144)return res.status(413).json({error:"Webhook body too large"});chunks.push(bytes);}
    raw=Buffer.concat(chunks);
  }catch{return reply(res,invalid());}
  let runtime:Runtime;
  try{runtime=factory(cfg);}catch{return reply(res,unavailable());}
  let event:Stripe.Event;
  try{event=runtime.stripe.signature(raw,sig);}catch{return res.status(400).json({error:"Invalid test webhook signature"});}
  try{return reply(res,await handleTipTestEvent(event,cfg,runtime));}
  catch{return reply(res,unavailable());}
}
