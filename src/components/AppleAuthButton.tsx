import {useEffect,useRef,useState} from "react";
import {APPLE_FEATURE_ENABLED,appleAuthReady,startAppleSignIn} from "@/lib/apple-auth-port";
import {Loader2} from "lucide-react";

export function AppleAuthButton({disabled=false,signupTemplateSelected=false}:{disabled?:boolean;signupTemplateSelected?:boolean}){
  const [ready,setReady]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const lock=useRef(false);
  useEffect(()=>{
    if(!APPLE_FEATURE_ENABLED)return;
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),8000);
    void appleAuthReady(controller.signal).then(value=>{if(!controller.signal.aborted)setReady(value);}).finally(()=>clearTimeout(timer));
    return()=>{controller.abort();clearTimeout(timer);};
  },[]);
  if(!ready)return null;
  const start=async()=>{
    if(lock.current||disabled)return;
    lock.current=true;setBusy(true);setError("");
    try{await startAppleSignIn();}catch{
      setError("Apple sign-in is unavailable right now. Try again or use email.");
      lock.current=false;setBusy(false);
    }
  };
  return <div className="mt-5 space-y-2">
    <button type="button" onClick={()=>void start()} disabled={disabled||busy} className="min-h-12 w-full rounded-xl bg-black border border-white/40 text-white font-medium px-5 py-3 flex items-center justify-center gap-3 hover:bg-zinc-900 focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-primary disabled:opacity-50">
      {busy?<Loader2 className="w-5 h-5 animate-spin" aria-hidden="true"/>:<svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09l.01-.01zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z"/></svg>}
      {busy?"Opening Apple…":"Continue with Apple"}
    </button>
    <p className="text-xs text-muted-foreground">If you already use Share The Link, sign in with your original method first if you are unsure which Apple email is associated. Hide My Email may create a separate account.</p>
    {signupTemplateSelected&&<p className="text-xs text-muted-foreground">If you continue with Apple, choose your appearance in the dashboard after signing in.</p>}
    {error&&<p role="alert" className="text-sm text-destructive">{error}</p>}
  </div>;
}
