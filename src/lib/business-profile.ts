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
