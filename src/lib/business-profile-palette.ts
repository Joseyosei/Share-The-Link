import { businessDestination, type BusinessProfileLink } from "./business-profile";

export const BUSINESS_COLOR_CONTROLS = [
  { field: "background_color", label: "Page colour", fallback: "#101823" },
  { field: "button_color", label: "Badge colour", fallback: "#111316" },
  { field: "title_color", label: "Accent colour", fallback: "#aebfd6" },
] as const;

export type BusinessColorField = typeof BUSINESS_COLOR_CONTROLS[number]["field"];
export type BusinessColorDraft = Partial<Record<BusinessColorField, string | null>>;
export const BUSINESS_IMAGE_ONLY = "image-only";
export const isImageWallpaper = (type?: string | null) => type === "image" || type === BUSINESS_IMAGE_ONLY;
type AppearanceSource = BusinessColorDraft & { background_image?: string | null; background_type?: string | null };

export function businessHex(value?: string | null) {
  if (!value) return undefined;
  const hex = value.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(hex)) return hex;
  if (/^#[0-9a-f]{3}$/.test(hex)) return "#" + [...hex.slice(1)].map(char => char.repeat(2)).join("");
  return undefined;
}

export function businessPageIsDark(color?: string | null) {
  const hex = businessHex(color) || BUSINESS_COLOR_CONTROLS[0].fallback;
  const linear = [1, 3, 5].map(i => {
    const channel = parseInt(hex.slice(i, i + 2), 16) / 255;
    return channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4;
  });
  const luminance = .2126 * linear[0] + .7152 * linear[1] + .0722 * linear[2];
  return luminance < .179;
}

export function businessAppearance(source: AppearanceSource = {}) {
  const backgroundImage = businessDestination(source.background_image)?.href;
  return {
    pageColor: businessHex(source.background_color),
    badgeColor: businessHex(source.button_color),
    accentColor: businessHex(source.title_color),
    backgroundImage,
    imageOnly: source.background_type === BUSINESS_IMAGE_ONLY && !!backgroundImage,
  };
}

export function businessPublicEmail(value: unknown) {
  if (typeof value !== "string" || /[\x00-\x20\x7f]/.test(value.trim())) return undefined;
  const address = value.trim();
  if (address.length > 254 || !/^[a-z0-9._+-]+@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,63}$/i.test(address)) return undefined;
  const local = address.split("@")[0];
  if (local.length > 64 || local.startsWith(".") || local.endsWith(".") || local.includes("..")) return undefined;
  return address;
}

const socialKeys = ["linkedin", "instagram", "youtube", "tiktok", "twitter", "github", "website"] as const;
type BusinessSocialKey = typeof socialKeys[number];

function knownSocialProfile(url: URL): BusinessSocialKey | undefined {
  const host = url.hostname.replace(/^www\./, "");
  const p = url.pathname.replace(/\/$/, "");
  if (host === "linkedin.com" && /^\/(in|company)\/[^/]+$/.test(p)) return "linkedin";
  if (host === "instagram.com" && /^\/[a-z0-9._]+$/i.test(p) && !/^\/(?:reels?|accounts|stories|explore|p|tv)$/i.test(p)) return "instagram";
  if (host === "youtube.com" && /^\/(?:@[\w.-]+|(?:channel|c|user)\/[^/]+)$/.test(p)) return "youtube";
  if (host === "tiktok.com" && /^\/@[\w.]+$/.test(p)) return "tiktok";
  if ((host === "x.com" || host === "twitter.com") && /^\/[a-z0-9_]{1,15}$/i.test(p) && !/^\/(home|explore|settings|search|messages|i)$/i.test(p)) return "twitter";
  if (host === "github.com" && /^\/[a-z0-9-]+$/i.test(p)) return "github";
  return undefined;
}

export function businessProfileSocials(
  configured: Partial<Record<BusinessSocialKey, unknown>> | null | undefined,
  links: readonly BusinessProfileLink[],
  now = Date.now(),
) {
  const result: Partial<Record<BusinessSocialKey, string>> = {};
  for (const key of socialKeys) {
    const value = configured?.[key];
    if (typeof value === "string" && value.trim()) result[key] = value.trim();
  }
  for (const link of links) {
    if (link.is_active === false
      || (link.schedule_start && Date.parse(link.schedule_start) > now)
      || (link.schedule_end && Date.parse(link.schedule_end) < now)) continue;
    const url = businessDestination(link.url);
    if (!url) continue;
    const key = knownSocialProfile(url);
    if (key && !result[key]) result[key] = url.href;
  }
  return result;
}
