import type { VercelRequest, VercelResponse } from "@vercel/node";
import { createClient } from "@supabase/supabase-js";
import Stripe from "stripe";
import { randomUUID } from "node:crypto";
import { stripeCheckoutUrl, tipCurrency, validTipAmount } from "../../src/lib/tip-jar.js";
import { isValidUUID } from "./validate.js";
import { verifyAuth, unauthorized } from "./auth.js";

const tipEnv = () => {
  const key = process.env.STRIPE_SECRET_KEY;
  const dbUrl = process.env.SUPABASE_URL;
  const clientUrl = process.env.VITE_SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const dbKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const previewRef = process.env.TIP_JAR_STAGING_SUPABASE_REF;
  const webhookSecret = process.env.STRIPE_CONNECT_WEBHOOK_SECRET;
  if (!["preview", "development"].includes(process.env.VERCEL_ENV || "") || process.env.TIP_JAR_CHECKOUT_ENABLED !== "true" ||
    !key?.startsWith("sk_test_") || !webhookSecret?.startsWith("whsec_") || !dbUrl || !clientUrl || !dbKey || !previewRef ||
    !/^[a-z0-9]{20}$/.test(previewRef)) return null;
  const stagedUrl = `https://${previewRef}.supabase.co`;
  if ([dbUrl, clientUrl].some((url) => url.replace(/\/$/, "") !== stagedUrl)) return null;

  let origin: URL;
  try { origin = new URL(process.env.TIP_JAR_PREVIEW_URL || ""); } catch { return null; }
  if (origin.protocol !== "https:" || origin.pathname !== "/" || origin.search || origin.hash || origin.username ||
    origin.password || ["sharethelink.app", "www.sharethelink.app", "share-the-link.vercel.app", "www.sharethelink.com"].includes(origin.hostname)) return null;
  return { key, dbUrl, dbKey, origin: origin.origin };
};

type TipEnv = NonNullable<ReturnType<typeof tipEnv>>;
const connect = (config: TipEnv) => ({
  stripe: new Stripe(config.key),
  db: createClient(config.dbUrl, config.dbKey, { auth: { persistSession: false, autoRefreshToken: false } }),
});
const checked = <T,>(result: { data: T; error: unknown }): T => {
  if (result.error) throw result.error;
  return result.data;
};

export async function profileTip(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "private, no-store");
  const body = req.body || {};
  try {
    const config = tipEnv();
    if (!config) return res.status(503).json({ code: "TIP_CHECKOUT_OFF", error: "Tip payments are not available in this environment." });
    const username = body.username;
    let userId: string | undefined;
    if (body.action === "profile-tip-status" && (req.headers.authorization || username == null)) {
      const auth = await verifyAuth(req);
      if (!auth) return unauthorized(res);
      userId = auth.userId;
    }
    if (!userId && (typeof username !== "string" || !/^[a-z0-9][a-z0-9_-]{0,99}$/i.test(username))) {
      return res.status(400).json({ error: "Invalid profile." });
    }

    const { db, stripe } = connect(config);
    let creatorId = userId;
    if (!creatorId) {
      const profile = checked(await db.from("profiles").select("user_id").eq("username", username).maybeSingle());
      if (!profile) return res.status(404).json({ code: "TIP_UNAVAILABLE", error: "This tip jar is not available." });
      creatorId = profile.user_id;
    }
    const settings = checked(await db.from("tip_settings").select("is_enabled,currency").eq("user_id", creatorId).maybeSingle());
    if (!userId && (!settings?.is_enabled || !tipCurrency(settings.currency))) {
      return res.status(404).json({ code: "TIP_UNAVAILABLE", error: "This tip jar is not available." });
    }
    const accountId = checked(await db.from("connected_accounts").select("stripe_account_id").eq("user_id", creatorId).maybeSingle())?.stripe_account_id;
    const account = accountId && /^acct_[a-zA-Z0-9]+$/.test(accountId) ? await stripe.accounts.retrieve(accountId) : null;
    const ready = !!account && account.metadata?.user_id === creatorId && account.charges_enabled && account.payouts_enabled && account.capabilities?.card_payments === "active";
    if (body.action === "profile-tip-status") {
      return res.json({ ready, testMode: true, ...(userId ? { setupRequired: !ready } : {}) });
    }
    if (!ready || !account) return res.status(409).json({ code: "TIP_UNAVAILABLE", error: "This tip jar cannot accept payments right now." });
    if (!validTipAmount(body.amountMinor) || body.currency !== settings?.currency || !tipCurrency(settings.currency)) {
      return res.status(400).json({ code: "TIP_INVALID_AMOUNT", error: "Choose a valid amount and currency." });
    }
    if ((body.name != null && (typeof body.name !== "string" || body.name.length > 80)) ||
        (body.message != null && (typeof body.message !== "string" || body.message.length > 300))) {
      return res.status(400).json({ error: "The name or message is too long." });
    }
    const tipId = randomUUID();
    const currency = settings.currency.toLowerCase();
    const profileUrl = `${config.origin}/${encodeURIComponent(username)}`;
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      payment_method_types: ["card"],
      line_items: [{ price_data: { currency, unit_amount: body.amountMinor, product_data: { name: `Tip @${username}` } }, quantity: 1 }],
      metadata: { stl_profile_tip_id: tipId },
      payment_intent_data: { metadata: { stl_profile_tip_id: tipId } },
      success_url: profileUrl,
      cancel_url: profileUrl,
    }, { stripeAccount: account.id, idempotencyKey: `stl-profile-tip:${tipId}` });
    const url = !session.livemode ? stripeCheckoutUrl(session.url) : null;
    if (!url) throw new Error("Unexpected checkout response");
    try {
      checked(await db.from("tips").insert({
        id: tipId,
        creator_id: creatorId,
        amount_cents: body.amountMinor,
        currency: settings.currency,
        tipper_name: body.name?.trim() || null,
        message: body.message?.trim() || null,
        status: "pending",
        stripe_session_id: session.id,
        stripe_connected_account_id: account.id,
        is_test: true,
      }));
    } catch (error) {
      await stripe.checkout.sessions.expire(session.id, {}, { stripeAccount: account.id }).catch(() => {});
      throw error;
    }
    return res.json({ url });
  } catch {
    console.warn("Profile tip processing unavailable");
    return res.status(503).json({ code: "TIP_UNAVAILABLE", error: "Tip payments are temporarily unavailable. No payment was taken." });
  }
}

export async function profileTipWebhook(event: Stripe.Event) {
  if (!event.account || event.livemode || !["checkout.session.completed", "charge.refunded", "charge.dispute.created", "checkout.session.expired"].includes(event.type)) return;
  const config = tipEnv();
  if (!config) return;
  const { stripe, db } = connect(config);
  if (event.type === "checkout.session.expired") {
    const session = event.data.object;
    if (session.mode !== "payment" || !isValidUUID(session.metadata?.stl_profile_tip_id)) return;
    const removed = await db.from("tips").delete().eq("stripe_session_id", session.id).eq("stripe_connected_account_id", event.account).eq("is_test", true).eq("status", "pending");
    if (removed.error) throw removed.error;
    return true;
  }

  const obj = event.data.object as Stripe.Checkout.Session | Stripe.Charge | Stripe.Dispute;
  const paymentId = typeof obj.payment_intent === "string" ? obj.payment_intent : obj.payment_intent?.id;
  if (obj.object === "checkout.session" && (obj.mode !== "payment" || obj.payment_status !== "paid")) return;
  if (!paymentId) return;
  // Only events for our tip flow need reconciliation. A Dispute has no PaymentIntent metadata of its own.
  if (obj.object !== "dispute" && !isValidUUID(obj.metadata?.stl_profile_tip_id)) return;
  if (obj.object === "dispute") {
    const row = checked(await db.from("tips").select("id").eq("stripe_payment_id", paymentId).eq("stripe_connected_account_id", event.account).eq("is_test", true).maybeSingle());
    if (!row) return; // Checkout completion also checks for an existing dispute.
  }
  const payment = await stripe.paymentIntents.retrieve(paymentId, { expand: ["latest_charge"] }, { stripeAccount: event.account });
  const tipId = payment.metadata?.stl_profile_tip_id;
  if (!isValidUUID(tipId)) return;
  const tip = checked(await db.from("tips").select("id,amount_cents,currency,stripe_session_id,stripe_connected_account_id,stripe_payment_id,is_test").eq("id", tipId).maybeSingle());
  if (!tip || !tip.is_test || tip.stripe_connected_account_id !== event.account || !tip.stripe_session_id ||
    (obj.object === "checkout.session" && obj.id !== tip.stripe_session_id) ||
    (tip.stripe_payment_id && tip.stripe_payment_id !== payment.id) || payment.livemode ||
    payment.amount_received !== tip.amount_cents || payment.currency !== tip.currency?.toLowerCase() || payment.status !== "succeeded") return;

  const charge = payment.latest_charge;
  if (!charge || typeof charge === "string" || !charge.paid || !charge.captured) throw new Error("Unable to verify profile tip charge");
  const session = await stripe.checkout.sessions.retrieve(tip.stripe_session_id, {}, { stripeAccount: event.account });
  if (session.livemode || session.mode !== "payment" || session.status !== "complete" || session.payment_status !== "paid" ||
    session.payment_intent !== payment.id || session.amount_total !== tip.amount_cents || session.currency !== payment.currency) {
    // A refund event can arrive before Checkout updates its session state.
    throw new Error("Unable to verify profile tip session");
  }
  const reversed = obj.object === "dispute" || charge.disputed || charge.amount_refunded > 0;
  const q = db.from("tips").update({ status: reversed ? "adjusted" : "completed", stripe_payment_id: payment.id }).eq("id", tip.id);
  const result = await (reversed ? q.in("status", ["pending", "completed"]) : q.eq("status", "pending"));
  if (result.error) throw result.error;
  return true;
}
