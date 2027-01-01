export const TIP_TEST_ACTIONS = { catalog: "tip-test-catalog", checkout: "tip-test-checkout", receipt: "tip-test-receipt" } as const;
export const TIP_TEST_CURRENCIES = ["gbp", "usd", "eur"] as const;
export type TipTestCurrency = typeof TIP_TEST_CURRENCIES[number];
export type TipTestStatus = "pending" | "paid" | "expired" | "failed" | "revoked";
export const validTipTestCurrency = (value: unknown): value is TipTestCurrency =>
  typeof value === "string" && (TIP_TEST_CURRENCIES as readonly string[]).includes(value);
export const validTipTestAmount = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 100 && value <= 5000;
export const validTipTestUsername = (value: unknown): value is string =>
  typeof value === "string" && /^[a-z0-9][a-z0-9_-]{1,62}[a-z0-9]$/.test(value);
export const validTipTestUuid = (value: unknown): value is string =>
  typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(value);
export const validTipTestToken = (value: unknown): value is string =>
  typeof value === "string" && /^[0-9a-f]{64}$/.test(value);
export const validTipTestSession = (value: unknown): value is string =>
  typeof value === "string" && /^cs_test_[A-Za-z0-9_]{8,200}$/.test(value);
export function validTipTestCheckoutUrl(value: unknown): value is string {
  try {
    if (typeof value !== "string") return false;
    const url = new URL(value);
    return url.protocol === "https:" && url.host === "checkout.stripe.com" && !url.username && !url.password &&
      /^\/[cg]\/pay\/cs_test_[A-Za-z0-9_]{8,200}$/.test(url.pathname);
  } catch { return false; }
}
export const validTipTestStatus = (value: unknown): value is TipTestStatus =>
  ["pending","paid","expired","failed","revoked"].some(status => status === value);
export const formattedTestAmount = (amount: number, currency: TipTestCurrency) =>
  new Intl.NumberFormat("en-GB", { style: "currency", currency: currency.toUpperCase() }).format(amount / 100);
