import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { coarseTrafficSource, getTrafficBrowserId, trafficClientEnabled, trafficNavigation, readTrafficConsent,
  TRAFFIC_CONSENT_EVENT, TRAFFIC_CONSENT_KEY, type TrafficConsent, type TrafficSource } from "@/lib/founder-website-traffic";

// Mounted once inside the router. Excludes dashboards, individual profiles, shops,
// forms, callbacks, localhost and preview deployments. No requests before consent.
export function WebsiteTrafficTracker() {
  const location = useLocation();
  const last = useRef<string | null>(null);
  const source = useRef<TrafficSource | null>(null);
  useEffect(() => {
    if (!trafficClientEnabled(import.meta.env.VITE_FOUNDER_WEBSITE_ANALYTICS_ENABLED, window.location.origin)) return;
    const record = () => {
      try {
        const consent: TrafficConsent = readTrafficConsent(window.localStorage);
        const nav = trafficNavigation(last.current, location.pathname, consent);
        last.current = nav.sentPath;
        if (consent !== "accepted") source.current = null;
        if (!nav.shouldRecord) return;
        const visitorId = getTrafficBrowserId(window.localStorage, Date.now(), () => crypto.randomUUID());
        if (!visitorId) return;
        // Initial attribution only after explicit consent; values are never transmitted verbatim.
        source.current ??= coarseTrafficSource(location.search, document.referrer);
        const body = { visitorId, eventId: crypto.randomUUID(), page: location.pathname, source: source.current };
        last.current = location.pathname;
        void fetch("/api/analytics-data?scope=website-traffic", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body), credentials: "omit", cache: "no-store",
          referrerPolicy: "no-referrer", keepalive: true,
        }).catch(() => { /* no background retry or disruption */ });
      } catch { /* private-mode storage/crypto or network unavailable */ }
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === TRAFFIC_CONSENT_KEY || event.key === null) record();
    };
    record();
    window.addEventListener(TRAFFIC_CONSENT_EVENT, record);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(TRAFFIC_CONSENT_EVENT, record);
      window.removeEventListener("storage", onStorage);
    };
  }, [location.key, location.pathname, location.search]);
  return null;
}
