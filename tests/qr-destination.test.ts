import { describe, expect, it } from "vitest";
import { qrDestination } from "../src/tools/qr-destination";

describe("public QR destination", () => {
  it("normalizes bare domains while preserving redirects, booking tags, and fragments", () => {
    expect(qrDestination("  events.example.com/book?host=one&next=https://example.com/abc#register  "))
      .toBe("https://events.example.com/book?host=one&next=https://example.com/abc#register");
    expect(qrDestination("https://example.com/%E2%9C%93?ticket=a%2Bb"))
      .toBe("https://example.com/%E2%9C%93?ticket=a%2Bb");
    expect(qrDestination("http://example.com")).toBe("http://example.com/");
  });

  it.each([
    "", "a sentence", "#register", "/my/path", "//example.com", "https:///example.com",
    "https://user:password@example.com/", "https://good.com@another.com/",
    "javascript:alert(1)", "data:text/html,hello", "mailto:name@example.com",
    "file:///etc/example", "ftp://example.com", "https://example.com/\\different",
    "https://exa\nmple.com",
  ])("rejects non-web destinations and ambiguous input (%s)", (input) => {
    expect(() => qrDestination(input)).toThrow("Enter a valid website link");
  });

  it("bounds QR density before asking the encoder to render", () => {
    expect(qrDestination("https://example.com/" + "a".repeat(900))).toHaveLength(920);
    expect(() => qrDestination("https://example.com/" + "😀".repeat(100)))
      .toThrow("This link is too long");
  });
});
