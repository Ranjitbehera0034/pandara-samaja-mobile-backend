# Safety and eligibility

## Design

Migration 033 follows 020. Apply once before the backend and coordinate with the mobile release. The migration imports existing chat sender reports once and queues future inserts and updates transactionally. No production data was migrated during development. Use staging to validate counts, trigger permissions and the application rollout. Older apps cannot request verification. Keep the safety tables and history intact during rollback. Do not restore unrestricted directory access.

## API and records

Server startup runs migration 033 under a transaction-scoped advisory lock before listening. If 020 is missing or the trigger cannot be verified, the new process exits. Confirm the log line "[033] Safety schema ready" on deployment. Do not run a second manual migration during rollout.

Each safety_cases row stores reporter membership and phone, kind, details, time and decision metadata. Member JWT identity is authoritative. The admin JWT is separate. Only staff entrusted with safety data should have admin access. Never copy the queue to public logs. Include case data in privacy requests, deletion procedures and retention reviews.

- GET /api/portal/eligibility returns the latest decision, pending or unknown. POST requests review. A partial unique index prevents duplicate active grants per membership and phone. Check age and phone control independently before approving. Revoke on reassignment. Ambiguous identities must remain unapproved.
- POST /api/portal/safety accepts details up to 1500 characters and a child flag. POST /api/portal/deletion-request requires confirm=true. Duplicate pending deletion requests return the same receipt.
- GET /api/admin/safety returns 50 open cases newest first. Use before for pagination or approved=true for active grants. POST /api/admin/safety/:id accepts approved or denied for pending age requests, revoked for grants and closed for other cases. Conflicting transitions return 409.
- Every member Matrimony route independently requires approval. Browse and detail exclude unapproved, matched, own, underage or unknown-age candidates. Admin publication requires an adult age. Profile announcements to all users and recurring matchmaking reminders are disabled.

## Operations

Monitor the queue and published inbox, escalate child safety incidents urgently and follow the organization's reporting obligations. Closing a case records review only. Use existing moderation procedures for removal and suspension. For deletion, verify the individual and household scope, process associated files, provider data, account, messages, tokens and safety records, document lawful retention and confirm the outcome. Do not erase other family members' data.

Run npm ci --legacy-peer-deps and TypeScript checks. For the isolated integration test install @electric-sql/pglite in a disposable dependency directory available on NODE_PATH and run node --require tsx/cjs tests/safety.cjs from this repository. It uses an in-memory database and synthetic identities. Production JWT verification and native UI require separate staging tests.
