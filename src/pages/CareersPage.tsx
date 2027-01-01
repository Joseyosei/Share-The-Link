import { Navbar } from "@/components/landing/Navbar";
import { Footer } from "@/components/landing/Footer";

// Recruitment is paused. Before reopening, confirm approved vacancies and
// follow scripts/pause-job-applications.sql to coordinate the database gate.
const CareersPage = () => (
  <div className="min-h-screen">
    <Navbar />

    <main>
      <section className="pt-32 pb-16 gradient-hero">
        <div className="container mx-auto px-6 text-center">
          <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold text-primary-foreground mb-6 text-balance">
            Careers at Share The Link
          </h1>
          <p className="text-xl text-primary-foreground/80 max-w-2xl mx-auto text-pretty">
            Thank you for your interest in Share The Link.
          </p>
        </div>
      </section>

      <section className="py-24 bg-background">
        <div className="container mx-auto px-6">
          <div className="max-w-2xl mx-auto rounded-2xl border border-border bg-card p-8 md:p-12 text-center">
            <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-4">
              No open positions
            </h2>
            <p className="text-muted-foreground text-lg">
              We're not hiring at the moment and aren't accepting new job applications.
            </p>
            <p className="text-muted-foreground mt-4">
              Please check back here for future opportunities.
            </p>
          </div>
        </div>
      </section>
    </main>

    <Footer />
  </div>
);

export default CareersPage;
