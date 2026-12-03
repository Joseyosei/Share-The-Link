import { useEffect, useState } from "react";
import { Heart, Loader2 } from "lucide-react";
import { DEFAULT_TIP_AMOUNTS, formatTipMoney, parseSuggestedTips, parseTipAmount, stripeCheckoutUrl, tipCurrency } from "@/lib/tip-jar";

interface TipJarProps {
  username: string;
  suggestedAmounts?: number[] | null;
  customMessage?: string | null;
  currency?: string | null;
  textColor?: string;
}

export const TipJar = ({ username, suggestedAmounts, customMessage, currency, textColor = "text-white" }: TipJarProps) => {
  const [selection, setSelection] = useState<number | null>(null);
  const [customAmount, setCustomAmount] = useState("");
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState<boolean | null>(null);
  const [error, setError] = useState("");
  const amounts = parseSuggestedTips(suggestedAmounts?.join(",") || "") ?? DEFAULT_TIP_AMOUNTS;
  const amountMinor = selection == null ? parseTipAmount(customAmount) : selection * 100;
  const money = (amount: number) => formatTipMoney(amount, currency || "GBP");

  useEffect(() => {
    const controller = new AbortController();
    async function checkReadiness() {
      try {
        const response = await fetch("/api/create-connected-account", {
          method: "POST",
          signal: controller.signal,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "profile-tip-status", username }),
        });
        if (!controller.signal.aborted) {
          const data = response.ok ? await response.json() : null;
          if (!controller.signal.aborted) setReady(data?.ready === true && data?.testMode === true);
        }
      } catch {
        if (!controller.signal.aborted) setReady(false);
      }
    }
    setReady(null);
    void checkReadiness();
    return () => controller.abort();
  }, [username]);

  const handleTip = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!amountMinor || !tipCurrency(currency) || busy || !ready) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/create-connected-account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "profile-tip-checkout", username, currency, amountMinor, name, message }),
      });
      const data = await response.json().catch(() => null);
      const url = response.ok ? stripeCheckoutUrl(data?.url) : null;
      if (!url) {
        setError(typeof data?.error === "string" ? data.error : "Couldn't open Stripe Checkout. No payment was taken. Try again.");
        setBusy(false);
        return;
      }
      window.location.assign(url);
    } catch {
      setError("Couldn't open Stripe Checkout. No payment was taken. Try again.");
      setBusy(false);
    }
  };

  if (!tipCurrency(currency) || ready === false) {
    return <p className={`w-full text-center text-sm ${textColor}`} role="status">Tip payments aren't available on this profile right now.</p>;
  }
  if (ready === null) {
    return <p className={`w-full text-center text-sm ${textColor}`} role="status">Checking tip availability…</p>;
  }

  return (
    <form onSubmit={handleTip} className="w-full max-w-xs mx-auto mt-4">
      <fieldset disabled={busy} className="rounded-2xl bg-white/10 backdrop-blur-sm p-4 space-y-3">
        <legend className="sr-only">Send a test tip</legend>
        <div className="flex items-center gap-2">
          <Heart className="w-4 h-4 text-pink-400" />
          <span className={`text-sm font-medium ${textColor}`}>{customMessage || "Support my work!"}</span>
        </div>
        <p className={`text-xs ${textColor}`}>Test checkout only. Do not enter a real card.</p>

        <div className="grid grid-cols-4 gap-2">
          {amounts.map((amount) => (
            <button
              type="button"
              key={amount}
              onClick={() => { setSelection(amount); setCustomAmount(""); setError(""); }}
              aria-pressed={selection === amount}
              className={`py-2 rounded-xl text-sm font-semibold transition-all ${selection === amount
                ? "bg-white text-gray-900 shadow-lg"
                : `bg-white/20 ${textColor} hover:bg-white/30`}`}
            >
              {money(amount * 100)}
            </button>
          ))}
        </div>
        <input
          aria-label={`Custom amount in ${currency}`}
          type="text"
          inputMode="decimal"
          maxLength={8}
          placeholder={`Custom amount (${currency})`}
          value={customAmount}
          onChange={(event) => { setCustomAmount(event.target.value); setSelection(null); setError(""); }}
          className={`w-full px-3 py-2 rounded-xl bg-white/20 text-sm ${textColor} border-0 outline-none focus:ring-2 focus:ring-white/30`}
        />
        {customAmount && amountMinor == null && (
          <p className={`text-xs ${textColor}`}>Enter between 1 and 1,000 {currency} with up to 2 decimal places.</p>
        )}
        <input
          aria-label="Your name (optional)"
          type="text"
          maxLength={80}
          placeholder="Your name (optional)"
          value={name}
          onChange={(event) => setName(event.target.value)}
          className={`w-full px-3 py-2 rounded-xl bg-white/20 text-sm ${textColor} border-0 outline-none focus:ring-2 focus:ring-white/30`}
        />
        <textarea
          aria-label="Leave a message (optional)"
          maxLength={300}
          placeholder="Leave a message (optional)"
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          rows={2}
          className={`w-full px-3 py-2 rounded-xl bg-white/20 text-sm ${textColor} border-0 outline-none focus:ring-2 focus:ring-white/30 resize-none`}
        />
        {error && <p className={`text-sm ${textColor}`} role="alert">{error}</p>}
        <button
          type="submit"
          disabled={busy || !amountMinor}
          className="w-full py-2.5 rounded-xl bg-gradient-to-r from-pink-500 to-rose-500 text-white text-sm font-semibold transition-all hover:opacity-90 disabled:opacity-50 shadow-lg"
        >
          {busy ? <span className="inline-flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" />Opening Stripe…</span>
            : amountMinor ? `Continue to Stripe with ${money(amountMinor)}` : "Continue to Stripe"}
        </button>
      </fieldset>
    </form>
  );
};
