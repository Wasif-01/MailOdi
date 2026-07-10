# MailOdi Database Schema

Last updated: 2026-07-08

## Notes

Schemas now have a formal baseline migration in `migrations/0001_baseline.sql`, applied with `npm run db:migrate`. Some runtime helpers still keep defensive `CREATE TABLE IF NOT EXISTS` / `ALTER TABLE ADD COLUMN IF NOT EXISTS` guards for backwards compatibility, but migrations are now the source of truth for production schema setup.

## Table: schema_migrations

Created in: `migrations/0001_baseline.sql`

Columns:

| Column | Type | Constraints | Notes |
|---|---|---|---|
| version | TEXT | PRIMARY KEY | Migration version, for example `0001_baseline` |
| applied_at | TIMESTAMPTZ | NOT NULL DEFAULT NOW() | Applied time |

Relationships: none.

Indexes/constraints:

- Primary key on `version`

## Table: waitlist_subscribers

Created in: `app/api/waitlist/route.ts`

Columns:

| Column | Type | Constraints | Notes |
|---|---|---|---|
| id | BIGSERIAL | PRIMARY KEY | Internal id |
| email | TEXT | NOT NULL UNIQUE | Lowercased subscriber email |
| source | TEXT | NOT NULL DEFAULT 'landing_page' | Signup source |
| created_at | TIMESTAMPTZ | NOT NULL DEFAULT NOW() | Signup time |

Relationships: none.

Indexes/constraints:

- Primary key on `id`
- Unique constraint on `email`

## Table: users

Created in: `lib/users.ts`

Columns:

| Column | Type | Constraints | Notes |
|---|---|---|---|
| id | BIGSERIAL | PRIMARY KEY | MailOdi user id |
| clerk_user_id | TEXT | NOT NULL UNIQUE | Clerk user id |
| email | TEXT | NOT NULL | Current primary email |
| first_name | TEXT | nullable | From Clerk |
| last_name | TEXT | nullable | From Clerk |
| image_url | TEXT | nullable | From Clerk |
| plan | TEXT | NOT NULL DEFAULT 'free' | `basic` is migrated to `free` |
| daily_sync_limit | INTEGER | NOT NULL DEFAULT 20 | Free default is 20 for current testing window |
| daily_sync_used | INTEGER | NOT NULL DEFAULT 0 | Usage count for usage date |
| sync_usage_date | TEXT | nullable | Asia/Kolkata date string |
| created_at | TIMESTAMPTZ | NOT NULL DEFAULT NOW() | Created time |
| updated_at | TIMESTAMPTZ | NOT NULL DEFAULT NOW() | Updated time |

Relationships:

- Parent of `inbox_connections.user_id`
- Parent of `gmail_messages.user_id`
- Parent of `gmail_message_feedback.user_id`
- Parent of `user_preferences.user_id`
- Parent of `commitments.user_id`

Indexes/constraints:

- Primary key on `id`
- Unique constraint on `clerk_user_id`
- Index `users_email_idx` on `email`

## Table: inbox_connections

Created in: `lib/inboxes.ts`

Columns:

| Column | Type | Constraints | Notes |
|---|---|---|---|
| id | BIGSERIAL | PRIMARY KEY | Connection id |
| user_id | BIGINT | NOT NULL REFERENCES users(id) ON DELETE CASCADE | Owner |
| provider | TEXT | NOT NULL | Currently `gmail` |
| provider_account_email | TEXT | nullable | Connected Gmail address |
| status | TEXT | NOT NULL DEFAULT 'setup_required' | `setup_required`, `connected`, `error` |
| scopes | TEXT[] | nullable | Google scopes |
| access_token_encrypted | TEXT | nullable | AES-GCM encrypted |
| refresh_token_encrypted | TEXT | nullable | AES-GCM encrypted |
| token_expires_at | TIMESTAMPTZ | nullable | Access token expiry |
| last_sync_at | TIMESTAMPTZ | nullable | Last sync cursor/time |
| gmail_history_id | TEXT | nullable | Gmail watch/history id |
| gmail_watch_expires_at | TIMESTAMPTZ | nullable | Gmail watch expiry |
| created_at | TIMESTAMPTZ | NOT NULL DEFAULT NOW() | Created time |
| updated_at | TIMESTAMPTZ | NOT NULL DEFAULT NOW() | Updated time |

Relationships:

- `user_id` -> `users.id`
- Parent of `gmail_messages.inbox_connection_id`

Indexes/constraints:

- Primary key on `id`
- Unique constraint on `(user_id, provider)`
- Index `inbox_connections_user_id_idx` on `user_id`
- Index `inbox_connections_provider_email_idx` on `(provider, lower(provider_account_email))`

## Table: gmail_messages

Created in: `lib/gmail-messages.ts`

Columns:

| Column | Type | Constraints | Notes |
|---|---|---|---|
| id | BIGSERIAL | PRIMARY KEY | Internal message id |
| user_id | BIGINT | NOT NULL REFERENCES users(id) ON DELETE CASCADE | Owner |
| inbox_connection_id | BIGINT | NOT NULL REFERENCES inbox_connections(id) ON DELETE CASCADE | Gmail connection |
| gmail_message_id | TEXT | NOT NULL | Gmail API message id |
| gmail_thread_id | TEXT | nullable | Gmail thread id |
| subject | TEXT | nullable | Subject header |
| from_email | TEXT | nullable | Parsed sender email |
| from_name | TEXT | nullable | Parsed sender name |
| snippet | TEXT | nullable | Gmail snippet, decoded |
| label_ids | TEXT[] | nullable | Gmail labels |
| priority_score | INTEGER | nullable | Deterministic v0 priority score 0-100 |
| priority_label | TEXT | nullable | urgent/follow_up/watch/low |
| priority_reason | TEXT | nullable | Human-readable deterministic v0 reason |
| suggested_action | TEXT | nullable | Deterministic suggested next action such as Verify sender, Reply, Add commitment, Ignore for now |
| sender_trust_score | INTEGER | nullable | Deterministic sender trust score 0-100 |
| sender_trust_label | TEXT | nullable | trusted/verify/risky |
| sender_trust_reason | TEXT | nullable | Trust explanation |
| feedback_type | TEXT | nullable | Latest selected feedback |
| feedback_at | TIMESTAMPTZ | nullable | Latest feedback time |
| reviewed_at | TIMESTAMPTZ | nullable | User reviewed marker |
| resolved_at | TIMESTAMPTZ | nullable | Removed from active dashboard |
| internal_date | TIMESTAMPTZ | nullable | Gmail internal date |
| received_at | TIMESTAMPTZ | nullable | Parsed Date header/internal fallback |
| created_at | TIMESTAMPTZ | NOT NULL DEFAULT NOW() | First stored |
| updated_at | TIMESTAMPTZ | NOT NULL DEFAULT NOW() | Last updated |

Relationships:

- `user_id` -> `users.id`
- `inbox_connection_id` -> `inbox_connections.id`
- Parent of `gmail_message_feedback.gmail_message_id`
- Optional parent of `commitments.gmail_message_id`

Indexes/constraints:

- Primary key on `id`
- Unique constraint on `(inbox_connection_id, gmail_message_id)`
- Index `gmail_messages_user_received_idx` on `(user_id, received_at DESC)`
- Index `gmail_messages_user_priority_idx` on `(user_id, priority_score DESC)`
- Index `gmail_messages_user_resolved_idx` on `(user_id, resolved_at)`

## Table: gmail_message_feedback

Created in: `lib/message-feedback.ts`

Columns:

| Column | Type | Constraints | Notes |
|---|---|---|---|
| id | BIGSERIAL | PRIMARY KEY | Feedback id |
| user_id | BIGINT | NOT NULL REFERENCES users(id) ON DELETE CASCADE | Owner |
| gmail_message_id | BIGINT | NOT NULL REFERENCES gmail_messages(id) ON DELETE CASCADE | Message |
| feedback_type | TEXT | NOT NULL | correct/too_high/too_low/not_important/risky_sender |
| created_at | TIMESTAMPTZ | NOT NULL DEFAULT NOW() | Created time |
| updated_at | TIMESTAMPTZ | NOT NULL DEFAULT NOW() | Updated time |

Relationships:

- `user_id` -> `users.id`
- `gmail_message_id` -> `gmail_messages.id`

Indexes/constraints:

- Primary key on `id`
- Unique constraint on `(user_id, gmail_message_id, feedback_type)`
- Index `gmail_message_feedback_user_idx` on `(user_id, created_at DESC)`

## Table: user_preferences

Created in: `lib/preferences.ts`

Columns:

| Column | Type | Constraints | Notes |
|---|---|---|---|
| user_id | BIGINT | PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE | One-to-one user id |
| daily_digest_time | TEXT | NOT NULL DEFAULT '08:00' | User preferred digest time |
| priority_sensitivity | TEXT | NOT NULL DEFAULT 'balanced' | low/balanced/strict |
| focus_categories | TEXT[] | NOT NULL DEFAULT business/personal/student/finance/health | Preference categories |
| trusted_senders | TEXT | NOT NULL DEFAULT '' | Newline list |
| created_at | TIMESTAMPTZ | NOT NULL DEFAULT NOW() | Created time |
| updated_at | TIMESTAMPTZ | NOT NULL DEFAULT NOW() | Updated time |

Relationships:

- `user_id` -> `users.id`

Indexes/constraints:

- Primary key on `user_id`

## Table: commitments

Created in: `lib/commitments.ts`

Columns:

| Column | Type | Constraints | Notes |
|---|---|---|---|
| id | BIGSERIAL | PRIMARY KEY | Commitment id |
| user_id | BIGINT | NOT NULL REFERENCES users(id) ON DELETE CASCADE | Owner |
| gmail_message_id | BIGINT | REFERENCES gmail_messages(id) ON DELETE SET NULL | Source message |
| kind | TEXT | NOT NULL DEFAULT 'user_owes' | `user_owes` or `waiting_on_other` |
| title | TEXT | NOT NULL | Detected task title |
| counterparty | TEXT | nullable | Sender/person |
| due_date | DATE | nullable | Parsed due date |
| status | TEXT | NOT NULL DEFAULT 'open' | open/waiting/completed/dismissed |
| confidence | INTEGER | NOT NULL DEFAULT 70 | Deterministic commitment detection confidence |
| source_subject | TEXT | nullable | Source subject |
| source_snippet | TEXT | nullable | Source snippet |
| completed_at | TIMESTAMPTZ | nullable | Done time |
| created_at | TIMESTAMPTZ | NOT NULL DEFAULT NOW() | Created time |
| updated_at | TIMESTAMPTZ | NOT NULL DEFAULT NOW() | Updated time |

Relationships:

- `user_id` -> `users.id`
- `gmail_message_id` -> `gmail_messages.id` with SET NULL on source deletion

Indexes/constraints:

- Primary key on `id`
- Unique constraint on `(user_id, gmail_message_id, title)`
- Index `commitments_user_status_due_idx` on `(user_id, status, due_date)`
- Index `commitments_user_kind_idx` on `(user_id, kind)`

## Table: background_jobs

Created in: `lib/jobs.ts`

Purpose: durable DB-backed queue for backend work that should not depend on a dashboard request or a single serverless invocation. Current job types: `gmail_sync`, `gmail_watch_renewal`.

Columns:

| Column | Type | Constraints | Notes |
|---|---|---|---|
| id | BIGSERIAL | PRIMARY KEY | Job id |
| job_type | TEXT | NOT NULL | Current values: `gmail_sync`, `gmail_watch_renewal` |
| status | TEXT | NOT NULL DEFAULT `queued` | `queued`, `running`, `completed`, `failed` |
| dedupe_key | TEXT | UNIQUE, nullable | Prevents duplicate Pub/Sub/cron jobs for the same event window |
| payload | JSONB | NOT NULL DEFAULT `{}` | Job-specific input such as Gmail email, connection id, history id, reason |
| attempts | INTEGER | NOT NULL DEFAULT 0 | Incremented when claimed |
| max_attempts | INTEGER | NOT NULL DEFAULT 5 | Retry ceiling |
| run_after | TIMESTAMPTZ | NOT NULL DEFAULT NOW() | Delayed retry scheduling |
| locked_at | TIMESTAMPTZ | nullable | Worker claim timestamp |
| locked_by | TEXT | nullable | Worker id |
| last_error | TEXT | nullable | Last failure message |
| completed_at | TIMESTAMPTZ | nullable | Completion timestamp |
| created_at | TIMESTAMPTZ | NOT NULL DEFAULT NOW() | Created time |
| updated_at | TIMESTAMPTZ | NOT NULL DEFAULT NOW() | Updated time |

Relationships:

- Current `gmail_sync` and `gmail_watch_renewal` payloads can reference `inbox_connections.id` through `payload.connectionId`, but this is intentionally not a foreign key because payload is JSONB and jobs may support other future work types.

Indexes/constraints:

- Primary key on `id`
- Unique constraint on `dedupe_key`
- Index `background_jobs_ready_idx` on `(status, run_after, created_at)`
- Index `background_jobs_type_status_idx` on `(job_type, status)`

## Future Tables Planned

Suggested future schema additions:

- `subscriptions`: user plan, provider customer id, status, renewal date
- `usage_events`: credit-based AI usage ledger
- `ai_runs`: prompt/model/result metadata for debugging and cost tracking
- `notifications`: durable important-arrival notifications
- `gmail_history_events`: incremental Gmail History API cursor/event tracking
- `commitment_events`: commitment timeline changes
- `trusted_contacts`: user-approved trusted senders/domains
- `teams`: organizations/workspaces
- `team_members`: team membership and roles
- `connected_calendars`: calendar OAuth state
- `audit_logs`: sensitive account/token/admin events

## Update Log - 2026-06-30

- No database schema changes in this pass.
- Commitment detection behavior changed in application logic only; it still writes to the existing commitments table.

## Update Log - 2026-06-30 UI Polish

- No database schema changes.

## Update Log - 2026-06-30 Dashboard Layout Repair
- No database schema changes. This pass only changed dashboard/commitments UI layout and documentation.


## Update Log - 2026-06-30 Dashboard Compact V2
- No database schema changes. This was a dashboard layout and documentation update only.

## Update Log - 2026-06-30 Dashboard Spacious Grid
- No database schema changes. This update only changed dashboard layout structure and CSS.

## Update Log - 2026-06-30 Attention-First Dashboard Layout
- No schema changes. This update changed dashboard layout/order and UI presentation only.

## Update Log - 2026-07-01 Dashboard Performance Guardrails
- No schema changes. Added read-only cached helper functions that query existing tables without running setup DDL during dashboard load.

## Update Log - 2026-07-01 Command Center Shell V2
- No database schema changes.
- Latest Arrivals now uses existing `gmail_messages` timestamps (`received_at`, `internal_date`, `created_at`) to present today-only dashboard rows.

## Update Log - 2026-07-02 Durable Background Queue
- Added `background_jobs` table for DB-backed durable jobs.
- Added queue indexes for ready-job claiming and job-type/status filtering.
- Current queued job types are `gmail_sync` and `gmail_watch_renewal`; future job types can reuse the same table through `job_type` and JSONB `payload`.

## Update Log - 2026-07-02 Automatic Gmail Watch Renewal
- No new table was needed.
- Added `gmail_watch_renewal` as a second `background_jobs.job_type` value.


## Update Log - 2026-07-02 Formal Baseline Migration
- Added `migrations/0001_baseline.sql` covering the current MailOdi schema and indexes.
- Added `schema_migrations` for applied migration tracking.
- Added `npm run db:migrate`, which applied `0001_baseline` to the configured Neon database.

## Update Log - 2026-07-07 Deterministic Rules Engine v0
- No schema changes.
- The upgraded v0 rules engine still writes to existing gmail_messages columns: priority_score, priority_label, priority_reason, suggested_action, sender_trust_score, sender_trust_label, and sender_trust_reason.
- The new internal fields confidenceScore, category, deadline, commitment, scamRisk, sender, and replyBlocking are computed in application code and are not currently persisted as separate columns.
- Commitment detection still writes to the existing commitments table.
- Future schema option: persist category, confidence_score, deadline_phrase, scam_risk_score, and reply_block_reason if analytics or user-facing filters need them.

## Update Log - 2026-07-08 Commitment Intelligence v1
- No schema changes.
- Manual commitments use existing `commitments` columns with `gmail_message_id` set to NULL and `source_subject` set to Manual commitment.
- Edit, archive restore, due-state counts, and completion suggestions are implemented in application logic using existing `commitments` and `gmail_messages` data.
- Future schema option: add `commitment_events` for a full lifecycle timeline if auditability becomes important.