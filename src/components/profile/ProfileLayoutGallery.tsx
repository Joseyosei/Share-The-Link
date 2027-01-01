import { PROFILE_LAYOUTS, profileLayout, type ProfileLayoutId } from "@/lib/profile-layouts";
import "./profile-layouts.css";

export function LayoutSpecimen({ id }: { id: ProfileLayoutId }) {
  const business = profileLayout(id).audience === "business";
  return <div aria-hidden="true" className="layout-specimen" data-layout={id}>
    <div className="layout-specimen-header"><span className="layout-specimen-mark">S.</span><span>PROFILE / 01</span></div>
    <div className="layout-specimen-body">
      <div className="layout-specimen-identity"><div className="layout-specimen-avatar">{business ? "F" : "M"}</div><strong>{business ? "Fable Studio" : "Maya Stone"}</strong><span>{business ? "Independent design" : "Creator · Journal"}</span></div>
      <div className="layout-specimen-links">
        {(business ? ["Selected work", "Services", "Contact", "Journal"] : ["Latest stories", "My portfolio", "Newsletter", "Say hello"]).map((title,i)=><span className="layout-specimen-tile" key={title}><small>0{i+1}</small>{title}<b>↗</b></span>)}
      </div>
    </div>
    <div className="layout-specimen-footer">SHARE THE LINK</div>
  </div>;
}

export function ProfileLayoutGallery({ selected, current, onSelect, disabled=false }: {
 selected?: string; current?: string; onSelect?: (id: ProfileLayoutId)=>void; disabled?: boolean;
}) {
 return <div className="space-y-6">
  {(["personal","business"] as const).map(audience=><section key={audience}>
    <h3 className="font-semibold text-foreground">{audience === "personal" ? "Personal & creator profiles" : "Business & professional profiles"}</h3>
    <p className="mt-1 mb-3 text-sm text-muted-foreground">{audience === "personal" ? "Tell your story and put your links first." : "Present your brand, featured work and services."} Available to every account.</p>
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {PROFILE_LAYOUTS.filter(layout=>layout.audience===audience).map(layout=>{
        const content=<><LayoutSpecimen id={layout.id}/><div className="flex flex-wrap items-center justify-between gap-1"><strong className="text-sm">{layout.label}</strong>{current===layout.id?<span className="text-xs font-semibold text-primary">Live</span>:!layout.legacy?<span className="text-xs font-semibold text-primary">New</span>:null}</div><p className="text-xs leading-relaxed text-muted-foreground">{layout.description}</p></>;
        const styling="p-3 rounded-xl border text-left bg-card space-y-2 min-w-0";
        return onSelect?<button key={layout.id} type="button" disabled={disabled} aria-label={"Preview "+layout.label} aria-pressed={selected===layout.id} onClick={()=>onSelect(layout.id)} className={styling+(selected===layout.id?" border-primary ring-2 ring-primary/40":" border-border hover:border-primary/60")+" focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"}>{content}</button>:<article key={layout.id} className={styling+" border-border"}>{content}</article>;
      })}
    </div>
  </section>)}
 </div>;
}
