import { Link } from "react-router-dom";
import { ArrowRight, UserPlus, Link2, Palette, QrCode } from "lucide-react";

const features = [
  { step: "01", icon: UserPlus, title: "Create your free account", description: "Choose your username and create an account. Confirm your email if prompted, then open your dashboard.", accent: "bg-[#EDE9FE] text-[#5B21B6] dark:bg-[#3B2461] dark:text-[#DDD6FE]" },
  { step: "02", icon: Link2, title: "Add the links you already use", description: "Bring your existing videos, social profiles, newsletter, booking page or shop links together. Your tools stay in place.", accent: "bg-[#FCE7F3] text-[#9D174D] dark:bg-[#4C2040] dark:text-[#FBCFE8]" },
  { step: "03", icon: Palette, title: "Make the page yours", description: "Add your name, photo and bio, then choose a look in Appearance Studio and preview it on mobile or desktop.", accent: "bg-[#FFEDD5] text-[#9A3412] dark:bg-[#512A1C] dark:text-[#FED7AA]" },
  { step: "04", icon: QrCode, title: "Publish and share", description: "Publish your chosen layout when ready. Share the same page anywhere: copy your public profile link or generate a QR code.", accent: "bg-[#EDE9FE] text-[#5B21B6] dark:bg-[#3B2461] dark:text-[#DDD6FE]" },
];

export const Features = () => (
  <section id="features" aria-labelledby="features-title" className="scroll-mt-24 bg-white px-4 py-16 dark:bg-[#18111F] sm:px-8 lg:py-24">
    <div className="mx-auto max-w-6xl">
      <div className="flex flex-col items-start justify-between gap-5 sm:flex-row sm:items-end">
        <div className="max-w-2xl">
          <div className="mb-5 h-1.5 w-20 rounded-full bg-gradient-to-r from-[#8B5CF6] via-[#EC4899] to-[#F97316]" aria-hidden="true" />
          <p className="mb-3 text-xs font-bold uppercase tracking-[0.15em] text-[#5B21B6] dark:text-[#DDD6FE]">Four simple steps</p>
          <h2 id="features-title" className="text-3xl font-semibold leading-tight tracking-[-0.04em] text-[#24143B] dark:text-[#FAF5FF] sm:text-5xl">How Share The Link works</h2>
          <p className="mt-4 text-base leading-relaxed text-[#51425F] dark:text-[#E7D9EE]">From a blank page to one link your audience can use, in four simple steps.</p>
        </div>
        <Link to="/templates" className="inline-flex shrink-0 items-center gap-2 rounded font-semibold text-[#5B21B6] underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#6D28D9] dark:text-[#DDD6FE]">
          Explore templates <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
      <ol className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-5">
        {features.map(({ step, icon: Icon, title, description, accent }) => (
          <li key={step} className="flex min-w-0 flex-col rounded-[1.6rem] border border-[#E9D5FF] bg-[#FAF5FF] p-6 dark:border-[#58376D] dark:bg-[#24182F] lg:p-7">
            <div className="mb-8 flex items-center justify-between gap-4">
              <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${accent}`}><Icon className="h-5 w-5" aria-hidden="true" /></span>
              <span aria-hidden="true" className="text-sm font-semibold tabular-nums text-[#6B547B] dark:text-[#E7D9EE]">{step} / 04</span>
            </div>
            <h3 className="text-lg font-semibold leading-snug tracking-tight text-[#24143B] dark:text-[#FAF5FF] sm:text-xl">{title}</h3>
            <p className="mt-3 text-sm leading-relaxed text-[#51425F] dark:text-[#E7D9EE]">{description}</p>
          </li>
        ))}
      </ol>
    </div>
  </section>
);
