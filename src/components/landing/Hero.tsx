import { NewYearGreeting } from "@/components/NewYearGreeting";
import { Link } from "react-router-dom";
import { ArrowRight, CalendarDays, Link2, Play } from "lucide-react";
import { Button } from "@/components/ui/button";

export const Hero = () => (
  <section className="relative overflow-hidden hero-aurora-bg px-5 pb-16 pt-32 sm:px-8 lg:py-32">
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <div className="floating-orb floating-orb-1 left-[10%] top-[10%]" />
      <div className="floating-orb floating-orb-3 right-[10%] top-[15%]" />
    </div>
    <div className="relative mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-[1.25fr_1fr] lg:gap-16">
      <div>
        <NewYearGreeting />
        <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-4 py-2 text-sm font-medium text-white">
          <Link2 className="h-4 w-4" aria-hidden="true" /> For coaches, educators, and creators
        </p>
        <h1 className="max-w-3xl text-4xl font-extrabold leading-tight tracking-tight text-white sm:text-6xl">
          One bio link for your best content and your next session.
        </h1>
        <p className="mt-5 max-w-xl text-lg leading-relaxed text-white/85">
          Bring your videos, resources, and the booking links you already use together on a free page you can share anywhere.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button asChild size="lg" className="rounded-xl bg-white font-semibold text-gray-900 hover:bg-white/90">
            <Link to="/signup">Create your free page <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
          </Button>
          <Button asChild variant="outline" size="lg" className="rounded-xl border-white/35 bg-transparent text-white hover:bg-white/10 hover:text-white">
            <Link to="/features">Explore features <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
          </Button>
        </div>
        <p className="mt-4 text-sm text-white/75">No credit card required to start.</p>
      </div>
      <figure className="mx-auto w-full max-w-sm rounded-3xl border border-white/20 bg-white/10 p-4 shadow-2xl backdrop-blur-sm">
        <div className="rounded-2xl bg-slate-950/80 p-6 text-white sm:p-7">
          <figcaption className="text-xs font-semibold uppercase tracking-widest text-white/70">Example bio page</figcaption>
          <div aria-hidden="true" className="my-5 grid h-12 w-12 place-items-center rounded-xl bg-violet-300 text-lg font-bold text-slate-950">J</div>
          <p className="text-2xl font-bold">Jamie’s Study Club</p>
          <p className="mt-2 text-sm text-white/75">Practical study sessions for busy learners.</p>
          <ul className="mt-6 space-y-2 text-sm font-medium">
            <li className="flex items-center gap-3 rounded-xl bg-violet-200 p-3 text-slate-950"><CalendarDays className="h-4 w-4" aria-hidden="true" /> Book the next session</li>
            <li className="flex items-center gap-3 rounded-xl bg-white/10 p-3"><Play className="h-4 w-4" aria-hidden="true" /> Watch my latest lesson</li>
            <li className="flex items-center gap-3 rounded-xl bg-white/10 p-3"><Link2 className="h-4 w-4" aria-hidden="true" /> Get the study guide</li>
          </ul>
        </div>
      </figure>
    </div>
  </section>
);
