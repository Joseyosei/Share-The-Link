# Launch-readiness changes and release gates

## What's in this change

- Public homepage, Features page and pricing present the free bio page and manually managed links first. No sample traffic figures, fake download buttons, automatic distribution or native checkout promises. Existing paid checkout entry points and catalogue values remain unchanged.
- A failed analytics query cannot render fake zero metrics. Previously loaded figures may be shown with a stale-data notice for the same date range; export stays disabled until the data is refreshed. Public links open without waiting for tracking. The tracking browser respects the visitor's analytics choice.
- Billing settings display the verified GBP recurring base price when Stripe supplies a supported price, not the old hard-coded figures. Founder revenue, for users who already have founder access, reads the same Stripe mode and credentials as platform subscriptions. This doesn't grant a role or change tips or digital commerce credentials.
- The SQL checklist reports missing schema objects and service-role access without reading customer rows. No database migration is applied by these changes.

## Staging and production checklist

1. Use an isolated Supabase project and verified Vercel preview. Run `scripts/launch-readiness.sql` in staging first and compare with the intended production database. Check the actual Vercel server's project binding and API error code before assuming missing migrations. Fix only the identified mismatch; the onboarding, plan usage, and Storefront Studio SQL live in the dated migrations ending in `creator_onboarding`, `plan_monetisation`, and `storefront_studio`. Check their prerequisites and migration history before applying any changes. Do not run all old migrations against live data indiscriminately.
2. In staging, start with an unprivileged Free account. Sign in, select a goal, add a safe external link, and verify that setup progress persists across two browsers. Open the page in a signed-out phone browser, opt in to analytics, and click through. Verify the click in the dashboard. Repeat with analytics rejected: the link should still open and no traffic event should be sent.
3. Create and save a Free website draft, publish, verify it signed out, then unpublish in staging. Test unknown/missing schema and conflicting revision as separate errors. Check that a Free account cannot publish a paid-only configuration. Don't grant admin roles or weaken RLS to make the checks pass.
4. Verify live checkout readiness with a read-only request. Do actual activation and cancellation only in Stripe sandbox. Compare the base price on settings to the test invoice for both Creator Pro and Business. For the verified founder account, compare active plan counts and list-price MRR to the correct Stripe environment before relying on the dashboard. Don't change the shared payment key or enable preview digital payments in Production.
5. Release the site-copy and UI changes separately from any database repair. Recheck the basic profile flow on mobile and the known public readiness endpoint after the build. Keep managed streaming, the workshop beta, and dual subscriptions out of this release.

6. Run `npm test` and `npm run build`, then follow the [feature-specific staging checks](FOLLOW-UP-STAGING.md) for Tip Jar, team invites, and social reply drafts.
