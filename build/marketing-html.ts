import { writeFile } from "node:fs/promises";
import { extname, resolve } from "node:path";
import type { Plugin } from "vite";

const origin = "https://sharethelink.app";
const image = origin + "/share-the-link-logo.jpg";

type Page = { title: string; heading?: string; description: string; noindex?: boolean };

export const marketingPages: Record<string, Page> = {
  "/": {
    title: "Share The Link | Free Link in Bio for Coaches and Creators",
    heading: "One bio link for your best content and your next session",
    description: "Create a free bio page for your booking links, resources, and social profiles. Share one link with your audience.",
  },
  "/pricing": {
    title: "Pricing & Plans | Share The Link",
    heading: "Start with a free bio page",
    description: "Compare Free, Creator Pro, and Business. Publish a free bio page or check the current price before choosing a paid plan.",
  },
  "/features": {
    title: "Link-in-Bio Features | Share The Link",
    heading: "What you can do with Share The Link",
    description: "Build a public bio page for your content, booking links, and social profiles. Customize its design and share one URL.",
  },
  "/templates": {
    title: "Link-in-Bio Templates | Share The Link",
    heading: "Start with a beautiful template",
    description: "Browse Share The Link templates and customize the colors, fonts, and layout of your bio page.",
  },
  "/signup": {
    title: "Create Your Free Account | Share The Link",
    description: "Create a free Share The Link account and build a public page for the links you already use.",
  },
  "/about": { title: "About | Share The Link", description: "Learn why Share The Link helps creators and entrepreneurs share their work with one simple link." },
  "/blog": { title: "Blog | Share The Link", description: "Read tips, insights, and updates from Share The Link on building your online presence." },
  "/careers": { title: "Careers | Share The Link", heading: "No open positions", description: "Share The Link is not hiring at the moment and is not accepting new job applications." },
  "/changelog": { title: "Changelog | Share The Link", description: "See what is new in Share The Link, including feature updates and improvements." },
  "/contact": { title: "Contact | Share The Link", description: "Find ways to contact Share The Link if you have a question or need help." },
  "/docs": { title: "Documentation | Share The Link", description: "Find guides for getting started and using Share The Link." },
  "/media": { title: "Media | Share The Link", description: "Browse the public media shared on Share The Link." },
  "/privacy": { title: "Privacy Policy | Share The Link", description: "Read the Share The Link privacy policy and learn how personal information is handled." },
  "/security": { title: "Security | Share The Link", description: "Learn about the measures Share The Link uses to help protect your data." },
  "/terms": { title: "Terms of Service | Share The Link", description: "Read the terms that apply when you use Share The Link." },
  "/login": { title: "Log In | Share The Link", description: "Log in to manage your Share The Link account.", noindex: true },
};

export const standaloneMarketingPages = { "/tools/qr-code-generator": "qr-generator.html" } as const;

function standaloneFilename(pathname: string) {
  return Object.hasOwn(standaloneMarketingPages, pathname)
    ? standaloneMarketingPages[pathname as keyof typeof standaloneMarketingPages]
    : undefined;
}

function marketingPathname(url: string) {
  return new URL(url, origin).pathname.replace(/\/$/, "") || "/";
}

function marketingFilename(pathname: string) {
  return pathname === "/" ? "index.html" : `marketing-${pathname.slice(1)}.html`;
}

const headMarker = "<!-- Route SEO metadata -->";
const fallbackMarker = "<!-- Route no-script fallback -->";
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
);

export function renderMarketingHtml(html: string, pathname: string, page: Page) {
  if (!html.includes(headMarker) || !html.includes(fallbackMarker) || !html.includes("<title>Share The Link</title>")) {
    throw new Error("Missing marketing HTML template markers");
  }
  const url = origin + pathname;
  const title = escapeHtml(page.title);
  const description = escapeHtml(page.description);
  const head = [
    `<meta name="description" content="${description}" />`,
    page.noindex ? '<meta name="robots" content="noindex, follow" />' :
      '<meta name="robots" content="index, follow, max-image-preview:large" />',
    ...(page.noindex ? [] : [`<link rel="canonical" href="${url}" />`]),
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${description}" />`,
    '<meta property="og:type" content="website" />',
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:image" content="${image}" />`,
    '<meta property="og:site_name" content="Share The Link" />',
    '<meta name="twitter:card" content="summary_large_image" />',
    `<meta name="twitter:title" content="${title}" />`,
    `<meta name="twitter:description" content="${description}" />`,
    `<meta name="twitter:image" content="${image}" />`,
    ...(pathname === "/" ? [
      `<script type="application/ld+json">${JSON.stringify({
        "@context": "https://schema.org",
        "@type": "WebApplication",
        name: "Share The Link",
        url,
        description: page.description,
        applicationCategory: "SocialNetworkingApplication",
        operatingSystem: "Web",
        image,
      }).replace(/</g, "\\u003c")}</script>`,
    ] : []),
  ].join("\n    ");
  const fallback = `<noscript>
      <h1>${escapeHtml(page.heading || page.title.split(" | ")[0])}</h1>
      <p>${description}</p>
      <p>Enable JavaScript to use Share The Link.</p>
      <nav aria-label="Share The Link"><a href="/">Home</a> · <a href="/features">Features</a> · <a href="/pricing">Pricing</a> · <a href="/templates">Templates</a> · <a href="/signup">Sign up</a> · <a href="/tools/qr-code-generator">Free QR code generator</a></nav>
    </noscript>`;
  return html.replace("<title>Share The Link</title>", `<title>${title}</title>`)
    .replace(headMarker, () => head).replace(fallbackMarker, () => fallback);
}

export function renderMarketingSitemap(pages = marketingPages) {
  const listedPaths = Object.entries(pages).filter(([, page]) => !page.noindex).map(([pathname]) => pathname);
  const urls = [...listedPaths, ...Object.keys(standaloneMarketingPages)]
    .map((pathname) => `  <url><loc>${origin}${pathname}</loc></url>`).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

export function marketingHtml(): Plugin {
  return {
    name: "share-the-link-marketing-html",
    transformIndexHtml(html, context) {
      if (!context.server || !context.originalUrl) return html;
      const pathname = marketingPathname(context.originalUrl);
      return Object.hasOwn(marketingPages, pathname) ?
        renderMarketingHtml(html, pathname, marketingPages[pathname]) : html;
    },
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        if (req.url && (req.method === "GET" || req.method === "HEAD")) {
          const filename = standaloneFilename(marketingPathname(req.url));
          if (filename) req.url = "/" + filename;
        }
        next();
      });
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, _res, next) => {
        if (req.url && (req.method === "GET" || req.method === "HEAD")) {
          const pathname = marketingPathname(req.url);
          const standalone = standaloneFilename(pathname);
          if (standalone) {
            req.url = "/" + standalone;
          } else if (Object.hasOwn(marketingPages, pathname)) {
            req.url = "/" + marketingFilename(pathname);
          } else if (!extname(pathname) && !pathname.startsWith("/api/")) {
            req.url = "/spa.html";
          }
        }
        next();
      });
    },
    // Vite has already injected the hashed JavaScript and CSS in the app shell.
    async writeBundle(options, bundle) {
      const shell = bundle["index.html"];
      if (!options.dir || shell?.type !== "asset" || typeof shell.source !== "string") {
        throw new Error("Missing built application shell");
      }
      const html = shell.source;
      await Promise.all([
        writeFile(resolve(options.dir, "sitemap.xml"), renderMarketingSitemap()),
        // Vercel serves index.html directly for the site root before rewrites.
        writeFile(resolve(options.dir, "spa.html"), html),
        ...Object.entries(marketingPages).map(([pathname, page]) =>
          writeFile(
            resolve(options.dir!, marketingFilename(pathname)),
            renderMarketingHtml(html, pathname, page),
          ),
        ),
      ]);
    },
  };
}
