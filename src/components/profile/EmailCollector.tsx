import { useId, useState } from "react";
import { useLocation } from "react-router-dom";
import { Mail, CheckCircle, Loader2 } from "lucide-react";
import { CONSENT_VERSION, campaignAttribution, validSubscriberId } from "@/lib/subscriber-consent";
interface EmailCollectorProps {
  username: string;
  creatorId?: string;
  textColor?: string;
  buttonColor?: string;
  isDark?: boolean;
}
export const EmailCollector = (props: EmailCollectorProps) => {
  const { search } = useLocation();
  const params = new URLSearchParams(search);
  const campaign = campaignAttribution(params.get("utm_source"), params.get("stl_campaign"), true);
  return <CreatorEmailRequest key={props.username+":"+(props.creatorId||"")+":"+(campaign?.channel||"")+":"+(campaign?.category||"")} {...props} campaign={campaign}/>;
};
const CreatorEmailRequest = ({ username, creatorId, textColor = "text-white", buttonColor, isDark = true, campaign }: EmailCollectorProps & {campaign: ReturnType<typeof campaignAttribution>}) => {
  const id = useId();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [consent, setConsent] = useState(false);
  const [attributionConsent, setAttributionConsent] = useState(false);
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !consent || status === "loading" || !validSubscriberId(creatorId)) return;
    setStatus("loading"); setErrorMsg("");
    try {
      const response = await fetch("/api/track-event?scope=subscribers", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "request", username, expectedCreatorId: creatorId, email, name, consent,
          version: CONSENT_VERSION, attributionConsent: attributionConsent && Boolean(campaign),
          channel: attributionConsent ? campaign?.channel : undefined,
          category: attributionConsent ? campaign?.category : undefined }),
      });
      const result = await response.json();
      if (!response.ok || result.success !== true) throw new Error("Could not record your request. Please try again later.");
      setStatus("success"); setEmail(""); setName(""); setConsent(false); setAttributionConsent(false);
    } catch {
      setStatus("error"); setErrorMsg("Could not record your request. Please try again later.");
    }
  };

  const inputBg = isDark ? "bg-white/20" : "bg-black/10";
  const inputText = isDark ? "text-white" : "text-gray-900";
  const placeholderText = isDark ? "placeholder:text-white/50" : "placeholder:text-gray-500";
  const focusRing = isDark ? "focus:ring-white/30" : "focus:ring-black/20";
  const containerBg = isDark ? "bg-white/10" : "bg-black/5";
  const defaultBtnBg = isDark ? "rgba(255,255,255,0.25)" : "rgba(0,0,0,0.8)";
  if (status === "success") return (
    <div className={`w-full max-w-xs mx-auto mt-4 p-4 rounded-2xl ${containerBg} text-center`} role="status">
      <CheckCircle className="w-6 h-6 mx-auto mb-2 text-green-400" aria-hidden="true" />
      <p className={`text-sm font-medium ${textColor}`}>Request received</p>
      <p className={`text-xs ${textColor} mt-1`}>Email ownership has not been verified. Existing or withdrawn requests are not reactivated. No email was sent.</p>
    </div>
  );
  return (
    <form onSubmit={handleSubmit} className="w-full max-w-xs mx-auto mt-4">
      <div className={`rounded-2xl ${containerBg} backdrop-blur-sm p-4 space-y-3`}>
        <div className="flex items-center gap-2 mb-2">
          <Mail className={`w-4 h-4 ${textColor} opacity-70`} aria-hidden="true" />
          <span className={`text-sm font-medium ${textColor}`}>Stay connected</span>
        </div>
        <label className={`block text-xs ${textColor}`} htmlFor={id+"-name"}>Your name (optional)</label>
        <input id={id+"-name"} type="text" autoComplete="name" maxLength={80} value={name} onChange={e=>setName(e.target.value)}
          className={`w-full px-3 py-2 rounded-xl ${inputBg} text-sm ${placeholderText} ${inputText} border-0 outline-none focus:ring-2 ${focusRing}`} />
        <label className={`block text-xs ${textColor}`} htmlFor={id+"-email"}>Email address</label>
        <input id={id+"-email"} type="email" autoComplete="email" placeholder="you@example.com" maxLength={254} value={email} onChange={e=>setEmail(e.target.value)} required
          className={`w-full px-3 py-2 rounded-xl ${inputBg} text-sm ${placeholderText} ${inputText} border-0 outline-none focus:ring-2 ${focusRing}`} />
        <label className={`flex items-start gap-2 text-xs ${textColor}`}>
          <input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)} required className="mt-0.5 shrink-0" />
          <span>I agree to request email news and offers from @{username}. This request is for this creator only, not Share The Link marketing. I can ask the creator to withdraw it.</span>
        </label>
        {campaign && <label className={`flex items-start gap-2 text-xs ${textColor}`}>
          <input type="checkbox" checked={attributionConsent} onChange={e=>setAttributionConsent(e.target.checked)} className="mt-0.5 shrink-0" />
          <span>Include the {campaign.channel} / {campaign.category} campaign label with my request (optional).</span>
        </label>}
        <p className={`text-xs ${textColor}`}>This records an unverified request only; email delivery is not enabled. <a className="underline" href="/privacy" target="_blank" rel="noopener noreferrer">Privacy notice</a></p>
        <button type="submit" disabled={status === "loading" || !consent || !validSubscriberId(creatorId)}
          className="w-full py-2.5 rounded-xl text-sm font-semibold transition-all hover:opacity-90 disabled:opacity-50"
          style={{ backgroundColor: buttonColor || defaultBtnBg, color: "white" }}>
          {status === "loading" ? <Loader2 className="w-4 h-4 animate-spin mx-auto" aria-label="Recording request" /> : "Request updates"}
        </button>
        {!validSubscriberId(creatorId) && <p className={`text-xs ${textColor}`}>Creator profile unavailable. Refresh to try again.</p>}
        {status === "error" && <p role="alert" className={`text-xs ${textColor}`}>{errorMsg}</p>}
      </div>
    </form>
  );
};
