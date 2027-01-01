# Sign in with Apple — gated review build

## State
The website has an Apple-specific opt-in implementation. The existing email/password sign-in, signup, password recovery, and dashboard social-platform integrations remain available. Apple sign-in is **not configured or live**. Its button is hidden unless all of these are true:

1. Build-time non-secret flag `VITE_APPLE_AUTH_ENABLED=true`.
2. Supabase's public Auth settings report `external.apple: true`.
3. The isolated-tested provisioning SQL has been applied to that same project and its readiness RPC returns true.

Neither provider toggles, credentials, production SQL, Apple portal modifications, nor new fees are part of this PR. The Apple Developer account and existing App ID were checked read-only. The App ID is `com.sharethelink.app`; an existing web Services ID was not listed. Confirm Sign in with Apple capability/primary App ID in the portal before proceeding.

## Separate configuration steps (after explicit approval and staging verification)

| Item | Value |
|---|---|
| Existing iOS App ID / bundle identifier | `com.sharethelink.app` |
| Proposed web Services ID | `com.sharethelink.app.web` — confirm globally available before registration |
| Public website origin / Supabase Site URL | `https://sharethelink.app` |
| Apple Services ID Domains and Subdomains for Supabase web OAuth | `omqsitgbdbtfvpqjvnur.supabase.co` |
| Apple Services ID Return URL | `https://omqsitgbdbtfvpqjvnur.supabase.co/auth/v1/callback` |
| Supabase Auth Redirect URLs allowlist (not the Apple return URL) | `https://sharethelink.app/auth/apple/callback` |
| Supabase web Client IDs | `com.sharethelink.app.web` first; then `com.sharethelink.app` for future native ID tokens |

Production values above are documented, **not authorization to configure them**. Use a separate staging Supabase project, staging Services ID and fixed staging website callback to test first; no broad wildcard redirects. Verify that production project's real Auth URL and Site URL match the intended host before approving actual setup.

1. In Apple Developer Certificates, Identifiers & Profiles, open the existing App ID, verify/enable Sign in with Apple as a primary App ID as appropriate, then associate the new web Services ID to that App ID. Use the exact Supabase Auth domain and callback above at production setup time. Do not substitute the website callback for Apple's Supabase return URL.
2. Create a Sign in with Apple signing key associated with the verified primary App ID. Download the `.p8` only to the owner's protected local key storage/secret manager. Apple web OAuth requires an ES256 JWT client secret signed with that key (issuer Team ID, subject Services ID, audience Apple). Use the [Supabase Apple setup guide's client-secret generation tool](https://supabase.com/docs/guides/auth/social-login/auth-apple) locally/in the owner's browser. Keep the key, generated JWT and managed access tokens out of chat, repositories, frontend build variables, logs and screenshots.
3. Configure Apple provider in the intended Supabase Authentication dashboard using the Services ID first and generated client secret. Public provider setting indicates enablement only, not validity; perform actual staging sign-in and verify ID token audience/issuer/state/PKCE and verified identity behavior first. Do not change existing email confirmation, manual linking, SMTP, or other provider configuration to make Apple work.
4. In Supabase URL Configuration add only the exact application callback; preserve current email redirects. For private relay emails, configure approved legitimate sending domains/addresses in Apple if transactional email is required, SPF/DKIM/DMARC as appropriate and test delivery; do not treat private relay as consent for marketing.
5. Review `docs/sql/apple-auth-provisioning.sql` against a fresh schema audit, use Supabase CLI to create a migration (for example `supabase migration new apple_auth_provisioning`) and copy the reviewed SQL; apply only to isolated staging first. No automatic migration script is shipped in this PR. The review SQL preserves the currently installed non-Apple trigger behavior, creates null-handle Apple rows, and provides authenticated-only setup. Keep provider disabled until the migration and full tests pass. Once approved for the real environment, set the non-sensitive build flag, redeploy and verify that email sign-in remains healthy. Do not expose Apple secrets via Vite. Use official Apple branding review before release.
6. Web client-secret expiration is at most six months; rotate earlier (e.g. 30 days before expiration), verify the replacement in staging and record the next date. Schedule reminders only once the actual client-secret issue/expiry is known. Never revoke the private key during a routine client-secret rotation. If compromised or lost, revoke and replace it through the owner-authorized process. Do not change membership renewal settings.

## Identity and profile boundaries

Supabase Auth performs user authentication and owns OAuth state, S256 PKCE verifier, token verification, identity linking and session creation. The frontend only uses the SDK's Apple provider flow. It rejects missing/expired/duplicate/cancelled callbacks and implicit token fragments, strips the callback code from the URL, rechecks the server user and Apple identity, and does not replace an already active unrelated session. An explicitly unverified Apple identity is not accepted by the client. No custom JWT verification, provider credential handling or manual `linkIdentity()` calls exist.

Supabase's documented automatic matching of verified shared email addresses may attach the Apple login to an existing user; this is provider-side policy, **not custom email linking in this app**. An existing matching account retains the same Supabase user ID and profile. Private relay or a different email may lead to a separate account. Never merge by email, names, guessed username or provider subject. For existing accounts that use a different email, continue using the original sign-in method; a separately reviewed, reauthenticated identity-linking workflow would be needed. Validate automatic verified/unverified email behavior on the deployed Auth version before enabling, because client-side checks cannot undo server-side identity linking.

The installed database trigger formerly generated a public handle from a name/email. Apple signups now require a null handle and display name (new rows only), so no Apple private relay or missing name is accidentally published. Actual Apple user is identified by server-maintained `raw_app_meta_data.provider`, not editable `raw_user_meta_data`. The setup page asks for a chosen public display name and 3–30 lowercase alphanumeric handle, rejects app route names and email-like display names, and calls an authenticated-only SQL RPC that uses `auth.uid()`. The RPC can only fill the owner's previously null handle, never modify an existing profile; database UNIQUE constraints settle concurrent claims. Existing profile records and links are untouched. A missing provisional profile fails closed; there is no email-derived provisioning fallback. UI route checks are not authorization (RLS remains the access boundary).

The existing profile table has publicly selectable rows; an unconfigured Apple row contains no public handle/name/avatar and cannot be looked up through the username route. Other pre-existing profile/RLS/security policies are outside this change. No private user records were read to inspect schema definitions. If combining with the separate signup-template work, preserve its email path; the Apple branch currently asks users to choose appearance after sign-in, not silently import a template.

## Native iOS follow-on (not implemented in this PR)

Use the same bundle ID `com.sharethelink.app` and associated Apple primary App ID. On physical iOS devices use native AuthenticationServices / Expo AppleAuthentication, not an embedded web login. Enable the entitlement/config according to the native build tool; obtain an Apple ID token with a cryptographic nonce (hashed as required by Apple and original nonce passed to SDK), then use Supabase's `signInWithIdToken({provider:"apple",token,nonce})` from the native client. Keep the tokens in secure native storage, never log them, use provider subject verified by Supabase, and reuse the owner's null-handle profile setup RPC. Full name may only be available on first sign-in; do not publish it without user choice. No native SDK, entitlement, profile, TestFlight submission or App Store release has been built or tested in this web review. Apple's relevant App Store account-deletion and identity-revocation requirements also need a reviewed native implementation before distribution.

## Required staging acceptance before enabling production

- Hidden button with absent flag, disabled provider, unreadable settings, and missing readiness RPC. Existing email/password signup, login and password recovery still work.
- Real Apple sign-in in an approved staging project (never production test accounts). New user sharing email, new user hiding email, provider response with no display name and, where available, missing email; cancel and retry; wrong callback or missing verifier; stale/reused code; refreshing callback; simultaneous other-account login; token refresh; returning sign-in. No raw provider errors/codes/tokens are shown or logged.
- Verify the actual Auth version only links eligible verified identities. A deliberately unverified Apple email must not merge into an unrelated existing account. Confirm same verified email returns the expected existing profile if Supabase links it, private relay remains separate unless manually and securely linked, no surprise duplication/overwrites; actual provider identity issuer/audience/sub and anti-replay checks.
- New user provisional row has null public handle/name/avatar. Verify it cannot resolve in public username routes. Setup prevents reserved/invalid or duplicate usernames, rejects another user's identity and replays, and sends only chosen display name/handle. Confirm a signed-out public profile only after explicit completion. Confirm existing creator/business accounts unchanged.
- Test on supported desktop/mobile browsers and current native iOS separately. Test Apple web button branding/accessibility, cancellation, OAuth service-domain and client secret expiry/rotation in staging.
- If the preview fails before activation, keep feature flag/provider off. Do not roll back provisioning or disable the only login method of existing Apple-only users without a separate safe account-recovery and rollout plan.

## References

- [Apple website association and Services ID](https://developer.apple.com/help/account/capabilities/configure-sign-in-with-apple-for-the-web/)
- [Apple private key](https://developer.apple.com/help/account/capabilities/create-a-sign-in-with-apple-private-key/)
- [Apple email relay configuration](https://developer.apple.com/help/account/capabilities/configure-private-email-relay-service/)
- [Supabase Sign in with Apple](https://supabase.com/docs/guides/auth/social-login/auth-apple)
- [Supabase Auth identities and linking](https://supabase.com/docs/guides/auth/identities)
- [Supabase OAuth settings schema](https://github.com/supabase/auth/blob/master/openapi.yaml)
- [Supabase PKCE](https://supabase.com/docs/guides/auth/sessions/pkce-flow)
