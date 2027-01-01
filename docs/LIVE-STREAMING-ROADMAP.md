# Live streaming: staged creator pilot (review only)

The browser-to-browser prototype is a small-audience preview, not evidence of scalable broadcasting or verified earnings. Stream payments stay disabled until validated receipts and creator payout reconciliation exist. Subscription billing is a separate feature. The draft SQL is intentionally outside migrations; approval and isolated verification are required before applying it to a hosted database. Existing payment records are not rewritten or zeroed.

## 1. No-new-spend closed technical pilot, then separately approved provider pilot
- First verify synthetic state, local loopback fixture and two-device closed rehearsal; no public stream or new provider account. Use only already-approved resources. Do not assume existing hosted usage is free. Purchase/provision provider only after verified audience demand and explicit budget.
- Build on the existing workshop event URL, RSVP and calendar features. Hosts use OBS RTMP to a managed ingest channel with rotated, host-only credentials. The viewer opens a low-latency playback URL on the existing profile.
- Provider-confirmed state, idempotent signed/verified events, server authorization and stale session cleanup. Enforce owner-only broadcast start/stop. No publicly exposed ingest key.
- Existing browser P2P creates one uplink per viewer: 2.5 Mbps x 10 = 25 Mbps, or x 50 = 125 Mbps, before overhead. Keep it experimental rather than expanding public discovery around it.
- Cap duration and viewer-hours; test a real desktop/mobile rehearsal on separate devices and poor connections, start/stop/reconnect, role denial, packet loss, and real playback latency. Start small and revisit limits only after measurement.

## 2. Audience safety and replay
- Validate chat sender identity, membership and role on server, deny arbitrary highlight, rate-limit; report, block, slow mode, delete, ban, moderation audit and creator controls. Rights attestation, recording consent, takedown workflow, participant privacy and age/safety review before wider access.
- Record through provider only with explicit consent; private by default, owner publish/unpublish. Access-checked expiring playback, no permanent public blob for private/revoked replay. Verify old URLs and caching before launch. Caption accessibility and replay discovery only after verified processing.

## 3. Verified creator payments (sandbox only first)
- Require Stripe Connect onboarding, charge/payout capability and country/operator eligibility. Derive creator from server-selected live event; never trust recipient, amount, status or fees from client. Use explicit connected-account charge/transfer design, GBP minor units, idempotency and signed webhook receipts; separate payment state from display.
- Handle duplicate/reordered events, failure, refund/dispute, reconciliation of gross amount/fees/net/currency/payout status and audit logs. Only server-verified receipt can produce a chat highlight or update earnings. Payment initiation != received payout. Test complete sandbox route and reconciliation; real money requires separate authorization and legal review.
- No payment or payout claim until verified. Preserve historical data; only expose amounts backed by verified receipts. Review creator stream-deletion and database cascade/retention policy separately.

## 4. Cost comparison (USD, official provider rates; estimates, not quotes)
- [AWS IVS](https://aws.amazon.com/ivs/pricing/): low-latency 720p HD delivery in first European tier $0.072/viewer-hour; Basic input $0.20/hr, Standard $2/hr (or multitrack $0.50/hr). A one-hour 100-viewer HD event is approximately $7.40 Basic or $9.20 Standard before taxes, recording/storage, chat, other services. Basic serves original input; Standard supports adaptive renditions. Recommend existing workshop plan's IVS OBS pilot, then browser SDK after cost approval.
- [Cloudflare Stream](https://developers.cloudflare.com/stream/pricing/): $1/1000 delivered minutes, $5/month prepaid per 1000 stored-minute block, ingress/encoding included. Same event = $6 delivery, storage allocation requires available prepaid block; currently WebRTC delivery billed and WebRTC recording unsupported. RTMP/SRT recording is available. Consider for simple one-to-many playback/replay after measuring latency.
- [LiveKit](https://docs.livekit.io/): SFU architecture for interactive guests, not needed for first one-to-many pilot; price and quotas separately before provisioning.
- No provider is free at scale. Measure delivered minutes, errors and real conversion before paid expansion. No service is provisioned in this draft.

## Release gates
1. Code and proposed SQL verified in disposable environment, historical rows unchanged, no checkout requests or writes from client, subscription regression tests clean.
2. Explicitly approve protected deployment/SQL separately; no automatic release.
3. Free single-host OBS rehearsal (separate staging DB, media and account), signed provider events, actual viewer device checks and moderation/replay review.
4. Stripe sandbox recipient and signed receipt reconciliation including failure/refund/duplicate, actual test connected-account payout verified.
5. Operator/legal/rights/consent review, provider budget and monitoring with emergency controls. Live charges need explicit go-ahead after all gates.
