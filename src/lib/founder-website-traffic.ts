// First-party public website traffic, independent from creator-profile analytics.
export const TRAFFIC_CONSENT_KEY = "stl-website-analytics-consent-v1";
export const TRAFFIC_ID_KEY = "stl-website-analytics-browser-v1";
export const TRAFFIC_CONSENT_EVENT = "stl-website-analytics-consent";
export const TRAFFIC_MAX_AGE_MS = 90 * 24 * 60 * 60 * 1000;
export const TRAFFIC_ORIGINS = ["https://sharethelink.app", "https://www.sharethelink.app"] as const;
export const TRAFFIC_PAGES = ["/", "/features", "/pricing", "/templates", "/signup", "/login",
  "/about", "/blog", "/careers", "/contact", "/privacy", "/terms", "/security", "/integrations",
  "/changelog", "/docs", "/media"] as const;
export const TRAFFIC_SOURCES = ["search", "social", "email", "qr", "partner", "direct_or_other"] as const;
export type TrafficSource = typeof TRAFFIC_SOURCES[number];
export type TrafficPage = typeof TRAFFIC_PAGES[number];
export type TrafficConsent = "accepted" | "rejected" | null;

type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;
// If browser storage refuses to save a rejection, stop collection in this tab
// immediately anyway; the UI reports that the durable preference is unavailable.
const rejectedInMemory = new WeakSet<StorageLike>();
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const isRandomId = (value: unknown): value is string => typeof value === "string" && uuid.test(value);
export const isTrafficOrigin = (origin: unknown) => typeof origin === "string" && TRAFFIC_ORIGINS.some(x => x === origin);
export const isTrafficPage = (path: unknown): path is TrafficPage => typeof path === "string" && TRAFFIC_PAGES.some(x => x === path);
export const isTrafficSource = (source: unknown): source is TrafficSource => typeof source === "string" && TRAFFIC_SOURCES.some(x => x === source);
export const trafficClientEnabled = (flag: unknown, origin: unknown) => flag === "true" && isTrafficOrigin(origin);

// Reset page dedupe on *every* navigation (including private or rejected routes).
// A consent toggle on the same already-counted page is not a new view.
export function trafficNavigation(lastSentPath: string | null, currentPath: string, consent: TrafficConsent) {
  const sentPath = lastSentPath === currentPath ? lastSentPath : null;
  return { sentPath, shouldRecord: consent === "accepted" && isTrafficPage(currentPath) && sentPath === null };
}

export function readTrafficConsent(storage: StorageLike): TrafficConsent {
  if (rejectedInMemory.has(storage)) return "rejected";
  try {
    const value = storage.getItem(TRAFFIC_CONSENT_KEY);
    return value === "accepted" || value === "rejected" ? value : null;
  } catch { return null; }
}

export function writeTrafficConsent(storage: StorageLike, consent: Exclude<TrafficConsent, null>): boolean {
  if (consent === "rejected") rejectedInMemory.add(storage);
  try {
    if (consent === "rejected") {
      storage.removeItem(TRAFFIC_CONSENT_KEY);
      storage.removeItem(TRAFFIC_ID_KEY);
    }
    storage.setItem(TRAFFIC_CONSENT_KEY, consent);
    rejectedInMemory.delete(storage);
    return true;
  } catch { return false; }
}

// An explicit, random, first-party browser ID. No fingerprint, user account, or IP.
export function getTrafficBrowserId(storage: StorageLike, now: number, randomId: () => string): string | null {
  if (readTrafficConsent(storage) !== "accepted") return null;
  try {
    const stored = JSON.parse(storage.getItem(TRAFFIC_ID_KEY) || "null");
    if (isRandomId(stored?.id) && Number.isFinite(stored?.createdAt) &&
        stored.createdAt <= now && now - stored.createdAt < TRAFFIC_MAX_AGE_MS) return stored.id;
    const id = randomId();
    if (!isRandomId(id)) return null;
    storage.setItem(TRAFFIC_ID_KEY, JSON.stringify({ id, createdAt: now }));
    return id;
  } catch {
    // Malformed stored values are replaced only after renewed explicit consent.
    try {
      storage.removeItem(TRAFFIC_ID_KEY);
      const id = randomId();
      if (!isRandomId(id)) return null;
      storage.setItem(TRAFFIC_ID_KEY, JSON.stringify({ id, createdAt: now }));
      return id;
    } catch { return null; }
  }
}

// Only a *fixed, coarse category* may leave the browser. Never send UTM values,
// campaign names, the full referrer, query strings or other free-form text.
export function coarseTrafficSource(search: string, referrer: string): TrafficSource {
  const medium = new URLSearchParams(search).get("utm_medium")?.toLowerCase();
  if (medium === "email" || medium === "newsletter") return "email";
  if (medium === "qr" || medium === "qr_code") return "qr";
  if (medium === "partner" || medium === "affiliate") return "partner";
  if (medium === "social" || medium === "social_media") return "social";
  if (medium === "search" || medium === "organic" || medium === "cpc") return "search";
  try {
    const host = new URL(referrer).hostname.toLowerCase();
    const matches = (domain: string) => host === domain || host.endsWith("." + domain);
    if (["google.com", "google.co.uk", "bing.com", "duckduckgo.com", "search.yahoo.com"].some(matches)) return "search";
    if (["instagram.com", "facebook.com", "tiktok.com", "linkedin.com", "youtube.com", "x.com", "twitter.com", "t.co", "threads.net", "threads.com"].some(matches)) return "social";
  } catch { /* absent or malformed referrer */ }
  return "direct_or_other";
}

export interface TrafficEvent { visitorId: string; eventId: string; page: TrafficPage; source: TrafficSource }
export function parseTrafficEvent(body: unknown): TrafficEvent | null {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const record = body as Record<string, unknown>;
  const keys = Object.keys(record);
  if (keys.length !== 4 || !["visitorId", "eventId", "page", "source"].every(key => keys.includes(key))) return null;
  if (!isRandomId(record.visitorId) || !isRandomId(record.eventId) || !isTrafficPage(record.page) || !isTrafficSource(record.source)) return null;
  return { visitorId: record.visitorId.toLowerCase(), eventId: record.eventId.toLowerCase(), page: record.page, source: record.source };
}

export interface WebsiteTrafficSnapshot {
  uniqueBrowsers: number;
  pageViews: number;
  pricingBrowsers: number;
  signupBrowsers: number;
  trackingSince: string | null;
  dailyCapReached: boolean;
  sourceViews: Record<TrafficSource, number>;
}
export function parseTrafficSnapshot(input: unknown): WebsiteTrafficSnapshot | null {
  if (!input || typeof input !== "object") return null;
  const s = input as WebsiteTrafficSnapshot;
  const counts = [s.uniqueBrowsers, s.pageViews, s.pricingBrowsers, s.signupBrowsers];
  if (counts.some(x => !Number.isSafeInteger(x) || x < 0) || s.uniqueBrowsers > s.pageViews ||
      s.pricingBrowsers > s.uniqueBrowsers || s.signupBrowsers > s.uniqueBrowsers) return null;
  if (s.trackingSince === null || typeof s.trackingSince !== "string" || !Number.isFinite(Date.parse(s.trackingSince))) return null;
  if (typeof s.dailyCapReached !== "boolean" || !s.sourceViews || !TRAFFIC_SOURCES.every(source => Number.isSafeInteger(s.sourceViews[source]) && s.sourceViews[source] >= 0)) return null;
  if (TRAFFIC_SOURCES.reduce((total,source)=>total+s.sourceViews[source],0) !== s.pageViews) return null;
  return s;
}
