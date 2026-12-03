export interface RecurringPrice {
  amount: number;
  currency: string;
  interval: "day"|"week"|"month"|"year";
  intervalCount: number;
}

export function formatRecurringPrice(price:RecurringPrice|undefined):string|null {
  // The current Share The Link catalogue is GBP. Let Stripe invoices speak for other legacy terms.
  if (!price || !Number.isSafeInteger(price.amount) || price.amount<0 || price.currency!=="gbp" ||
      !["day","week","month","year"].includes(price.interval) ||
      !Number.isSafeInteger(price.intervalCount) || price.intervalCount<1) return null;
  const amount = new Intl.NumberFormat("en-GB",{style:"currency",currency:"GBP",maximumFractionDigits:2}).format(price.amount/100);
  return price.intervalCount===1 ? amount+"/"+price.interval : amount+" every "+price.intervalCount+" "+price.interval+"s";
}
