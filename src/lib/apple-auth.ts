// Apple auth is opt-in. Supabase owns OAuth state, nonce, PKCE verification and account identity.
export const APPLE_CALLBACK = "/auth/apple/callback";
export const APPLE_SETUP = "/auth/apple/setup";
export const APPLE_ATTEMPT_KEY = "stl-apple-auth-attempt-v1";
const MAX_ATTEMPT_AGE = 15 * 60 * 1000;
const RESERVED = new Set(["admin","api","assets","about","analytics","auth","blog","careers","changelog","commerce","connect","contact","dashboard","discover","docs","features","form","help","images","integrations","live","login","media","pricing","privacy","robots","security","shop","signup","site","sitemap","static","store","streaming","subscription","templates","terms","www"]);

export function appleBuildEnabled(flag: unknown) {return flag === "true";}
export function providerEnabled(settings: unknown) {
  return !!settings && typeof settings==="object" && (settings as {external?:{apple?:unknown}}).external?.apple===true;
}
export function hasAppleProvider(user: {app_metadata?:unknown} | null | undefined): boolean {
  const meta=user?.app_metadata;
  if(!meta||typeof meta!=="object")return false;
  const m=meta as {provider?:unknown;providers?:unknown};
  return m.provider==="apple" || (Array.isArray(m.providers)&&m.providers.includes("apple"));
}
type AppleIdentity={provider?:unknown;id?:unknown;identity_data?:unknown};
export type AuthenticatedAppleAccount={id:string;app_metadata?:unknown;identities?:AppleIdentity[]};
export function verifiedAppleIdentity(user:AuthenticatedAppleAccount|null):boolean{
  if(!user||!hasAppleProvider(user)||!Array.isArray(user.identities))return false;
  return user.identities.some(identity=>{
    if(identity.provider!=="apple"||typeof identity.id!=="string"||!identity.id)return false;
    const data=identity.identity_data;
    if(!data||typeof data!=="object")return false;
    const claims=data as {sub?:unknown;email?:unknown;email_verified?:unknown};
    if(typeof claims.sub!=="string"||!claims.sub)return false;
    // Never accept explicit unverified email identity data, nor a supplied email without verification.
    if(claims.email_verified===false||claims.email_verified==="false")return false;
    return !(typeof claims.email==="string"&&claims.email.trim())||claims.email_verified===true;
  });
}

export function validateAppleProfile(username:string,displayName:string){
  if(!/^[a-z0-9]{3,30}$/.test(username)||RESERVED.has(username))return "Choose an available handle with 3–30 lowercase letters or numbers.";
  if(displayName!==displayName.trim()||Array.from(displayName).length<2||Array.from(displayName).length>60||/[\u0000-\u001f\u007f-\u009f]/.test(displayName)||displayName.includes("@"))return "Enter a public display name (2–60 characters, not an email address).";
  return null;
}
export function appleAttempt(now:number){return JSON.stringify({version:1,provider:"apple",issuedAt:now});}
export function validAppleAttempt(value:string|null,now:number){
  try{const a=JSON.parse(value||"null");return !!a&&a.version===1&&a.provider==="apple"&&Number.isSafeInteger(a.issuedAt)&&a.issuedAt<=now&&now-a.issuedAt<=MAX_ATTEMPT_AGE;}catch{return false;}
}
export function callbackCode(search:string,hash:string){
  if(hash)return null;
  const p=new URLSearchParams(search);
  const values=p.getAll("code");
  if(p.has("error")||p.has("error_code")||p.has("error_description")||p.has("access_token")||p.has("refresh_token")||values.length!==1)return null;
  return values[0]&&values[0].length<=1024?values[0]:null;
}
export function validatedAuthorizeUrl(base:string,value:string,expectedRedirect:string){
  try{
    const expected=new URL("/auth/v1/authorize",base);
    const candidate=new URL(value);
    if(candidate.origin!==expected.origin||candidate.pathname!==expected.pathname||candidate.username||candidate.password||candidate.hash||candidate.searchParams.getAll("provider").length!==1||candidate.searchParams.get("provider")!=="apple")return null;
    if(candidate.protocol!=="https:"&&!(candidate.protocol==="http:"&&["localhost","127.0.0.1"].includes(candidate.hostname)))return null;
    if(candidate.searchParams.getAll("redirect_to").length!==1||candidate.searchParams.get("redirect_to")!==expectedRedirect||candidate.searchParams.getAll("code_challenge").length!==1||!/^[A-Za-z0-9_-]{43}$/.test(candidate.searchParams.get("code_challenge")||"")||candidate.searchParams.get("code_challenge_method")?.toLowerCase()!=="s256")return null;
    return candidate.href;
  }catch{return null;}
}
export interface AppleStartPort{
  ready:()=>Promise<boolean>;
  activeAccount:()=>Promise<string|null>;
  remember:(attempt:string)=>void;
  clear:()=>void;
  requestOAuth:(redirectTo:string)=>Promise<string>;
}
export async function beginAppleAuthorization(port:AppleStartPort,origin:string,supabaseUrl:string,now:number){
  if(!await port.ready())throw Error("Apple sign-in is not configured.");
  if(await port.activeAccount())throw Error("Already signed in.");
  let website:URL;
  try{website=new URL(origin);}catch{throw Error("Invalid application origin.");}
  if(website.origin!==origin||website.username||website.password||(website.protocol!=="https:"&&!(website.protocol==="http:"&&["localhost","127.0.0.1"].includes(website.hostname))))throw Error("Invalid application origin.");
  port.remember(appleAttempt(now));
  try{
    const redirect=website.origin+APPLE_CALLBACK;
    const url=validatedAuthorizeUrl(supabaseUrl,await port.requestOAuth(redirect),redirect);
    if(!url)throw Error("Invalid authorization redirect.");
    return url;
  }catch(e){port.clear();throw e;}
}

export interface AppleCallbackPort{
  consumeAttempt:()=>string|null;
  activeAccount:()=>Promise<string|null>;
  exchange:(code:string)=>Promise<string>;
  verifiedAccount:()=>Promise<AuthenticatedAppleAccount|null>;
  clearExchangeSession:(expectedId:string)=>Promise<void>;
}
export async function finishAppleAuthorization(port:AppleCallbackPort,search:string,hash:string,now:number){
  const attempt=port.consumeAttempt(); // consumed even for cancellation, duplicate or expired callback
  const code=callbackCode(search,hash);
  if(!validAppleAttempt(attempt,now)||!code)throw Error("Apple sign-in did not complete. Start again.");
  if(await port.activeAccount())throw Error("A different sign-in is already active.");
  const expectedId=await port.exchange(code);
  if(!expectedId)throw Error("No session was returned.");
  try{
    const user=await port.verifiedAccount();
    if(!user||user.id!==expectedId||!verifiedAppleIdentity(user))throw Error("Apple identity could not be verified.");
    return expectedId;
  }catch(e){
    // Sign out only the unsuccessful exchange account, never a newly signed-in different account.
    if(await port.activeAccount()===expectedId)await port.clearExchangeSession(expectedId);
    throw e;
  }
}
