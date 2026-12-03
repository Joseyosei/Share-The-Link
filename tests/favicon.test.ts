import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(new URL("../" + p, import.meta.url), "utf8");

describe("browser tab icon", () => {
  it("uses the same vector logo as the site with an ICO fallback", () => {
    const html = read("index.html");
    expect(html).toContain('rel="icon" type="image/svg+xml" sizes="any" href="/images/share-the-link-tab-v1.svg"');
    expect(html).toContain('rel="icon" type="image/x-icon" sizes="256x256" href="/favicon.ico?v=2"');
    expect(read("public/images/share-the-link-tab-v1.svg")).toBe(read("src/assets/logo.svg"));
  });
  it("serves the icon assets without rewriting them to the application HTML", () => {
    const config = JSON.parse(read("vercel.json"));
    const spa = new RegExp(`^${config.rewrites.at(-1).source}$`);
    expect(spa.test("/images/share-the-link-tab-v1.svg")).toBe(false);
    expect(spa.test("/favicon.ico")).toBe(false);
  });
});
