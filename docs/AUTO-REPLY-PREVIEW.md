# Auto-reply draft preview

The dashboard never sends an auto-reply. Existing Instagram and TikTok connections are for importing content, not for replying. WhatsApp has no integration. All accounts can save drafts after the draft-storage migration; testing a sample compares text locally and sends nothing to a provider.

## Stage the draft change

1. Confirm the preview points to a separate Supabase project. Inspect the staging schema for an existing `public.auto_reply_rules` table before applying the migration. If the table was provisioned outside the repository, compare its columns against `20261203120001_auto_reply_drafts.sql` first. The migration preserves existing rows, enables ownership checks, and only permits new/updated records to be drafts.
2. Apply the migration in isolated staging. In the dashboard, create a draft, reload, edit it, try matching and non-matching sample text, and delete it. Test an error during save and verify the editor stays open with its input. Sign in as a second staging user and verify they see none of the first user's drafts.
3. Confirm no provider callback, outbound message or active rule is introduced. Do not treat the staging check as verification of real delivery.

## Separate work before launching live replies

- Instagram: choose one initial workflow (comment to private reply or incoming message). Use a Meta test professional account, the specific approved permission and webhook subscription for the workflow, verify deliveries, deduplicate repeated notifications, ignore self-events, and verify account-level opt-in and disable. Do not treat a connected content feed as a messaging permission.
- WhatsApp: confirm business account ownership and set up a dedicated WhatsApp Business Platform integration before enabling a test number. Verify incoming event ownership and consent for any outbound message; do not promise comment replies on WhatsApp.
- TikTok: confirm an approved messaging product fits the actual account and region before adding delivery. The existing Display API reads account/video metadata, not messages.

See [Meta's Instagram API changelog](https://developers.facebook.com/docs/instagram/platform/instagram-api/changelog/), [Meta's WhatsApp Cloud API documentation](https://developers.facebook.com/docs/whatsapp/cloud-api/), and [TikTok Display API overview](https://developers.tiktok.com/docs/en/display-api-overview).
