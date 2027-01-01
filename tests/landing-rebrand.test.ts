import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Hero, ExampleBioPage } from "../src/components/landing/Hero";
import { Features } from "../src/components/landing/Features";

afterEach(() => vi.useRealTimers());

describe("public landing brand refresh", () => {
  it("keeps the free-bio promise and navigation while clearly labelling examples", () => {
    const html = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(Hero)));
    expect(html).toContain("Your digital home.");
    expect(html).toContain("free bio page");
    expect(html).toContain('href="/signup"');
    expect(html).toContain('href="/features"');
    expect(html).toContain("Fictional demo");
    expect(html).toContain("not a live account or a checkout");
    expect(html).toContain('aria-label="Choose example profile"');
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain('aria-pressed="false"');
  });

  it("shows distinct examples with ordinary non-interactive link rows", () => {
    const creator = renderToStaticMarkup(createElement(ExampleBioPage, { kind: "creator" }));
    const business = renderToStaticMarkup(createElement(ExampleBioPage, { kind: "business" }));
    expect(creator).toContain("Jamie’s Study Club");
    expect(creator).toContain("Book the next session");
    expect(business).toContain("Northline Studio");
    expect(business).toContain("View our portfolio");
    for (const html of [creator, business]) {
      expect(html.match(/<li class=/g)).toHaveLength(3);
      expect(html).not.toContain("<button");
      expect(html).not.toContain("href=");
    }
  });

  it("preserves the dated greeting and its expiration", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2027-01-01T00:00:00Z"));
    expect(renderToStaticMarkup(createElement(MemoryRouter, null, createElement(Hero)))).toContain("Happy New Year 2027!");
    vi.setSystemTime(new Date("2027-01-08T00:00:00Z"));
    expect(renderToStaticMarkup(createElement(MemoryRouter, null, createElement(Hero)))).not.toContain("Happy New Year 2027!");
  });

  it("keeps the three verified steps and the template gallery destination", () => {
    const html = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(Features)));
    expect(html).toContain("Add the links you already use");
    expect(html).toContain("Make the page yours");
    expect(html).toContain("Share the same page anywhere");
    expect(html).toContain('href="/templates"');
    expect(html).not.toContain("AI generation");
    expect(html).not.toContain("native checkout");
  });
});
