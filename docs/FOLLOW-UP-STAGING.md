# Staging acceptance: Tip Jar, team invitations, social reply drafts

Use a Vercel preview connected to a disposable Supabase project. A preview URL alone does not prove isolation. Compare both the browser and server Supabase project references in Vercel settings before testing. Do not use production Stripe credentials, live recipient addresses, or connected social accounts.

## Tip Jar

See [Tip Jar staging setup](PROFILE-TIP-JAR.md) for the preview-only gate and Stripe test webhook configuration.

1. Leave Tip Jar checkout disabled and verify that no public checkout is offered. Compare the separate subscription readiness endpoint before and after the preview build.
2. In isolated staging, configure a Stripe test-mode Connect account for a creator. Test an unconnected creator first: the dashboard must report that checkout is not ready and the public profile must not offer it.
3. As a signed-out visitor, choose a suggested and a custom amount. Verify the displayed currency and amount match test Checkout. Cancel once and confirm that no completed tip is shown. Complete one Stripe test payment and confirm it appears exactly once after the verified webhook is delivered. Replay that test event to check that it stays a single tip.
4. Verify the dashboard clearly distinguishes failed loading from no tips. Review what the recorded totals measure before using them for payout reconciliation.

## Team invitations
See [Team invitation staging setup](TEAM-INVITATIONS.md) for legacy data and verified sender checks.

1. As a team owner, create one invitation to a controlled staging address. Confirm the current status distinguishes a saved invitation from an email accepted for delivery. Test both with and without staging mail settings. A copied invite link should not be displayed as a sent email.
2. Accept from a second staging browser while signed in as the verified recipient. Test sign-out, expiry and revoked or already-used links. Confirm the accepted entry appears for the owner without manually editing the database.
3. Check that invitation acceptance does not grant access to the owner's creator data. Collaboration permissions and roles require a separate workspace release. Preserve the existing public team directory and any legacy rows.

## Social reply drafts

See [Auto-reply draft preview](AUTO-REPLY-PREVIEW.md) for migration and provider prerequisites.

1. Create a draft rule for a supported label; reload the page and verify the rule persists. Try the preview with matching and nonmatching example input. Verify drafts are private to the owner.
2. With the schema unavailable, verify the page explains the error and does not report that a rule saved. With the schema available, verify that saving a draft never claims replies are enabled.
3. Do not mark auto-reply ready for marketing. A first provider requires an approved messaging integration, verified inbound events, account-to-creator mapping, deduplication, provider messaging limits, and a controlled account test. Existing social-import connections are not messaging connections.
