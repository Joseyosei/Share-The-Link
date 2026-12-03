import {describe,it,expect} from "vitest";
import {parseSocialMedia,collectSocialMedia,parseProfileMusic} from "../src/lib/social-media";
import {readWebsiteResponse} from "../src/lib/website-response";
import {readFileSync} from "node:fs";
const read=(p:string)=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
describe("social media and runtime recovery",()=>{
 it("generates canonical embeds for supported URLs",()=>{
 expect(parseSocialMedia("https://youtu.be/dQw4w9WgXcQ")?.embed).toBe("https://www.youtube.com/embed/dQw4w9WgXcQ");
 expect(parseSocialMedia("https://www.youtube.com/channel/UCabcdefghijklmnopqrstuv")?.embed).toContain("list=UUabcdefghijklmnopqrstuv");
 expect(parseSocialMedia("https://www.instagram.com/reel/ABC123xyz/?igsh=abc")?.embed).toBe("https://www.instagram.com/reel/ABC123xyz/embed/");
 expect(parseSocialMedia("https://www.tiktok.com/@creator/video/1234567890123456789")?.embed).toBe("https://www.tiktok.com/player/v1/1234567890123456789");
 });
 it("rejects attacker hosts, credentials and unsafe protocols",()=>{
 for(const url of ["https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ","https://evil.example@youtube.com/watch?v=dQw4w9WgXcQ","javascript:alert(1)","https://instagram.com/creator","https://vm.tiktok.com/abc","https://www.youtube.com:8443/watch?v=dQw4w9WgXcQ"])expect(parseSocialMedia(url)).toBeNull();
 });
 it("deduplicates and excludes inactive and future scheduled content",()=>{
 const url="https://youtu.be/dQw4w9WgXcQ";
 expect(collectSocialMedia([{url},{url:"https://www.youtube.com/watch?v=dQw4w9WgXcQ"},{url:"https://www.instagram.com/p/ABC123xyz/",is_active:false},{url:"https://www.instagram.com/p/XYZ123abc/",schedule_start:"2030-01-01"}],Date.parse("2026-11-26"))).toHaveLength(1);
 });
 it("handles non-JSON server errors without exposing parse failures",async()=>{
 await expect(readWebsiteResponse(new Response("A server error",{status:500}))).rejects.toThrow("temporarily unavailable");
 await expect(readWebsiteResponse(new Response(JSON.stringify({error:"Migration needed"}),{status:503}))).rejects.toThrow("Migration needed");
 expect(await readWebsiteResponse(new Response(JSON.stringify({revision:1})))).toEqual({revision:1});
 });
 it("preserves Node ESM import suffix and restricts embeds to expected hosts",()=>{
 expect(read("src/lib/stripe-products.ts")).toContain('from "./plan-policy.js"');
 const c=read("vercel.json");expect(c).toContain("https://www.instagram.com https://www.tiktok.com");
 expect(read("src/pages/Profile.tsx")).toContain("links={visibleLinks} heading=\"Featured content\"");
 expect(read("src/components/website/WebsiteRenderer.tsx")).toContain("SocialMediaGallery links={source.links}");
 });
});

describe("public profile gallery",()=>{
 it("canonicalizes X posts and supports Vimeo and Spotify without arbitrary embeds",()=>{
  const tweet = parseSocialMedia("https://twitter.com/creator/status/1234567890123456789?s=20");
  expect(tweet).toMatchObject({platform:"X",url:"https://x.com/i/web/status/1234567890123456789",embed:"/embeds/x-post.html?id=1234567890123456789"});
  expect(parseSocialMedia(tweet?.url)?.key).toBe(tweet?.key);
  expect(parseSocialMedia("https://vimeo.com/76979871")?.embed).toBe("https://player.vimeo.com/video/76979871");
  expect(parseSocialMedia("https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT")?.embed).toContain("/embed/track/");
  for(const url of ["https://x.com/creator", "https://x.com/foo/status/123/other", "https://x.com.example.test/a/status/123", "https://vimeo.com/76979871/unlisted-secret", "https://open.spotify.com/invalid/4cOdK2wGLETKBW3PvgPWqT"]) expect(parseSocialMedia(url)).toBeNull();
 });
 it("includes an optional HTTPS cover and skips expired or malformed scheduling",()=>{
  const current=Date.parse("2026-12-03T12:00:00Z");
  const media=collectSocialMedia([
   {url:"https://youtu.be/dQw4w9WgXcQ",thumbnail_url:"https://example.test/cover.png"},
   {url:"https://www.instagram.com/p/ABC123xyz/",schedule_end:"2026-12-02"},
   {url:"https://www.tiktok.com/@creator/video/1234567890123456789",schedule_start:"malformed"},
   {url:"https://vimeo.com/76979871",thumbnail_url:"http://example.test/cover.png"},
  ],current);
  expect(media.map(i=>i.platform)).toEqual(["YouTube","Vimeo"]);
  expect(media[0].cover).toBe("https://example.test/cover.png");
  expect(media[1].cover).toBeUndefined();
 });
 it("scopes X scripts and framing to the isolated widget route",()=>{
  const c=JSON.parse(read("vercel.json"));
  const main=c.headers[0].headers.find((h:{key:string})=>h.key==="Content-Security-Policy").value;
  expect(main).not.toContain("platform.twitter.com");
  expect(main).toContain("https://player.vimeo.com");
  expect(c.headers[0].headers).toContainEqual({key:"X-Frame-Options",value:"DENY"});
  expect(c.headers[1].source).toBe("/embeds/x-post.html");
  expect(c.headers[1].headers[1].value).toContain("frame-ancestors 'self'; sandbox allow-scripts");
  expect(c.headers[1].headers[1].value).not.toContain("allow-same-origin");
  expect(new RegExp(`^${c.rewrites.at(-1).source}$`).test("/embeds/x-post.html")).toBe(false);
 });
});

describe("LinkedIn posts and profile music", () => {
 it("normalizes LinkedIn post links and explicit embed URNs", () => {
  expect(parseSocialMedia("https://www.linkedin.com/posts/creator_hackathon-ugcPost-7520356324459597824-R14p/?utm_source=share")?.embed)
    .toBe("https://www.linkedin.com/embed/feed/update/urn:li:ugcPost:7520356324459597824");
  expect(parseSocialMedia("https://www.linkedin.com/posts/creator_certification-7512911184996696064-HVlL/")?.embed)
    .toBe("https://www.linkedin.com/embed/feed/update/urn:li:share:7512911184996696064");
  expect(parseSocialMedia("https://www.linkedin.com/feed/update/urn%3Ali%3Aactivity%3A7520356324459597824/")?.key)
    .toBe("li:7520356324459597824");
  for (const url of ["https://lnkd.in/p/example", "https://linkedin.com.evil.test/feed/update/urn:li:share:7512911184996696064", "https://www.linkedin.com/in/creator"]) {
    expect(parseSocialMedia(url)).toBeNull();
  }
 });
 it("supports YouTube videos and playlists through a visible player without scripting the provider", () => {
  expect(parseProfileMusic("https://youtu.be/cI4ryatVkKw?si=abc")?.embed).toBe("https://www.youtube.com/embed/cI4ryatVkKw");
  expect(parseProfileMusic("https://youtube.com/playlist?foo=bar&list=PL1234567890ABCD")?.kind).toBe("playlist");
  expect(parseProfileMusic("https://vimeo.com/76979871")).toBeNull();
  const player=read("src/components/profile/ProfileMusicPlayer.tsx");
  expect(player).not.toContain("iframe_api");
  expect(player).toContain("min-h-[200px]");
  expect(player).toContain("referrerPolicy");
 });
});
