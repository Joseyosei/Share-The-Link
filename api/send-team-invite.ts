import type { VercelRequest, VercelResponse } from "@vercel/node";
import { createClient } from "@supabase/supabase-js";
import { unauthorized, verifyAuth } from "./_lib/auth.js";
import { isTeamInviteId, teamInvitePath } from "../src/lib/team-invite.js";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return res.status(405).json({ code: "METHOD_NOT_ALLOWED" });

  const owner = await verifyAuth(req);
  if (!owner) return unauthorized(res);

  const inviteId = req.body?.inviteId;
  if (!isTeamInviteId(inviteId)) return res.status(400).json({ code: "INVALID_INVITE" });

  const key = process.env.RESEND_API_KEY?.trim();
  const sender = process.env.TEAM_INVITE_SENDER_EMAIL?.trim() || process.env.SENDER_EMAIL?.trim();
  const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key || !sender || !supabaseUrl || !serviceKey) {
    return res.status(503).json({ code: "EMAIL_UNAVAILABLE" });
  }

  try {
    // Never accept a recipient, sender name or destination from the request body.
    const preview = process.env.VERCEL_ENV === "preview";
    const configuredUrl = preview
      ? process.env.TEAM_INVITE_APP_URL || (process.env.VERCEL_BRANCH_URL && `https://${process.env.VERCEL_BRANCH_URL}`) || (process.env.VERCEL_URL && `https://${process.env.VERCEL_URL}`)
      : process.env.TEAM_INVITE_APP_URL || process.env.VITE_APP_URL || "https://sharethelink.app";
    const appUrl = configuredUrl ? new URL(configuredUrl) : null;
    if (!appUrl || appUrl.protocol !== "https:" || appUrl.username || appUrl.password) {
      return res.status(503).json({ code: "EMAIL_UNAVAILABLE" });
    }

    const db = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await db.rpc("reserve_creator_team_invite_email", {
      p_invite_id: inviteId,
      p_owner_id: owner.userId,
    });
    if (error) {
      console.error("[SEND-TEAM-INVITE] Reservation failed:", error.code);
      return res.status(503).json({ code: "EMAIL_UNAVAILABLE" });
    }
    const recipient = data?.[0]?.member_email;
    if (!recipient) return res.status(409).json({ code: "INVITE_NOT_SENDABLE" });

    const inviteUrl = new URL(teamInvitePath(inviteId), appUrl).toString();
    const emailResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        from: `Share The Link <${sender}>`,
        to: [recipient],
        subject: "Your Share The Link team invitation",
        text: `You’ve been invited to a creator’s team on Share The Link. To accept, sign in with the email address this invitation was sent to: ${inviteUrl}\n\nThis invitation is valid for 30 days from creation. Accepting records your membership; it does not enable shared dashboard access yet. If you weren’t expecting this invitation, you can ignore it.`,
      }),
      signal: AbortSignal.timeout(12_000),
    });
    const result = await emailResponse.json().catch(() => null);
    if (!emailResponse.ok || typeof result?.id !== "string" || !result.id) {
      console.warn("[SEND-TEAM-INVITE] Email provider did not confirm queueing:", emailResponse.status);
      return res.status(502).json({ code: "EMAIL_NOT_CONFIRMED" });
    }

    const { error: statusError } = await db.from("creator_team_members")
      .update({ email_queued_at: new Date().toISOString() })
      .eq("id", inviteId).eq("owner_id", owner.userId);
    if (statusError) console.warn("[SEND-TEAM-INVITE] Could not save delivery status:", statusError.code);
    return res.status(200).json({ emailQueued: true });
  } catch (err) {
    console.warn("[SEND-TEAM-INVITE] Could not confirm email queue:", err instanceof Error ? err.name : "Unknown error");
    return res.status(502).json({ code: "EMAIL_NOT_CONFIRMED" });
  }
}
