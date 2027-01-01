import { describe, expect, it } from "vitest";
import { businessAvatarSource, businessDestination, businessSocials, organizeBusinessLinks } from "../src/lib/business-profile";

const now = Date.parse("2026-12-06T12:00:00Z");
const link = (id: string, fields = {}) => ({ id, title: id, url: "https://example.com/book?src=profile#start", ...fields });
describe("Business Profile", () => {
  it("uses only creator-selected features, with no duplicated links or fake press", () => {
    const result = organizeBusinessLinks([
      link("contact", { link_group: "Contact" }),
      link("press", { link_group: " Featured in " }),
      link("project", { is_featured: true }),
      link("interview"),
      link("resources"),
    ], ["interview"], now);
    expect(result.featured.map(l => l.id)).toEqual(["press", "project", "interview"]);
    expect([...result.groups].map(([label, rows]) => [label, rows.map(row => row.id)]))
      .toEqual([["Contact", ["contact"]], ["Links", ["resources"]]]);
    expect(result.featured[0].destination.href).toBe("https://example.com/book?src=profile#start");
    expect(organizeBusinessLinks([link("ordinary")], [], now).featured).toEqual([]);
  });
  it("does not show disabled, expired, scheduled or unsafe links", () => {
    const result = organizeBusinessLinks([
      link("inactive", { is_active: false, is_featured: true }),
      link("future", { schedule_start: "2026-12-07T00:00:00Z", is_featured: true }),
      link("old", { schedule_end: "2026-12-05T00:00:00Z" }),
      link("script", { url: "javascript:alert(1)" }),
      link("active", { schedule_start: "2026-12-01T00:00:00Z", schedule_end: "2026-12-08T00:00:00Z" }),
      link("group", { link_group: "__proto__" }),
    ], [], now);
    expect(result.featured).toEqual([]);
    expect([...result.groups.keys()]).toEqual(["Links", "__proto__"]);
    expect(result.groups.get("Links")?.map(item => item.id)).toEqual(["active"]);
  });
  it("validates social destinations and never renders private profile fields", () => {
    expect(businessDestination("https://user:pw@example.com/")).toBeNull();
    expect(businessDestination("data:image/svg+xml,test")).toBeNull();
    expect(businessSocials({ linkedin: "https://www.linkedin.com/in/demo", website: "example.com", twitter: "javascript:alert(1)" }))
      .toEqual([{ label: "LinkedIn", href: "https://www.linkedin.com/in/demo" }, { label: "Website", href: "https://example.com/" }]);
  });
});

describe("Business avatar image sources", () => {
  const raster = (mime: string, bytes: number[]) => "data:image/" + mime + ";base64," + btoa(String.fromCharCode(...bytes));
  // Synthetic one-pixel PNG, not creator data.
  const png = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9ZQlQAAAAASUVORK5CYII=";
  const jpeg = raster("jpeg", [255, 216, 255, 224, 0, 16, 74, 70, 73, 70, 0, 1]);
  it("preserves legacy raster uploads and hosted URLs while leaving link validation unchanged", () => {
    for (const src of [png, jpeg, raster("gif", [71,73,70,56,57,97,1,0,1,0]), raster("webp", [82,73,70,70,4,0,0,0,87,69,66,80])]) {
      expect(businessAvatarSource(src)).toBe(src);
      expect(businessDestination(src)).toBeNull();
    }
    expect(businessAvatarSource("https://example.com/avatar.jpg")).toBe("https://example.com/avatar.jpg");
    expect(businessAvatarSource("http://example.com/avatar.jpg")).toBe("http://example.com/avatar.jpg");
  });
  it("rejects active content, invalid signatures, malformed base64 and excessive payloads", () => {
    for (const src of [null, "", "javascript:alert(1)", "https://user:pass@example.com/avatar", "data:image/svg+xml;base64,PHN2Zz4=", "data:text/html;base64,PGgxPg==", "data:image/jpeg;base64,PGgxPg==", "data:image/png;base64,!!!=", "data:image/png;base64,Y", "data:image/png;base64,", "data:image/png," + "abc", "data:image/jpeg;base64," + "A".repeat(14_000_000)]) {
      expect(businessAvatarSource(src)).toBeNull();
    }
    expect(businessDestination("data:image/jpeg;base64,/9j/")).toBeNull();
  });
});
