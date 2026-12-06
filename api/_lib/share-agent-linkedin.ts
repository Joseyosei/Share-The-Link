import {createCipheriv, createDecipheriv, createHash, randomBytes} from "node:crypto";

export const digest = (value: string) => createHash("sha256").update(value).digest("hex");
export const validMember = (value: unknown): value is string => typeof value === "string" && /^[a-zA-Z0-9_-]{1,100}$/.test(value);

export function sealToken(key: Buffer, userId: string, memberId: string, token: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from(userId+":"+memberId));
  const data = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), data].map(b => b.toString("base64url")).join(".");
}

export function openToken(key: Buffer, userId: string, memberId: string, saved: string) {
  const [iv, tag, data] = saved.split(".").map(s => Buffer.from(s, "base64url"));
  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAAD(Buffer.from(userId+":"+memberId));
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
}

export async function sendLinkedIn(member: string, token: string, text: string, url: string, fetcher = fetch) {
  try {
    const r = await fetcher("https://api.linkedin.com/v2/ugcPosts", {
      method: "POST", redirect: "error", signal: AbortSignal.timeout(12000),
      headers: {"Authorization": "Bearer "+token, "Content-Type": "application/json", "X-Restli-Protocol-Version": "2.0.0"},
      body: JSON.stringify({author: "urn:li:person:"+member, lifecycleState: "PUBLISHED",
        specificContent: {"com.linkedin.ugc.ShareContent": {shareCommentary: {text}, shareMediaCategory: "ARTICLE",
          media: [{status: "READY", originalUrl: url}]}}, visibility: {"com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC"}}),
    });
    const id = r.headers.get("x-restli-id");
    if (r.status === 201 && id && /^urn:li:(?:share|ugcPost|activity):\d+$/.test(id)) return {status: "published", id} as const;
    if ([400,401,403,404].includes(r.status)) return {status: "rejected", id: null} as const;
  } catch { /* Sending may have succeeded; never retry automatically. */ }
  return {status: "unknown", id: null} as const;
}
