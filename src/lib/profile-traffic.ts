export const ANALYTICS_CONSENT_EVENT = "stl:analytics-consent";

export function profileDestination(value:string):string|null {
  try {
    const parsed = new URL(value);
    return ["https:","http:","mailto:","tel:"].includes(parsed.protocol) && !parsed.username && !parsed.password ? parsed.href : null;
  } catch { return null; }
}

export function profileTrafficEvent(creatorId:string, kind:"profile_view"|"link_click", linkId?:string) {
  try {
    if (localStorage.getItem("stl-cookie-consent") !== "accepted") return false;
    let visitorId = localStorage.getItem("stl_visitor_id");
    if (!visitorId) {
      visitorId = crypto.randomUUID();
      localStorage.setItem("stl_visitor_id",visitorId);
    }
    const referrer = document.referrer ? new URL(document.referrer).origin : null;
    void fetch("/api/track-event", {
      method:"POST", headers:{"Content-Type":"application/json"}, keepalive:true,
      body:JSON.stringify({event_type:kind,user_id:creatorId,link_id:linkId,visitor_id:visitorId,referrer}),
    }).catch(()=>{ /* An analytics failure must never block the public page. */ });
    return true;
  } catch { return false; /* Storage may be denied by the browser. */ }
}
