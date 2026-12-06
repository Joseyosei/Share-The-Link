import { describe, expect, it } from "vitest";
import { isImageWallpaper, businessAppearance, businessHex, businessPageIsDark, businessProfileSocials, businessPublicEmail } from "../src/lib/business-profile-palette";

describe("Business Profile appearance", () => {
  it("uses the same independent, validated palette and image for dashboard and public output", () => {
    expect(businessAppearance({
      background_color: "#aabbcc", button_color: "#135", title_color: "#00DDff",
      background_image: "https://example.com/wallpaper.jpg",
    })).toEqual({
      pageColor: "#aabbcc", badgeColor: "#113355", accentColor: "#00ddff",
      backgroundImage: "https://example.com/wallpaper.jpg", imageOnly: false,
    });
    expect(businessAppearance({ background_color: "transparent", background_image: "javascript:alert(1)" })).toEqual({
      pageColor: undefined, badgeColor: undefined, accentColor: undefined, backgroundImage: undefined, imageOnly: false,
    });
    expect(businessHex("rgb(10,20,30)")).toBeUndefined();
    expect(businessPageIsDark()).toBe(true);
    expect(businessPageIsDark("#fff")).toBe(false);
  });

  it("uses an unfiltered business backdrop only for an explicit image-only selection with a valid image", () => {
    const background_image = "https://example.com/cover.jpg";
    expect(businessAppearance({ background_image, background_type: "image-only" }).imageOnly).toBe(true);
    expect(businessAppearance({ background_type: "image-only" }).imageOnly).toBe(false);
    expect(businessAppearance({ background_type: "image-only", background_image: "javascript:alert(1)" }).imageOnly).toBe(false);
    expect(businessAppearance({ background_image, background_type: "image" }).imageOnly).toBe(false);
    expect(isImageWallpaper("image-only")).toBe(true);
    expect(isImageWallpaper("gradient")).toBe(false);
  });

  it("accepts only a valid opt-in address, not mailto parameters or private defaults", () => {
    expect(businessPublicEmail("  bookings+studio@example.co.uk ")).toBe("bookings+studio@example.co.uk");
    for (const bad of [null, {}, "name@example.org?bcc=test@example.org", "name..box@example.org", "name@example.org\nBcc:other@example.org", "mailto:name@example.org"]) {
      expect(businessPublicEmail(bad)).toBeUndefined();
    }
  });

  it("derives only public account destinations, preserving explicit social choices", () => {
    const now = Date.parse("2026-12-06T12:00:00Z");
    const link = (id: string, url: string) => ({ id, url, title: id });
    expect(businessProfileSocials({ linkedin: "fieldnotes-studio", website: "https://example.com" }, [
      link("not-a-profile", "https://www.tiktok.com/@old/video/1"),
      { ...link("scheduled", "https://www.tiktok.com/@future"), schedule_start: "2099-01-01" },
      { ...link("inactive", "https://www.tiktok.com/@inactive"), is_active: false },
      link("lookalike", "https://www.tiktok.com.example.org/@not-a-profile"),
      link("tiktok", "https://www.tiktok.com/@fieldnotes"),
      link("linkedin", "https://www.linkedin.com/company/not-selected/"),
      link("youtube", "https://www.youtube.com/@fieldnotes"),
      link("instagram-reel", "https://www.instagram.com/reel/1"),
    ], now)).toEqual({
      linkedin: "fieldnotes-studio", website: "https://example.com",
      tiktok: "https://www.tiktok.com/@fieldnotes", youtube: "https://www.youtube.com/@fieldnotes",
    });
  });
});
