import { describe, expect, it } from "vitest";
import { PROFILE_LAYOUTS, businessLayoutVariant, isBusinessLayout, isScrollLayout, layoutUpdate, profileLayout, usesBentoLinks } from "../src/lib/profile-layouts";
import { readFileSync } from "node:fs";
const dashboard = readFileSync(new URL("../src/pages/DashboardAppearance.tsx", import.meta.url), "utf8");
const profile = readFileSync(new URL("../src/pages/Profile.tsx", import.meta.url), "utf8");
describe("opt-in profile layouts", () => {
 it("keeps legacy and unknown layouts backwards compatible", () => {
   expect(profileLayout(undefined).id).toBe("list");
   expect(profileLayout("future-layout").id).toBe("list");
   expect(PROFILE_LAYOUTS.filter(l=>l.legacy).map(l=>l.id)).toEqual(["list","bento","business"]);
   expect(isBusinessLayout("business")).toBe(true);
   expect(isScrollLayout("list")).toBe(false);
   expect(isScrollLayout("bento")).toBe(false);
   expect(usesBentoLinks("bento")).toBe(true);
   expect(businessLayoutVariant("business")).toBeUndefined();
 });
 it("uses distinct allowlisted variants and exposes all layouts", () => {
   expect(new Set(PROFILE_LAYOUTS.map(l=>l.id)).size).toBe(7);
   expect(PROFILE_LAYOUTS.filter(l=>!l.legacy).map(l=>l.id)).toEqual(["editorial","gallery","business-studio","business-showcase"]);
   expect(isScrollLayout("editorial")).toBe(true);
   expect(isScrollLayout("gallery")).toBe(true);
   expect(usesBentoLinks("gallery")).toBe(true);
   expect(usesBentoLinks("editorial")).toBe(false);
   expect(isBusinessLayout("business-studio")).toBe(true);
   expect(isBusinessLayout("business-showcase")).toBe(true);
   expect(businessLayoutVariant("business-studio")).toBe("studio");
   expect(businessLayoutVariant("business-showcase")).toBe("showcase");
 });
 it("publishes only one field; the same operation restores the previous layout", () => {
   const previous={layout_mode:"business",title_color:"#abcdef",background_image:"https://example.com/picture",theme:"air",featured_link_ids:["one"]};
   const next={...previous,...layoutUpdate("gallery")};
   expect(next).toEqual({...previous,layout_mode:"gallery"});
   expect({...next,...layoutUpdate(previous.layout_mode)}).toEqual(previous);
   expect(()=>layoutUpdate("bad")).toThrow();
 });
 it("requires explicit publish and validates the saved response", () => {
   expect(dashboard).toContain("onSelect={id => setLayoutDraft");
   expect(dashboard).toContain("layoutDraft && void handleLayoutMode(layoutDraft)");
   expect(dashboard).toContain("updateSettings(layoutUpdate(mode), owner)");
   expect(dashboard).toContain("saved.layout_mode !== mode");
   expect(dashboard).toContain("layoutOwner.current !== owner");
   expect(dashboard).toContain("settings.user_id === profile.user_id");
   expect(dashboard).toContain("setLastLayout(null)");
   expect(dashboard).toContain("Discard preview");
   expect(dashboard).toContain("Undo last layout change");
 });
 it("reuses the public renderer and disables legacy page-turn navigation in scrolling layouts", () => {
   expect(profile).toContain("if (isBusinessLayout(layoutMode) || isScrollLayout(layoutMode)) return");
   expect(profile).toContain("isScrollLayout(layoutMode) ? <main");
   expect(profile).toContain("{renderPage(index)}");
   expect(profile).toContain("{renderPage(currentPage)}");
   expect(profile).toContain("variant={businessLayoutVariant(layoutMode)}");
   expect(profile).toContain('<ProfileContent key={username || ""}');
   expect(profile).toContain('setLayoutMode(row.layout_mode || "list")');
   expect(profile).toContain("scrollToSection(shopIdx)");
   expect(profile).toContain("scrollToSection(bookingPageIndex)");
   expect(profile).toContain("{opened && children}");
   expect(profile).toContain("section instanceof HTMLDetailsElement");
 });
});
