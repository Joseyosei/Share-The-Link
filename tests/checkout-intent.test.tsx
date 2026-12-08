import { describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { StaticRouter } from "react-router-dom/server";
import { Pricing } from "../src/components/landing/Pricing";
import { checkoutIntentPath, readCheckoutIntent, type CheckoutIntent } from "../src/lib/checkout-intent";

const mocks = vi.hoisted(() => ({ signedIn: true, subscribed: false, startCheckout: vi.fn() }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ isSignedIn: mocks.signedIn }) }));
vi.mock("@/lib/track-founder-event", () => ({ trackFounderEvent: vi.fn() }));
vi.mock("@/hooks/useSubscription", () => ({
  useSubscription: () => ({
    startCheckout: mocks.startCheckout, checkoutLoading: false, loading: false,
    subscription: { subscribed: mocks.subscribed }, openCustomerPortal: vi.fn(),
  }),
}));

function renderPricing(location: string, hostname: string) {
  vi.stubGlobal("window", { location: { hostname } });
  try {
    return renderToStaticMarkup(createElement(StaticRouter, { location, children: createElement(Pricing) }));
  } finally {
    vi.unstubAllGlobals();
  }
}

describe("paid plan handoff", () => {
  it.each<CheckoutIntent>([{ plan: "pro", interval: "monthly" }, { plan: "business", interval: "yearly" }])("retains %j across each auth route", (intent) => {
    for (const route of ["/login", "/signup", "/auth/callback", "/pricing"] as const) {
      const url = new URL(checkoutIntentPath(route, intent), "https://example.test");
      expect(url.origin).toBe("https://example.test");
      expect(url.pathname).toBe(route);
      expect(readCheckoutIntent(url.searchParams)).toEqual(intent);
      if (route === "/login") expect(url.searchParams.get("next")).toBe("pricing");
    }
  });

  it.each(["", "plan=free", "plan=enterprise", "plan=pro&plan=business", "plan=business&interval=weekly", "plan=pro&interval=yearly&interval=monthly", "plan=https://evil.test"])("ignores invalid intent: %s", (query) => {
    expect(readCheckoutIntent(new URLSearchParams(query))).toBeNull();
  });

  it.each([["pro", "Creator Pro", "7.00"], ["business", "Business", "17.00"]])("shows %s and an explicit action without starting checkout", (plan, name, price) => {
    const page = renderPricing("/pricing?plan=" + plan + "&interval=monthly", "preview.example.test");
    expect(page).toContain(name + " selected");
    expect(page).toContain("£" + price + "/month");
    expect(page).toContain("Continue to Stripe");
    expect(mocks.startCheckout).not.toHaveBeenCalled();
  });

  it("keeps live billing monthly even if a preview interval is in the URL", () => {
    const page = renderPricing("/pricing?plan=pro&interval=yearly", "sharethelink.app");
    expect(page).toContain("£7.00/month");
    expect(page).not.toContain("Annual test");
  });

  it("does not prompt visitors without an intent, a session, or an unpaid account", () => {
    expect(renderPricing("/pricing", "preview.example.test")).not.toContain("Continue to Stripe");
    mocks.signedIn = false;
    expect(renderPricing("/pricing?plan=pro", "preview.example.test")).not.toContain("Continue to Stripe");
    mocks.signedIn = true;
    mocks.subscribed = true;
    expect(renderPricing("/pricing?plan=business", "preview.example.test")).not.toContain("Continue to Stripe");
    mocks.subscribed = false;
  });
});
