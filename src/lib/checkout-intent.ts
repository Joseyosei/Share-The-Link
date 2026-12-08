export type CheckoutIntent = {
  plan: "pro" | "business";
  interval: "monthly" | "yearly";
};

type CheckoutPath = "/pricing" | "/login" | "/signup" | "/auth/callback";

export function readCheckoutIntent(params: URLSearchParams): CheckoutIntent | null {
  const plans = params.getAll("plan");
  const intervals = params.getAll("interval");
  const [plan] = plans;
  const [interval] = intervals;
  if (plans.length !== 1 || (plan !== "pro" && plan !== "business")) return null;
  if (intervals.length > 1 || (interval !== undefined && interval !== "monthly" && interval !== "yearly")) return null;
  return { plan, interval: interval === "yearly" ? "yearly" : "monthly" };
}

// This is display/navigation state only. Checkout still authenticates the buyer and prices the plan server-side.
export function checkoutIntentPath(path: CheckoutPath, intent: CheckoutIntent): string {
  const params = new URLSearchParams({ plan: intent.plan, interval: intent.interval });
  if (path === "/login") params.set("next", "pricing");
  return `${path}?${params}`;
}
