import { Link } from "react-router-dom";
import { Navbar } from "@/components/landing/Navbar";
import { Footer } from "@/components/landing/Footer";
import { Features } from "@/components/landing/Features";
import { Button } from "@/components/ui/button";

const FeaturesPage = () => (
  <div className="min-h-screen">
    <Navbar />
    <main>
      <section className="gradient-hero px-5 pb-16 pt-32 text-center text-primary-foreground">
        <h1 className="text-4xl font-bold tracking-tight md:text-5xl">What you can do with Share The Link</h1>
        <p className="mx-auto mt-4 max-w-xl text-lg">Create one public page for the work you want people to find.</p>
        <Button asChild size="lg" className="mt-7 bg-white text-gray-900 hover:bg-white/90">
          <Link to="/signup">Create your free page</Link>
        </Button>
      </section>
      <Features />
      <section className="mx-auto max-w-6xl px-5 pb-16 sm:px-8" aria-labelledby="preview-heading">
        <div className="rounded-2xl border bg-muted p-6">
          <h2 id="preview-heading" className="text-xl font-semibold">In preview</h2>
          <p className="mt-2 text-muted-foreground">Digital product checkout, native tip payments, paid bookings, automatic social replies and team permissions are not part of the public launch offer. Use an existing booking or shop link. Free booking requests, automatic social imports, live workshop hosting, replays and AI generation require separate verification.</p>
        </div>
      </section>
    </main>
    <Footer />
  </div>
);

export default FeaturesPage;
