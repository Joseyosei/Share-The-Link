# Signup template carry-through (Stage 2)

Previously the public industry template gallery linked to /signup?template=ID and signup promised a template would be applied without persisting it.

This patch stores only a bounded, versioned industry choice in Supabase Auth user metadata when signing up, regardless of whether an immediate session or email confirmation is returned. It is a user-controlled preference, never authorization. The dashboard shows the actual free starter palette and offers Apply or Skip when the matching account has no saved appearance. A profile that already has any appearance row is not altered. The visible gallery is inspirational: this stage applies the mapped free palette only. It does not create fictional profile content, links, media, products, business layout or premium access.

The application path revalidates the current authenticated user's ID and intent, checks existing appearance, then **inserts only** the allowed free theme into appearance_settings. It confirms the returned row. A uniqueness race preserves the winning row rather than retrying with an update. A saved row prevents replay even if clearing the intent fails. Skip clears just the versioned auth preference. No database migration, new dependency, service-role client, profile rewrite or production deployment is part of this patch.

Read-only verification on Jan 1 2027: intended Share The Link database has RLS enabled on appearance_settings, INSERT policy CHECK auth.uid() = user_id, authenticated INSERT and SELECT grants and UNIQUE(user_id). theme is text, and background_type/background_color/button_style/button_color have NULL defaults. Installed auth.users signup trigger creates only profiles; there is no trigger that inserts appearance settings. The installed get_profile_page_data RPC returns the raw appearance fields with theme and layout fallback, and actual font/title/bio/background/button overrides default to NULL; layout defaults to list. The public renderer therefore resolves the same theme CSS as the preview. No user rows or database settings were read or changed. This verifies the installed schema prerequisites, not a live account flow.

## Acceptance checklist for isolated staging (not production)
1. Open an industry template from /templates. The signup form displays the actual free palette and clarifies that sample links/content aren't imported.
2. Sign up with fictional account using email confirmation enabled. In a different test browser after confirming and signing in, verify the dashboard still offers the same choice. No appearance row exists before explicit Apply.
3. Apply once, then confirm the owner appearance row's theme equals the selected palette. Reload dashboard, open signed-out public profile and confirm palette. Confirm no sample links/content and no paid plan changes. Repeat with confirmation disabled.
4. Skip on another account, reload and log in from another browser; verify no appearance settings created, choice dismissed.
5. Open two tabs on another account; save appearance in one tab, click Apply in other. Original settings must remain. Try invalid template ID, legacy account, failed auth, network failure, duplicate and account change.
6. Reopen any existing creator/business profile: no template prompt or changed settings. If appearance read fails, no apply action appears.

Unit tests exercise metadata carry-through simulation, catalog mapping, insert-only code, confirmation of persisted result, race, skip, replay and stale account. Full hosted confirmation mail and real public profile render require isolated staging credentials and remain unverified.


Hosted preview smoke test (Jan 1 2027, pre-hook-alignment head 43b87fd): signed-out Brave showed Shop → Mineral, Creator → Agate palette (computed purple/pink gradient, white button/dark text), and __proto__ was ignored. No account was created, no production-linked writes performed. All three GitHub PR workflows passed on that head.