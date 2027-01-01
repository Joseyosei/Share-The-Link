import {useEffect,useRef,useState} from "react";
import {Link} from "react-router-dom";
import {Loader2} from "lucide-react";
import {APPLE_CALLBACK,APPLE_SETUP} from "@/lib/apple-auth";
import {completeAppleSignIn,appleProfileStatus} from "@/lib/apple-auth-port";

export default function AppleAuthCallback(){
  const started=useRef(false);
  const [error,setError]=useState(false);
  useEffect(()=>{
    if(started.current)return;
    started.current=true;
    const {search,hash}=window.location;
    // This dedicated route has Supabase URL auto-detection disabled. Strip the one-time code in the address bar.
    window.history.replaceState(window.history.state,"",APPLE_CALLBACK);
    void(async()=>{
      try{
        const userId=await completeAppleSignIn(search,hash);
        const profile=await appleProfileStatus(userId,true);
        window.location.replace(profile.exists&&profile.username?.trim()?"/dashboard":APPLE_SETUP);
      }catch{setError(true);}
    })();
  },[]);
  return <main className="min-h-screen gradient-bg grid place-items-center p-6"><div className="bg-card rounded-2xl shadow-xl p-6 max-w-md w-full text-center">
    {error?<><h1 className="text-xl font-semibold">Apple sign-in could not complete</h1><p className="mt-3 text-sm text-muted-foreground">You can retry from sign-in or use your existing email account. No profile details were changed by this callback.</p><Link className="mt-5 inline-block text-primary font-semibold" to="/login">Back to sign-in</Link></>:<><Loader2 className="w-8 h-8 mx-auto animate-spin" aria-hidden="true"/><p role="status" className="mt-3 font-medium">Completing Apple sign-in…</p></>}
  </div></main>;
}
