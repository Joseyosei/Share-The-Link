export const SHARE_CHANNELS = {
  linkedin: "LinkedIn", x: "X", facebook: "Facebook", whatsapp: "WhatsApp",
  instagram: "Instagram", tiktok: "TikTok", youtube: "YouTube", discord: "Discord",
} as const;
export type ShareChannel = keyof typeof SHARE_CHANNELS;
export type SavedShareLink = {id: string; title: string; url: string};
export const shareChannels = Object.keys(SHARE_CHANNELS) as ShareChannel[];

export function shareUrl(value: string) {
  if (!/^https?:\/\//i.test(value) || value.length > 2000 || /[\s\u0000-\u001f]/.test(value)) throw Error("Choose a valid HTTP or HTTPS link.");
  const url = new URL(value);
  if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) throw Error("Choose a valid HTTP or HTTPS link.");
  return value;
}

export function readSharePrompt(prompt: string, links: SavedShareLink[], selectedId: string, selected: ShareChannel[]) {
  const explicit = Array.from(new Set(prompt.match(/https?:\/\/[^\s<>]+/gi) || []));
  const words = prompt.replace(/https?:\/\/[^\s<>]+/gi, " ").toLowerCase();
  const names = "(?:linkedin|x|twitter|facebook|whatsapp|instagram|tiktok|youtube|discord)";
  const list = `${names}(?:(?:\\s*,\\s*(?:and\\s+)?|\\s+(?:and|or|&)\\s+)${names})*`;
  const target = Array.from(words.matchAll(new RegExp(`(?:^\\s*|\\b(?:on|to|via)\\s+)(${list})(?![\\p{L}\\p{N}])`, "gu")))
    .map(m=>m[1]).join(" ");
  const requested = shareChannels.filter(c => new RegExp(`\\b${c==="x"?"(?:x|twitter)":c}\\b`).test(target));
  const channels = selected.length ? selected : requested;
  const selectedLink = links.find(l => l.id === selectedId);
  const matching = links.filter(l => {
    const title = l.title.trim().toLowerCase();
    return title && new RegExp("(?:^|[^\\p{L}\\p{N}])" + title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?=$|[^\\p{L}\\p{N}])", "u").test(words);
  });
  if (!selectedLink && (explicit.length > 1 || (!explicit.length && matching.length > 1))) throw Error("More than one link matches. Choose the exact link to share.");
  const link = selectedLink || (explicit.length === 1 ? {title: "Link", url: explicit[0]} : matching[0]);
  if (!link) throw Error("Choose a saved link, mention its exact title, or paste one URL into the prompt.");
  const url = shareUrl(link.url);
  if (!channels.length) throw Error("Name the platforms in your prompt or select them below.");
  const needsTimingReview = /\b(schedule|tomorrow|later|every|next|tonight|noon|midnight|in\s+(?:an?\s+|\d+\s+)(?:minute|hour|day|week)s?|monday|tuesday|wednesday|thursday|friday|saturday|sunday|at\s+\d|\d\s*(?:am|pm))\b/i.test(words);
  return {url, title: link.title.trim().slice(0, 200) || "Link", channels, needsTimingReview};
}

export function starterCopy(channel: ShareChannel, title: string, prompt: string) {
  const cleanTitle = title.replace(/https?:\/\/\S+/gi, "").trim() || "this link";
  const personal = /\b(casual|friendly|warm)\b/i.test(prompt);
  const updates = {
    linkedin: personal ? `Thought you might find this useful: ${cleanTitle}.` : `Sharing ${cleanTitle}. Explore it at the link below.`,
    x: `Take a look: ${cleanTitle}`,
    facebook: `Take a look at ${cleanTitle}.`,
    whatsapp: `Hi! Here's the link to ${cleanTitle}.`,
    instagram: `Discover ${cleanTitle}. Add the link to your bio or an eligible Story link sticker before posting.`,
    tiktok: `Discover ${cleanTitle}. Add this to a video and use your profile link where available.`,
    youtube: `Explore ${cleanTitle} using the link below.`,
    discord: `Sharing ${cleanTitle} with the group.`,
  };
  return updates[channel];
}

export function postText(copy: string, url: string) {
  return [copy.trim(), shareUrl(url)].filter(Boolean).join("\n\n");
}

export function manualComposer(channel: ShareChannel, url: string, copy: string) {
  const link = encodeURIComponent(shareUrl(url));
  const text = encodeURIComponent(copy.trim());
  switch (channel) {
    case "linkedin": return `https://www.linkedin.com/sharing/share-offsite/?url=${link}`;
    case "facebook": return `https://www.facebook.com/sharer/sharer.php?u=${link}`;
    case "x": return `https://twitter.com/intent/tweet?text=${text}&url=${link}`;
    case "whatsapp": return `https://wa.me/?text=${encodeURIComponent(postText(copy, url))}`;
    default: return null;
  }
}
