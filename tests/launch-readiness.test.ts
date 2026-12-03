import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { formatRecurringPrice } from "../src/lib/billing-display";
import { profileDestination, profileTrafficEvent } from "../src/lib/profile-traffic";

const text = (name:string) => readFileSync(new URL("../"+name,import.meta.url),"utf8");

describe("public launch offer",()=>{
  it("does not mount the old sample metrics, AI demo or unverified testimonials",()=>{
    const landing=text("src/pages/Index.tsx");
    for (const component of ["MediaShowcase","ProfileShowcase","AIBuilderDemo","PlatformVideos","Reviews"]) expect(landing).not.toContain(component);
    expect(text("src/components/landing/Hero.tsx")).toContain('to="/admin"');
    expect(text("src/components/landing/Footer.tsx")).not.toContain("handleStoreClick");
    const pricing=text("src/components/landing/Pricing.tsx");
    expect(pricing).toContain("Not included in the launch offer");
    expect(pricing).not.toContain("platform fee");
  });
  it("reads the existing subscription catalogue and Stripe key rather than changing the checkout contract",()=>{
    expect(text("src/components/landing/Pricing.tsx")).toContain("startCheckout(tier,interval)");
    expect(text("src/pages/DashboardSettings.tsx")).not.toContain("23/mo");
    expect(text("api/_lib/founder-intelligence.ts")).toContain("const key=subscriptionStripeKey()");
    expect(text("api/_lib/founder-intelligence.ts")).toContain('admin?.role !== "super_admin"');
  });
});

describe("the billed price shown in account settings",()=>{
  it("displays the verified GBP recurring price without guessing",()=>{
    expect(formatRecurringPrice({amount:1700,currency:"gbp",interval:"month",intervalCount:1})).toBe("£17.00/month");
    expect(formatRecurringPrice({amount:5000,currency:"gbp",interval:"year",intervalCount:2})).toBe("£50.00 every 2 years");
    expect(formatRecurringPrice(undefined)).toBeNull();
    expect(formatRecurringPrice({amount:1700,currency:"usd",interval:"month",intervalCount:1})).toBeNull();
    expect(formatRecurringPrice({amount:NaN,currency:"gbp",interval:"month",intervalCount:1})).toBeNull();
  });
});

describe("public links and visitor choice",()=>{
  afterEach(()=>vi.unstubAllGlobals());
  it("keeps ordinary destinations and ignores unsupported protocols",()=>{
    expect(profileDestination("https://example.com/class")).toBe("https://example.com/class");
    expect(profileDestination("mailto:hello@example.com")).toBe("mailto:hello@example.com");
    expect(profileDestination("https://user:password@example.com/")).toBeNull();
    expect(profileDestination("javascript:void(0)")).toBeNull();
  });
  it("sends nothing without consent and no private referrer details after consent",()=>{
    const storage=new Map<string,string>();
    const send=vi.fn().mockResolvedValue({});
    vi.stubGlobal("localStorage",{getItem:(k:string)=>storage.get(k)??null,setItem:(k:string,v:string)=>storage.set(k,v)});
    vi.stubGlobal("document",{referrer:"https://example.com/private?secret=fixture"});
    vi.stubGlobal("fetch",send);
    expect(profileTrafficEvent("creator","profile_view")).toBe(false);
    storage.set("stl-cookie-consent","rejected");
    expect(profileTrafficEvent("creator","link_click","link")).toBe(false);
    expect(send).not.toHaveBeenCalled();
    storage.set("stl-cookie-consent","accepted");
    expect(profileTrafficEvent("creator","profile_view")).toBe(true);
    expect(profileTrafficEvent("creator","link_click","link")).toBe(true);
    const events=send.mock.calls.map(([,options])=>JSON.parse(options.body));
    expect(events).toHaveLength(2);
    expect(events[0].referrer).toBe("https://example.com");
    expect(events[1].visitor_id).toBe(events[0].visitor_id);
    expect(events[1].link_id).toBe("link");
    expect(send.mock.calls[1][1].keepalive).toBe(true);
  });
});
