import { Link } from "react-router-dom";
import { Github, Linkedin, Settings } from "lucide-react";
import { XIcon } from "@/components/icons/XIcon";
import { InstagramIcon } from "@/components/icons/InstagramIcon";
import { YouTubeIcon } from "@/components/icons/YouTubeIcon";
import { TelegramIcon } from "@/components/icons/TelegramIcon";
import { Logo } from "@/components/Logo";
import { useTranslation } from "react-i18next";

const footerLinks = {
  Product: [
    { name: "Features", href: "/features" },
    { name: "Pricing", href: "/pricing" },
    { name: "Integrations", href: "/integrations" },
    { name: "Changelog", href: "/changelog" },
    { name: "Free QR code generator", href: "/tools/qr-code-generator", standalone: true },
  ],
  Company: [
    { name: "About", href: "/about" },
    { name: "Blog", href: "/blog" },
    { name: "Careers", href: "/careers" },
    { name: "Contact", href: "/contact" },
  ],
  Legal: [
    { name: "Privacy", href: "/privacy" },
    { name: "Terms", href: "/terms" },
    { name: "Security", href: "/security" },
  ],
};

const socialLinks = [
  { icon: XIcon, href: "https://x.com/sharethelink", label: "X" },
  { icon: InstagramIcon, href: "https://instagram.com/sharethelink", label: "Instagram" },
  { icon: YouTubeIcon, href: "https://youtube.com/@sharethelink", label: "YouTube" },
  { icon: Github, href: "https://github.com/Joseyosei/Share-The-Link", label: "GitHub" },
  { icon: Linkedin, href: "https://linkedin.com/company/sharethelink", label: "LinkedIn" },
  { icon: TelegramIcon, href: "https://t.me/sharethelink", label: "Telegram" },
];

export const Footer = () => {
  const { t } = useTranslation();
  return (
    <footer className="liquid-glass-footer text-white py-16 relative overflow-hidden">

      <div className="container mx-auto px-6 relative z-10">
        <div className="grid md:grid-cols-2 lg:grid-cols-5 gap-12 mb-12">
          <div className="lg:col-span-2">
            <Link to="/" className="inline-block mb-4">
              <Logo textClassName="text-white" />
            </Link>
            <p className="text-white/70 mb-6 max-w-sm leading-relaxed">
              One page for the links and content you want to share.
            </p>

            {/* Social links */}
            <div className="flex flex-wrap gap-3">
              {socialLinks.map((social) => {
                const IconComponent = social.icon;
                return (
                  <a
                    key={social.label}
                    href={social.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={social.label}
                    className="w-10 h-10 rounded-lg bg-white/10 flex items-center justify-center hover:bg-primary/30 hover:scale-110 transition-all duration-300"
                  >
                    <IconComponent className="w-5 h-5" />
                  </a>
                );
              })}
            </div>

            {/* User attach prompt */}
            <div className="mt-6 p-4 rounded-xl bg-white/5 border border-white/10">
              <p className="text-sm text-white/60 mb-2">
                {t("footer.addSocial")}
              </p>
              <Link
                to="/signup"
                className="text-sm font-semibold text-primary hover:text-primary/80 transition-colors inline-flex items-center gap-1"
              >
                {t("footer.createPage")}
                <span aria-hidden="true">&rarr;</span>
              </Link>
            </div>
          </div>

          {Object.entries(footerLinks).map(([category, links]) => (
            <div key={category}>
              <h4 className="font-semibold mb-4 text-white">{category}</h4>
              <ul className="space-y-3">
                {links.map((link) => (
                  <li key={link.name}>
                    {"standalone" in link ? (
                      <a href={link.href} className="text-white/60 hover:text-white transition-colors text-sm">
                        {link.name}
                      </a>
                    ) : (
                      <Link to={link.href} className="text-white/60 hover:text-white transition-colors text-sm">
                        {link.name}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Bottom bar */}
        <div className="flex flex-col md:flex-row justify-between items-center gap-4">
          <p className="text-white/40 text-sm text-center md:text-left">
            &copy; {new Date().getFullYear()} Share The Link. {t("footer.rights")}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-6">
            <Link to="/privacy" className="text-white/40 text-sm hover:text-white/70 transition-colors">
              Privacy
            </Link>
            <Link to="/terms" className="text-white/40 text-sm hover:text-white/70 transition-colors">
              Terms
            </Link>
            <p className="text-white/40 text-sm hidden sm:block">
              {t("footer.madeWith")} <span className="text-pink-400">&#9829;</span> {t("footer.forCreators")}
            </p>
            <Link
              to="/dashboard/admin"
              className="text-white/20 hover:text-white/50 transition-colors"
              aria-label="Admin panel"
            >
              <Settings className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </div>

    </footer>
  );
};
