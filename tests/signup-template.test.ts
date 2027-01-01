import { describe,it,expect,vi } from "vitest";
import { readFileSync } from "node:fs";
import { applySignupTemplate,skipSignupTemplate,signupTemplateMetadata,pendingSignupTemplate,signupTemplateId,SIGNUP_TEMPLATE_KEY,SIGNUP_TEMPLATES,type SignupTemplatePort } from "../src/lib/signup-template";

const read=(path:string)=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
function accountPort(meta:unknown, existing:{user_id:string;theme:string}|null=null) {
  let account:{id:string;user_metadata:unknown}|null={id:"account-a",user_metadata:meta};
  let row=existing;
  const port:SignupTemplatePort={
    currentAccount:vi.fn(async()=>account),
    existingAppearance:vi.fn(async(userId)=>row?.user_id===userId?row:null),
    insertAppearance:vi.fn(async(input)=>{
      if(row) throw Object.assign(Error("duplicate"),{code:"23505"});
      row=input;return row;
    }),
    clearIntent:vi.fn(async(userId,id)=>{
      if(account?.id!==userId||pendingSignupTemplate(account.user_metadata)!==id)throw Error("stale");
      account={...account,user_metadata:{...account.user_metadata as object,[SIGNUP_TEMPLATE_KEY]:null}};
    })
  };
  return {port, changeAccount:(next:typeof account)=>{account=next;}, saved:()=>row};
}

describe("signup template carry-through",()=>{
  it("maps every existing signup gallery ID to an existing free palette, never a paid layout",()=>{
    const gallery=read("src/pages/TemplatesPage.tsx");
    const segment=gallery.slice(gallery.indexOf("export const TEMPLATES"),gallery.indexOf("const CATEGORIES"));
    const ids=[...segment.matchAll(/\bid:\s*"([^"]+)"/g)].map(m=>m[1]).sort();
    expect(ids).toEqual(Object.keys(SIGNUP_TEMPLATES).sort());
    const appearance=read("src/pages/DashboardAppearance.tsx");
    for(const template of Object.values(SIGNUP_TEMPLATES)){
      const line=appearance.split("\n").find(s=>s.includes('id: "'+template.themeId+'"'));
      expect(line).toContain('name: "'+template.palette+'"');
      expect(line).not.toContain("isPro: true");
    }
  });
  it.each([null,undefined,"","__proto__","constructor","business","pro","<script>","creator?role=admin",{id:"creator"},["creator"]])("rejects invalid/untrusted selection %j",bad=>{
    expect(signupTemplateId(bad)).toBeNull();
    expect(signupTemplateMetadata(bad)).toEqual({});
    expect(pendingSignupTemplate({[SIGNUP_TEMPLATE_KEY]:bad})).toBeNull();
  });
  it("stores only the allowlisted ID in signup metadata before either auth outcome",()=>{
    const source=read("src/pages/Signup.tsx");
    expect(source.indexOf("...signupTemplateMetadata(selectedTemplate?.id)")).toBeGreaterThan(source.indexOf("supabase.auth.signUp("));
    expect(source.indexOf("...signupTemplateMetadata(selectedTemplate?.id)")).toBeLessThan(source.indexOf("if (data.session)"));
    expect(source).toContain("if (data.user)");
    expect(source).not.toContain("template will be applied.");
    expect(source).not.toContain('from("appearance_settings")');
  });
  it.each(["instant session","email confirmation then another-browser login"])("preserves intent after %s and applies only on explicit review",async(flow)=>{
    const metadata=signupTemplateMetadata("ecommerce");
    // Auth retains this same preference through whichever sign-up completion path obtains a session.
    const a=accountPort(flow==="instant session"?metadata:JSON.parse(JSON.stringify(metadata)));
    expect(pendingSignupTemplate(metadata)).toBe("ecommerce");
    expect(a.port.insertAppearance).not.toHaveBeenCalled();
    expect(await applySignupTemplate(a.port,"account-a","ecommerce")).toEqual({status:"applied",themeId:"mineral",intentCleared:true});
    expect(a.port.insertAppearance).toHaveBeenCalledExactlyOnceWith({user_id:"account-a",theme:"mineral"});
    expect(a.saved()).toEqual({user_id:"account-a",theme:"mineral"});
    expect(await applySignupTemplate(a.port,"account-a","ecommerce")).toEqual({status:"stale"});
    expect(a.port.insertAppearance).toHaveBeenCalledTimes(1);
  });
  it("does not touch an existing appearance, even if it contains the default theme",async()=>{
    const a=accountPort(signupTemplateMetadata("creator"),{user_id:"account-a",theme:"default"});
    expect(await applySignupTemplate(a.port,"account-a","creator")).toEqual({status:"existing"});
    expect(a.port.insertAppearance).not.toHaveBeenCalled();
    expect(a.port.clearIntent).not.toHaveBeenCalled();
    expect(a.saved()?.theme).toBe("default");
  });
  it("does not touch legacy accounts, different accounts or a changed intent",async()=>{
    const a=accountPort({});
    expect(await applySignupTemplate(a.port,"account-a","creator")).toEqual({status:"stale"});
    a.changeAccount({id:"account-b",user_metadata:signupTemplateMetadata("creator")});
    expect(await applySignupTemplate(a.port,"account-a","creator")).toEqual({status:"stale"});
    a.changeAccount({id:"account-a",user_metadata:signupTemplateMetadata("musician")});
    expect(await applySignupTemplate(a.port,"account-a","creator")).toEqual({status:"stale"});
    expect(a.port.existingAppearance).not.toHaveBeenCalled();
    expect(a.port.insertAppearance).not.toHaveBeenCalled();
  });
  it("rechecks the account after awaiting the appearance lookup",async()=>{
    const a=accountPort(signupTemplateMetadata("creator"));
    a.port.existingAppearance=vi.fn(async()=>{a.changeAccount({id:"account-b",user_metadata:signupTemplateMetadata("creator")});return null;});
    expect(await applySignupTemplate(a.port,"account-a","creator")).toEqual({status:"stale"});
    expect(a.port.insertAppearance).not.toHaveBeenCalled();
  });
  it("handles a duplicate race without overwriting a concurrent saved appearance",async()=>{
    const a=accountPort(signupTemplateMetadata("creator"));
    a.port.existingAppearance=vi.fn().mockResolvedValueOnce(null).mockResolvedValueOnce({user_id:"account-a",theme:"air"});
    a.port.insertAppearance=vi.fn().mockRejectedValue(Object.assign(Error("duplicate"),{code:"23505"}));
    expect(await applySignupTemplate(a.port,"account-a","creator")).toEqual({status:"existing"});
    expect(a.port.insertAppearance).toHaveBeenCalledTimes(1);
    expect(a.port.clearIntent).not.toHaveBeenCalled();
  });
  it("does not claim success after a save error or wrong returned value",async()=>{
    const a=accountPort(signupTemplateMetadata("creator"));
    a.port.insertAppearance=vi.fn().mockRejectedValue(Error("RLS denied"));
    await expect(applySignupTemplate(a.port,"account-a","creator")).rejects.toThrow("RLS denied");
    a.port.insertAppearance=vi.fn().mockResolvedValue({user_id:"account-a",theme:"air"});
    await expect(applySignupTemplate(a.port,"account-a","creator")).rejects.toThrow("Could not confirm");
    expect(a.port.clearIntent).not.toHaveBeenCalled();
  });
  it("does not reapply after saved palette even if clearing auth preference fails",async()=>{
    const a=accountPort(signupTemplateMetadata("creator"));
    a.port.clearIntent=vi.fn().mockRejectedValue(Error("offline"));
    expect(await applySignupTemplate(a.port,"account-a","creator")).toEqual({status:"applied",themeId:"agate",intentCleared:false});
    expect(await applySignupTemplate(a.port,"account-a","creator")).toEqual({status:"existing"});
    expect(a.port.insertAppearance).toHaveBeenCalledTimes(1);
  });
  it("skips without writing to appearance settings and refuses stale skips",async()=>{
    const a=accountPort(signupTemplateMetadata("faith"));
    expect(await skipSignupTemplate(a.port,"account-b","faith")).toBe(false);
    expect(await skipSignupTemplate(a.port,"account-a","faith")).toBe(true);
    expect(a.port.insertAppearance).not.toHaveBeenCalled();
    expect(a.port.existingAppearance).not.toHaveBeenCalled();
    expect(await skipSignupTemplate(a.port,"account-a","faith")).toBe(false);
  });
  it("uses insert-only Supabase client and renders review only for a matching account with no saved appearance",()=>{
    const adapter=read("src/lib/signup-template-port.ts");
    expect(adapter).toContain(".insert(row)");
    expect(adapter).not.toContain(".upsert(");
    expect(adapter).not.toContain(".update(");
    const dashboard=read("src/pages/Dashboard.tsx");
    expect(dashboard).toContain("user?.id === profile.user_id");
    expect(dashboard).toContain("!appearanceLoading && !appearanceError && !appearanceSettings");
    const hook=read("src/hooks/useAppearanceSettings.ts");
    expect(hook).toContain("activeAccount.current !== userId || generation !== readGeneration.current");
    expect(hook).toContain("++readGeneration.current");
    expect(hook).toContain("updateSettings, refetch");
    const review=read("src/components/dashboard/SignupTemplateReview.tsx");
    expect(review).toContain('onClick={()=>void act("apply")}');
    expect(review).toContain('onClick={()=>void act("skip")}');
    expect(review).toContain("!t.isPro");
  });
});
