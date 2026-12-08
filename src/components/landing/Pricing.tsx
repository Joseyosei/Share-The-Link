import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Check } from "lucide-react";
import { PLAN_POLICY } from "@/lib/plan-policy";
import { useSubscription } from "@/hooks/useSubscription";
import { trackFounderEvent } from "@/lib/track-founder-event";
import { useAuth } from "@/contexts/AuthContext";
import { readCheckoutIntent } from "@/lib/checkout-intent";

const planFeatures = {
  free: ["Public bio page", "Unlimited basic links", "Free profile themes", "QR code generator"],
  pro: ["Everything in Free", "Premium profile themes", "Access to paid profile settings"],
  business: ["Everything in Free", "Premium profile themes", "Ask us about current Business features before upgrading"],
};
const tiers = ["free", "pro", "business"] as const;
const fmt = new Intl.NumberFormat("en-GB", { style:"currency", currency:"GBP" });

export const Pricing = () => {
  const live = ["sharethelink.app", "www.sharethelink.app"].includes(window.location.hostname);
  const { pathname, search } = useLocation();
  const intent = pathname === "/pricing" ? readCheckoutIntent(new URLSearchParams(search)) : null;
  const [interval, setInterval] = useState<"monthly"|"yearly">(live ? "monthly" : intent?.interval ?? "monthly");
  const { isSignedIn } = useAuth();
  const selectedPlan = intent && PLAN_POLICY[intent.plan];
  const { startCheckout, checkoutLoading, subscription, loading, openCustomerPortal } = useSubscription();
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!ref.current || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        void trackFounderEvent("pricing_viewed");
        observer.disconnect();
      }
    });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  return (
    <section id="pricing" ref={ref} className="bg-muted px-5 py-16 sm:px-8" aria-labelledby="pricing-heading">
      <div className="mx-auto max-w-6xl space-y-8">
        <div className="mx-auto max-w-2xl text-center">
          <h2 id="pricing-heading" className="text-4xl font-bold tracking-tight">Start with a free bio page</h2>
          <p className="mt-3 text-muted-foreground">{live ? "Paid plans are billed monthly." : "Checkout here is for testing only. No live charges."}</p>
          {!live && <div className="mt-4 flex flex-wrap justify-center gap-2" aria-label="Test billing interval">
            {(["monthly","yearly"] as const).map(option => <Button key={option} variant={interval===option?"default":"outline"} aria-pressed={interval===option} onClick={()=>setInterval(option)}>{option==="monthly"?"Monthly":"Annual test"}</Button>)}
          </div>}
        </div>
        {intent && selectedPlan && isSignedIn && !subscription.subscribed && !subscription.complimentary && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary bg-card p-4">
            <p><strong>{selectedPlan.name} selected</strong> · {fmt.format(selectedPlan[interval])}/{interval === "monthly" ? "month" : "year"}</p>
            <Button disabled={checkoutLoading || loading} onClick={() => void startCheckout(intent.plan, interval)}>
              Continue to Stripe
            </Button>
          </div>
        )}
        <div className="grid gap-4 md:grid-cols-3">
          {tiers.map(tier => {
            const plan = PLAN_POLICY[tier];
            return <Card key={tier} className={tier==="free" ? "border-primary" : ""}>
              <CardContent className="flex h-full flex-col gap-5 p-6">
                <h3 className="text-xl font-bold">{plan.name}</h3>
                <p className="text-3xl font-bold">{tier==="free" ? "£0" : fmt.format(plan[interval])}<span className="text-sm font-normal"> /{interval==="monthly"?"month":"year"}</span></p>
                <ul className="space-y-2">
                  {planFeatures[tier].map(feature => <li key={feature} className="flex gap-2 text-sm"><Check className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />{feature}</li>)}
                </ul>
                {tier==="business" && <Link className="text-sm underline" to="/contact">Ask about Business</Link>}
                {tier==="free"
                  ? <Button asChild className="mt-auto"><Link to="/signup">Create your free page</Link></Button>
                  : <Button className="mt-auto" variant="outline" disabled={checkoutLoading || loading || (subscription.complimentary && !subscription.subscribed)}
                    onClick={()=>{ if(subscription.subscribed) void openCustomerPortal(); else void startCheckout(tier,interval); }}>
                    {subscription.subscribed ? "Manage subscription" : subscription.complimentary ? "Access included" : "Choose "+plan.name}
                  </Button>}
              </CardContent>
            </Card>;
          })}
        </div>
        <aside className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">
          <strong className="text-foreground">Not included in the launch offer:</strong> native digital product checkout, AI generation, and automatic social imports are preview features. You can still add links manually.
        </aside>
        <p className="text-center text-sm">Existing enterprise accounts remain supported. <Link className="underline" to="/contact">Contact sales</Link>.</p>
      </div>
    </section>
  );
};
