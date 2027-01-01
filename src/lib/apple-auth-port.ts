import { supabase,SUPABASE_URL,SUPABASE_ANON_KEY } from "@/integrations/supabase/client";
import { APPLE_ATTEMPT_KEY,appleBuildEnabled,providerEnabled,beginAppleAuthorization,finishAppleAuthorization,verifiedAppleIdentity } from "@/lib/apple-auth";

export const APPLE_FEATURE_ENABLED=appleBuildEnabled(import.meta.env.VITE_APPLE_AUTH_ENABLED);

/** This is public Auth configuration, not the service role or Apple credentials. */
export async function appleAuthReady(signal?:AbortSignal){
  if(!APPLE_FEATURE_ENABLED||!SUPABASE_URL||!SUPABASE_ANON_KEY)return false;
  try{
    const result=await fetch(new URL("/auth/v1/settings",SUPABASE_URL),{headers:{apikey:SUPABASE_ANON_KEY},signal,cache:"no-store"});
    if(!result.ok||!providerEnabled(await result.json()))return false;
    let request=supabase.rpc("apple_signup_ready");
    if(signal)request=request.abortSignal(signal);
    const {data,error}=await request;
    return !error&&data===true;
  }catch{return false;}
}
async function activeAccount(){
  const {data:{session},error}=await supabase.auth.getSession();
  if(error)throw error;
  return session?.user.id??null;
}
export async function startAppleSignIn(){
  const url=await beginAppleAuthorization({
    ready:()=>appleAuthReady(AbortSignal.timeout(8000)),
    activeAccount,
    remember:attempt=>sessionStorage.setItem(APPLE_ATTEMPT_KEY,attempt),
    clear:()=>sessionStorage.removeItem(APPLE_ATTEMPT_KEY),
    requestOAuth:async redirectTo=>{
      const {data,error}=await supabase.auth.signInWithOAuth({provider:"apple",options:{redirectTo,skipBrowserRedirect:true}});
      if(error||!data.url)throw Error("Apple sign-in could not start.");
      return data.url;
    },
  },window.location.origin,SUPABASE_URL,Date.now());
  window.location.assign(url);
}

export async function completeAppleSignIn(search:string,hash:string){
  if(!APPLE_FEATURE_ENABLED)throw Error("Apple sign-in is not configured.");
  return finishAppleAuthorization({
    consumeAttempt:()=>{
      const value=sessionStorage.getItem(APPLE_ATTEMPT_KEY);
      sessionStorage.removeItem(APPLE_ATTEMPT_KEY);
      return value;
    },
    activeAccount,
    exchange:async code=>{
      const {data,error}=await supabase.auth.exchangeCodeForSession(code);
      if(error||!data.session)throw Error("Apple sign-in did not complete.");
      return data.session.user.id;
    },
    verifiedAccount:async()=>{
      const {data:{user},error}=await supabase.auth.getUser();
      if(error)throw error;
      return user;
    },
    clearExchangeSession:async expectedId=>{
      if(await activeAccount()===expectedId)await supabase.auth.signOut({scope:"local"});
    }
  },search,hash,Date.now());
}

/** Query only the current owner's profile handle; never query by Apple email or provider subject. */
export async function appleProfileStatus(expectedUserId:string,requireAppleIdentity=false){
  const {data:{user},error:authError}=await supabase.auth.getUser();
  if(authError||user?.id!==expectedUserId||(requireAppleIdentity&&!verifiedAppleIdentity(user)))throw Error("Sign in again.");
  const {data,error}=await supabase.from("profiles").select("username").eq("user_id",expectedUserId).maybeSingle();
  if(error)throw error;
  return data?{exists:true,username:data.username}:{exists:false,username:null};
}
