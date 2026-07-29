# MailOdi Project State

Last updated: 2026-07-29

## Executive Summary

MailOdi is a Next.js 16 App Router app deployed on Vercel. It uses Clerk for authentication, Neon Postgres for persistence, Google OAuth/Gmail APIs for inbox access, Sentry for error monitoring, PostHog for privacy-conscious product analytics, and deterministic v0 intelligence for priority scoring, sender trust, deadline detection, category detection, scam-risk checks, reply blocking, reply drafting, daily digest, feedback, and commitment detection.

The product is a functional v0. It can onboard users, connect Gmail with read and send OAuth permissions, sync new Gmail messages, score and display priorities, flag risky senders, generate editable reply draft templates, send user-approved email through Gmail, collect feedback, track Viewed/Reviewed/Resolved state, disconnect Gmail, detect basic commitments, and enqueue durable Gmail background sync jobs. It is not production-complete yet for broader-account OAuth/send verification, full Google OAuth verification, true LLM intelligence, user-facing notifications, enterprise controls, or wider public launch.

## 1. Current Architecture

### Tech Stack

- Framework: Next.js 16.2.9 App Router
- React: 19.2.4
- Styling: global CSS in `app/globals.css` plus Tailwind import
- Auth: Clerk via `@clerk/nextjs`
- Database: Neon Postgres via `@neondatabase/serverless`
- Deployment: Vercel connected to GitHub `main`
- Migrations: SQL files in `migrations/`, applied by `npm run db:migrate`
- External APIs: Google OAuth 2.0, Gmail API, Google Pub/Sub push endpoint, Sentry, PostHog

### Frontend Structure

Public pages:

- `/` landing page and waitlist form
- `/pricing` pricing plans
- `/privacy`, `/terms`, `/refund`, `/contact` legal/support pages
- `/sign-in/[[...sign-in]]`, `/sign-up/[[...sign-up]]` Clerk auth pages

Authenticated/product pages:

- `/dashboard` command center with priority inbox, setup path, latest arrivals, follow-up radar, daily digest, feedback controls, reviewed/removed state, reply drafts, and a separate commitments panel
- `/commitments` Commitment Intelligence v1 page with manual create, edit, archive restore, due-state counts, and completion confirmation suggestions
- `/profile` profile and plan usage view
- `/settings` Gmail controls, preferences, privacy/data controls

Admin pages:

- `/admin/waitlist?key=...` waitlist admin protected by `ADMIN_SECRET`
- `/admin/users?key=...` users admin protected by `ADMIN_SECRET`
- `/admin/jobs?key=...` background job monitor protected by `ADMIN_SECRET`

Shared UI:

- `app/waitlist-form.tsx`
- `app/dashboard/auto-refresh.tsx`
- `app/dashboard/reply-draft.tsx`
- `app/admin/waitlist/waitlist-dashboard.tsx`

### Backend Structure

API routes live in `app/api`. Core server logic lives in `lib`:

- `db.ts` lazy Neon SQL client
- `users.ts` Clerk user sync, plans, daily usage
- `inboxes.ts` Gmail connection/token/watch state
- `gmail-sync.ts` Gmail fetch, scoring, persistence, usage
- `gmail-messages.ts` message schema and operations
- `priority.ts` rule-based priority scoring
- `sender-trust.ts` rule-based sender trust/scam risk
- `digest.ts` daily digest generation
- `message-feedback.ts` feedback persistence
- `preferences.ts` user preferences
- `commitments.ts` commitment schema/detection/state
- `jobs.ts` durable background job table, enqueueing, claiming, retrying, Gmail sync processing, and Gmail watch renewal processing
- `gmail-watch.ts` shared Gmail watch start/renew helper used by manual route and background queue
- `crypto.ts` AES-256-GCM token encryption

### APIs

Implemented route handlers:

- `POST /api/waitlist`
- `GET /api/gmail/connect`
- `GET /api/gmail/callback`
- `GET /api/gmail/sync`
- `GET /api/gmail/live`
- `GET /api/gmail/watch`
- `POST /api/gmail/push`
- `GET /api/gmail/rescore`
- `POST /api/gmail/disconnect`
- `POST /api/gmail/messages/[id]/state`
- `POST /api/gmail/messages/[id]/feedback`
- `POST /api/commitments/[id]/state`
- `POST /api/preferences`
- `GET /api/cron/gmail-sync`
- `GET /api/jobs/run`
- `GET /api/cron/job-alerts`

### Background Jobs

Current background mechanisms:

- Dashboard polling calls `/api/gmail/live` every 30 seconds when visible.
- Dashboard refreshes server-rendered data every 60 seconds when visible.
- Gmail Pub/Sub push endpoint exists at `/api/gmail/push`, validates `PUBSUB_PUSH_SECRET`, stores a `gmail_sync` job in `background_jobs`, and then attempts a small best-effort queue drain with `after()`.
- Cron-style endpoint exists at `/api/cron/gmail-sync`, enqueues connected inbox sync jobs plus expiring Gmail watch renewal jobs, and processes a small batch when called with `Authorization: Bearer CRON_SECRET`.
- Protected worker endpoint exists at `/api/jobs/run`, draining queued jobs when called with `Authorization: Bearer JOB_RUN_SECRET` or `CRON_SECRET`.
- `vercel.json` configures one daily Hobby-safe Vercel Cron run for `/api/cron/gmail-sync` at `30 2 * * *` UTC, which is 8:00 AM India time.
- `.github/workflows/mailodi-cron.yml` configures a 15-minute GitHub Actions fallback scheduler that calls `/api/cron/gmail-sync` and then `/api/cron/job-alerts` with `secrets.CRON_SECRET`.

Limitation: the high-frequency fallback depends on GitHub Actions schedule reliability and a GitHub repository secret named `CRON_SECRET`. Vercel-native high-frequency cron still needs Vercel Pro.

### Gmail Integration

Implemented:

- Google OAuth Gmail read/send + OpenID/email/profile scopes
- Same-email enforcement between Clerk email and connected Gmail
- Encrypted access/refresh token storage
- Cryptographically random OAuth state stored in a short-lived HttpOnly cookie and validated on callback
- Access token refresh
- Latest INBOX metadata fetch
- Message parsing, scoring, sender trust, persistence
- Daily usage tracking
- Commitment detection during sync
- Gmail watch start via `GOOGLE_PUBSUB_TOPIC`
- Pub/Sub push route protected by `PUBSUB_PUSH_SECRET`
- Token revoke and local disconnect
- User-initiated Gmail sending through `users.messages.send`
- Compose support for To, Cc, Bcc, subject, plain/formatted body, and multiple attachments within the current 3 MB MailOdi limit
- Reconnect flow that requests Gmail send permission and preserves the in-progress text draft

## 2. Completed Features

### Fully Implemented v0

- Landing page, branding, SEO metadata, favicon/icon assets
- Waitlist submission and admin waitlist dashboard
- Clerk sign-in/sign-up and user sync into Neon
- Protected `/dashboard`, `/commitments`, `/profile`, `/settings`
- Gmail OAuth connect/callback with read and send access
- Same Gmail account requirement
- Encrypted token storage and token refresh
- Manual sync and first sync after OAuth
- Dashboard live polling
- Gmail message storage
- Free plan daily usage counter
- Priority inbox UI
- Priority scoring v0 with modular deterministic rules
- Sender trust/scam-risk v0 with free-domain, reply-to mismatch, pressure, link, attachment, and suspicious-money checks
- Reply Draft v0: editable, copyable, mailto compose
- Real Gmail Compose sending after explicit user action, including Cc, Bcc, formatted/plain body, and attachments
- Reply blocking for no-reply/security/OTP/promo/risky messages
- Feedback buttons with persisted selected state
- Reviewed/removed message state
- Real Gmail disconnect
- Settings/preferences v0
- Profile page
- Pricing/legal/contact pages
- Commitment Intelligence v1: shared-rule detection, due-state counts, manual create/edit, archive restore, completion suggestions, dashboard widget, page, and state actions
- Background jobs admin monitor for queue health, failed jobs, retrying jobs, stale running jobs, payloads, and errors
- Production build passed at commit `a193c3d`
- Sentry error monitoring wiring with request-data scrubbing and route/global error capture
- PostHog client analytics provider with manual pageviews only, autocapture disabled, and session recording disabled

### Partially Implemented

- Gmail Pub/Sub push: route/watch foundation exists; reliability depends on Pub/Sub setup, renewal, and monitoring.
- Scheduled sync: API route, daily Vercel Cron recovery, and 15-minute GitHub Actions fallback schedule exist.
- Notifications: outside-app notification work is paused/removed.
- Commitments: deterministic v1 exists; completion detection is suggestion-based and still asks the user before clearing work.
- Preferences: stored but not deeply applied to scoring.
- Pricing: displayed, but no payment checkout or entitlement enforcement.
- Admin: query-secret protected, not role-based.
- Daily digest: generated in-app, not emailed.
- Watch renewal: manual route exists and automatic queued renewal runs for missing/expiring watches.

### Placeholder/Mock

- Real LLM model calls
- Payments/subscriptions
- Outlook support
- Calendar intelligence
- CRM export
- Slack alerts
- Team/shared inbox dashboard
- Daily digest email sending
- Push/browser/mobile notifications
- Autonomous or automatic email sending
- Gmail Draft API synchronization
- Reply All and Forward workflows
- Full Gmail thread-aware reply synchronization

## 3. Database

Current tables:

- `waitlist_subscribers`
- `users`
- `inbox_connections`
- `gmail_messages`
- `gmail_message_feedback`
- `user_preferences`
- `commitments`
- `background_jobs`

See `DATABASE_SCHEMA.md` for detailed columns, constraints, relationships, and indexes.

## 4. Environment Variables

Required core app:

- `DATABASE_URL`
- `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`
- `CLERK_SECRET_KEY`
- `NEXT_PUBLIC_CLERK_SIGN_IN_URL`
- `NEXT_PUBLIC_CLERK_SIGN_UP_URL`
- `NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL`
- `NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL`

Required Gmail OAuth:

- `NEXT_PUBLIC_APP_URL`
- `GOOGLE_CLIENT_ID`
- `GOOGLE_CLIENT_SECRET`
- `GOOGLE_REDIRECT_URI`
- `TOKEN_ENCRYPTION_KEY`

Required admin:

- `ADMIN_SECRET`

Required Gmail push/watch:

- `GOOGLE_PUBSUB_TOPIC`
- `PUBSUB_PUSH_SECRET`

Optional/conditional:

- `CRON_SECRET`
- `JOB_RUN_SECRET` (optional; falls back to `CRON_SECRET` for `/api/jobs/run`)
- `NEXT_PUBLIC_SENTRY_DSN` (optional monitoring)
- `SENTRY_DSN` (optional server-side monitoring fallback)
- `SENTRY_ORG`, `SENTRY_PROJECT`, `SENTRY_AUTH_TOKEN` (optional source map upload)
- `SENTRY_TRACES_SAMPLE_RATE` (optional, defaults to `0.1`)
- `NEXT_PUBLIC_POSTHOG_KEY` (optional product analytics)
- `NEXT_PUBLIC_POSTHOG_HOST` (optional, defaults to `https://us.i.posthog.com`)

Paused/unused:

- Web push variables are not active in the current app.

## 5. Authentication Flow

1. User signs in/signs up through Clerk.
2. `proxy.ts` protects `/dashboard`, `/profile`, `/settings`.
3. Server routes/pages call `getCurrentMailOdiUser()`.
4. The helper reads current Clerk user, extracts email, upserts into `users`, and returns the MailOdi user row.
5. Admin pages use `?key=ADMIN_SECRET`, not Clerk roles.
6. `/commitments` is protected by Clerk middleware/proxy alongside dashboard, profile, and settings.

## 6. Gmail Flow

### OAuth

1. User opens `/api/gmail/connect`.
2. App creates/updates `inbox_connections` as `setup_required`.
3. App redirects to Google OAuth.
4. Google returns to `/api/gmail/callback`.
5. App exchanges code for tokens.
6. App fetches Google user email.
7. App rejects mismatch with Clerk email.
8. App encrypts tokens and stores connection.
9. App runs initial sync.

### Sync

1. Check daily allowance.
2. Refresh access token if needed.
3. Fetch latest INBOX message refs.
4. Fetch metadata for each message.
5. Parse headers/snippet/date/labels.
6. Score priority and sender trust.
7. Upsert `gmail_messages`.
8. Upsert detected commitments.
9. Record daily new-arrival usage.
10. Update `last_sync_at`.

### Push Notifications

1. `/api/gmail/watch` starts Gmail watch on configured Pub/Sub topic.
2. Google Pub/Sub sends push POST to `/api/gmail/push?secret=...`.
3. App validates secret.
4. App decodes base64 Gmail notification.
5. App writes a durable `gmail_sync` job to `background_jobs`.
6. App returns success to Pub/Sub quickly and optionally drains a small queue batch with `after()`.
7. The job processor finds the inbox by email or connection id, runs Gmail sync, and updates `gmail_history_id` after successful processing.

### Watch Renewal

- Manual renewal exists through `/api/gmail/watch`.
- Expiration is stored in `gmail_watch_expires_at`.
- Automatic renewal is handled by `/api/cron/gmail-sync`, which enqueues `gmail_watch_renewal` jobs for connected inboxes missing a watch or expiring within 24 hours.

## 7. AI Flow

Current intelligence is deterministic and rule-based, not LLM-based. Free plan v0 does not use OpenAI/GPT tokens.

### Deterministic Priority v0

Public wrapper: `lib/priority.ts`

Rule modules:

- `lib/rules/priority-v0.ts`
- `lib/rules/sender-score.ts`
- `lib/rules/deadline-score.ts`
- `lib/rules/category-score.ts`
- `lib/rules/commitment-score.ts`
- `lib/rules/scam-risk.ts`
- `lib/rules/reply-blocking.ts`
- `lib/rules/suggested-actions.ts`
- `lib/rules/types.ts`
- `lib/rules/utils.ts`

Inputs: subject, sender email/name, snippet, Gmail labels, optional reply-to email, current user email, attachment hint, and previous-interaction hint.

Signals: security, distress, urgency, student, healthcare, finance, ownership/deal, business, personal, travel, promotion/noise, deadlines, commitments, free-email sender warnings, trusted providers, reply-to mismatch, pressure language, suspicious links, attachment risk, OTP/no-reply/security/promo reply blocking, Gmail labels, and Gmail IMPORTANT.

Outputs kept stable for storage/UI: `priorityScore`, `priorityLabel`, `priorityReason`, `suggestedAction`.

Additional internal outputs: `confidenceScore`, `category`, `deadline`, `commitment`, `scamRisk`, `sender`, and `replyBlocking`.

### Sender Trust

Public wrapper: `lib/sender-trust.ts`; core rules: `lib/rules/sender-score.ts`

Signals: missing sender, reply-to mismatch, official-name impersonation, risky terms, known trusted providers, free email domains, distress terms, sensitive business terms.

Outputs: `senderTrustScore`, `senderTrustLabel`, `senderTrustReason`.

### Reply Draft

File: `app/dashboard/reply-draft.tsx`

Client-side template logic categorizes email and either blocks reply or generates editable copy. Users can review and edit generated text before opening the Compose workspace. Compose can send through the connected Gmail account only after an explicit user action. The Gmail Draft API, Reply All, Forward, and full thread-aware reply synchronization remain future work.

### Commitments

File: `lib/commitments.ts`

Uses `lib/rules/commitment-score.ts` and `lib/rules/deadline-score.ts` to detect request/promises, waiting-on-other language, and due dates. Stores `user_owes` and `waiting_on_other` commitments.
## 8. Missing Production Items

Critical:

- Google OAuth production verification
- Second-account OAuth and Gmail send verification before private beta
- Broader-account production verification beyond the founder account
- Production alerting for background job failures
- Vercel-native high-frequency scheduled invocation for the durable job worker
- Error monitoring and alerting
- Role-based admin auth
- Production Clerk environment
- Payments/subscription enforcement
- Privacy/security review

Important:

- LLM-based intelligence engine with cost controls
- Gmail History API incremental sync
- More reliable notification strategy
- Scoring preferences integration
- Better mobile QA

Nice to have:

- Email daily digest
- Calendar integration
- Outlook support
- Team/shared inboxes
- CRM export
- Slack/WhatsApp alerts
- Product analytics provider wiring

## 9. Technical Debt

- Runtime schema creation instead of formal migrations
- Deterministic rule modules now exist under `lib/rules`; next debt is adding a single persisted intelligence result contract if more fields need storage
- Query-secret admin pages
- High-frequency draining currently uses GitHub Actions, not Vercel-native cron
- Gmail push syncs latest inbox instead of true history delta
- Usage counting and fetched-message behavior are not perfectly aligned
- Dashboard page is large and mixes UI/business logic
- Reply drafts are client-only and not persisted
- Automated unit tests exist for priority, sender trust, commitment detection, API helpers, and deterministic v0 rules; more DB-backed route tests are still needed
- No typed API contract
- Gmail Draft API and durable server-side draft persistence are not implemented
- Monitoring SDKs are wired, but Sentry/PostHog projects, env vars, and alert ownership still need live production configuration

## 11. Gmail Send Verification Status

- Founder-account Gmail OAuth reconnect and user-initiated sending have been verified.
- The implementation requests `gmail.readonly` and `gmail.send`, validates OAuth state, encrypts stored OAuth tokens, and sends through Gmail only after an explicit user action.
- Compose supports To, Cc, Bcc, subject, plain/formatted message body, attachment selection/removal, and multiple attachments within MailOdi's current 3 MB sending limit.
- Second-account OAuth/send verification and broader beta-account production verification remain required before onboarding the first external testers.
- Gmail Draft API persistence, Reply All, Forward, and complete thread synchronization are not implemented.

## 11. Recommended Next Tasks

1. Replace admin query secret with Clerk roles. Complexity: medium.
2. Add data export/deletion controls. Complexity: medium-high.
3. Improve commitment detection and completion state. Complexity: medium.
4. Apply user preferences to scoring. Complexity: medium.
5. Expand migration discipline by moving future schema changes out of runtime helpers. Complexity: medium.
6. Expand tests into DB-backed routes, Gmail sync helpers, and background job retry behavior. Complexity: medium.
7. Build subscription entitlements. Complexity: high.
8. Add LLM-backed intelligence engine. Complexity: high.
12. Revisit notifications after sync reliability is stable. Complexity: high.


## Update Log - 2026-06-30

- Protected /commitments at the proxy layer in the previous hardening pass.
- Expanded Commitment v0 detection to catch casual request language such as "you have to", "give my", "return my", "bring my", and book-return deadlines like "book return by tomorrow".
- Added dashboard CSS guardrails so feedback buttons, no-reply pills, and open reply draft boxes stay inside priority/latest-arrival cards.


## Update Log - 2026-06-30 UI Polish

- Changed the feedback label for
not_important from "Not important" to "Ignore" so the button and saved-feedback text fit cleanly in the action rail.
- Split Commitments into its own dashboard panel instead of nesting it inside the Production path block.


## Update Log - 2026-06-30 Dashboard Layout Repair
- Compacted the dashboard priority cards so action buttons, feedback, and reply state no longer create a stretched sidebar.
- Removed duplicate blocked reply controls from priority/latest cards while keeping the warning explanation under the trust line.
- Reworked the dashboard commitments panel into a separate compact workspace card.
- Restyled the `/commitments` empty state with a clearer onboarding guide and more balanced desktop/tablet layout.


## Update Log - 2026-06-30 Dashboard Compact V2
- Rebalanced the dashboard into a stable desktop grid: priority inbox on the left, Production path, Commitments, Follow-ups, and Daily Digest in a compact right rail.
- Limited Latest arrivals to the newest four messages and displayed them in compact cards so the page does not stretch unnecessarily.
- Tightened panel padding, setup rows, follow-up rows, digest rows, and feedback controls for better tablet/mobile readability.

## Update Log - 2026-06-30 Dashboard Spacious Grid
- Replaced the narrow compact dashboard arrangement with a full-width 12-column SaaS layout.
- Top dashboard row now places Daily Digest and Commitments side by side at 6 columns each.
- Second row now places Latest Arrivals across 8 columns and a right-side stack for Production path, Follow-up Radar, and Usage across 4 columns.
- AI Priority Inbox remains full-width below the dashboard overview so business logic and message actions are unchanged.

## Update Log - 2026-06-30 Attention-First Dashboard Layout
- Reordered dashboard cards around the user's decision flow: Usage Today, AI Priority Inbox, Latest Arrivals, Commitments, Follow-Up Radar, Relationships at Risk, and Daily Digest.
- Added a separate Relationships at Risk card using existing follow-up data, while keeping Gmail sync, scoring, feedback, reviewed/removed state, and message actions unchanged.
- Added final 12-column placement rules: Usage 4 + Priority 8, Latest 7 + Commitments 5, Follow-Up 6 + Relationships 6, Daily Digest full width.

## Update Log - 2026-07-01 Dashboard Performance Guardrails
- Dashboard now uses read-only cached database helpers for initial load instead of table-setup helpers, Gmail sync, or AI rescoring.
- Each dashboard data source is wrapped with a fallback so one failing card can degrade without crashing the whole dashboard.
- Dashboard auto-refresh now performs a lightweight route refresh instead of calling the live Gmail sync route during normal viewing.
- Added dashboard skeleton loading UI and a route error boundary.

## Update Log - 2026-07-01 DB-Only Live Dashboard Updates
- Added `/api/dashboard/updates`, a lightweight authenticated endpoint that returns cached Neon data only: latest arrivals, priority inbox, commitments, usage, digest, and `lastUpdated`.
- Dashboard client polling now checks `/api/dashboard/updates` every 25 seconds and triggers a React route data refresh only when cached DB data changed.
- Dashboard polling does not call Gmail API, full Gmail sync, or AI scoring.
- Gmail backend sync now prefers Gmail history deltas when a `gmail_history_id` cursor exists, so Pub/Sub/cron/user-triggered syncs fetch only newly added inbox messages before saving them to Neon.
- `/api/gmail/push` remains the server-side Pub/Sub entrypoint and continues processing outside the dashboard request path.
- Applied command-center visual polish inspired by the provided HTML reference: wider desktop sidebar, warmer SaaS surface, stronger priority panel, and live Neon status pill.

## Update Log - 2026-07-01 Dashboard Reference Redesign
- Reworked the dashboard loading skeleton to mirror the provided command-center HTML reference: sidebar, header badges, stats strip, safety banners, priority inbox column, and right rail.
- Added a final dashboard visual layer inspired by the reference HTML with warm background, wider sidebar, stats-strip usage card, main AI Priority Inbox, and secondary digest/latest/follow-up/commitment rail.

## Update Log - 2026-07-01 Latest Arrivals Accordion
- Changed Latest Arrivals into click-to-expand rows so the default view shows only subject, sender, and AI score; details open on demand.
- Cleaned up Daily Digest styling so summary stats, next action, and mini items render as compact readable cards instead of stretched blocks.

## Update Log - 2026-07-01 Reference Dashboard Shell
- Added a scoped `referenceDashboard` design layer that maps the live dashboard to the provided HTML reference: fixed 240px sidebar, header badges, stat strip, safety banners, left priority inbox, and right digest/latest/follow-up/commitment rail.
- Preserved existing Gmail sync, DB polling, priority scoring, feedback, reviewed/removed state, reply drafts, and commitments logic.

## Update Log - 2026-07-01 Command Center Shell V2
- Reworked the dashboard into a fixed 100vh command-center frame: sidebar and header stay visible, the AI Priority Inbox scrolls independently, and the secondary right rail scrolls separately.
- Wrapped Latest Arrivals, Commitments, Follow-Up Radar, Relationships at Risk, and Daily Digest into a right-side rail inspired by the supplied HTML reference.
- Replaced the old Latest Arrivals accordion with a client-side row list that shows today's latest Gmail arrivals only, displays five rows by default, supports a More button, and opens a detail drawer on row click.
- Kept Gmail sync, DB polling, AI scoring, feedback, reviewed/removed state, reply drafts, and commitment logic unchanged.

## Update Log - 2026-07-01 Command Center Shell V3
- Matched the provided screenshot direction more closely: Daily Digest now leads the right command panel, followed by Latest Arrivals, Follow-Up Radar, Commitments, and Relationships.
- Adjusted AI Priority Inbox cards into Gmail-like full-width rows with the AI score in the message header and action/feedback controls in a bottom command row.
- Latest Arrivals now shows compact today's-email rows with `More (remaining)` instead of expanding every email into card blocks.

## Update Log - 2026-07-01 Commitments Empty State
- Restyled the dashboard Commitments empty state to match the command-panel screenshot: top label and due-soon pill, centered pin-style marker, and concise helper text.
- The Open commitments link now appears only when there are real commitment rows to inspect.

## Update Log - 2026-07-02 Durable Background Queue
- Added `lib/jobs.ts` with a DB-backed `background_jobs` queue, worker claiming, retry/backoff, completion, and failure handling.
- Changed `/api/gmail/push` to enqueue durable Gmail sync jobs before acknowledging Pub/Sub, then optionally drain a small batch with `after()`.
- Changed `/api/cron/gmail-sync` to enqueue connected inbox sync jobs and process a small ready-job batch.
- Added `/api/jobs/run` as a protected worker endpoint using `JOB_RUN_SECRET` or `CRON_SECRET`.
- Production build passed after the queue changes.

## Update Log - 2026-07-02 Vercel Cron Scheduler
- Added `vercel.json` with one daily cron for `/api/cron/gmail-sync` at `30 2 * * *` UTC / 8:00 AM IST.
- Added scheduler secrets to `.env.example`: `CRON_SECRET` and optional `JOB_RUN_SECRET`.
- Current scheduler is intentionally Hobby-safe daily recovery; Pub/Sub remains the near-real-time path.

## Update Log - 2026-07-02 GitHub Actions 15-Minute Scheduler
- Added `.github/workflows/mailodi-cron.yml` to call `/api/cron/gmail-sync` every 15 minutes.
- This keeps Vercel Hobby deployment safe while giving MailOdi a much better fallback if Pub/Sub misses a notification.
- Requires GitHub repository secret `CRON_SECRET` matching the Vercel `CRON_SECRET`.

## Update Log - 2026-07-02 Automatic Gmail Watch Renewal
- Added `lib/gmail-watch.ts` so manual and background watch renewal share the same Gmail `users.watch` implementation.
- Added `gmail_watch_renewal` durable job type.
- `/api/cron/gmail-sync` now enqueues renewal jobs for watches that are missing or expiring within 24 hours.

## Update Log - 2026-07-02 Background Jobs Admin Monitor
- Added `/admin/jobs?key=ADMIN_SECRET` for queue health, recent jobs, status, attempts, payload previews, last errors, and timestamps.
- Linked the jobs admin page from users and waitlist admin pages.
- This gives visibility into Gmail sync and Gmail watch renewal failures before adding external alerting.

## Update Log - 2026-07-02 Dashboard Header Height
- Reduced dashboard header, usage strip, safety info-card, and panel-header vertical spacing so AI Priority Inbox and the right command rail get more visible working height.
- Live homepage responded with 200, but `/dashboard` returned a production 404 during the check; local production build still includes `/dashboard`, so Vercel deployment/domain state needs confirmation after push.


## Update Log - 2026-07-02 Background Job Alerts
- Added `/api/cron/job-alerts` to check `background_jobs` for failed and stale-running work using `CRON_SECRET` auth.
- Updated GitHub Actions scheduler to fail when the alert endpoint reports unhealthy jobs, giving free external failure notifications through GitHub.
- Added optional JOB_ALERT_WEBHOOK_URL for a future JSON webhook destination.


## Update Log - 2026-07-02 Commitments Route Protection
- Verified `proxy.ts` already protects `/commitments(.*)` alongside dashboard, profile, and settings.
- Updated production tracking docs so commitments route protection is no longer listed as unfinished.


## Update Log - 2026-07-02 Migrations And Tests
- Added `migrations/0001_baseline.sql` and `scripts/migrate.mjs`.
- Added `db:migrate` and `test` npm scripts.
- Applied `0001_baseline` successfully to the configured Neon database.
- Added Vitest and 12 passing unit tests across priority scoring, sender trust, commitment detection, and API parameter bounds.
- Fixed a priority scoring bug where sender email domains such as `example.com` could accidentally trigger academic keyword matches like `exam`.

## Update Log - 2026-07-03 Security Privacy Rate Limits
- Added DB-backed hashed rate limiting via rate_limits and lib/rate-limit.ts.
- Added Clerk admin allowlist support via ADMIN_EMAILS, with ADMIN_SECRET retained as a beta fallback.
- Added MailOdi data export and deletion endpoints under /api/privacy/export and /api/privacy/delete.
- Added deletion audit table data_deletion_requests while avoiding raw IP storage in rate limits.
- Applied migrations/0002_security_privacy_rate_limits.sql to Neon.
- Added rate limits to Gmail sync, live sync, watch renewal, rescore, disconnect, dashboard polling, preferences, waitlist, feedback, message state, and commitment state routes.
- Verification:npm run db:migrate,npm test, andnpm run build passed.
- Lint remains blocked by pre-existing raw image, unescaped text, and render-purity cleanup items.

## Update Log - 2026-07-07 Deterministic Rules Engine v0
- Added chrono-node and upgraded Free plan intelligence without LLM/GPT tokens.
- Added modular rule engine files under lib/rules/ for sender scoring, deadline detection, category detection, commitment detection, scam-risk scoring, reply blocking, suggested actions, and priority orchestration.
- Kept public wrappers lib/priority.ts and lib/sender-trust.ts stable so Gmail sync and dashboard storage/UI contracts continue working.
- Gmail sync now passes reply-to/current-user context into the priority scorer, allowing risk and sender checks to affect priority decisions.
- Commitment detection now reuses shared commitment/deadline rules.
- Added tests/rules-v0.test.ts; current verification covers priority scoring, sender trust, commitments, deadline/category detection, scam risk, reply blocking, and API helper bounds.
- Verification before commit 07988cd: npm test -- --run, npm run lint, and npm run build passed.

## Update Log - 2026-07-08 Commitment Intelligence v1
- Added manual commitment creation at `/api/commitments` and inline editing at `/api/commitments/[id]/edit`.
- Expanded `/commitments` from v0 detection view into a v1 worklist with You Owe, Waiting On Others, archive restore, due-state badges, and completion confirmation suggestions.
- Added deterministic due-state summary counts: overdue, due today, due tomorrow, due soon, completed, and dismissed.
- Added rule-based completion-signal detection for later emails with phrases such as attached, sent, submitted, shared, completed, done, returned, paid, and confirmed.
- Kept completion behavior conservative: MailOdi asks the user before marking a commitment complete.
- No AI API or LLM token usage was added.
- Verification: `npm test -- --run`, `npm run lint`, and `npm run build` passed.
## Update Log - 2026-07-08 Monitoring

Completed:

- Added Sentry Next.js instrumentation for client, server, edge, request errors, global errors, and dashboard error boundary capture.
- Added PostHog provider with manual route pageviews only.
- Disabled PostHog autocapture and session recording to avoid collecting Gmail content by default.
- Added monitoring environment variables to `.env.example`.
- Verified with `npm test -- --run`, `npm run lint`, and `npm run build`.

Still remaining:

- Create/configure Sentry and PostHog production projects.
- Add monitoring env vars in Vercel Production/Preview.
- Configure alert routing and ownership for crashes, job failures, and auth/sync issues.
