# Search readiness

The production site's homepage was already indexed. This branch starts from production main and includes only public marketing and search changes; it does not bring over the broader launch-readiness branch. This change gives the homepage, Pricing, Features, and the other sitemap pages their own title, description, canonical URL, and social sharing metadata in the HTML sent to every visitor. The React app still renders after loading JavaScript; this is not full content prerendering.

- Edit route metadata in `build/marketing-html.ts`. If adding or removing a route, update the corresponding Vercel rewrite. The sitemap is generated from the same list.
- Login is excluded from the sitemap and has `noindex, follow`. The generic app shell has no homepage canonical; creator pages, auth callbacks, and dashboard routes still use the same React app. This change does not implement HTTP 404s for nonexistent creator usernames.
- There are no billing, database, verification-file, or robots.txt changes. The sitemap omits inaccurate `lastmod` dates.

## Release checks

1. Run `npx vitest run`, `npm run build`, and `npm run preview`. Check an ordinary browser and raw HTML with Googlebot and LinkedInBot user agents. For `/`, `/pricing`, and `/features`, expect identical HTML between user agents and exactly one canonical for the requested path, without query parameters. Check the app JavaScript, login and signup flows, a public profile, the verification file, and the sitemap.
2. Repeat against the Vercel review deployment to verify real rewrites. Do not send preview URLs to Google.
3. After the corrected Features and Pricing copy is live on the production domain, repeat the checks on that domain. In Search Console, use **URL Inspection → Test live URL** for Pricing and Features. Inspect the returned HTML. If correct, use **Request indexing** once per page. The existing sitemap is already accepted.
4. On a later check, use the indexed URL report to see whether Google indexed the pages and chose the desired canonical. A successful live test or crawl request does not guarantee indexing.

References: [Google's canonical URL guidance](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls), [URL Inspection](https://support.google.com/webmasters/answer/9012289).
