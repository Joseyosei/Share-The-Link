import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { changeWebsiteAnalyticsConsent } from "@/components/CookieConsent";
import { trafficClientEnabled, readTrafficConsent, TRAFFIC_CONSENT_EVENT, type TrafficConsent } from "@/lib/founder-website-traffic";
import { Navbar } from "@/components/landing/Navbar";
import { Footer } from "@/components/landing/Footer";

const PrivacyPage = () => {
  const [consent, setConsent] = useState<TrafficConsent>(null);
  const [choiceError, setChoiceError] = useState(false);
  const collectionEnabled = trafficClientEnabled(import.meta.env.VITE_FOUNDER_WEBSITE_ANALYTICS_ENABLED, typeof window !== "undefined" ? window.location.origin : null);
  useEffect(() => {
    const update = () => {
      try { setConsent(readTrafficConsent(window.localStorage)); } catch { setConsent(null); }
    };
    update();
    window.addEventListener(TRAFFIC_CONSENT_EVENT, update);
    window.addEventListener("storage", update);
    return () => {
      window.removeEventListener(TRAFFIC_CONSENT_EVENT, update);
      window.removeEventListener("storage", update);
    };
  }, []);
  const choose = (value: Exclude<TrafficConsent, null>) => {
    setChoiceError(!changeWebsiteAnalyticsConsent(value));
  };
  return (
    <div className="min-h-screen">
      <Navbar />
      
      {/* Hero Section */}
      <section className="pt-32 pb-16 gradient-hero">
        <div className="container mx-auto px-6 text-center">
          <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold text-primary-foreground mb-6">
            Privacy Policy
          </h1>
          <p className="text-xl text-primary-foreground/80 max-w-2xl mx-auto">
            Last updated: January 15, 2026
          </p>
        </div>
      </section>

      {/* Content */}
      <section className="py-24 bg-background">
        <div className="container mx-auto px-6">
          <div className="max-w-3xl mx-auto prose prose-lg">
            <div className="bg-card rounded-2xl p-8 shadow-lg space-y-8">
              <div>
                <h2 className="text-2xl font-bold text-foreground mb-4">1. Information We Collect</h2>
                <p className="text-muted-foreground">
                  We collect information you provide directly to us, such as when you create an account, 
                  update your profile, use our services, or communicate with us. This includes your name, 
                  email address, username, and any content you share on your profile.
                </p>
              </div>

              <div>
                <h2 className="text-2xl font-bold text-foreground mb-4">2. How We Use Your Information</h2>
                <p className="text-muted-foreground mb-4">
                  We use the information we collect to:
                </p>
                <ul className="list-disc list-inside text-muted-foreground space-y-2">
                  <li>Provide, maintain, and improve our services</li>
                  <li>Process transactions and send related information</li>
                  <li>Send you technical notices and support messages</li>
                  <li>Respond to your comments and questions</li>
                  <li>Analyze usage patterns to improve user experience</li>
                </ul>
              </div>

              <div>
                <h2 className="text-2xl font-bold text-foreground mb-4">3. Information Sharing</h2>
                <p className="text-muted-foreground">
                  We do not sell your personal information. We may share information with third parties 
                  only to provide our services, comply with legal obligations, or protect our rights.
                </p>
              </div>

              <div>
                <h2 className="text-2xl font-bold text-foreground mb-4">4. Data Security</h2>
                <p className="text-muted-foreground">
                  We implement appropriate security measures to protect your personal information. 
                  However, no method of transmission over the Internet is 100% secure.
                </p>
              </div>

              <div>
                <h2 className="text-2xl font-bold text-foreground mb-4">5. Your Rights</h2>
                <p className="text-muted-foreground">
                  You have the right to access, update, or delete your personal information at any time. 
                  You can do this through your account settings or by contacting us.
                </p>
              </div>

              <div>
                <h2 className="text-2xl font-bold text-foreground mb-4">6. Optional public website analytics</h2>
                <p className="text-muted-foreground">If enabled and you explicitly accept, Share The Link uses a randomly generated first-party browser identifier, which expires after 90 days. Public website analytics count page views and distinct consenting browser identifiers, not verified individual people. We record a hashed identifier, hashed event ID, timestamp, coarse page category and coarse traffic-source category. This collection does not include account details, profile usernames, full URLs, query strings, referrers, IP addresses or device fingerprints. It excludes private dashboard pages and creator profiles. Browser storage is removed on rejection, and future collection stops. Previously collected records stop appearing in reports after 90 days and are removed by scheduled daily cleanup (normally within the next day). Website services remain available if you reject analytics.</p>
                {!collectionEnabled && <p className="text-sm text-muted-foreground mt-2">Website analytics collection is not activated on this deployment. You can still change a saved preference.</p>}
                <div className="flex flex-wrap gap-2 mt-4">
                  <Button onClick={() => choose("accepted")} variant={consent === "accepted" ? "default" : "outline"}>Accept website analytics</Button>
                  <Button onClick={() => choose("rejected")} variant={consent === "rejected" ? "default" : "outline"}>Reject website analytics</Button>
                </div>
                <p className="text-sm mt-2" role="status">Current choice: {consent === "accepted" ? "Accepted" : consent === "rejected" ? "Rejected" : "Not selected"}</p>
                {choiceError && <p className="text-sm text-destructive" role="alert">Your browser blocked preference storage. Analytics require a saved explicit acceptance.</p>}
              </div>

              <div>
                <h2 className="text-2xl font-bold text-foreground mb-4">7. Contact Us</h2>
                <p className="text-muted-foreground">
                  If you have any questions about this Privacy Policy, please contact us at 
                  privacy@sharethelink.com.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
};

export default PrivacyPage;
