const BOT_USER_AGENTS = [
  "googlebot",
  "bingbot",
  "applebot",
  "yandexbot",
  "duckduckbot",
  "baiduspider",
  "twitterbot",
  "facebookexternalhit",
  "linkedinbot",
  "slackbot",
  "whatsapp",
  "telegrambot",
  "discordbot",
  "pinterestbot",
  "petalbot",
  "semrushbot",
  "ahrefsbot",
];

function isBot(userAgent: string): boolean {
  const ua = userAgent.toLowerCase();
  return BOT_USER_AGENTS.some((bot) => ua.includes(bot));
}

const PRERENDERED_PAGES: Record<string, { title: string; description: string; content: string }> = {
  "/": {
    title: "Share The Link - Free Link in Bio for Coaches and Creators",
    description: "Create a free bio page for your best links, content, and next session. Add the links you already use and share one page with your audience.",
    content: `
      <h1>One bio link for your best content and your next session</h1>
      <p>Put your booking page, resources, and social links on one free page, then share it wherever your audience already finds you.</p>
      <p>No credit card required to get started.</p>
      <a href="/signup">Create your free page</a> | <a href="/admin">See a live example</a>
    `,
  },
  "/pricing": {
    title: "Pricing - Share The Link",
    description: "Start with a free bio page. Compare the Free, Creator Pro and Business plans and check the current price before subscribing.",
    content: `
      <h1>Start with a free bio page</h1>
      <p>Publish a page for your links without a credit card. Creator Pro and Business are optional paid upgrades. Check the current price and billing interval at checkout.</p>
      <p>Preview features are not part of the launch offer. Do not choose a paid plan based on previews alone.</p>
      <a href="/signup">Create your free page</a>
    `,
  },
  "/features": {
    title: "Features - Share The Link",
    description: "Make a public bio page for your best links, upcoming sessions, and social profiles. Start free and share one URL.",
    content: `
      <h1>Build your free bio page</h1>
      <p>Put your content, booking links, and social profiles in one place. Customize the design and share the same URL on your profiles or in a newsletter.</p>
      <p>Native storefront checkout, automated social replies, and shared workspace access are not part of the launch offer.</p>
      <a href="/signup">Create your free page</a> | <a href="/admin">See a live example</a>
    `,
  },
  "/templates": {
    title: "Templates - Share The Link",
    description: "Browse beautiful, ready-to-use link-in-bio templates. Choose from professional designs for creators, entrepreneurs, musicians, and more. Customize instantly.",
    content: `
      <h1>Beautiful templates for every creator</h1>
      <p>Browse our collection of professionally designed templates. Choose one and customize it to match your brand in seconds.</p>
      <p>Templates for creators, entrepreneurs, musicians, artists, podcasters, coaches, and more.</p>
      <a href="/signup">Start for Free</a>
    `,
  },
  "/signup": {
    title: "Sign Up Free - Share The Link",
    description: "Create your free Share The Link account. Build a beautiful link-in-bio page in seconds. No credit card required.",
    content: `
      <h1>Create your free account</h1>
      <p>Create a public page for the links you already use. No credit card required.</p>
    `,
  },
  "/login": {
    title: "Log In - Share The Link",
    description: "Log in to your Share The Link account to manage your links, analytics, and profile.",
    content: `
      <h1>Log in to Share The Link</h1>
      <p>Access your dashboard to manage links, view analytics, and customize your profile.</p>
    `,
  },
};

export default function middleware(request: Request) {
  const userAgent = request.headers.get("user-agent") || "";

  if (!isBot(userAgent)) {
    return;
  }

  const url = new URL(request.url);
  const pathname = url.pathname.replace(/\/$/, "") || "/";

  const page = PRERENDERED_PAGES[pathname];
  if (!page) {
    return;
  }

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${page.title}</title>
  <meta name="description" content="${page.description}" />
  <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1" />
  <link rel="canonical" href="https://sharethelink.app${pathname === "/" ? "" : pathname}" />

  <meta property="og:title" content="${page.title}" />
  <meta property="og:description" content="${page.description}" />
  <meta property="og:type" content="website" />
  <meta property="og:url" content="https://sharethelink.app${pathname === "/" ? "" : pathname}" />
  <meta property="og:image" content="https://sharethelink.app/share-the-link-logo.jpg" />
  <meta property="og:site_name" content="Share The Link" />

  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${page.title}" />
  <meta name="twitter:description" content="${page.description}" />
  <meta name="twitter:image" content="https://sharethelink.app/share-the-link-logo.jpg" />

  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-title" content="Share The Link" />
  <link rel="apple-touch-icon" href="/share-the-link-logo.jpg" />

  <script type="application/ld+json">
  {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    "name": "Share The Link",
    "url": "https://sharethelink.app",
    "description": "${page.description}",
    "applicationCategory": "SocialNetworkingApplication",
    "operatingSystem": "Web",
    "offers": {
      "@type": "Offer",
      "price": "0",
      "priceCurrency": "GBP",
      "description": "Free forever plan"
    }
  }
  </script>
</head>
<body>
  <header>
    <nav>
      <a href="/">Share The Link</a>
      <a href="/features">Features</a>
      <a href="/templates">Templates</a>
      <a href="/pricing">Pricing</a>
      <a href="/signup">Sign Up Free</a>
      <a href="/login">Log In</a>
    </nav>
  </header>
  <main>
    ${page.content}
  </main>
  <footer>
    <p>&copy; ${new Date().getFullYear()} Share The Link. All rights reserved.</p>
    <nav>
      <a href="/about">About</a>
      <a href="/contact">Contact</a>
      <a href="/blog">Blog</a>
      <a href="/docs">Documentation</a>
      <a href="/privacy">Privacy Policy</a>
      <a href="/terms">Terms of Service</a>
      <a href="/careers">Careers</a>
    </nav>
  </footer>
</body>
</html>`;

  return new Response(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "Vary": "User-Agent",
      "X-Robots-Tag": "index, follow",
    },
  });
}

export const config = {
  matcher: ["/", "/pricing", "/features", "/templates", "/signup", "/login"],
};
