import {describe,expect,it,vi} from "vitest";
import {manualComposer,postText,readSharePrompt,shareUrl,starterCopy} from "../src/lib/share-agent";
import {openToken,sealToken,sendLinkedIn} from "../api/_lib/share-agent-linkedin";

const links=[{id:"one",title:"Workshop Booking",url:"https://example.org/reserve?ref=profile#booking"},
  {id:"two",title:"Studio (Q&A)",url:"https://example.org/studio"}];

describe("sharing prompt",()=>{
  it("resolves an exact saved title and multiple platforms without modifying the URL",()=>{
    expect(readSharePrompt("Share my Workshop Booking link on LinkedIn and X. Keep it friendly.",links,"",[])).toEqual({
      url:links[0].url,title:links[0].title,channels:["linkedin","x"],needsTimingReview:false,
    });
    expect(readSharePrompt("Share Studio (Q&A) to Discord",links,"",[]).url).toBe(links[1].url);
  });
  it("does not guess ambiguous links or destinations",()=>{
    expect(()=>readSharePrompt("Share Studio (Q&A) and Workshop Booking on Facebook",links,"",[])).toThrow("More than one");
    expect(()=>readSharePrompt("Share https://example.org/a https://example.org/b on LinkedIn",[],"",[])).toThrow("More than one");
    expect(()=>readSharePrompt("Share my mystery link on LinkedIn",links,"",[])).toThrow("Choose a saved link");
    expect(()=>readSharePrompt("Share my Workshop Booking",links,"",[])).toThrow("Name the platforms");
  });
  it("respects explicit selections and defers timed prompts",()=>{
    expect(readSharePrompt("Share Workshop Booking on LinkedIn tomorrow",links,"two",["whatsapp"])).toMatchObject({url:links[1].url,channels:["whatsapp"],needsTimingReview:true});
    expect(readSharePrompt("Publish this on Friday at 3pm",links,"one",["linkedin"]).needsTimingReview).toBe(true);
    expect(readSharePrompt("Share https://example.org/a?code=a! on LinkedIn",links,"",[]).url).toBe("https://example.org/a?code=a!");
  });
  it("only uses safe link schemes and separates media drafts from composers",()=>{
    expect(()=>shareUrl("javascript:alert(1)")).toThrow();
    expect(()=>shareUrl("https://user@example.org")).toThrow();
    expect(manualComposer("instagram",links[0].url,"hello")).toBeNull();
    const url=new URL(manualComposer("x",links[0].url,"hello")!);
    expect(url.searchParams.get("url")).toBe(links[0].url);
    expect(postText(" Nice post ",links[0].url)).toBe("Nice post\n\n"+links[0].url);
    expect(starterCopy("linkedin","Workshop","friendly")).toContain("useful");
  });
});

describe("LinkedIn publishing adapter",()=>{
  it("binds encrypted tokens to both the creator and member",()=>{
    const key=Buffer.alloc(32,4);
    const saved=sealToken(key,"userA","memberA","token");
    expect(saved).not.toContain("token");
    expect(openToken(key,"userA","memberA",saved)).toBe("token");
    expect(()=>openToken(key,"userB","memberA",saved)).toThrow();
    expect(()=>openToken(key,"userA","memberB",saved)).toThrow();
  });
  it("sends the reviewed text and URL to the fixed LinkedIn endpoint",async()=>{
    const sender=vi.fn().mockResolvedValue(new Response(null,{status:201,headers:{"x-restli-id":"urn:li:share:123"}}));
    await expect(sendLinkedIn("member","token","My caption",links[0].url,sender)).resolves.toEqual({status:"published",id:"urn:li:share:123"});
    const [target,request]=sender.mock.calls[0];
    expect(target).toBe("https://api.linkedin.com/v2/ugcPosts");
    expect(request.redirect).toBe("error");
    const body=JSON.parse(request.body);
    expect(body.author).toBe("urn:li:person:member");
    expect(body.specificContent["com.linkedin.ugc.ShareContent"]).toMatchObject({shareCommentary:{text:"My caption"},media:[{originalUrl:links[0].url}]});
  });
  it("does not treat missing receipts or network failures as delivered or retry them",async()=>{
    const sender=vi.fn().mockRejectedValueOnce(Error("timeout")).mockResolvedValueOnce(new Response(null,{status:201})).mockResolvedValueOnce(new Response(null,{status:403}));
    await expect(sendLinkedIn("member","token","Text",links[0].url,sender)).resolves.toEqual({status:"unknown",id:null});
    expect(sender).toHaveBeenCalledTimes(1);
    await expect(sendLinkedIn("member","token","Text",links[0].url,sender)).resolves.toEqual({status:"unknown",id:null});
    await expect(sendLinkedIn("member","token","Text",links[0].url,sender)).resolves.toEqual({status:"rejected",id:null});
  });
});
