// Fixed labels only: never copy arbitrary UTM values, referrers or query strings into a subscriber record.
export const CONSENT_VERSION = "creator-email-request-v1";
export const CAMPAIGN_CHANNELS = ["instagram", "tiktok", "youtube", "linkedin", "facebook", "x", "newsletter", "qr"] as const;
export const CAMPAIGN_CATEGORIES = ["launch", "workshop", "event", "resources", "general"] as const;
export type CampaignChannel = typeof CAMPAIGN_CHANNELS[number];
export type CampaignCategory = typeof CAMPAIGN_CATEGORIES[number];
const validUsername = (s: unknown): s is string => typeof s === "string" && /^[a-zA-Z0-9_-]{1,80}$/.test(s);
export const validSubscriberId = (s: unknown): s is string => typeof s === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
export function campaignAttribution(channel: unknown, category: unknown, permitted: boolean) {
  const allowedChannel = CAMPAIGN_CHANNELS.find(x => x === channel);
  const allowedCategory = CAMPAIGN_CATEGORIES.find(x => x === category);
  return permitted && allowedChannel && allowedCategory ? { channel: allowedChannel, category: allowedCategory } : null;
}
export function parseSubscriberRequest(body: unknown) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const { username, expectedCreatorId, email, name, consent, version, attributionConsent, channel, category } = body as Record<string, unknown>;
  if (consent !== true || version !== CONSENT_VERSION || !validUsername(username) || !validSubscriberId(expectedCreatorId) || typeof email !== "string" || email.length > 254 ||
      (typeof name !== "undefined" && (typeof name !== "string" || name.length > 80))) return null;
  const address = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address) || /[\u0000-\u0020\u007f]/.test(address)) return null;
  return { username, expectedCreatorId, email: address, name: typeof name === "string" ? name.trim() || null : null,
    campaign: campaignAttribution(channel, category, attributionConsent === true) };
}
export interface SubscriberConsentRecord {
  id: string; email: string; name: string | null; source: string | null; subscribed_at: string | null;
  is_active: boolean | null; unsubscribed_at: string | null; consent_requested_at: string | null;
  consent_version: string | null; consent_creator_username: string | null;
  campaign_channel: string | null; campaign_category: string | null;
}
export function subscriberConsentState(row: SubscriberConsentRecord) {
  if (row.unsubscribed_at) return "Withdrawn";
  if (row.consent_requested_at && row.consent_version === CONSENT_VERSION) return "Request recorded (unverified)";
  return row.is_active === false ? "Legacy inactive (unknown consent)" : "Legacy (unknown consent)";
}
export function campaignLink(username: string, channel: CampaignChannel, category: CampaignCategory) {
  if (!validUsername(username) || !campaignAttribution(channel, category, true)) return null;
  const url = new URL("https://sharethelink.app/" + encodeURIComponent(username));
  url.searchParams.set("utm_source", channel); url.searchParams.set("stl_campaign", category);
  return url.href;
}
