import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { CONSENT_VERSION, campaignAttribution, campaignLink, parseSubscriberRequest, subscriberConsentState, type SubscriberConsentRecord } from "../src/lib/subscriber-consent";
const mocks=vi.hoisted(()=>({rpc:vi.fn(),auth:vi.fn(),limit:vi.fn()}));
vi.mock("@supabase/supabase-js",()=>({createClient:()=>({rpc:mocks.rpc})}));
vi.mock("../api/_lib/auth.js",()=>({verifyAuth:mocks.auth,unauthorized:(res:any)=>res.status(401).json({error:"Unauthorized"})}));
vi.mock("../api/_lib/rate-limit.js",()=>({isRateLimited:mocks.limit,getClientIp:()=>"synthetic",tooManyRequests:(res:any)=>res.status(429).json({error:"Limited"})}));
import handler from "../api/_lib/subscriber-consent";
const base={action:"request",username:"example-creator",expectedCreatorId:"10000000-0000-0000-0000-000000000001",email:" VISITOR@EXAMPLE.INVALID ",name:"Synthetic",consent:true,version:CONSENT_VERSION,attributionConsent:true,channel:"youtube",category:"workshop"};
const row:SubscriberConsentRecord={id:"id",email:"synthetic@example.invalid",name:null,source:"profile",subscribed_at:"2026-12-31",is_active:true,unsubscribed_at:null,consent_requested_at:null,consent_version:null,consent_creator_username:null,campaign_channel:null,campaign_category:null};
function res(){return {code:0,value:null as unknown,setHeader:vi.fn(),status(n:number){this.code=n;return this;},json(v:unknown){this.value=v;return this;},end(){return this;}};}
async function invoke(body:unknown){const response=res();await handler({method:"POST",headers:{},body} as any,response as any);return response;}
describe("creator consent request",()=>{
 it("mounts identity-keyed dashboards and creator/campaign-keyed requests, without sending/export",()=>{
  const dashboard=readFileSync(new URL("../src/pages/DashboardSubscribers.tsx",import.meta.url),"utf8");
  const collector=readFileSync(new URL("../src/components/profile/EmailCollector.tsx",import.meta.url),"utf8");
  expect(dashboard).toContain("key={user.id} ownerId={user.id}");
  expect(dashboard).toContain("expectedOwner:ownerId");
  expect(dashboard).toContain("user?.id!==ownerId");
  expect(dashboard).not.toMatch(/Export CSV|\.delete\(/);
  expect(collector).toContain("expectedCreatorId: creatorId");
  expect(collector).toContain("attributionConsent && Boolean(campaign)");
  expect(collector).toContain("useLocation()");
  expect(collector).not.toMatch(/You.re subscribed|\.insert\(/);
 });
 beforeEach(()=>{vi.clearAllMocks();vi.stubEnv("SUPABASE_URL","https://synthetic.invalid");vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY","synthetic-not-a-secret");mocks.limit.mockReturnValue(false);mocks.rpc.mockResolvedValue({data:true,error:null});mocks.auth.mockResolvedValue(null);});
 it("requires explicit opt-in and exact consent version",()=>{
  expect(parseSubscriberRequest({...base,consent:"true"})).toBeNull();
  expect(parseSubscriberRequest({...base,version:"legacy"})).toBeNull();
  expect(parseSubscriberRequest({...base,email:"bad"})).toBeNull();
  expect(parseSubscriberRequest({...base,expectedCreatorId:null})).toBeNull();
  expect(parseSubscriberRequest(base)?.email).toBe("visitor@example.invalid");
 });
 it("uses only fixed campaign values and additional opt-in",()=>{
  expect(campaignAttribution("contact@example.invalid","workshop",true)).toBeNull();
  expect(campaignAttribution("youtube","arbitrary-sensitive-string",true)).toBeNull();
  expect(campaignAttribution("youtube","workshop",false)).toBeNull();
  expect(parseSubscriberRequest({...base,attributionConsent:false})?.campaign).toBeNull();
  expect(campaignLink("example-creator","youtube","workshop")).toBe("https://sharethelink.app/example-creator?utm_source=youtube&stl_campaign=workshop");
  expect(campaignLink("../admin","youtube","workshop")).toBeNull();
 });
 it("legacy active is not evidence of consent and withdrawal takes precedence",()=>{
  expect(subscriberConsentState(row)).toBe("Legacy (unknown consent)");
  expect(subscriberConsentState({...row,is_active:false,consent_requested_at:"2027-01-01",consent_version:CONSENT_VERSION})).toBe("Request recorded (unverified)");
  expect(subscriberConsentState({...row,consent_requested_at:"2027-01-01",consent_version:CONSENT_VERSION,unsubscribed_at:"2027-01-01"})).toBe("Withdrawn");
 });
 it("refuses non-consented public requests and only reports generic success",async()=>{
  expect((await invoke({...base,consent:false})).code).toBe(400);
  expect(mocks.rpc).not.toHaveBeenCalled();
  const accepted=await invoke(base);
  expect(accepted.code).toBe(202);expect(accepted.value).toEqual({success:true});
  expect(mocks.rpc).toHaveBeenCalledWith("creator_email_request_v1",{p_username:base.username,p_expected_creator:base.expectedCreatorId,p_email:"visitor@example.invalid",p_name:"Synthetic",p_channel:"youtube",p_category:"workshop"});
  expect(mocks.auth).not.toHaveBeenCalled();
 });
 it("does not persist campaign without additional consent or expose DB errors",async()=>{
  await invoke({...base,attributionConsent:false});expect(mocks.rpc).toHaveBeenLastCalledWith("creator_email_request_v1",expect.objectContaining({p_channel:null,p_category:null}));
  mocks.rpc.mockResolvedValueOnce({data:null,error:{message:"private email synthetic@example.invalid"}});
  const failed=await invoke(base);expect(failed.code).toBe(503);expect(JSON.stringify(failed.value)).not.toContain("synthetic@example.invalid");
 });
 it("uses verified owner for withdrawal, never request-provided creator identity",async()=>{
  const id="12345678-abcd-abcd-abcd-123456789abc";
  expect((await invoke({action:"withdraw",id,creatorId:"other"})).code).toBe(401);
  expect(mocks.rpc).not.toHaveBeenCalled();
  mocks.auth.mockResolvedValueOnce({userId:"different-owner"});
  expect((await invoke({action:"withdraw",id,expectedOwner:"verified-owner"})).code).toBe(409);
  expect(mocks.rpc).not.toHaveBeenCalled();
  mocks.auth.mockResolvedValueOnce({userId:"verified-owner"});mocks.rpc.mockResolvedValueOnce({data:false,error:null});
  expect((await invoke({action:"withdraw",id,creatorId:"other",expectedOwner:"verified-owner"})).code).toBe(404);
  expect(mocks.rpc).toHaveBeenCalledWith("withdraw_creator_email_request_v1",{p_creator:"verified-owner",p_subscriber:id});
  mocks.auth.mockResolvedValueOnce({userId:"verified-owner"});
  expect((await invoke({action:"withdraw",id,expectedOwner:"verified-owner"})).code).toBe(200);
 });
});
