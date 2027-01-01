import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { StarterPalettePreview } from "@/components/dashboard/StarterPalettePreview";
import { applySignupTemplate, skipSignupTemplate, SIGNUP_TEMPLATES, type SignupTemplateId } from "@/lib/signup-template";
import { signupTemplatePort } from "@/lib/signup-template-port";
import { themes } from "@/pages/DashboardAppearance";

export function SignupTemplateReview({userId,templateId,onApplied,onExisting}:{
  userId:string;
  templateId:SignupTemplateId;
  onApplied:(palette:string)=>void;
  onExisting:()=>void;
}) {
  const template = SIGNUP_TEMPLATES[templateId];
  const theme = themes.find(t=>t.id===template.themeId && !t.isPro);
  const lock = useRef(false);
  const [busy,setBusy] = useState(false);
  const [finished,setFinished] = useState(false);
  const [message,setMessage] = useState("");
  const [error,setError] = useState("");
  // Fail closed if a future catalog change removes or paywalls the starter palette.
  if (!theme) return null;

  const act=async(action:"apply"|"skip")=>{
    if(lock.current)return;
    lock.current=true;setBusy(true);setError("");
    try {
      if(action==="skip") {
        if(!await skipSignupTemplate(signupTemplatePort,userId,templateId)) {
          setError("Your account or choice changed. Refresh to retry.");return;
        }
        setFinished(true);
        setMessage("Template choice skipped. Your profile and links are unchanged.");
        return;
      }
      const result=await applySignupTemplate(signupTemplatePort,userId,templateId);
      if(result.status==="applied"){
        setFinished(true);
        setMessage(theme.name+" palette saved.");
        onApplied(theme.name);
      }else if(result.status==="existing"){
        setFinished(true);
        setMessage("Your profile already has appearance settings. They have not been changed.");
        onExisting();
      }else{
        setError("Your account or choice changed. Refresh to retry.");
      }
    } catch{
      setError("Could not confirm this change. Refresh to check your saved appearance or retry.");
    } finally{lock.current=false;setBusy(false);}
  };
  return <Card data-testid="signup-template-review"><CardContent className="p-5 space-y-3">
    <div><h2 className="text-lg font-semibold">Your selected {template.name} template</h2>
      <p className="text-sm text-muted-foreground">Review the {theme.name} starter palette you selected during signup.</p></div>
    {!finished&&<>
      <StarterPalettePreview theme={theme}/>
      <p className="text-sm text-muted-foreground">Apply only this free colour theme to your public profile. Your name, photo, bio, links and plan stay the same. The example's content and any business features are not imported.</p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" disabled={busy} onClick={()=>void act("apply")}>Apply palette to profile</Button>
        <Button type="button" variant="outline" disabled={busy} onClick={()=>void act("skip")}>Skip template</Button>
      </div>
    </>}
    {busy&&<p role="status" className="text-sm">Checking your saved choice…</p>}
    {message&&<p role="status" className="text-sm">{message}</p>}
    {error&&<p role="alert" className="text-sm text-destructive">{error}</p>}
    <Button asChild variant="ghost" size="sm"><Link to="/dashboard/appearance">Explore Appearance Studio</Link></Button>
  </CardContent></Card>;
}
