import { Link2, Palette, QrCode } from "lucide-react";

const features = [
  { icon: Link2, title: "Add the links you already use", description: "Send visitors to your videos, newsletter, booking page, or online shop. Your existing tools stay in place." },
  { icon: Palette, title: "Make the page yours", description: "Add your name, photo, and bio, then choose a look that fits your brand." },
  { icon: QrCode, title: "Share the same page anywhere", description: "Put your profile link in your bio or generate a QR code for an event, handout, or slide." },
];

export const Features = () => (
  <section id="features" aria-labelledby="features-title" className="bg-background px-5 py-16 sm:px-8">
    <div className="mx-auto max-w-6xl">
      <div className="max-w-2xl">
        <h2 id="features-title" className="text-3xl font-bold tracking-tight sm:text-4xl">Set up your page, then share it</h2>
        <p className="mt-3 text-muted-foreground">Start with the next thing you want your audience to do.</p>
      </div>
      <ol className="mt-8 grid gap-4 md:grid-cols-3">
        {features.map(({ icon: Icon, title, description }) => (
          <li key={title} className="rounded-2xl border bg-card p-6">
            <div className="mb-4 inline-flex rounded-xl bg-primary/10 p-3 text-primary"><Icon className="h-5 w-5" aria-hidden="true" /></div>
            <h3 className="text-lg font-semibold">{title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{description}</p>
          </li>
        ))}
      </ol>
    </div>
  </section>
);
