import { useEffect, useState } from "react";
import { Sparkles, X } from "lucide-react";

const START = Date.parse("2027-01-01T00:00:00Z");
const END = Date.parse("2027-01-08T00:00:00Z");
const DISMISSED = "stl-new-year-2027-dismissed";

export function isNewYearGreetingActive(now = Date.now()) {
  return now >= START && now < END;
}

export function NewYearGreeting({ fullMessage = false }: { fullMessage?: boolean }) {
  const dismissalKey = fullMessage ? DISMISSED + "-members" : DISMISSED;
  const [active, setActive] = useState(() => isNewYearGreetingActive());
  const [dismissed, setDismissed] = useState(() => {
    try { return window.localStorage.getItem(dismissalKey) === "1"; }
    catch { return false; }
  });

  useEffect(() => {
    const timer = window.setInterval(() => setActive(isNewYearGreetingActive()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  if (!active || dismissed) return null;

  const dismiss = () => {
    setDismissed(true);
    try { window.localStorage.setItem(dismissalKey, "1"); }
    catch { /* Dismiss for this view even if storage is unavailable. */ }
  };

  return (
    <aside aria-label={fullMessage ? "Messages from the Share The Link team" : "New Year greeting"} className="relative mb-6 flex items-start gap-3 rounded-2xl border border-amber-300/30 bg-slate-950 px-3 py-3 sm:px-4 sm:py-4 text-white shadow-sm">
      <span aria-hidden="true" className="mt-0.5 hidden h-9 w-9 shrink-0 sm:flex items-center justify-center rounded-full bg-amber-300/15 text-amber-200">
        <Sparkles className="h-5 w-5" />
      </span>
      <div className="min-w-0 flex-1 break-words">
        <p className="text-xs font-semibold uppercase tracking-widest text-amber-200">{fullMessage ? "Messages · From the founder" : "A new year together"}</p>
        <p className="mt-1 text-base font-semibold leading-snug">Happy New Year 2027!</p>
        {fullMessage ? (
          <div className="mt-2 space-y-2 text-sm leading-relaxed text-white/85">
            <p>To our existing members and everyone joining us for the first time, thank you for being part of the Share The Link community.</p>
            <p>May 2027 bring you new opportunities, meaningful connections, creativity and success. We’re excited to continue this journey with you.</p>
            <p>Wishing you and your loved ones a wonderful year ahead.</p>
            <p className="pt-1 font-medium text-white">Warm wishes,<br />Joseph Osei-Bonsu<br /><span className="font-normal text-white/75">Founder, Share The Link</span></p>
          </div>
        ) : (
          <p className="mt-1 text-sm leading-relaxed text-white/85">To our members and everyone joining us: may 2027 bring new opportunities, meaningful connections, creativity and success. Thank you for being part of Share The Link.</p>
        )}
      </div>
      <button type="button" aria-label="Dismiss New Year greeting" onClick={dismiss} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white/80 hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-200">
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </aside>
  );
}
