import { Link } from "react-router-dom";
import { ArrowRight, Link2, Palette, QrCode } from "lucide-react";

const features = [
  { step: "01", icon: Link2, title: "Add the links you already use", description: "Send visitors to your videos, newsletter, booking page, or online shop. Your existing tools stay in place." },
  { step: "02", icon: Palette, title: "Make the page yours", description: "Add your name, photo, and bio, then choose a look that fits your brand." },
  { step: "03", icon: QrCode, title: "Share the same page anywhere", description: "Put your profile link in your bio or generate a QR code for an event, handout, or slide." },
];

export const Features = () => (
  <section id="features" aria-labelledby="features-title" className="bg-background px-4 py-16 sm:px-8 lg:py-24">
    <div className="mx-auto max-w-6xl">
      <div className="flex flex-col items-start justify-between gap-5 sm:flex-row sm:items-end">
        <div className="max-w-2xl">
          <p className="mb-3 text-xs font-bold uppercase tracking-[0.15em] text-[#6240aa] dark:text-[#c0adf8]">Simple by design</p>
          <h2 id="features-title" className="text-3xl font-semibold leading-tight tracking-[-0.04em] sm:text-5xl">Set up your page,<br className="hidden sm:block" /> then share it.</h2>
          <p className="mt-4 text-base leading-relaxed text-muted-foreground">Start with the next thing you want your audience to do.</p>
        </div>
        <Link to="/templates" className="inline-flex shrink-0 items-center gap-2 rounded font-semibold text-[#6240aa] underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#6845b0] dark:text-[#c0adf8]">
          Explore templates <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
      <ol className="mt-9 grid gap-4 md:grid-cols-3 lg:gap-5">
        {features.map(({ step, icon: Icon, title, description }) => (
          <li key={step} className="flex min-w-0 flex-col rounded-[1.6rem] border border-[#e8e4dd] bg-[#f8f6f1] p-6 dark:border-[#3d354b] dark:bg-[#201d27] lg:p-8">
            <div className="mb-8 flex items-center justify-between gap-4">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[#eae2fc] text-[#5b379f] dark:bg-[#302642] dark:text-[#c0adf8]"><Icon className="h-5 w-5" aria-hidden="true" /></span>
              <span aria-hidden="true" className="text-sm font-semibold tabular-nums text-[#6b6373] dark:text-[#c9c3d2]">{step} / 03</span>
            </div>
            <h3 className="text-lg font-semibold leading-snug tracking-tight sm:text-xl">{title}</h3>
            <p className="mt-3 text-sm leading-relaxed text-[#5d5865] dark:text-[#c9c3d2]">{description}</p>
          </li>
        ))}
      </ol>
    </div>
  </section>
);
