import { describe,it,expect,vi,beforeEach } from "vitest";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { TRAFFIC_CONSENT_KEY,TRAFFIC_ID_KEY,TRAFFIC_MAX_AGE_MS,readTrafficConsent,writeTrafficConsent,getTrafficBrowserId,
  isTrafficOrigin,isTrafficPage,trafficClientEnabled,trafficNavigation,coarseTrafficSource,parseTrafficEvent,parseTrafficSnapshot } from "../src/lib/founder-website-traffic";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { WebsiteTrafficCard } from "../src/components/admin/WebsiteTrafficCard";
const mocks=vi.hoisted(()=>({rpc:vi.fn(),rate:vi.fn(),client:vi.fn()}));
vi.mock("@supabase/supabase-js",()=>({createClient: mocks.client}));
vi.mock("../api/_lib/rate-limit.js",()=>({isRateLimited:mocks.rate,tooManyRequests:(res:any)=>res.status(429).json({error:"limited"})}));
import handler,{websiteTrafficEnabled} from "../api/_lib/founder-website-traffic";
const a="00000000-0000-4000-8000-000000000001", b="00000000-0000-4000-8000-000000000002", c="00000000-0000-4000-8000-000000000003";
const memory=()=>{
  const data=new Map<string,string>();
  return {getItem:(key:string)=>data.get(key)??null,setItem:(key:string,value:string)=>{data.set(key,value);},removeItem:(key:string)=>{data.delete(key);}};
};
const valid={visitorId:a,eventId:b,page:"/pricing",source:"search"};
const digest=(s:string)=>createHash("sha256").update(s).digest("hex");
const read=(p:string)=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
describe("website traffic consent and payload",()=>{
  it("does not create an ID from the previous generic consent or before explicit choice",()=>{
    const storage=memory();storage.setItem("stl-cookie-consent","accepted");
    const random=vi.fn(()=>a);
    expect(getTrafficBrowserId(storage,0,random)).toBeNull();
    expect(random).not.toHaveBeenCalled();expect(storage.getItem(TRAFFIC_ID_KEY)).toBeNull();
  });
  it("reuses the consenting browser ID, expires it at 90 days, removes it on rejection",()=>{
    const storage=memory();expect(writeTrafficConsent(storage,"accepted")).toBe(true);
    expect(getTrafficBrowserId(storage,0,()=>a)).toBe(a);
    expect(getTrafficBrowserId(storage,TRAFFIC_MAX_AGE_MS-1,()=>b)).toBe(a);
    expect(getTrafficBrowserId(storage,TRAFFIC_MAX_AGE_MS,()=>b)).toBe(b);
    expect(writeTrafficConsent(storage,"rejected")).toBe(true);
    expect(storage.getItem(TRAFFIC_ID_KEY)).toBeNull();
    expect(getTrafficBrowserId(storage,TRAFFIC_MAX_AGE_MS+1,()=>c)).toBeNull();
    expect(writeTrafficConsent(storage,"accepted")).toBe(true);
    expect(getTrafficBrowserId(storage,TRAFFIC_MAX_AGE_MS+1,()=>c)).toBe(c);
  });
  it("fails closed on blocked storage and malformed IDs",()=>{
    expect(getTrafficBrowserId({getItem(){throw Error("blocked");},setItem(){throw Error("blocked");},removeItem(){throw Error("blocked");}},0,()=>a)).toBeNull();
    const storage=memory();storage.setItem(TRAFFIC_CONSENT_KEY,"accepted");storage.setItem(TRAFFIC_ID_KEY,"bad");
    expect(getTrafficBrowserId(storage,1,()=>a)).toBe(a);
    const rejectFails={getItem:storage.getItem,setItem(){throw Error("blocked");},removeItem(){throw Error("blocked");}};
    expect(writeTrafficConsent(rejectFails,"rejected")).toBe(false);
    expect(readTrafficConsent(rejectFails)).toBe("rejected");
    expect(getTrafficBrowserId(rejectFails,2,()=>b)).toBeNull();
  });
  it("allows only official hostnames and explicit public routes",()=>{
    expect(isTrafficOrigin("https://sharethelink.app")).toBe(true);
    expect(isTrafficOrigin("https://www.sharethelink.app")).toBe(true);
    for(const origin of ["https://evil.sharethelink.app","https://sharethelink.app.evil.test","http://localhost:5173","https://preview.vercel.app"])expect(isTrafficOrigin(origin)).toBe(false);
    expect(isTrafficPage("/pricing")).toBe(true);
    for(const route of ["/admin","/dashboard/admin","/username","/site/username","/form/id","/auth/callback","/pricing?secret=x","/live/name","/shop/name"])expect(isTrafficPage(route)).toBe(false);
  });
  it("converts only fixed source categories, ignoring private arbitrary campaign tags and full referrers",()=>{
    expect(coarseTrafficSource("?utm_medium=qr&utm_campaign=private-name","")).toBe("qr");
    expect(coarseTrafficSource("?utm_medium=person@example.com","https://www.google.co.uk/search?q=private")).toBe("search");
    expect(coarseTrafficSource("","https://m.instagram.com/p/private")).toBe("social");
    expect(coarseTrafficSource("?utm_campaign=private","https://instagram.com.evil.test/a")).toBe("direct_or_other");
  });
  it("rejects extra fields, invalid UUIDs, unrecognised routes and arbitrary sources",()=>{
    expect(parseTrafficEvent(valid)).toEqual(valid);
    for(const x of [null,[],{...valid,ip:"private"},{...valid,eventId:"random"},{...valid,page:"/user"},{...valid,source:"raw campaign"},{...valid,source:"https://private.test"}])expect(parseTrafficEvent(x)).toBeNull();
  });
  it("counts return navigation after rejected/private pages but not same-page consent toggles",()=>{
    expect(trafficNavigation(null,"/pricing","accepted")).toEqual({sentPath:null,shouldRecord:true});
    expect(trafficNavigation("/pricing","/pricing","rejected")).toEqual({sentPath:"/pricing",shouldRecord:false});
    expect(trafficNavigation("/pricing","/pricing","accepted")).toEqual({sentPath:"/pricing",shouldRecord:false});
    const gone=trafficNavigation("/pricing","/dashboard/admin","rejected");
    expect(gone).toEqual({sentPath:null,shouldRecord:false});
    expect(trafficNavigation(gone.sentPath,"/pricing","accepted").shouldRecord).toBe(true);
    expect(trafficClientEnabled(undefined,"https://sharethelink.app")).toBe(false);
    expect(trafficClientEnabled("true","https://preview.vercel.app")).toBe(false);
    expect(trafficClientEnabled("true","https://sharethelink.app")).toBe(true);
  });
  it("tracks only once per current path and omits credentials and referrers",()=>{
    const source=read("src/components/WebsiteTrafficTracker.tsx");
    expect(source).toContain('trafficNavigation(last.current, location.pathname, consent)');
    expect(source).toContain("VITE_FOUNDER_WEBSITE_ANALYTICS_ENABLED");
    expect(source).toContain('credentials: "omit"');
    expect(source).toContain('referrerPolicy: "no-referrer"');
    expect(source).not.toContain("authFetch");
    expect(read("src/components/CookieConsent.tsx")).toContain("<WebsiteTrafficTracker />");
  });
});
describe("public website telemetry API entry point",()=>{
  const response=()=>{const out:any={code:0,payload:null,setHeader:vi.fn(),status(n:number){this.code=n;return this;},json(x:unknown){this.payload=x;return this;}};return out;};
  const request=(body:any=valid,headers:any={},method="POST")=>({method,body,headers:{origin:"https://sharethelink.app","content-type":"application/json","sec-fetch-site":"same-origin",...headers}});
  beforeEach(()=>{vi.resetAllMocks();vi.stubEnv("VERCEL_ENV","production");vi.stubEnv("FOUNDER_WEBSITE_ANALYTICS_ENABLED","true");mocks.rate.mockReturnValue(false);mocks.client.mockReturnValue({rpc:mocks.rpc});mocks.rpc.mockResolvedValue({data:true,error:null});});
  it("is disabled unless explicitly enabled in production, never Preview",async()=>{
    expect(websiteTrafficEnabled({VERCEL_ENV:"preview",FOUNDER_WEBSITE_ANALYTICS_ENABLED:"true"})).toBe(false);
    expect(websiteTrafficEnabled({VERCEL_ENV:"production"})).toBe(false);
    vi.stubEnv("VERCEL_ENV","preview");
    const res=response();await handler(request() as any,res);
    expect(res.code).toBe(503);expect(mocks.client).not.toHaveBeenCalled();
  });
  it("rejects cross-site, malformed or oversize requests without calls to the database",async()=>{
    for(const [req,status] of [[request(valid,{origin:"https://evil.test"}),403],[request(valid,{"sec-fetch-site":"cross-site"}),403],[request(valid,{"content-type":"text/plain"}),415],[request(valid,{"content-length":"2000"}),413],[request({...valid,email:"private"}),400],[request(valid,{},"GET"),405]] as const){
      const res=response();await handler(req as any,res);expect(res.code).toBe(status);
    }
    expect(mocks.client).not.toHaveBeenCalled();
  });
  it("uses hashes, coarse page/source, service-role RPC and stable idempotency key",async()=>{
    for(const _ of [1,2]){const res=response();await handler(request() as any,res);expect(res.code).toBe(200);}
    expect(mocks.rpc.mock.calls).toEqual(Array(2).fill(["record_founder_website_visit",{p_visitor_hash:digest(a),p_event_hash:digest(b),p_page:"pricing",p_source:"search"}]));
    expect(JSON.stringify(mocks.rpc.mock.calls)).not.toContain(a);
    expect(JSON.stringify(mocks.rpc.mock.calls)).not.toContain("/pricing");
  });
  it("reports unavailable when the database / migration or collection limit fails, and throttles",async()=>{
    mocks.rpc.mockResolvedValue({error:{code:"PGRST202"}});
    const res=response();await handler(request() as any,res);expect(res.code).toBe(503);
    mocks.rate.mockReturnValue(true);const throttled=response();await handler(request() as any,throttled);expect(throttled.code).toBe(429);
  });
});
describe("founder aggregate display",()=>{
  const sample={uniqueBrowsers:2,pageViews:4,pricingBrowsers:1,signupBrowsers:1,trackingSince:"2027-01-01T00:00:00Z",dailyCapReached:false,sourceViews:{search:2,social:1,email:0,qr:1,partner:0,direct_or_other:0}};
  it("doesn't accept malformed or fabricated zero snapshots; allows real zero after instrumentation",()=>{
    expect(parseTrafficSnapshot(sample)).toEqual(sample);
    expect(parseTrafficSnapshot({...sample,trackingSince:null})).toBeNull();
    expect(parseTrafficSnapshot({...sample,uniqueBrowsers:5})).toBeNull();
    expect(parseTrafficSnapshot({...sample,sourceViews:{...sample.sourceViews,qr:0}})).toBeNull();
    expect(parseTrafficSnapshot({...sample,uniqueBrowsers:0,pageViews:0,pricingBrowsers:0,signupBrowsers:0,sourceViews:{search:0,social:0,email:0,qr:0,partner:0,direct_or_other:0}})).not.toBeNull();
  });
  it("renders measured data, window and caveats at the actual dashboard card entry point",()=>{
    const output=renderToStaticMarkup(createElement(WebsiteTrafficCard,{data:sample,days:7,generatedAt:"2027-01-01T01:00:00Z"}));
    for(const content of ["Website visitors","last 7 days","Unique consenting browsers","Website page views","Pricing page browsers","Signup page browsers","Partial reporting window","not verified people","not completed registrations"])expect(output).toContain(content);
    const unavailable=renderToStaticMarkup(createElement(WebsiteTrafficCard,{data:null,days:30,generatedAt:"2027-01-01T01:00:00Z"}));
    expect(unavailable).toContain("Unavailable until");
    expect(unavailable).not.toContain("Unique consenting browsers");
  });
  it("keeps aggregate server-authorised and preserves the API function budget",()=>{
    const source=read("api/_lib/founder-intelligence.ts");
    expect(source.indexOf('admin?.role !== "super_admin"')).toBeLessThan(source.indexOf('db.rpc("founder_website_traffic_snapshot"'));
    expect(source).toContain("p_admin: auth.userId");
    expect(source).toContain("websiteTrafficEnabled()");
    expect(read("api/analytics-data.ts")).toContain('if (req.query.scope === "website-traffic") return websiteTrafficHandler(req,res)');
    expect(read("src/components/admin/FounderIntelligence.tsx")).toContain("<WebsiteTrafficCard");
  });
});
