import { Card, CardContent } from "@/components/ui/card";
import { TRAFFIC_SOURCES, type TrafficSource, type WebsiteTrafficSnapshot } from "@/lib/founder-website-traffic";
const labels: Record<TrafficSource,string> = {search:"Search",social:"Social",email:"Email",qr:"QR",partner:"Partner",direct_or_other:"Direct / other"};
export function WebsiteTrafficCard({data, days, generatedAt}: {data: WebsiteTrafficSnapshot | null; days:number; generatedAt:string}) {
  const partial = data?.trackingSince && Date.parse(data.trackingSince) > Date.parse(generatedAt) - days * 86400000;
  return <Card><CardContent className="space-y-4 p-5">
    <div><h3 className="font-semibold text-lg">Website visitors</h3><p className="text-sm text-muted-foreground">Public Share The Link website · last {days} days</p></div>
    {!data ? <p role="status" className="text-sm text-muted-foreground">Unavailable until website analytics is configured and the first consenting visit is recorded. Historical traffic is not reconstructed.</p> : <>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[[ "Unique consenting browsers", data.uniqueBrowsers ],["Website page views",data.pageViews],["Pricing page browsers",data.pricingBrowsers],["Signup page browsers",data.signupBrowsers]].map(([label, value]) => <div key={label} className="rounded-lg border p-3">
          <p className="text-sm text-muted-foreground">{label}</p><p className="mt-1 text-2xl font-bold">{Number(value).toLocaleString("en-GB")}</p>
        </div>)}
      </div>
      <p className="text-xs text-muted-foreground">Unique random browser identifiers, not verified people. Excludes non-consenting visitors, private dashboards, creator profiles and link clicks. Pricing and signup page reach indicate interest, not completed registrations or purchases.</p>
      <p className="text-sm">{partial ? "Partial reporting window; first measured traffic " : "Measuring traffic since "}{data.trackingSince ? new Date(data.trackingSince).toLocaleDateString("en-GB",{timeZone:"UTC"}) : "unavailable"} (UTC).</p>
      {data.dailyCapReached && <p className="text-sm text-amber-700 dark:text-amber-300" role="status">Some days reached the collection limit (2,500 page views/day); traffic may be undercounted.</p>}
      <div className="space-y-2"><h4 className="text-sm font-semibold">Views by coarse entry source</h4>
        {TRAFFIC_SOURCES.map(source=><div key={source} className="flex justify-between gap-3 border-b pb-1 text-sm"><span>{labels[source]}</span><strong>{data.sourceViews[source].toLocaleString("en-GB")}</strong></div>)}
        <p className="text-xs text-muted-foreground">Based on allowed campaign-medium tags or recognised referral categories. Unknown sources are direct / other. No individual campaign names, referrers or queries are collected.</p>
      </div>
    </>}
  </CardContent></Card>;
}
