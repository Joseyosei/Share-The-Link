import { useState } from "react";
import { NewYearGreeting } from "@/components/NewYearGreeting";
import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight, CalendarDays, Link2, Play, FileText, Mail, Briefcase } from "lucide-react";
import { Button } from "@/components/ui/button";

const examples = {
  creator: {
    initials: "J",
    name: "Jamie’s Study Club",
    category: "Personal & creator",
    bio: "Practical study sessions for busy learners.",
    color: "bg-[#ded7fb] text-[#3e247c]",
    surface: "bg-[#f7f4ff]",
    primary: "bg-[#4b2b8f] text-white",
    links: [
      { icon: CalendarDays, label: "Book the next session" },
      { icon: Play, label: "Watch my latest lesson" },
      { icon: FileText, label: "Get the study guide" },
    ],
  },
  business: {
    initials: "N",
    name: "Northline Studio",
    category: "Business & professional",
    bio: "An independent design studio. Made for the way you work.",
    color: "bg-[#c8e1d4] text-[#244c3b]",
    surface: "bg-[#edf4ef]",
    primary: "bg-[#254e3e] text-white",
    links: [
      { icon: CalendarDays, label: "Book a consultation" },
      { icon: Briefcase, label: "View our portfolio" },
      { icon: Mail, label: "Contact the studio" },
    ],
  },
} as const;

type ExampleKey = keyof typeof examples;

export function ExampleBioPage({ kind }: { kind: ExampleKey }) {
  const example = examples[kind];
  return (
    <div className="mx-auto max-w-[19rem] rounded-[2.1rem] border border-[#e0dcd7] bg-white p-2 shadow-[0_18px_45px_-22px_rgba(40,29,63,0.45)]">
      <div className={`rounded-[1.65rem] px-4 pb-5 pt-4 text-[#241f2f] sm:px-5 ${example.surface}`}>
        <div className="mx-auto h-1.5 w-14 rounded-full bg-[#2c2439]" aria-hidden="true" />
        <div className="mt-5 flex items-center gap-3">
          <div aria-hidden="true" className={`grid h-14 w-14 shrink-0 place-items-center rounded-2xl text-2xl font-semibold ${example.color}`}>{example.initials}</div>
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#60576d]">{example.category}</p>
            <p className="mt-1 text-lg font-semibold leading-tight tracking-tight">{example.name}</p>
          </div>
        </div>
        <p className="mt-4 text-sm leading-relaxed text-[#51495e]">{example.bio}</p>
        <ul className="mt-5 space-y-2.5">
          {example.links.map(({ icon: Icon, label }, index) => (
            <li key={label} className={`flex min-h-12 items-center gap-2.5 rounded-xl px-3 py-3 text-xs font-semibold ${index === 0 ? example.primary : "border border-[#e2dde6] bg-white text-[#241f2f]"}`}>
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="min-w-0 flex-1">{label}</span>
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0 opacity-75" aria-hidden="true" />
            </li>
          ))}
        </ul>
        <div aria-hidden="true" className="mx-auto mt-6 h-1 w-16 rounded-full bg-[#b0aab7]" />
      </div>
    </div>
  );
}

export const Hero = () => {
  const [kind, setKind] = useState<ExampleKey>("creator");
  return (
    <section className="border-b border-[#e8e4dd] bg-[#f8f6f1] px-4 pb-16 pt-28 text-[#252229] dark:border-[#33303b] dark:bg-[#17161b] dark:text-[#f7f4f9] sm:px-8 sm:pt-32 lg:pb-24 lg:pt-36">
      <div className="mx-auto max-w-6xl">
        <NewYearGreeting />
        <div className="grid items-center gap-10 lg:grid-cols-[1.12fr_1fr] lg:gap-16">
          <div className="min-w-0">
            <p className="mb-5 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.15em] text-[#6240aa] dark:text-[#c0adf8] sm:text-sm">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#eae2fc] text-[#5b379f] dark:bg-[#302642] dark:text-[#c0adf8]" aria-hidden="true"><Link2 className="h-4 w-4" /></span>
              One bio link. Made for you.
            </p>
            <h1 className="max-w-3xl text-[clamp(2.6rem,6.2vw,5.5rem)] font-semibold leading-[1.03] tracking-[-0.055em]">
              Your digital home.<br className="hidden sm:block" />{" "}
              <span className="text-[#6845b0] dark:text-[#c0adf8]">One link away.</span>
            </h1>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-[#5d5865] dark:text-[#c9c3d2] sm:text-lg">
              Bring your videos, resources, social profiles and the booking links you already use together on a free bio page you can share anywhere.
            </p>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#5d5865] dark:text-[#c9c3d2]">
              For creators, educators, professionals and businesses. Your links and your existing tools, together in one place.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg" className="min-h-12 max-w-full rounded-full bg-[#4b2b8f] px-5 text-white hover:bg-[#3e247c] focus-visible:ring-[#6845b0] dark:bg-[#c0adf8] dark:text-[#271a43] dark:hover:bg-[#d7c9ff]">
                <Link to="/signup">Create your free page <ArrowRight className="ml-1 h-4 w-4 shrink-0" aria-hidden="true" /></Link>
              </Button>
              <Button asChild variant="outline" size="lg" className="min-h-12 rounded-full border-[#b9b1c3] bg-transparent px-5 text-[#252229] hover:bg-[#eee8f6] hover:text-[#252229] focus-visible:ring-[#6845b0] dark:border-[#70667c] dark:text-[#f7f4f9] dark:hover:bg-[#302642] dark:hover:text-white">
                <Link to="/features">Explore features <ArrowRight className="ml-1 h-4 w-4 shrink-0" aria-hidden="true" /></Link>
              </Button>
            </div>
            <p className="mt-4 text-sm text-[#5d5865] dark:text-[#c9c3d2]">No credit card required to start.</p>
          </div>

          <figure className="min-w-0 overflow-hidden rounded-[2rem] border border-[#ded8e7] bg-[#ece7f5] p-4 dark:border-[#3d354b] dark:bg-[#25202e] sm:p-7" aria-labelledby="example-title">
            <figcaption id="example-title" className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-[0.12em] text-[#4d3a70] dark:text-[#dbcef9]">Example bio page</span>
              <span className="text-xs font-medium text-[#5c526c] dark:text-[#c9c3d2]">Fictional demo</span>
            </figcaption>
            <div className="mb-5 grid grid-cols-2 gap-1 rounded-xl border border-[#ded8e7] bg-[#f9f7fc] p-1 dark:border-[#4e435f] dark:bg-[#1b1723]" role="group" aria-label="Choose example profile">
              {(["creator", "business"] as const).map(value => (
                <button key={value} type="button" aria-pressed={kind === value} onClick={() => setKind(value)} className={`min-h-10 rounded-lg px-2 py-2 text-xs font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7954c4] sm:text-sm ${kind === value ? "bg-[#4b2b8f] text-white dark:bg-[#c0adf8] dark:text-[#271a43]" : "text-[#544b61] hover:bg-[#eae2fc] dark:text-[#dfd4ec] dark:hover:bg-[#302642]"}`}>
                  {value === "creator" ? "Creator example" : "Business example"}
                </button>
              ))}
            </div>
            <div aria-live="polite">
              <ExampleBioPage kind={kind} />
            </div>
            <p className="mt-5 text-center text-xs leading-relaxed text-[#5c526c] dark:text-[#c9c3d2]">Illustrative examples of a bio page with ordinary links. This is not a live account or a checkout.</p>
          </figure>
        </div>
      </div>
    </section>
  );
};
