import type Stripe from "stripe";
import {getPlanById} from "../../src/lib/stripe-products.js";
import {identifyPaidTier} from "../../src/lib/plan-policy.js";
type Env=Record<string,string|undefined>;
export function subscriptionStripeKey(env:Env=process.env):string|undefined{
 const target=env.VERCEL_ENV;
 if(env.STL_LIVE_SUBSCRIPTIONS==="true"&&(!target||target==="production")&&env.STL_SUBSCRIPTION_STRIPE_KEY)return env.STL_SUBSCRIPTION_STRIPE_KEY;
 return env.STRIPE_SECRET_KEY;
}
export function billingMode(env:Env=process.env):"live"|"test"|null{
 const key=subscriptionStripeKey(env)||"",target=env.VERCEL_ENV;
 // Explicit deployment-scoped opt-in; missing Vercel system env is not a preview fallback.
 if(env.STL_LIVE_SUBSCRIPTIONS==="true"&&(!target||target==="production")&&/^(sk|rk)_live_/.test(key))return "live";
 if(env.STL_LIVE_SUBSCRIPTIONS!=="true"&&(target==="preview"||target==="development")&&env.SUBSCRIPTION_CHECKOUT_ENABLED==="true"&&/^(sk|rk)_test_/.test(key))return "test";
 return null;
}
export function verifiedMonthlyPrice(price:Stripe.Price,tier:"pro"|"business"){
 const config=getPlanById(tier)!;
 const product=typeof price.product==="string"?price.product:price.product.id;
 return price.id===config.stripePriceIds.monthly&&price.active&&price.livemode&&price.currency==="gbp"&&price.unit_amount===config.monthlyPrice*100&&price.recurring?.interval==="month"&&price.recurring?.interval_count===1&&product===config.stripeProductId;
}
export function subscriptionOwner(customer:Stripe.Customer|Stripe.DeletedCustomer,sub:Stripe.Subscription){
 if(!("metadata" in customer))return null;
 const id=customer.metadata.supabase_user_id;
 if(!id||! /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)||sub.metadata.supabase_user_id&&sub.metadata.supabase_user_id!==id)return null;
 return id;
}
export function verifiedSubscriptionTier(sub:Stripe.Subscription){
 if(sub.items.data.length!==1)return null;
 // Live platform subscriptions must match a known Stripe price, not metadata alone.
 return identifyPaidTier(sub.items.data[0]?.price.id||"",sub.livemode?null:sub.metadata.tier);
}
export function invoiceSubscription(invoice: any):string|null{
 const value=invoice?.parent?.subscription_details?.subscription??invoice?.subscription;
 return typeof value==="string"?value:typeof value?.id==="string"?value.id:null;
}
export function validCheckoutReturn(session:Stripe.Checkout.Session,userId:string,mode:"live"|"test"){
 return session.mode==="subscription"&&session.metadata?.supabase_user_id===userId&&session.livemode===(mode==="live");
}
export async function checkoutReadiness(retrieve:(id:string)=>Promise<Stripe.Price>,env:Env=process.env){
 if(billingMode(env)!=="live"||!env.STRIPE_WEBHOOK_SECRET){
  const stripeKey=subscriptionStripeKey(env)||"";
  if(env===process.env)console.warn("stl_billing_readiness",{
   liveOptIn:env.STL_LIVE_SUBSCRIPTIONS==="true",
   target:env.VERCEL_ENV==="production"?"production":env.VERCEL_ENV?"other":"unset",
   stripeKeyMode:/^(sk|rk)_live_/.test(stripeKey)?"live":/^(sk|rk)_test_/.test(stripeKey)?"test":stripeKey?"unrecognized":"unset",
   webhookConfigured:Boolean(env.STRIPE_WEBHOOK_SECRET),
  });
  return {ready:false,plans:{pro:false,business:false}};
 }
 const plans={pro:false,business:false};
 await Promise.all((["pro","business"] as const).map(async t=>{
  try{
   plans[t]=verifiedMonthlyPrice(await retrieve(getPlanById(t)!.stripePriceIds.monthly),t);
   if(!plans[t]&&env===process.env)console.warn("stl_billing_catalog_mismatch",{tier:t});
  }catch(error){
   const status=(error as {statusCode?:unknown}|null)?.statusCode;
   if(env===process.env)console.warn("stl_billing_catalog_unavailable",{tier:t,status:typeof status==="number"?status:null});
  }
 }));
 return {ready:plans.pro&&plans.business,plans};
}
