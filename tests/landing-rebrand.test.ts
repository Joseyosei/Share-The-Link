import { createElement } from "react";
import { readFileSync } from "node:fs";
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
    expect(html).toContain('href="#features"');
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

  it("explains the four verified steps in sequence and keeps the template gallery destination", () => {
    const html = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(Features)));
    expect(html).toContain("How Share The Link works");
    expect(html.match(/<li class=/g)).toHaveLength(4);
    const headings = ["Create your free account","Add the links you already use","Make the page yours","Publish and share"];
    expect(headings.map(title=>html.indexOf(title))).toEqual(headings.map(title=>html.indexOf(title)).sort((a,b)=>a-b));
    for (const heading of headings) expect(html).toContain(heading);
    expect(html).toContain("preview it on mobile or desktop");
    expect(html).toContain("Publish your chosen layout when ready");
    expect(html).toContain("Add the links you already use");
    expect(html).toContain("Make the page yours");
    expect(html).toContain("Share the same page anywhere");
    expect(html).toContain('href="/templates"');
    expect(html).not.toContain("AI generation");
    expect(html).not.toContain("native checkout");
  });
  it("keeps the actual brand gradient, with readable light and dark text choices", () => {
    const hero = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(Hero)));
    const works = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(Features)));
    const logo = readFileSync(new URL("../src/assets/logo.svg",import.meta.url),"utf8");
    for(const hex of ["#8B5CF6","#EC4899","#F97316"]){
      expect(logo).toContain(hex);
      expect(hero).toContain(hex);
      expect(works).toContain(hex);
    }
    const luma=(hex:string)=>{
      const linear=hex.match(/../g)!.map(x=>parseInt(x,16)/255).map(x=>x<=0.04045?x/12.92:((x+0.055)/1.055)**2.4);
      return 0.2126*linear[0]+0.7152*linear[1]+0.0722*linear[2];
    };
    const contrast=(a:string,b:string)=>{const A=luma(a),B=luma(b); return (Math.max(A,B)+.05)/(Math.min(A,B)+.05);};
    for (const surface of ["F3E8FF","FCE7F3","FFEDD5","FFFAFF","FAF5FF"])
      for (const text of ["24143B","51425F","5B21B6","6D28D9"]) expect(contrast(surface,text)).toBeGreaterThanOrEqual(4.5);
    for(const surface of ["24143D","34182F","352019","24182F"])
      for(const text of ["FAF5FF","E7D9EE","DDD6FE"])expect(contrast(surface,text)).toBeGreaterThanOrEqual(4.5);
    expect(contrast("6D28D9","FFFFFF")).toBeGreaterThanOrEqual(4.5);
    expect(contrast("DDD6FE","351373")).toBeGreaterThanOrEqual(4.5);
    expect(contrast("FCE7F3","9D174D")).toBeGreaterThanOrEqual(4.5);
    expect(contrast("FFEDD5","9A3412")).toBeGreaterThanOrEqual(4.5);
  });
  it("does not advertise unverified AI page generation at the templates CTA",()=>{
    const templates=readFileSync(new URL("../src/pages/TemplatesPage.tsx",import.meta.url),"utf8");
    expect(templates).not.toContain("Our AI Builder creates a custom page in seconds");
    expect(templates).toContain("Start with a free page and choose your own look in Appearance Studio");
  });
});
