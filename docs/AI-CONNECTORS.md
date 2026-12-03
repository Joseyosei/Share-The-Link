# Share The Link for ChatGPT and Claude

## What works in version 0.1

Both platforms use the same read-only MCP server. An exact handle returns the opted-in public creator’s name, bio, canonical profile URL, and up to 20 active, currently scheduled, standard web links. Other link types and non-web URLs are excluded. Neither platform can edit a profile, read private data or charge a card. There are no LLM provider keys. The connector never visits the links it returns.

Creators opt in from Dashboard → Integrations → ChatGPT and Claude. Sharing is off by default. Opting out stops future lookup; it cannot erase past chat responses. This is public sharing, not access limited to two specific clients. The connector has no creator listing, and unavailable handles and non-participating profiles have the same response.

## Existing integrations audit

| Area | What is implemented | What is not established |
| --- | --- | --- |
| Stripe subscriptions | Separate checkout, status and webhook code. The production subscription readiness endpoint has previously passed. | No fresh real payment in this audit. Readiness does not verify Tip Jar or shop payouts. |
| Google Analytics / Facebook Pixel | Dashboard fields and saved configuration path. | Public profiles do not consume either setting or send those trackers. |
| SEO Controls / UTM Tracking | Dashboard fields. Public profiles separately generate default metadata from the name and bio. | The override settings and automatic parameter injection are not wired to public profiles. |
| Content Warnings / Sensitive Content / Link Locker | Dashboard fields. | No profile enforcement tied to these settings. Do not rely on these cards to protect content or enter a real password in them. |
| Priority Links / Commerce Links / Custom Domain | Dashboard controls; independent featured links, shops, and domain-management features exist elsewhere. | Installing those cards does not activate the promised behaviour. Custom domain ownership, DNS and serving require separate verification. |
| Shopify, Mailchimp, YouTube, Spotify, TikTok and Instagram | Public integrations page lists these as Coming Soon. Profiles can render individual YouTube/Spotify embeds from supplied links. | Automatic sync is not the same as a manual embed. Provider OAuth, fresh feed updates, and social auto-replies were not verified in production. |

The public and dashboard integrations routes respond over HTTPS. The table above distinguishes implementation inspection from end-to-end provider verification.

Recommended follow-up: label settings-only cards clearly; prioritise real safety enforcement before offering lockers or warnings; then wire consent-gated GA4/Pixel and verify events with test properties. Test Tip Jar separately with test-mode funds on an isolated stack.

## Staging setup (do not apply to production first)

1. Start with a Preview deployment and an isolated Supabase project using this repository’s app schema. Run only the new migration after verifying the target environment. It adds a separate opt-in table under owner-only policies and a narrow lookup function; it does not change existing access policies. Never use a service-role key for the connector.
2. Set `STL_MCP_ENABLED=true` for the preview server and `VITE_STL_MCP_ENABLED=true` for its frontend build. Set the existing app Supabase URL and publishable/anon key for **that same staging project**, then redeploy. With the flags unset, the endpoint is off and the dashboard card hidden.
3. Create a synthetic creator, add a standard booking link, and check that the tool returns nothing before opt-in. Open Dashboard → Integrations and opt in. Copy the URL from the card. Confirm that closing sharing makes the handle unavailable again. Do not connect a protected Vercel Preview directly unless the client can reach it. If not, use an approved dedicated staging hostname serving synthetic data only; don't disable production deployment protection.
4. Limit request volume at the staging/production edge before broad rollout. Verify approved public URLs and review the privacy policy and directory requirements before any public listing. If real profile privacy, age-gating or locked links are introduced, enforce those restrictions in this projection before offering them on opted-in profiles.
5. Rollback: turn off both flags and redeploy. Keep the migration until staging cleanup or remove it explicitly via a reviewed down migration (table removal also deletes creators’ saved preferences).

## Connect and test

- [ChatGPT Plugins](https://chatgpt.com/plugins): choose **+ → Add custom MCP server**, enter the enabled HTTPS URL ending in `/api/mcp`, select no user authentication, then create and inspect the plugin. In a new chat, select the plugin with `@`. Workspace policies may govern access. [OpenAI setup guide](https://developers.openai.com/plugins/deploy/connect-chatgpt).
- [Claude custom connectors](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp): choose **Customize → Connectors → Add custom web connector**, enter the same URL and choose **No sign in**. Enable it in a new conversation. Workspace owners may need to add it first.
- Ask: “Use Share The Link to list the public links for the handle workshopdemo.” Use the synthetic handle you opted in. Check the returned URL, booking link, missing handle, and an unsupported request such as “edit this profile.” Verify that neither chat exposes test-only information.

The portable ChatGPT plugin package is under `plugins/share-the-link`. Its remote URL is the intended production address, **not an already enabled installation**. For staging, add the staging endpoint directly in each product. Public submissions and approvals are separate from building a private custom connector.

Local checks: `pnpm exec vitest run tests/ai-connector.test.ts` tests the actual HTTP transport. `scripts/checks/ai-connector-fixture.sql` checks default-off, owner-only opt-in and revocation in a disposable database.
