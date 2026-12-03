import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { marketingPages, renderMarketingHtml, renderMarketingSitemap, standaloneMarketingPages } from "../build/marketing-html";
import vercel from "../vercel.json";

const origin = "https://sharethelink.app";
const template = readFileSync(new URL("../index.html", import.meta.url), "utf-8");

describe("public search and social metadata", () => {
  it("generates one correct canonical and matching metadata for every sitemap URL", () => {
    const sitemap = renderMarketingSitemap();
    const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
    expect(urls).not.toContain(origin + "/login");
    expect(sitemap).not.toContain("<lastmod>");
    expect(urls.length).toBe(Object.keys(marketingPages).length - 1 + Object.keys(standaloneMarketingPages).length);
    const titles = new Set();
    const descriptions = new Set();
    for (const url of urls) {
      const path = new URL(url).pathname;
      const standalone = standaloneMarketingPages[path as keyof typeof standaloneMarketingPages];
      const html = standalone ? readFileSync(new URL(`../${standalone}`, import.meta.url), "utf-8") :
        renderMarketingHtml(template, path, marketingPages[path]);
      const canonicals = [...html.matchAll(/<link rel="canonical" href="([^"]+)"/g)].map((m) => m[1]);
      expect(canonicals).toEqual([url]);
      expect(html).toContain(`property="og:url" content="${url}"`);
      titles.add(html.match(/<title>(.*?)<\/title>/)?.[1]);
      descriptions.add(html.match(/name="description" content="([^"]+)"/)?.[1]);
      expect(html).not.toMatch(/noindex|\$23|90\/10|zero transaction fees|unlimited team members/i);
      expect(html).toContain(standalone ? '<form id="qr-form"' : '<div id="root"></div>');
    }
    expect(titles.size).toBe(urls.length);
    expect(descriptions.size).toBe(urls.length);
  });

  it("keeps a login page without indexing it or assigning the home canonical to other routes", () => {
    const login = renderMarketingHtml(template, "/login", marketingPages["/login"]);
    expect(login).toContain('name="robots" content="noindex, follow"');
    expect(login).not.toContain('rel="canonical"');
    expect(template).not.toContain('rel="canonical"');
    expect(template).not.toContain("noindex");
  });

  it("routes the exact marketing URLs for any user agent without changing the API or SPA fallback", () => {
    const [api, pages, qr, fallback] = vercel.rewrites;
    expect(api).toEqual({ source: "/api/(.*)", destination: "/api/$1" });
    expect(pages.destination).toBe("/marketing-:page.html");
    const names = pages.source.match(/^\/:page\((.+)\)$/)?.[1].split("|");
    expect(new Set(names?.map((name) => "/" + name))).toEqual(new Set(Object.keys(marketingPages).filter((path) => path !== "/")));
    expect(pages).not.toHaveProperty("has");
    expect(pages).not.toHaveProperty("missing");
    expect(qr).toEqual({ source: "/tools/qr-code-generator", destination: "/qr-generator.html" });
    expect(fallback.destination).toBe("/spa.html");
    const fallbackMatcher = new RegExp("^" + fallback.source + "$");
    for (const path of ["/", "/sitemap.xml", "/robots.txt", "/googlee25dd3d615b4d131.html", "/assets/app.js", "/images/photo.jpg", "/spa.html", "/marketing-pricing.html", "/qr-generator.html"]) {
      expect(fallbackMatcher.test(path), path).toBe(false);
    }
    for (const path of ["/dashboard", "/auth/callback", "/live/test-user", "/test-user"]) {
      expect(fallbackMatcher.test(path), path).toBe(true);
    }
  });
});
