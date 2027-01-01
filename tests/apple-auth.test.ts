import {describe,it,expect,vi} from "vitest";
import {readFileSync} from "node:fs";
import {createClient} from "@supabase/supabase-js";
import {appleBuildEnabled,providerEnabled,hasAppleProvider,verifiedAppleIdentity,validateAppleProfile,appleAttempt,validAppleAttempt,callbackCode,validatedAuthorizeUrl,beginAppleAuthorization,finishAppleAuthorization,APPLE_CALLBACK,type AppleStartPort,type AppleCallbackPort} from "../src/lib/apple-auth";
const read=(path:string)=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const now=1798768800000,origin="https://sharethelink.example.test",base="https://project.example.test",redirect=origin+APPLE_CALLBACK;
const authorized=(target=redirect)=>base+"/auth/v1/authorize?"+new URLSearchParams({provider:"apple",redirect_to:target,code_challenge:"a".repeat(43),code_challenge_method:"s256"});
const user={id:"apple-account",app_metadata:{provider:"apple",providers:["apple"]},identities:[{provider:"apple",id:"identity",identity_data:{sub:"apple-subject",email:"opaque@privaterelay.example.test",email_verified:true}}]};
function startPort():AppleStartPort{return {ready:vi.fn(async()=>true),activeAccount:vi.fn(async()=>null),remember:vi.fn(),clear:vi.fn(),requestOAuth:vi.fn(async()=>authorized())};}
function callbackPort():AppleCallbackPort{
 let value:string|null=appleAttempt(now),active:string|null=null;
 return {
  consumeAttempt:vi.fn(()=>{const old=value;value=null;return old;}),
  activeAccount:vi.fn(async()=>active),
  exchange:vi.fn(async()=>{active=user.id;return user.id;}),
  verifiedAccount:vi.fn(async()=>user),
  clearExchangeSession:vi.fn(async(expected)=>{if(active===expected)active=null;}),
 };
}
describe("Apple auth readiness and PKCE",()=>{
 it("is off by default and strict about public provider enablement",()=>{
  for(const bad of [undefined,null,false,true,"TRUE","false","1"])expect(appleBuildEnabled(bad)).toBe(false);
  expect(appleBuildEnabled("true")).toBe(true);
  for(const bad of [null,{},{"external":{"apple":"true"}},{"external":{"apple":false}}])expect(providerEnabled(bad)).toBe(false);
  expect(providerEnabled({external:{apple:true}})).toBe(true);
 });
 it("requires all three configured prerequisites before showing the button",()=>{
  const port=read("src/lib/apple-auth-port.ts");
  expect(port).toContain("if(!APPLE_FEATURE_ENABLED||!SUPABASE_URL||!SUPABASE_ANON_KEY)return false");
  expect(port).toContain('new URL("/auth/v1/settings",SUPABASE_URL)');
  expect(port).toContain('supabase.rpc("apple_signup_ready")');
  expect(port).toContain("return !error&&data===true");
  const button=read("src/components/AppleAuthButton.tsx");
  expect(button).toContain("if(!ready)return null");
 });
 it("fails closed if provider/migration not ready or account already active",async()=>{
  const p=startPort();p.ready=vi.fn(async()=>false);
  await expect(beginAppleAuthorization(p,origin,base,now)).rejects.toThrow("not configured");
  expect(p.requestOAuth).not.toHaveBeenCalled();
  p.ready=vi.fn(async()=>true);p.activeAccount=vi.fn(async()=>"existing");
  await expect(beginAppleAuthorization(p,origin,base,now)).rejects.toThrow("Already signed in");
  expect(p.requestOAuth).not.toHaveBeenCalled();
 });
 it("uses exact callback and S256 provider authorize URL, remembers no credentials",async()=>{
  const p=startPort();
  expect(await beginAppleAuthorization(p,origin,base,now)).toBe(authorized());
  expect(p.requestOAuth).toHaveBeenCalledExactlyOnceWith(redirect);
  expect(p.remember).toHaveBeenCalledExactlyOnceWith(appleAttempt(now));
  expect(appleAttempt(now)).not.toContain("token");
 });
 it("rejects foreign or non-PKCE redirects, wrong provider and open return targets",async()=>{
  const bad=[authorized().replace(base,"https://evil.example.test"),authorized().replace("provider=apple","provider=google"),authorized().replace("code_challenge_method=s256","code_challenge_method=plain"),authorized().replace("code_challenge="+"a".repeat(43),"code_challenge=x"),authorized("https://evil.example.test/auth/apple/callback"),base+"/auth/v1/authorize?provider=apple",authorized()+"&provider=google"];
  for(const candidate of bad)expect(validatedAuthorizeUrl(base,candidate,redirect)).toBeNull();
  const p=startPort();p.requestOAuth=vi.fn(async()=>bad[0]);
  await expect(beginAppleAuthorization(p,origin,base,now)).rejects.toThrow("Invalid authorization redirect");
  expect(p.clear).toHaveBeenCalledOnce();
 });
 it("accepts the actual installed Supabase SDK's network-free S256 authorization URL",async()=>{
  const values=new Map<string,string>();
  const fetch=vi.fn(async()=>{throw Error("Network forbidden in this fixture");});
  const client=createClient(base,"fixture-publishable-key",{global:{fetch:fetch as typeof globalThis.fetch},auth:{flowType:"pkce",persistSession:true,autoRefreshToken:false,detectSessionInUrl:false,storage:{getItem:key=>values.get(key)??null,setItem:(key,value)=>{values.set(key,value);},removeItem:key=>{values.delete(key);}}}});
  const {data,error}=await client.auth.signInWithOAuth({provider:"apple",options:{redirectTo:redirect,skipBrowserRedirect:true}});
  expect(error).toBeNull();
  expect(validatedAuthorizeUrl(base,data.url,redirect)).toBeTruthy();
  expect([...values.keys()].some(k=>k.endsWith("-code-verifier"))).toBe(true);
  expect(fetch).not.toHaveBeenCalled();
 });
 it("consumes callback once and verifies SDK session and Apple identity",async()=>{
  const p=callbackPort();
  expect(await finishAppleAuthorization(p,"?code=code","",now)).toBe(user.id);
  expect(p.exchange).toHaveBeenCalledExactlyOnceWith("code");
  expect(p.verifiedAccount).toHaveBeenCalledOnce();
  await expect(finishAppleAuthorization(p,"?code=code","",now)).rejects.toThrow("Start again");
  expect(p.exchange).toHaveBeenCalledOnce();
 });
 it.each(["?error=access_denied","?error_description=cancelled&code=code","?code=one&code=two","?code=","?access_token=bad&code=code","?next=https://evil.example.test"])("rejects malformed/cancelled callback %s",async search=>{
  const p=callbackPort();expect(callbackCode(search,"")).toBeNull();
  await expect(finishAppleAuthorization(p,search,"",now)).rejects.toThrow("Start again");
  expect(p.exchange).not.toHaveBeenCalled();
 });
 it("rejects missing, expired and future attempts and implicit URL token fragments",async()=>{
   const p=callbackPort();p.consumeAttempt=vi.fn(()=>null);
   await expect(finishAppleAuthorization(p,"?code=code","",now)).rejects.toThrow("Start again");
   expect(p.exchange).not.toHaveBeenCalled();
   expect(validAppleAttempt(appleAttempt(now-16*60*1000),now)).toBe(false);
   expect(validAppleAttempt(appleAttempt(now+1),now)).toBe(false);
   expect(callbackCode("?code=code","#access_token=secret")).toBeNull();
 });
 it("does not replace or sign out an active unrelated account",async()=>{
  const p=callbackPort();p.activeAccount=vi.fn(async()=>"existing");
  await expect(finishAppleAuthorization(p,"?code=code","",now)).rejects.toThrow("already active");
  expect(p.exchange).not.toHaveBeenCalled();expect(p.clearExchangeSession).not.toHaveBeenCalled();
 });
 it("signs out unsuccessful exchange only if it still owns the session",async()=>{
  const p=callbackPort();p.verifiedAccount=vi.fn(async()=>({...user,id:"different"}));
  await expect(finishAppleAuthorization(p,"?code=code","",now)).rejects.toThrow("could not be verified");
  expect(p.clearExchangeSession).toHaveBeenCalledExactlyOnceWith(user.id);
  const p2=callbackPort();p2.activeAccount=vi.fn().mockResolvedValueOnce(null).mockResolvedValue("new-session");
  p2.verifiedAccount=vi.fn(async()=>({...user,id:"different"}));
  await expect(finishAppleAuthorization(p2,"?code=code","",now)).rejects.toThrow("could not be verified");
  expect(p2.clearExchangeSession).not.toHaveBeenCalled();
 });
 it("accepts a stable verified Apple identity, never user metadata or unverified supplied email",()=>{
  expect(verifiedAppleIdentity(user)).toBe(true);
  expect(hasAppleProvider({user_metadata:{provider:"apple"}} as any)).toBe(false);
  expect(verifiedAppleIdentity({...user,identities:[{provider:"apple",id:"identity",identity_data:{sub:"apple-subject"}}]})).toBe(true);
  expect(verifiedAppleIdentity({...user,identities:[{provider:"apple",id:"identity",identity_data:{sub:"apple-subject",email:"unverified@example.test",email_verified:false}}]})).toBe(false);
  expect(verifiedAppleIdentity({...user,identities:[{provider:"apple",id:"identity",identity_data:{sub:"apple-subject",email:"unverified@example.test"}}]})).toBe(false);
  expect(verifiedAppleIdentity({...user,identities:[{provider:"google",id:"id",identity_data:{sub:"other",email_verified:true}}]})).toBe(false);
 });
 it("validates new public handles, reserved route names and display names",()=>{
  expect(validateAppleProfile("creator123","Public Name")).toBeNull();
  for(const bad of ["a","dashboard","auth","api","admin","Aaa","a-b","name@example.test","a".repeat(31)])expect(validateAppleProfile(bad,"Public Name")).toBeTruthy();
  for(const bad of [""," ","a","name@example.test","John\u0000Smith","a".repeat(61)])expect(validateAppleProfile("validhandle",bad)).toBeTruthy();
 });
 it("keeps normal email/password and old social callback behavior; dedicated Apple callback exchanges exactly once",()=>{
  const client=read("src/integrations/supabase/client.ts");
  expect(client).toContain("flowType: 'pkce'");
  expect(client).toContain("dashboard\\/social\\/callback");
  expect(client).toContain("auth\\/apple\\/callback");
  expect(read("src/pages/AppleAuthCallback.tsx")).toContain("history.replaceState");
  expect(JSON.parse(read("vercel.json")).headers.find((h:{source:string})=>h.source==="/auth/apple/callback").headers).toContainEqual({key:"Referrer-Policy",value:"no-referrer"});
  const port=read("src/lib/apple-auth-port.ts");
  expect(port).toContain('signInWithOAuth({provider:"apple"');
  expect(port).toContain("exchangeCodeForSession(code)");
  expect(port).not.toContain("linkIdentity");
  expect(port).not.toContain('.eq("email"');
  expect(read("src/pages/Login.tsx")).toContain("signInWithPassword");
  expect(read("src/pages/Signup.tsx")).toContain("supabase.auth.signUp");
  expect(read("src/components/ProtectedRoute.tsx")).toContain("AppleProfileGate key={user.id}");
  expect(read("src/hooks/useUserProfile.ts")).toContain("if(hasAppleProvider(user))");
 });
 it("SQL provisioning only uses trusted app metadata and own unclaimed profile",()=>{
  const sql=read("docs/sql/apple-auth-provisioning.sql");
  expect(sql).toContain("NEW.raw_app_meta_data->>'provider' = 'apple'");
  expect(sql).toContain("NEW.id, null, null, null");
  expect(sql).toContain("where p.user_id=current_user_id and p.username is null");
  expect(sql).toContain("security invoker");
  expect(sql).toContain("grant execute on function public.complete_apple_profile(text,text) to authenticated");
 });
});
