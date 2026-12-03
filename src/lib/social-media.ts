export type SocialPlatform = "Instagram" | "TikTok" | "YouTube" | "X" | "Vimeo" | "Spotify" | "LinkedIn";
export type SocialMedia = {
  platform: SocialPlatform;
  key: string;
  url: string;
  embed: string;
  kind: "video" | "post" | "playlist" | "audio";
  title: string;
  cover?: string | null;
};
const ytId = /^[A-Za-z0-9_-]{11}$/;
const channelId = /^UC[A-Za-z0-9_-]{22}$/;
const playlistId = /^(PL|UU|OLAK5uy_)[A-Za-z0-9_-]{10,100}$/;
const xId = /^[1-9]\d{0,19}$/;

export function publicHttpsUrl(input: unknown): URL | null {
  if (typeof input !== "string" || input.length > 2048) return null;
  try {
    const url = new URL(input.trim());
    return url.protocol === "https:" && !url.username && !url.password && !url.port ? url : null;
  } catch {
    return null;
  }
}

export function parseSocialMedia(input: unknown, title = ""): SocialMedia | null {
  const u = publicHttpsUrl(input);
  if (!u) return null;
  const parts = u.pathname.split("/").filter(Boolean);
  const [first, second, third] = parts;
  const host = u.hostname;
  if (["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be"].includes(host)) {
    const id = host === "youtu.be" && parts.length === 1 ? first
      : first === "watch" && parts.length === 1 ? u.searchParams.get("v")
      : ["shorts", "live", "embed"].includes(first) && parts.length === 2 ? second : null;
    if (id && ytId.test(id)) return { platform: "YouTube", key: "yt:" + id, url: "https://www.youtube.com/watch?v=" + id, embed: "https://www.youtube.com/embed/" + id, kind: "video", title: title || "YouTube video" };
    const list = first === "channel" && parts.length === 2 && channelId.test(second || "")
      ? "UU" + second.slice(2)
      : ["playlist", "watch", "embed"].includes(first) && parts.length === 1 ? u.searchParams.get("list") : null;
    if (list && playlistId.test(list)) return { platform: "YouTube", key: "yt-list:" + list, url: "https://www.youtube.com/playlist?list=" + list, embed: "https://www.youtube.com/embed?listType=playlist&list=" + list, kind: "playlist", title: title || "YouTube uploads / playlist" };
  }
  if (["instagram.com", "www.instagram.com"].includes(host) && ["p", "reel", "tv"].includes(first) && parts.length === 2 && /^[A-Za-z0-9_-]{5,32}$/.test(second || "")) {
    const url = "https://www.instagram.com/" + first + "/" + second + "/";
    return { platform: "Instagram", key: "ig:" + second, url, embed: url + "embed/", kind: "post", title: title || "Instagram post" };
  }
  if (["tiktok.com", "www.tiktok.com", "m.tiktok.com"].includes(host) && parts.length === 3 && /^@[A-Za-z0-9._]{1,30}$/.test(first || "") && ["video", "photo"].includes(second) && /^\d{10,25}$/.test(third || "")) {
    return { platform: "TikTok", key: "tt:" + third, url: "https://www.tiktok.com/" + parts.join("/"), embed: "https://www.tiktok.com/player/v1/" + third, kind: second === "photo" ? "post" : "video", title: title || "TikTok post" };
  }
  if (["x.com", "www.x.com", "twitter.com", "www.twitter.com", "mobile.twitter.com"].includes(host)) {
    const id = first === "i" && second === "web" && third === "status" && parts.length === 4 ? parts[3] :
      parts.length === 3 && /^[A-Za-z0-9_]{1,15}$/.test(first || "") && second === "status" ? third : null;
    if (id && xId.test(id)) return { platform: "X", key: "x:" + id, url: "https://x.com/i/web/status/" + id, embed: "/embeds/x-post.html?id=" + id, kind: "post", title: title || "X post" };
  }
  if (["linkedin.com", "www.linkedin.com"].includes(host)) {
    const direct = u.pathname.match(/^\/(?:embed\/)?feed\/update\/urn(?::|%3a)li(?::|%3a)(ugcPost|share|activity)(?::|%3a)([1-9]\d{14,21})\/?$/i);
    const post = u.pathname.match(/^\/posts\/([A-Za-z0-9_-]+?)-(?:(ugcPost|share|activity)-)?([1-9]\d{14,21})-[A-Za-z0-9_-]{2,12}\/?$/);
    if (direct || post) {
      const type = direct?.[1] ?? post?.[2] ?? "share";
      const id = direct?.[2] ?? post?.[3];
      const urn = "urn:li:" + (type.toLowerCase() === "ugcpost" ? "ugcPost" : type.toLowerCase()) + ":" + id;
      return { platform: "LinkedIn", key: "li:" + id,
        url: post ? "https://www.linkedin.com" + u.pathname : "https://www.linkedin.com/feed/update/" + urn + "/",
        embed: "https://www.linkedin.com/embed/feed/update/" + urn, kind: "post", title: title || "LinkedIn post" };
    }
  }
  if (["vimeo.com", "www.vimeo.com", "player.vimeo.com"].includes(host)) {
    const id = host === "player.vimeo.com" && first === "video" && parts.length === 2 ? second
      : host !== "player.vimeo.com" && parts.length === 1 ? first : null;
    if (id && /^\d{5,15}$/.test(id)) return { platform: "Vimeo", key: "vi:" + id, url: "https://vimeo.com/" + id, embed: "https://player.vimeo.com/video/" + id, kind: "video", title: title || "Vimeo video" };
  }
  if (host === "open.spotify.com" && parts.length === 2 && ["track", "episode", "playlist", "album", "show"].includes(first) && /^[A-Za-z0-9]{22}$/.test(second || "")) {
    const path = parts.join("/");
    return { platform: "Spotify", key: "sp:" + path, url: "https://open.spotify.com/" + path, embed: "https://open.spotify.com/embed/" + path, kind: first === "playlist" ? "playlist" : "audio", title: title || "Spotify " + first };
  }
  return null;
}

export function parseProfileMusic(input: unknown) {
  const media = parseSocialMedia(input);
  return media?.platform === "YouTube" || media?.platform === "Spotify" ? media : null;
}

type MediaLink = {
  title?: string;
  url: string;
  is_active?: boolean | null;
  schedule_start?: string | null;
  schedule_end?: string | null;
  thumbnail_url?: string | null;
};

export function collectSocialMedia(links: MediaLink[], now = Date.now()) {
  const media = new Map<string, SocialMedia>();
  for (const link of links) {
    if (link.is_active === false || (link.schedule_start && !(Date.parse(link.schedule_start) <= now)) ||
      (link.schedule_end && !(Date.parse(link.schedule_end) >= now))) continue;
    const item = parseSocialMedia(link.url, link.title);
    if (item && !media.has(item.key)) media.set(item.key, { ...item, cover: publicHttpsUrl(link.thumbnail_url)?.href });
    if (media.size >= 12) break;
  }
  return [...media.values()];
}
