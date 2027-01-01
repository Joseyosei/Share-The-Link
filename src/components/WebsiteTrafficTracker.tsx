import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { coarseTrafficSource, getTrafficBrowserId, isTrafficOrigin, isTrafficPage, readTrafficConsent,
  TRAFFIC_CONSENT_EVENT, TRAFFIC_CONSENT_KEY, type TrafficConsent, type TrafficSource } from "@/lib/founder-website-traffic";

// Mounted once inside the router. Excludes dashboards, individual profiles, shops,
// forms, callbacks, localhost and preview deployments. No requests before consent.
export function WebsiteTrafficTracker() {
  const location = useLocation();
  const last = useRef<{ key: string; page: string } | null>(null);
  const source = useRef<TrafficSource | null>(null);
  useEffect(() => {
    if (!isTrafficOrigin(window.location.origin)) return;
    const record = () => {
      try {
        const consent: TrafficConsent = readTrafficConsent(window.localStorage);
        if (consent !== "accepted") {
          source.current = null;
          // Keep the last sent route, so consent toggling on one page cannot double-count it.
          return;
        }
        if (!isTrafficPage(location.pathname)) {
          last.current = null;
          return;
        }
        if (last.current?.page === location.pathname) return;
        const visitorId = getTrafficBrowserId(window.localStorage, Date.now(), () => crypto.randomUUID());
        if (!visitorId) return;
        // Initial attribution only after explicit consent; values are never transmitted verbatim.
        source.current ??= coarseTrafficSource(location.search, document.referrer);
        const body = { visitorId, eventId: crypto.randomUUID(), page: location.pathname, source: source.current };
        last.current = { key: location.key, page: location.pathname };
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
