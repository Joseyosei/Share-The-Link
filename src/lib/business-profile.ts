export const BUSINESS_PROFILE_LAYOUT = "business";

export interface BusinessProfileLink {
  id: string;
  title: string;
  url: string;
  link_group?: string | null;
  is_featured?: boolean | null;
  thumbnail_url?: string | null;
  is_active?: boolean | null;
  schedule_start?: string | null;
  schedule_end?: string | null;
}

export function businessDestination(value?: string | null): URL | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return (url.protocol === "https:" || url.protocol === "http:") && !url.username && !url.password ? url : null;
  } catch {
    return null;
  }
}

// Avatar images are not link destinations. The settings uploader historically
// stores raster files as data URLs. Accept only bounded base64 raster images.
const MAX_INLINE_AVATAR_BYTES = 10 * 1024 * 1024;
export function businessAvatarSource(value?: string | null): string | null {
  if (typeof value !== "string" || !value) return null;
  if (!/^data:/i.test(value)) return businessDestination(value)?.href || null;
  // A bounded check before scanning the base64 payload.
  if (value.length > Math.ceil(MAX_INLINE_AVATAR_BYTES / 3) * 4 + 64) return null;
  const prefix = /^data:image\/(jpeg|png|gif|webp);base64,/i.exec(value);
  if (!prefix) return null;
  const body = value.slice(prefix[0].length);
  if (!body || body.length % 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(body)) return null;
  const padding = body.endsWith("==") ? 2 : body.endsWith("=") ? 1 : 0;
  if (body.length * 3 / 4 - padding > MAX_INLINE_AVATAR_BYTES) return null;
  // Check only the first few decoded bytes, not the full photograph. Browser
  // image decoding still handles corrupted/truncated files via onError.
  try {
    const header = atob(body.slice(0, 16));
    const kind = prefix[1].toLowerCase();
    const signatures: Record<string, boolean> = {
      jpeg: header.startsWith("\xff\xd8\xff"),
      png: header.startsWith("\x89PNG\r\n\x1a\n"),
      gif: header.startsWith("GIF87a") || header.startsWith("GIF89a"),
      webp: header.startsWith("RIFF") && header.slice(8, 12) === "WEBP",
    };
    return signatures[kind] ? value : null;
  } catch {
    return null;
  }
}

export function organizeBusinessLinks(
  links: readonly BusinessProfileLink[],
  featuredIds: readonly string[] = [],
  now = Date.now(),
) {
  const featuredSet = new Set(featuredIds);
  const featured: Array<BusinessProfileLink & { destination: URL }> = [];
  const groups = new Map<string, typeof featured>();
  for (const link of links) {
    if (link.is_active === false) continue;
    if (link.schedule_start && Date.parse(link.schedule_start) > now) continue;
    if (link.schedule_end && Date.parse(link.schedule_end) < now) continue;
    const destination = businessDestination(link.url);
    if (!destination) continue;
    const group = link.link_group?.trim();
    const entry = { ...link, destination };
    if (link.is_featured || featuredSet.has(link.id) || group?.toLowerCase() === "featured in") {
      featured.push(entry);
    } else {
      const label = group || "Links";
      const items = groups.get(label) || [];
      items.push(entry);
      groups.set(label, items);
    }
  }
  return { featured, groups };
}

const SOCIAL_BASES = {
  instagram: ["Instagram", "https://www.instagram.com/"],
  tiktok: ["TikTok", "https://www.tiktok.com/"],
  youtube: ["YouTube", "https://www.youtube.com/"],
  linkedin: ["LinkedIn", "https://www.linkedin.com/in/"],
  twitter: ["X", "https://x.com/"],
  github: ["GitHub", "https://github.com/"],
  website: ["Website", "https://"],
} as const;

export function businessSocials(socials: Partial<Record<keyof typeof SOCIAL_BASES, string>> = {}) {
  return Object.entries(SOCIAL_BASES).flatMap(([key, [label, prefix]]) => {
    const value = socials[key as keyof typeof SOCIAL_BASES];
    if (typeof value !== "string" || !value.trim()) return [];
    const input = value.trim();
    const url = businessDestination(input) ?? (
      /^[a-z0-9@_./%-]+$/i.test(input) && !input.startsWith("/")
        ? businessDestination(prefix + input.replace(/^@(?=\w)/, key === "youtube" || key === "tiktok" ? "@" : ""))
        : null
    );
    return url ? [{ label, href: url.href }] : [];
  });
}
