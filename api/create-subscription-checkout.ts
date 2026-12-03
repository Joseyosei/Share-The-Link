import { billingMode,verifiedMonthlyPrice,checkoutReadiness,subscriptionStripeKey } from "./_lib/subscription-safety.js";
import { recordFounderEvent } from "./_lib/founder-events.js";
import { hasAdminDashboardGrant, resolvePlan } from "./_lib/entitlements.js";
import type { VercelRequest, VercelResponse } from "@vercel/node";
import Stripe from "stripe";
import { handleCors } from "./_lib/cors.js";
import { verifyAuth, unauthorized } from "./_lib/auth.js";
import { isRateLimited, getClientIp, tooManyRequests } from "./_lib/rate-limit.js";
import { isOneOf, badRequest } from "./_lib/validate.js";
import { PRICING_PLANS } from "../src/lib/stripe-products.js";

const stripe = new Stripe(subscriptionStripeKey()!, {
  apiVersion: "2025-04-30.basil" as any,
});


export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (handleCors(req, res)) return;
  res.setHeader("Cache-Control","no-store");
  if(req.method==="GET"&&req.query?.action==="readiness"){
    if(isRateLimited("billing-readiness:"+getClientIp(req),5))return tooManyRequests(res);
    const status=await checkoutReadiness(id=>stripe.prices.retrieve(id));
    return res.status(status.ready?200:503).json(status);
  }
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  if (isRateLimited(getClientIp(req), 10)) return tooManyRequests(res);

  const auth = await verifyAuth(req);
  if (!auth) return unauthorized(res);

  try {
    const mode=billingMode(),live=mode==="live";
    if(!mode||(live&&!process.env.STRIPE_WEBHOOK_SECRET))return res.status(503).json({error:"Subscription checkout is not enabled in this environment."});
    const { tier, interval = "monthly" } = req.body || {};
    if (!isOneOf(tier, ["pro", "business"])) return badRequest(res, "Invalid tier");

    if(live&&interval!=="monthly")return res.status(400).json({error:"Annual billing is not yet available. Choose monthly billing."});
    if (interval !== "monthly" && interval !== "yearly") return badRequest(res, "Invalid billing interval");
    const email = auth.email;
    if (!email) return badRequest(res, "Account email required");
    const userId = auth.userId;
    if (await hasAdminDashboardGrant(userId)) return res.status(409).json({error:"This account already has complimentary Pro and Business access."});

    const tierConfig = PRICING_PLANS.find(plan => plan.id === tier);
    if (!tierConfig || tierConfig.monthlyPrice <= 0) return badRequest(res, "Invalid paid plan");
    const configuredOrigin=new URL(live?"https://sharethelink.app":process.env.APP_URL || "https://sharethelink.app");
    if(configuredOrigin.protocol!=="https:"||configuredOrigin.username||configuredOrigin.password||configuredOrigin.pathname!=="/"||configuredOrigin.search||configuredOrigin.hash)throw Error("Invalid app origin");
    const origin=configuredOrigin.origin;
    const amount = (interval === "yearly" ? tierConfig.yearlyPrice : tierConfig.monthlyPrice) * 100;

    // Live checkout uses the existing Stripe catalogue; never silently charge a mismatched price.
    let lineItem:Stripe.Checkout.SessionCreateParams.LineItem={price_data:{currency:tierConfig.currency.toLowerCase(),product_data:{name:"Share The Link "+tierConfig.name,metadata:{tier}},unit_amount:amount,recurring:{interval:interval==="yearly"?"year":"month"}},quantity:1};
    if(live){
      const price=await stripe.prices.retrieve(tierConfig.stripePriceIds.monthly);
      if(!verifiedMonthlyPrice(price,tier as "pro"|"business"))return res.status(503).json({error:"Subscription price needs verification. No payment was taken."});
      lineItem={price:price.id,quantity:1};
    }
    const current=await resolvePlan(userId,email);
    if(current.subscription)return res.status(409).json({error:"Manage your existing plan in billing settings."});
    const customerId=current.customerId||(await stripe.customers.create({email,metadata:{supabase_user_id:userId}},{idempotencyKey:"stl-subscription-customer:"+userId})).id;
    const subscriptions = await stripe.subscriptions.list({ customer: customerId, status: "all", limit: 100 });
    if (subscriptions.data.some(s => ["active", "trialing", "past_due", "unpaid", "incomplete", "paused"].includes(s.status))) {
      return res.status(409).json({ error: "You already have a subscription. Manage it in your account billing settings." });
    }
    const open=await stripe.checkout.sessions.list({customer:customerId,status:"open",limit:100});
    const pending=open.data.find(s=>s.mode==="subscription");
    if(pending){if(pending.metadata?.supabase_user_id===userId&&pending.metadata?.tier===tier&&pending.metadata?.interval===interval&&pending.url&&pending.livemode===live)return res.json({url:pending.url});return res.status(409).json({error:"An open subscription checkout already exists. Complete it or wait for it to expire before choosing another plan."});}
    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      mode: "subscription",
      line_items: [lineItem],
      subscription_data: { metadata: { supabase_user_id: userId || "", tier } },
      success_url: `${origin}/subscription/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/pricing?subscription=cancelled`,
      metadata: { supabase_user_id: userId || "", tier, interval },
    },{idempotencyKey:"stl-subscribe:"+userId+":"+Math.floor(Date.now()/600000)});
    try{await recordFounderEvent(userId,"checkout_started",session.id);}catch(err){console.error("Checkout tracking unavailable");}
    return res.status(200).json({ url: session.url });
  } catch (error: any) {
    console.error("Checkout error",error?.code||"unknown");
    return res.status(500).json({ error: "Unable to start checkout. Please try again." });
  }
}
