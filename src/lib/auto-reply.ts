export const AUTO_REPLY_PLATFORMS = ["instagram", "whatsapp", "tiktok"] as const;
export const AUTO_REPLY_MATCH_TYPES = ["contains", "exact", "starts_with"] as const;
export type AutoReplyPlatform = typeof AUTO_REPLY_PLATFORMS[number];
export type AutoReplyMatch = typeof AUTO_REPLY_MATCH_TYPES[number];

export const AUTO_REPLY_LIMITS = { keyword: 100, message: 1000, url: 2048, example: 2000 } as const;

export type AutoReplyDraft = {
  platform: AutoReplyPlatform;
  trigger_keyword: string;
  reply_message: string;
  include_link: boolean;
  link_url: string | null;
  match_type: AutoReplyMatch;
};

export type AutoReplyRule = AutoReplyDraft & { id: string; created_at: string };

const normalize = (value: string) => value.trim().normalize("NFKC").toLowerCase();

export function validateAutoReplyDraft(input: AutoReplyDraft): { draft: AutoReplyDraft } | { error: string } {
  const keyword = normalize(input.trigger_keyword);
  const reply = input.reply_message.trim();
  if (!AUTO_REPLY_PLATFORMS.includes(input.platform) || !AUTO_REPLY_MATCH_TYPES.includes(input.match_type)) {
    return { error: "Choose a platform and a keyword match type." };
  }
  if (!keyword || keyword.length > AUTO_REPLY_LIMITS.keyword) return { error: "Enter a keyword up to 100 characters." };
  if (!reply || reply.length > AUTO_REPLY_LIMITS.message) return { error: "Enter a reply up to 1,000 characters." };
  const link = input.include_link ? input.link_url?.trim() || "" : null;
  if (link !== null) {
    try {
      const url = new URL(link);
      if (
        !["https:", "http:"].includes(url.protocol) || !/^https?:\/\//i.test(link) ||
        url.username || url.password || /[\s\\]/u.test(link) || link.length > AUTO_REPLY_LIMITS.url
      ) throw new Error();
    } catch {
      return { error: "Enter a full HTTP or HTTPS link without a username or password." };
    }
  }
  return { draft: { platform: input.platform, match_type: input.match_type, include_link: input.include_link,
    trigger_keyword: keyword, reply_message: reply, link_url: link } };
}

export function previewAutoReply(input: AutoReplyDraft, example: string): string | null {
  const result = validateAutoReplyDraft(input);
  if ("error" in result || !example.trim() || example.length > AUTO_REPLY_LIMITS.example) return null;
  const rule = result.draft;
  const text = normalize(example);
  const keyword = rule.trigger_keyword;
  const match = rule.match_type === "exact"
    ? text === keyword
    : rule.match_type === "starts_with"
      ? text.startsWith(keyword)
      : text.includes(keyword);
  return match ? [rule.reply_message, rule.link_url].filter(Boolean).join("\n") : null;
}
