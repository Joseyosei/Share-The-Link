import type { VercelRequest, VercelResponse } from "@vercel/node";

/**
 * No invitation delivery until tenant-bound invitation acceptance and role
 * permissions are implemented. The old handler could email a caller-supplied
 * recipient without binding the request to a verified membership.
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  return res.status(503).json({ success: false, emailSent: false, error: "Team invitations are temporarily unavailable." });
}
