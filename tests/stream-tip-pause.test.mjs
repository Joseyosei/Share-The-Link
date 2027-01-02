import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = p => readFileSync(new URL("../" + p, import.meta.url), "utf8");
test("stream money routes fail closed without Stripe requests or direct client accounting", () => {
  const api = read("api/check-subscription.ts");
  const tip = api.slice(api.indexOf('if (action === "create-tip")'), api.indexOf("// Access is separate"));
  assert.match(tip, /status\(503\)/);
  assert.doesNotMatch(tip, /paymentIntents|checkout\.sessions|STRIPE_SECRET_KEY/);
  const component = read("src/components/streaming/StreamingComponents.tsx");
  assert.doesNotMatch(component, /PaymentElement|confirmPayment|increment_stream_tips|create-tip/);
  assert.match(component, /Stream tips are temporarily unavailable/);
  const hook = read("src/hooks/useStreaming.ts");
  assert.doesNotMatch(hook, /from\("stream_tips"\)\.insert|Tip sent!|creatorAmount/);
  const edge = read("supabase/functions/stream-tip/index.ts");
  assert.match(edge, /status: 503/);
  assert.doesNotMatch(edge, /Stripe|checkout\.sessions/);
});
test("proposal protects client writes without rewriting existing values", () => {
  const sql = read("scripts/pause-unverified-stream-tips.sql");
  assert.match(sql, /REVOKE EXECUTE ON FUNCTION public.increment_stream_tips\(uuid,numeric\) FROM PUBLIC, anon, authenticated/);
  assert.match(sql, /AS RESTRICTIVE FOR INSERT TO anon, authenticated WITH CHECK \(false\)/);
  assert.match(sql, /UPDATE OF total_tips/);
  assert.doesNotMatch(sql, /UPDATE public\.streams SET|DELETE FROM|TRUNCATE/);
});
