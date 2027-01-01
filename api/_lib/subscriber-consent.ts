import type { VercelRequest, VercelResponse } from "@vercel/node";
import { createClient } from "@supabase/supabase-js";
import { handleCors } from "./cors.js";
import { verifyAuth, unauthorized } from "./auth.js";
import { isRateLimited, getClientIp, tooManyRequests } from "./rate-limit.js";
import { parseSubscriberRequest, validSubscriberId } from "../../src/lib/subscriber-consent.js";

export default async function subscriberConsentHandler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "private, no-store");
  if (handleCors(req, res)) return;
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) return res.status(400).json({ error: "Invalid request" });
  const { action } = req.body;
  if (action !== "request" && action !== "withdraw") return res.status(400).json({ error: "Invalid action" });
  // Rate limiter uses an in-memory key, not persisted attribution/identity. It is a best-effort burst limit.
  if (isRateLimited("subscriber-consent:" + getClientIp(req), 12)) return tooManyRequests(res);
  try {
    const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) return res.status(503).json({ error: "Subscriber requests are unavailable." });
    const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    if (action === "request") {
      const input = parseSubscriberRequest(req.body);
      if (!input) return res.status(400).json({ error: "Enter a valid email and explicitly agree to the request." });
      const { data, error } = await db.rpc("creator_email_request_v1", {
        p_username: input.username, p_expected_creator: input.expectedCreatorId, p_email: input.email, p_name: input.name,
        p_channel: input.campaign?.channel ?? null, p_category: input.campaign?.category ?? null,
      });
      if (error) return res.status(503).json({ error: "Subscriber requests are unavailable." });
      if (data !== true) return res.status(404).json({ error: "Creator not available." });
      // Same response for existing, withdrawn, and new addresses: no address enumeration or public reactivation.
      return res.status(202).json({ success: true });
    }
    const auth = await verifyAuth(req);
    if (!auth) return unauthorized(res);
    if (req.body.expectedOwner !== auth.userId) return res.status(409).json({ error: "Account changed. Refresh and try again." });
    if (!validSubscriberId(req.body.id)) return res.status(400).json({ error: "Invalid subscriber." });
    const { data, error } = await db.rpc("withdraw_creator_email_request_v1", { p_creator: auth.userId, p_subscriber: req.body.id });
    if (error) return res.status(503).json({ error: "Unable to withdraw this request." });
    if (data !== true) return res.status(404).json({ error: "Subscriber not found." });
    return res.status(200).json({ success: true });
  } catch {
    // Do not log email addresses, bodies, tokens or database error messages.
    return res.status(503).json({ error: "Subscriber requests are unavailable." });
  }
}
