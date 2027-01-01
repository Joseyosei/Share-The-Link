import { useState, useEffect } from "react";
import { useLocation } from "react-router-dom";
import { Cookie, X } from "lucide-react";
import { Button } from "@/components/ui/button";

import { WebsiteTrafficTracker } from "./WebsiteTrafficTracker";
import { isTrafficPage, trafficClientEnabled, readTrafficConsent, writeTrafficConsent, TRAFFIC_CONSENT_EVENT, TRAFFIC_CONSENT_KEY, type TrafficConsent } from "@/lib/founder-website-traffic";

// New analytics purpose requires a fresh, specific choice, even if the previous
// general cookie banner was accepted. Preserve the old preference/banner when
// website analytics is disabled (including local and Preview).
const LEGACY_CONSENT_KEY = "stl-cookie-consent";
export function changeWebsiteAnalyticsConsent(consent: Exclude<TrafficConsent, null>) {
  try {
    const saved = writeTrafficConsent(window.localStorage, consent);
    window.dispatchEvent(new Event(TRAFFIC_CONSENT_EVENT));
    return saved;
  } catch { return false; }
}

export const CookieConsent = () => {
  const [visible, setVisible] = useState(false);
  const [choiceError, setChoiceError] = useState(false);
  const { pathname } = useLocation();
  const analyticsMode = trafficClientEnabled(import.meta.env.VITE_FOUNDER_WEBSITE_ANALYTICS_ENABLED, typeof window !== "undefined" ? window.location.origin : null);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const update = () => {
      clearTimeout(timer);
      try {
        if (analyticsMode && !isTrafficPage(pathname)) { setVisible(false); return; }
        const choice = analyticsMode ? readTrafficConsent(window.localStorage) : window.localStorage.getItem(LEGACY_CONSENT_KEY);
        if (!choice) timer = setTimeout(() => setVisible(true), 1500);
        else setVisible(false);
      } catch { setVisible(false); }
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === TRAFFIC_CONSENT_KEY || event.key === LEGACY_CONSENT_KEY || event.key === null) update();
    };
    update();
    window.addEventListener(TRAFFIC_CONSENT_EVENT, update);
    window.addEventListener("storage", onStorage);
    return () => {
      clearTimeout(timer);
      window.removeEventListener(TRAFFIC_CONSENT_EVENT, update);
      window.removeEventListener("storage", onStorage);
    };
  }, [pathname, analyticsMode]);

  const handleAccept = () => {
    if (!analyticsMode) { try { window.localStorage.setItem(LEGACY_CONSENT_KEY, "accepted"); } catch { /* storage blocked */ } setVisible(false); return; }
    const saved = changeWebsiteAnalyticsConsent("accepted");
    setChoiceError(!saved);
    setVisible(!saved);
  };

  const handleReject = () => {
    if (!analyticsMode) { try { window.localStorage.setItem(LEGACY_CONSENT_KEY, "rejected"); } catch { /* storage blocked */ } setVisible(false); return; }
    const saved = changeWebsiteAnalyticsConsent("rejected");
    setChoiceError(!saved);
    setVisible(!saved);
  };

  return (
    <><WebsiteTrafficTracker />{visible && <div className="fixed bottom-4 left-4 right-4 z-[9999] flex justify-center pointer-events-none">
      <div
        className="pointer-events-auto w-full max-w-lg rounded-2xl border border-white/20 p-5 shadow-2xl animate-in slide-in-from-bottom-5 duration-500"
        style={{
          background: "rgba(18, 18, 24, 0.75)",
          backdropFilter: "blur(16px) saturate(180%)",
          WebkitBackdropFilter: "blur(16px) saturate(180%)",
        }}
      >
        <div className="flex items-start gap-3">
          <div className="flex-shrink-0 w-10 h-10 rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-500 flex items-center justify-center">
            <Cookie className="w-5 h-5 text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between mb-1">
              <h3 className="text-sm font-semibold text-white">{analyticsMode ? "Optional website analytics" : "We use cookies"}</h3>
              <button
                onClick={handleReject}
                className="text-white/40 hover:text-white/70 transition-colors"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-white/60 leading-relaxed mb-4">
              {analyticsMode ? "Help us understand visits to our public website. If you accept, we store a random browser identifier for up to 90 days and collect page views and coarse traffic categories. This is optional; you can change your choice in the Privacy Policy." : "We use cookies to improve your experience and personalize content. Website visitor analytics is not active on this deployment."}
            </p>
            {choiceError && <p className="text-xs text-amber-200 mb-3" role="alert">Your browser could not save this choice. Analytics requires explicit saved acceptance. Check your browser storage settings or change the preference in the Privacy Policy.</p>}
            <div className="flex items-center gap-2 flex-wrap">
              <Button
                onClick={handleAccept}
                size="sm"
                className="rounded-lg bg-gradient-to-r from-violet-500 to-fuchsia-500 text-white text-xs px-4 hover:opacity-90 border-0"
              >
                {analyticsMode ? "Accept analytics" : "Accept"}
              </Button>
              <Button
                onClick={handleReject}
                size="sm"
                variant="ghost"
                className="rounded-lg text-white/60 hover:text-white hover:bg-white/10 text-xs px-4"
              >
                {analyticsMode ? "Reject analytics" : "Reject"}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>}</>
  );
};
