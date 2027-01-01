# Agent workflow preview — review-only repair

The admin agent menu can show workflow definitions even without storage. In the legacy API, insertion into `agent_runs` was required before executing a workflow, while list/pending reads converted errors into empty arrays. Thus the menu and "No runs yet" could coexist with a run-start failure. The existing historical migration combines storage with destructive replay deduplication/removal and a broadly callable stale-stream mutator. Do not apply that historical migration just to activate agent logging.

## Candidate
- Existing endpoint `/api/ai-agent?action=agents` and all six workflow identifiers retained.
- `list` probes the run/action table contract with zero-row selects. Missing schema and unavailable access are explicit. `runs` and `pending` return a real error rather than a fabricated empty history. Verified server identity and exact `super_admin` role required for admin operations.
- `POST op=preview` is a read-only, no-model aggregate preview of the four admin workflows. It counts bounded scopes via HEAD queries, retrieves no message content or payout data, and writes only a durable preview log. Request UUID is unique per admin and workflow; a replay returns the existing row without executing again. A failed query logs failed, and a failure to write the result never counts as success.
- `op=run`, cron and live approval execution are deliberately paused. Only pending proposal rejection is enabled, conditionally updates one record, and can be executed only by a verified founder. Direct runtime invocation fails closed. Creator Go Live manual fields and manual replay upload remain; old unverified AI controls are explicitly unavailable. Automated replay enrichment no longer starts on upload; no new replay AI columns are required for saving the manual recording.
- New SQL candidate under `docs/sql/agent-preview-staging.sql` creates only fresh server-only run/action tables, RLS and idempotency constraints. No historical recordings, users, jobs, payments or team rows are changed. It is not an automatic migration. If the tables already exist, stop and reconcile. Apply explicitly in a fresh isolated database and verify before any separately approved production application.

## Workflow release gates
| Workflow | Preview | Real workflow still needs |
| --- | --- | --- |
| Stream janitor | Count stale heartbeat records and ended streams missing recording URL; no mutation | Verify heartbeat semantics, replay state, server-only owner-safe cleanup, stale observation, explicit approval and safe concurrent execution. Do not expose old anonymous RPC. |
| Support triage | Open/in-progress counts, no message reads | Scoped tickets/thread reads, privacy-aware approved provider/model, bounded validated proposal, approved priority/reply changes, exact idempotent execution and verified destination. |
| Content moderation | Recent count of chat records and public replay records, not evaluation | Reviewed policy, bounded authorized content, candidate evidence, human approval, staleness revalidation, safe rollback where possible. |
| Daily digest | Actual 24h counts, no delivery or claimed tip value | Verify historical metrics and currency/source semantics, delivery channel, explicit schedule and approval. |
| Replay publisher | Creator only, paused | Additive schema (ai_status, ai_summary, tags, social_posts, size_bytes) separately reviewed, safe unique replay ownership/deduplication without deleting existing data, preview/edit then explicit publish; no implicit publishing. |
| Go-live assistant | Creator only, paused | Model configuration, verified bounded context and editable suggestion; do not overwrite creator input or start broadcast. |

## Test scope
Dedicated Vitest tests invoke the actual agent handler with mocked auth/storage and network-deny spy, including missing storage, role denial, run idempotency, status/log failure, approval refusal, proposal rejection and no customer mutation or external requests. PostgreSQL CI applies the additive SQL to a fixture database and verifies browser-role denial, durable run uniqueness and conditional rejection state. Vite build and existing regression checks remain. No real workflows, payments, provider calls, customer data or production writes. A READY build is not proof of configured storage or successful production execution.

## Next approval
Review and run the SQL in an isolated test database; verify actual browser session with synthetic founder/non-founder accounts and simulated content. Review only then whether to apply **this additive candidate**, never the historical destructive migration. Real LLM calls or automation require independent provider, tool/permission, cost and delivery approval. No cron schedule change is proposed; the legacy endpoint reports paused even when called with its configured secret.
