import type { VercelRequest, VercelResponse } from "@vercel/node";
import { createHash } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { isRateLimited, tooManyRequests } from "./rate-limit.js";
import { isTrafficOrigin, parseTrafficEvent } from "../../src/lib/founder-website-traffic.js";

export function websiteTrafficEnabled(env: NodeJS.ProcessEnv = process.env) {
  return env.VERCEL_ENV === "production" && env.FOUNDER_WEBSITE_ANALYTICS_ENABLED === "true";
}
export const hashTrafficId = (value: string) => createHash("sha256").update(value).digest("hex");

// Public, best-effort telemetry; no auth token, user ID, IP, referrer or fingerprint.
// Rate limits are in-memory per instance. The database enforces idempotency.
export default async function websiteTrafficHandler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  if (!websiteTrafficEnabled()) return res.status(503).json({ available: false });
  if (!isTrafficOrigin(req.headers.origin) ||
      (req.headers["sec-fetch-site"] && req.headers["sec-fetch-site"] !== "same-origin")) {
    return res.status(403).json({ error: "Forbidden" });
  }
  const type = req.headers["content-type"];
  if (typeof type !== "string" || !/^application\/json(?:;|$)/i.test(type)) return res.status(415).json({ error: "JSON required" });
  if (typeof req.headers["content-length"] !== "undefined" &&
      (!/^\d{1,4}$/.test(String(req.headers["content-length"])) || Number(req.headers["content-length"]) > 1024)) {
    return res.status(413).json({ error: "Payload too large" });
  }
  const event = parseTrafficEvent(req.body);
  if (!event) return res.status(400).json({ error: "Invalid traffic event" });
  if (isRateLimited("website-traffic:global", 1000) || isRateLimited("website-traffic:browser:" + hashTrafficId(event.visitorId), 30)) return tooManyRequests(res);
  try {
    const db = createClient(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "", process.env.SUPABASE_SERVICE_ROLE_KEY || "", {auth:{persistSession:false,autoRefreshToken:false}});
    const {error} = await db.rpc("record_founder_website_visit", {
      p_visitor_hash: hashTrafficId(event.visitorId),
      p_event_hash: hashTrafficId(event.eventId),
      p_page: event.page === "/pricing" ? "pricing" : event.page === "/signup" ? "signup" : "other",
      p_source: event.source,
    });
    if (error) return res.status(503).json({ available: false });
    return res.status(200).json({ accepted: true });
  } catch { return res.status(503).json({ available: false }); }
}
