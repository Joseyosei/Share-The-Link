export const TIP_CURRENCIES = ["GBP", "USD", "EUR"] as const;
export const DEFAULT_TIP_AMOUNTS = [3, 5, 10, 25];
export const MIN_TIP_MINOR = 100;
export const MAX_TIP_MINOR = 100_000;

export function tipCurrency(value: unknown): value is typeof TIP_CURRENCIES[number] {
  return typeof value === "string" && TIP_CURRENCIES.some((currency) => currency === value);
}

export function parseTipAmount(value: string) {
  const match = /^(\d{1,4})(?:\.(\d{1,2}))?$/.exec(value.trim());
  if (!match) return null;
  const minor = Number(match[1]) * 100 + Number((match[2] || "").padEnd(2, "0"));
  return validTipAmount(minor) ? minor : null;
}

export function validTipAmount(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= MIN_TIP_MINOR && value <= MAX_TIP_MINOR;
}

export function parseSuggestedTips(value: string) {
  const parts = value.split(",").map((entry) => entry.trim());
  if (parts.length < 1 || parts.length > 8 || parts.some((entry) => !/^\d{1,4}$/.test(entry) || !validTipAmount(Number(entry) * 100))) {
    return null;
  }
  return Array.from(new Set(parts.map(Number)));
}

export function formatTipMoney(minor: number, currency: string) {
  return tipCurrency(currency) ? new Intl.NumberFormat(undefined, { style: "currency", currency }).format(minor / 100) : `${(minor / 100).toFixed(2)} ${currency}`;
}

export function stripeCheckoutUrl(value: unknown) {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    return url.origin === "https://checkout.stripe.com" && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}
