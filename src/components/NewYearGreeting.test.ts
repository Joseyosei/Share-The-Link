import { describe, expect, it } from "vitest";
import { isNewYearGreetingActive } from "./NewYearGreeting";

describe("New Year greeting", () => {
  it("appears from New Year's Day through 7 January UTC only", () => {
    expect(isNewYearGreetingActive(Date.parse("2026-12-31T23:59:59Z"))).toBe(false);
    expect(isNewYearGreetingActive(Date.parse("2027-01-01T00:00:00Z"))).toBe(true);
    expect(isNewYearGreetingActive(Date.parse("2027-01-07T23:59:59Z"))).toBe(true);
    expect(isNewYearGreetingActive(Date.parse("2027-01-08T00:00:00Z"))).toBe(false);
    expect(isNewYearGreetingActive(Date.parse("2028-01-01T12:00:00Z"))).toBe(false);
  });
});
