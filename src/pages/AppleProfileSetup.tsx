import {useEffect,useRef,useState} from "react";
import {Link,Navigate,useNavigate} from "react-router-dom";
import {useAuth} from "@/contexts/AuthContext";
import {supabase} from "@/integrations/supabase/client";
import {hasAppleProvider,verifiedAppleIdentity,validateAppleProfile} from "@/lib/apple-auth";
import {appleProfileStatus} from "@/lib/apple-auth-port";
import {Button} from "@/components/ui/button";

function SetupForUser({userId}:{userId:string}){
  const navigate=useNavigate();
  const [state,setState]=useState<"loading"|"ready"|"error">("loading");
  const [handle,setHandle]=useState("");
  const [name,setName]=useState("");
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  const [revision,setRevision]=useState(0);
  const lock=useRef(false);
  useEffect(()=>{
    let active=true;
    setState("loading");setError("");
    void appleProfileStatus(userId,true).then(profile=>{
      if(!active)return;
      if(profile.username?.trim()){navigate("/dashboard",{replace:true});return;}
      setState(profile.exists?"ready":"error");
    }).catch(()=>{if(active)setState("error");});
    return()=>{active=false;};
  },[userId,revision,navigate]);
  const save=async(event:React.FormEvent)=>{
    event.preventDefault();
    if(lock.current||state!=="ready")return;
    const username=handle.trim(),displayName=name.trim();
    const invalid=validateAppleProfile(username,displayName);
    if(invalid){setError(invalid);return;}
    lock.current=true;setBusy(true);setError("");
    try{
      const {data:{user},error:authError}=await supabase.auth.getUser();
      if(authError||user?.id!==userId||!verifiedAppleIdentity(user))throw Error("Apple session could not be verified.");
      const {data,error:saveError}=await supabase.rpc("complete_apple_profile",{p_username:username,p_display_name:displayName});
      if(saveError){
        if(saveError.code==="23505"){setError("That handle is already taken. Choose another.");return;}
        throw saveError;
      }
      if(data!==username)throw Error("Could not confirm your saved profile.");
      const saved=await appleProfileStatus(userId,true);
      if(saved.username!==username)throw Error("Could not confirm your saved profile.");
      navigate("/dashboard",{replace:true});
    }catch{
      setError("Could not confirm your profile setup. Try another handle or refresh to check what was saved.");
    }finally{lock.current=false;setBusy(false);}
  };
  return <main className="min-h-screen gradient-bg grid place-items-center p-6"><div className="bg-card rounded-2xl shadow-xl p-6 max-w-md w-full">
    <h1 className="text-2xl font-semibold">Choose your public profile</h1>
    <p className="mt-2 text-sm text-muted-foreground">Your Apple email, including a private relay address, is not used as your handle or display name. Choose what visitors will see.</p>
    {state==="loading"?<p role="status" className="mt-4">Checking account…</p>:state==="error"?<><p role="alert" className="mt-4 text-sm text-destructive">Your profile isn't ready. No profile was created or changed from this page. Retry or contact support.</p><Button className="mt-3" variant="outline" type="button" onClick={()=>setRevision(r=>r+1)}>Retry</Button></>:<form onSubmit={save} className="mt-5 space-y-4">
      <label className="block text-sm font-medium">Handle<input required maxLength={30} autoComplete="off" className="mt-1 w-full rounded-lg border bg-background p-3" value={handle} onChange={e=>setHandle(e.target.value.toLowerCase())}/></label>
      <p className="text-xs text-muted-foreground break-all">sharethelink.app/{handle||"yourhandle"}</p>
      <label className="block text-sm font-medium">Public display name<input required maxLength={120} className="mt-1 w-full rounded-lg border bg-background p-3" value={name} onChange={e=>setName(e.target.value)}/></label>
      <Button className="w-full" type="submit" disabled={busy}>{busy?"Saving…":"Create profile"}</Button>
    </form>}
    {error&&<p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
    <Link className="mt-4 inline-block text-sm underline" to="/contact">Contact support</Link>
    <button type="button" className="ml-4 text-sm underline" onClick={()=>void supabase.auth.signOut({scope:"local"}).then(({error})=>{if(error)setError("Could not sign out. Please retry.");else navigate("/login",{replace:true});}).catch(()=>setError("Could not sign out. Please retry."))}>Sign out</button>
  </div></main>;
}

export default function AppleProfileSetup(){
  const {user,isLoaded,isSignedIn}=useAuth();
  if(!isLoaded)return <p role="status" className="p-6">Checking sign-in…</p>;
  if(!isSignedIn||!user)return <Navigate to="/login" replace/>;
  if(!hasAppleProvider(user))return <Navigate to="/dashboard" replace/>;
  return <SetupForUser key={user.id} userId={user.id}/>;
}
