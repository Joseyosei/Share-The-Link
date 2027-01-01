import { describe, it, expect, vi } from "vitest";
import { readFileSync } from "node:fs";
import { buildAutoReplyDraft, requireSavedDraft } from "../src/lib/auto-reply-draft";
import { utcBookingDate, readFreeBookingSlots, submitFreeBookingRequest } from "../src/lib/booking-reliability";
import teamInvite from "../api/send-team-invite";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { TipJar } from "../src/components/profile/TipJar";

const input = { creatorId:"creator", serviceId:"svc", price:0, date:"2027-01-05", time:"09:30", name:" Test ", email:"test@example.invalid", notes:" synthetic " };
const reply = { platform:"instagram", keyword:" LINK ", reply:" Draft ", includeLink:true, linkUrl:"https://example.invalid/", matchType:"contains" } as const;
const read = (path:string) => readFileSync(new URL("../"+path,import.meta.url),"utf8");

describe("profile tip and native booking reliability", () => {
  it("renders a truthful status instead of payment controls", () => {
    const html = renderToStaticMarkup(createElement(TipJar,{username:"fixture",customMessage:"Support me"}));
    expect(html).toContain("Tip payments are not available");
    expect(html).toContain("Support me");
    expect(html).not.toContain("<input");
    expect(html).not.toContain("<button");
    expect(html).not.toContain("Thank you");
  });
  it("lists only canonical times and denies invalid or failed slot responses",()=>{
    expect(readFreeBookingSlots({data:["10:00","09:30","10:00"],error:null})).toEqual(["09:30","10:00"]);
    expect(()=>readFreeBookingSlots({data:["25:00"],error:null})).toThrow();
    expect(()=>readFreeBookingSlots({data:null,error:"offline"})).toThrow();
    expect(utcBookingDate(1,new Date("2026-12-31T23:00:00Z"))).toBe("2027-01-01");
  });
  it("sends only free booking requests with server-derived pricing, never marks payment or confirmation", async()=>{
    const call=vi.fn(async()=>({data:true,error:null}));
    await expect(submitFreeBookingRequest({...input,price:10},call)).rejects.toThrow("Paid booking");
    await expect(submitFreeBookingRequest({...input,email:"invalid"},call)).rejects.toThrow();
    expect(call).not.toHaveBeenCalled();
    await expect(submitFreeBookingRequest(input,call)).resolves.toBe("requested");
    expect(call).toHaveBeenCalledExactlyOnceWith({p_creator:"creator",p_service:"svc",p_date:"2027-01-05",p_time:"09:30",p_name:"Test",p_email:"test@example.invalid",p_notes:"synthetic"});
    await expect(submitFreeBookingRequest(input,async()=>({data:false,error:null}))).rejects.toThrow("not confirmed");
    await expect(submitFreeBookingRequest(input,async()=>({data:true,error:"transport"}))).rejects.toThrow("not confirmed");
  });
  it("makes no direct bookings insert or unverified email call from widget",()=>{
    const widget=read("src/components/BookingWidget.tsx");
    expect(widget).toContain('rpc("request_free_booking"');
    expect(widget).not.toContain('.from("bookings")');
    expect(widget).not.toContain('functions.invoke');
    expect(widget).toContain("Pending creator confirmation");
  });
});
describe("draft-only replies",()=>{
  it("validates owner, bounded fields and safe link; always writes inactive",()=>{
    expect(buildAutoReplyDraft("owner",reply)).toEqual({user_id:"owner",platform:"instagram",trigger_keyword:"link",reply_message:"Draft",include_link:true,link_url:"https://example.invalid/",is_active:false,match_type:"contains"});
    expect(()=>buildAutoReplyDraft("",reply)).toThrow();
    for(const linkUrl of ["javascript:alert(1)","http://example.invalid", "https://user:pass@example.invalid"]) expect(()=>buildAutoReplyDraft("owner",{...reply,linkUrl})).toThrow();
    expect(()=>buildAutoReplyDraft("owner",{...reply,reply:"x".repeat(2001)})).toThrow();
    expect(requireSavedDraft({data:{id:"stored"},error:null})).toBe("stored");
    expect(()=>requireSavedDraft({data:null,error:null})).toThrow();
    expect(()=>requireSavedDraft({data:{id:"stored"},error:"failure"})).toThrow();
  });
});
describe("unavailable email transports",()=>{
  it("real team endpoint refuses POST and never calls a delivery provider",async()=>{
    const network=vi.fn();
    vi.stubGlobal("fetch",network);
    try {
      const res={setHeader:vi.fn(),status:vi.fn(),json:vi.fn(),end:vi.fn()};
      res.status.mockReturnValue(res);
      await teamInvite({method:"POST",body:{memberEmail:"test@example.invalid",role:"admin"}} as never,res as never);
      expect(res.status).toHaveBeenCalledWith(503);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({success:false,emailSent:false}));
      expect(network).not.toHaveBeenCalled();
      await teamInvite({method:"GET"} as never,res as never);
      expect(res.status).toHaveBeenCalledWith(405);
    } finally {vi.unstubAllGlobals();}
  });
  it("actual booking email function rejects without any external requests",async()=>{
    let handler:((req:Request)=>Response)|null=null;
    const network=vi.fn();
    vi.stubGlobal("fetch",network);
    vi.stubGlobal("Deno",{serve:(registered:(req:Request)=>Response)=>{handler=registered;}});
    try {
      await import("../supabase/functions/send-booking-email/index");
      expect(handler).toBeTypeOf("function");
      const response=await handler!(new Request("https://example.invalid",{method:"POST",body:'{"clientEmail":"test@example.invalid"}'}));
      expect(response.status).toBe(503);
      expect(await response.json()).toMatchObject({success:false,emailSent:false});
      expect(network).not.toHaveBeenCalled();
    } finally {vi.unstubAllGlobals();}
  });
});
