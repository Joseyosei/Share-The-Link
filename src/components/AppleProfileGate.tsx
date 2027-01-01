import {useEffect,useState} from "react";
import {Link,Navigate} from "react-router-dom";
import {APPLE_SETUP} from "@/lib/apple-auth";
import {appleProfileStatus} from "@/lib/apple-auth-port";

export function AppleProfileGate({userId,children}:{userId:string;children:React.ReactNode}){
  const [state,setState]=useState<"loading"|"ready"|"setup"|"error">("loading");
  const [revision,setRevision]=useState(0);
  useEffect(()=>{
    let active=true;
    setState("loading");
    void appleProfileStatus(userId,true).then(profile=>{if(active)setState(profile.exists&&profile.username?.trim()?"ready":"setup");}).catch(()=>{if(active)setState("error");});
    return()=>{active=false;};
  },[userId,revision]);
  if(state==="ready")return <>{children}</>;
  if(state==="setup")return <Navigate to={APPLE_SETUP} replace/>;
  return <main className="min-h-screen grid place-items-center p-6"><div className="text-center space-y-3">
    {state==="loading"?<p role="status">Checking your profile…</p>:<><p role="alert">Your profile couldn't be verified.</p><button className="underline" onClick={()=>setRevision(n=>n+1)}>Retry</button><p><Link to="/auth/apple/setup" className="underline">Open profile setup</Link></p></>}
  </div></main>;
}
