import { describe, expect, it } from "vitest";
import { businessDestination, businessSocials, organizeBusinessLinks } from "../src/lib/business-profile";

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
