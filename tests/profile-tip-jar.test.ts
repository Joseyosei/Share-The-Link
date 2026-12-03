import { Readable } from "node:stream";
import type StripeType from "stripe";
import { beforeEach, expect, it, vi } from "vitest";
import { parseSuggestedTips, parseTipAmount } from "../src/lib/tip-jar";

const f = vi.hoisted(() => ({
  creator: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  account: "acct_fixture",
  connectSecret: "whsec_profile_tip_test",
  sessionId: "cs_test_fixture",
  paymentId: "pi_fixture",
  enabled: true,
  ready: true,
  owner: true,
  checkout: null as any,
  checkoutConfig: null as any,
  payment: null as any,
  row: null as any,
  updateCount: 0,
}));
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    from(table: string) {
      const filter: [string, string][] = [];
      let patch: any;
      let remove = false;
      let allowed: string[] | null = null;
      const matchingRow = () => f.row && filter.every(([key, value]) => f.row[key] === value) && (!allowed || allowed.includes(f.row.status)) ? f.row : null;
      return {
        select() { return this; },
        eq(key: string, value: string) { filter.push([key, value]); return this; },
        in(_key: string, values: string[]) { allowed = values; return this; },
        update(value: any) { patch = value; return this; },
        delete() { remove = true; return this; },
        async maybeSingle() {
          if (table === "profiles") return { data: { user_id: f.creator }, error: null };
          if (table === "tip_settings") return { data: { is_enabled: f.enabled, currency: "GBP" }, error: null };
          if (table === "connected_accounts") return { data: { stripe_account_id: f.account }, error: null };
          return { data: matchingRow(), error: null };
        },
        async insert(row: any) { expect(table).toBe("tips"); f.row = row; return { error: null }; },
        then(resolve: (data: unknown) => void) {
          if (matchingRow()) {
            if (remove) f.row = null;
            else if (patch) { Object.assign(f.row, patch); f.updateCount++; }
          }
          resolve({ error: null });
        },
      };
    },
  }),
}));
vi.mock("stripe", async (original) => {
  const { default: Real } = await original<typeof import("stripe")>();
  const sdk = new Real("sk_test_fixture");
  return {
    default: class {
      constructor() {
        return {
          webhooks: sdk.webhooks,
          accounts: { retrieve: async () => ({
            id: f.account, metadata: { user_id: f.owner ? f.creator : "other-account" },
            charges_enabled: f.ready, payouts_enabled: f.ready, capabilities: { card_payments: "active" },
          }) },
          checkout: { sessions: {
            create: async (data: StripeType.Checkout.SessionCreateParams, config: object) => {
              f.checkoutConfig = config;
              f.checkout = { ...data, id: f.sessionId, livemode: false, url: "https://checkout.stripe.com/c/pay/cs_test_fixture" };
              return f.checkout;
            },
            retrieve: async () => f.checkout,
          } },
          paymentIntents: { retrieve: async () => f.payment },
        };
      }
    },
  };
});
vi.mock("../api/_lib/rate-limit.js", () => ({ isRateLimited: () => false, getClientIp: () => "local", tooManyRequests: () => {} }));
vi.mock("../api/_lib/digital-commerce.js", () => ({ commerceWebhook: async () => {} }));
vi.mock("../api/_lib/auth.js", () => ({ verifyAuth: async (req: any) => req.headers.authorization === "Bearer fixture" ? { userId: f.creator } : null, unauthorized: (res: any) => res.status(401).json({}) }));
vi.mock("../api/_lib/founder-events.js", () => ({ recordFounderEvent: async () => {} }));
import Stripe from "stripe";
import handler from "../api/create-connected-account";
vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_fixture");
vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_subscription_fixture");
const { default: webhook } = await import("../api/webhooks/stripe");

function response() {
  return { code: 200, data: null as any, setHeader() {}, status(code: number) { this.code = code; return this; }, json(data: unknown) { this.data = data; return this; } };
}
async function post(body: Record<string, unknown>, auth?: string) {
  const res = response();
  await handler({ method: "POST", body, headers: { authorization: auth, origin: "https://not-the-checkout-origin.example" } } as any, res as any);
  return res;
}
async function deliver(type: string, object: object, signed = true, livemode = false) {
  const payload = JSON.stringify({ type, account: f.account, livemode, data: { object } });
  const signature = new Stripe("sk_test_fixture").webhooks.generateTestHeaderString({ payload, secret: signed ? f.connectSecret : "whsec_incorrect" });
  const req = Object.assign(Readable.from([Buffer.from(payload)]), { method: "POST", headers: { "stripe-signature": signature } });
  const res = response();
  await webhook(req as any, res as any);
  return res;
}
const tipBody = { action: "profile-tip-checkout", username: "fixture", amountMinor: 325, currency: "GBP", name: "Test Supporter", message: "Nice work!" };

beforeEach(() => {
  f.checkout = f.checkoutConfig = f.payment = f.row = null;
  f.enabled = f.ready = f.owner = true;
  f.updateCount = 0;
  vi.stubEnv("VERCEL_ENV", "preview");
  vi.stubEnv("TIP_JAR_CHECKOUT_ENABLED", "true");
  vi.stubEnv("TIP_JAR_PREVIEW_URL", "https://preview.example");
  vi.stubEnv("TIP_JAR_STAGING_SUPABASE_REF", "abcdefghijklmnopqrst");
  vi.stubEnv("SUPABASE_URL", "https://abcdefghijklmnopqrst.supabase.co");
  vi.stubEnv("VITE_SUPABASE_URL", "https://abcdefghijklmnopqrst.supabase.co");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "fixture");
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_fixture");
  vi.stubEnv("STRIPE_CONNECT_WEBHOOK_SECRET", f.connectSecret);
});

it("parses exact minor units rather than rounding or silently truncating", () => {
  expect(parseTipAmount("3.25")).toBe(325);
  expect(parseTipAmount("1.1")).toBe(110);
  for (const invalid of ["0.99", "1.001", "1e2", "1000.01", "oops"]) expect(parseTipAmount(invalid)).toBeNull();
  expect(parseSuggestedTips("3, 5, 3")).toEqual([3, 5]);
  expect(parseSuggestedTips("3abc, 7")).toBeNull();
});

it("rejects production, live credentials and mismatched staging DB before contacting Stripe", async () => {
  vi.stubEnv("VERCEL_ENV", "production");
  expect((await post(tipBody)).data.code).toBe("TIP_CHECKOUT_OFF");
  vi.stubEnv("VERCEL_ENV", "preview");
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_live_fixture");
  expect((await post(tipBody)).data.code).toBe("TIP_CHECKOUT_OFF");
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_fixture");
  vi.stubEnv("SUPABASE_URL", "https://bbbbbbbbbbbbbbbbbbbb.supabase.co");
  expect((await post(tipBody)).data.code).toBe("TIP_CHECKOUT_OFF");
  vi.stubEnv("SUPABASE_URL", "https://abcdefghijklmnopqrst.supabase.co");
  vi.stubEnv("VITE_SUPABASE_URL", "https://bbbbbbbbbbbbbbbbbbbb.supabase.co");
  expect((await post(tipBody)).data.code).toBe("TIP_CHECKOUT_OFF");
  expect(f.checkout).toBeNull();
});

it("rejects disabled or unverified creator checkout and does not trust browser currency or account", async () => {
  f.enabled = false;
  expect((await post(tipBody)).code).toBe(404);
  f.enabled = true;
  f.owner = false;
  expect((await post(tipBody)).code).toBe(409);
  expect((await post({ action: "profile-tip-status" }, "Bearer fixture")).data).toEqual({ ready: false, testMode: true, setupRequired: true });
  expect((await post({ action: "profile-tip-status" }, "Bearer invalid")).code).toBe(401);
  f.owner = true;
  expect((await post({ ...tipBody, currency: "USD" })).code).toBe(400);
  expect((await post({ ...tipBody, amountMinor: 100.3 })).code).toBe(400);
  expect(f.checkout).toBeNull();
});

it("opens Stripe test checkout and waits for a verified paid, correctly scoped event before reporting a tip", async () => {
  const status = await post({ action: "profile-tip-status", username: "fixture" });
  expect(status.data).toEqual({ ready: true, testMode: true });
  const checkout = await post({ ...tipBody, accountId: "acct_untrusted" });
  expect(checkout.data).toEqual({ url: "https://checkout.stripe.com/c/pay/cs_test_fixture" });
  expect(f.checkoutConfig.stripeAccount).toBe(f.account);
  expect(f.checkout).toMatchObject({
    success_url: "https://preview.example/fixture",
    cancel_url: "https://preview.example/fixture",
    line_items: [{ price_data: { currency: "gbp", unit_amount: 325 }, quantity: 1 }],
  });
  expect(JSON.stringify(f.checkout)).not.toContain(tipBody.message);
  expect(f.row).toMatchObject({ creator_id: f.creator, status: "pending", amount_cents: 325, currency: "GBP", message: tipBody.message, is_test: true });
  Object.assign(f.checkout, { object: "checkout.session", status: "complete", payment_status: "unpaid", payment_intent: f.paymentId, amount_total: 325, currency: "gbp" });
  expect((await deliver("checkout.session.completed", f.checkout)).code).toBe(200);
  expect(f.row.status).toBe("pending");
  f.checkout.payment_status = "paid";
  f.payment = { id: f.paymentId, status: "succeeded", livemode: false, currency: "gbp", amount_received: 325,
    metadata: f.checkout.metadata, latest_charge: { paid: true, captured: true, disputed: false, amount_refunded: 0 } };
  expect((await deliver("checkout.session.completed", f.checkout, false)).code).toBe(400);
  expect((await deliver("checkout.session.completed", f.checkout, true, true)).code).toBe(200);
  expect(f.row.status).toBe("pending");
  expect((await deliver("checkout.session.completed", f.checkout)).code).toBe(200);
  expect(f.row.status).toBe("completed");
  expect((await deliver("checkout.session.completed", f.checkout)).code).toBe(200);
  expect(f.updateCount).toBe(1);
  f.payment.latest_charge.amount_refunded = 25;
  expect((await deliver("charge.refunded", { object: "charge", payment_intent: f.paymentId, metadata: f.checkout.metadata })).code).toBe(200);
  expect(f.row.status).toBe("adjusted");
  expect((await deliver("checkout.session.completed", f.checkout)).code).toBe(200);
  expect(f.updateCount).toBe(2);
});

it("cleans up expired unpaid checkout without ever marking it paid", async () => {
  expect((await post(tipBody)).code).toBe(200);
  expect((await deliver("checkout.session.expired", f.checkout)).code).toBe(200);
  expect(f.row).toBeNull();
});
