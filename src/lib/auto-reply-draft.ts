export type AutoReplyPlatform = "instagram" | "whatsapp" | "tiktok";
export type AutoReplyMatch = "exact" | "contains" | "starts_with";
export interface AutoReplyDraftInput {
  platform: AutoReplyPlatform;
  keyword: string;
  reply: string;
  includeLink: boolean;
  linkUrl: string;
  matchType: AutoReplyMatch;
}

/** Drafts do not activate any provider automation. */
export function buildAutoReplyDraft(ownerId: string, input: AutoReplyDraftInput) {
  const keyword = input.keyword.trim().toLowerCase();
  const reply = input.reply.trim();
  if (!ownerId || !["instagram", "whatsapp", "tiktok"].includes(input.platform) ||
    !["exact", "contains", "starts_with"].includes(input.matchType) ||
    !keyword || keyword.length > 120 || !reply || reply.length > 2000)
    throw Error("Enter a valid keyword and reply (maximum 120 and 2,000 characters).");
  let link: string | null = null;
  if (input.includeLink) {
    try {
      const u = new URL(input.linkUrl.trim());
      if (u.protocol !== "https:" || u.username || u.password || u.href.length > 2048) throw Error();
      link = u.href;
    } catch { throw Error("Enter a valid HTTPS link."); }
  }
  return { user_id: ownerId, platform: input.platform, trigger_keyword: keyword, reply_message: reply,
    include_link: input.includeLink, link_url: link, is_active: false, match_type: input.matchType };
}

export function requireSavedDraft(result: { data: unknown; error: unknown }) {
  if (result.error || !result.data || typeof (result.data as {id?: unknown}).id !== "string")
    throw Error("The draft could not be saved or changed. Please try again.");
  return (result.data as {id: string}).id;
}
