import { describe, expect, it } from "vitest";
import middleware from "../middleware";

describe("public crawler and social previews", () => {
  it("offers the same free bio page, without old payment or automation claims", async () => {
    for (const path of ["/", "/pricing", "/features"]) {
      const response = middleware(new Request(`https://sharethelink.app${path}`, {
        headers: { "user-agent": "LinkedInBot" },
      }));
      expect(response?.status).toBe(200);
      expect(response?.headers.get("cache-control")).toBe("no-store");
      expect(response?.headers.get("vary")).toBe("User-Agent");
      const html = await response!.text();
      expect(html).toContain("/signup");
      expect(html).not.toMatch(/\$23|90\/10|zero transaction fees|unlimited team members|automatically at the perfect time/i);
      expect(html).toContain(`property="og:url" content="https://sharethelink.app${path === "/" ? "" : path}"`);
    }
  });

  it("leaves ordinary visitors and unmatched routes to the app", () => {
    expect(middleware(new Request("https://sharethelink.app/pricing", { headers: { "user-agent": "Mozilla/5.0" } }))).toBeUndefined();
    expect(middleware(new Request("https://sharethelink.app/dashboard", { headers: { "user-agent": "Googlebot" } }))).toBeUndefined();
  });
});
