# MailOdi Production TODO

Last updated: 2026-07-08

## P0 Critical

### Google OAuth production verification

- Complexity: High
- Dependencies: final domain, privacy policy, terms, app details, Google Cloud OAuth consent setup
- Why: Required before broad user testing outside test users.

### Secure admin access

- Complexity: Medium
- Dependencies: Clerk roles/metadata
- Why: Query-key admin links are not production-grade.

### Data deletion and export controls

- Complexity: Medium-High
- Dependencies: privacy policy decisions
- Why: Gmail/email data is sensitive; users need clear control.

### Configure live monitoring alerts

- Complexity: Low-Medium
- Dependencies: Sentry/PostHog project keys in Vercel, alert owner/channel
- Why: SDK wiring exists, but production incidents need routed alerts and dashboards.
### Rate limiting and abuse controls

- Complexity: Medium
- Dependencies: chosen rate limit storage/tool
- Why: Public API routes and sync endpoints need protection.

## P1 Important

### Migration discipline

- Complexity: Medium
- Dependencies: baseline migration exists
- Why: `0001_baseline` is applied, but future schema changes should move into migrations before runtime DDL guards are removed.

### Harden Gmail History API incremental sync

- Complexity: Medium-High
- Dependencies: stored `gmail_history_id`, background job observability
- Why: Sync now prefers Gmail history deltas, but production needs monitoring for expired/invalid history cursors and fallback behavior.

### Apply settings preferences deeply to deterministic scoring

- Complexity: Medium
- Dependencies: `user_preferences`
- Why: Settings currently store preferences, while deterministic v0 scoring only lightly uses the broader preference model.

### Improve Commitment Intelligence v2

- Complexity: Medium-High
- Dependencies: commitments table
- Tasks:
  - Better extraction of action/deadline/person
  - Manual edit/create commitment
  - Completion detection
  - Waiting-on-others follow-up timers

### Expand tests

- Complexity: Medium
- Dependencies: Vitest is installed
- Current coverage:
  - priority scoring
  - sender trust
  - commitment detection
  - API parameter helper
- Remaining coverage:
  - DB-backed API routes
  - Gmail sync/rescore integration behavior
  - deterministic preference effects
  - deterministic preference effects

### Payment/subscription foundation

- Complexity: High
- Dependencies: Razorpay/Stripe decision, pricing finalization
- Tasks:
  - customer ids
  - subscription table
  - plan limits
  - entitlement checks
  - webhook handling

### AI credit ledger

- Complexity: Medium
- Dependencies: plan model
- Why: Email limits alone are not enough for cost control.

### Persist reply drafts

- Complexity: Medium
- Dependencies: new drafts table
- Why: Drafts are currently client-only.

### Improve dashboard component structure

- Complexity: Medium
- Dependencies: none
- Why: `app/dashboard/page.tsx` is large and mixes many concerns.

### Production Clerk configuration

- Complexity: Medium
- Dependencies: domain and Clerk production instance
- Why: Avoid development-key warnings and limits.

## P2 Nice To Have

### Email daily digest delivery

- Complexity: Medium
- Dependencies: email provider, scheduler, preferences

### Outside-app notifications

- Complexity: High
- Dependencies: stable push/sync pipeline and notification preference model

### Product analytics dashboards

- Complexity: Low-Medium
- Dependencies: PostHog project key in Vercel and event taxonomy
- Status: SDK wiring exists with privacy-safe manual pageviews; dashboards/events still need setup.
### Calendar integration

- Complexity: High
- Dependencies: Google Calendar OAuth scopes and UX

### Outlook support

- Complexity: High
- Dependencies: Microsoft OAuth/Graph integration

### CRM export

- Complexity: Medium-High
- Dependencies: target CRM choice

### Team/shared inbox support

- Complexity: High
- Dependencies: teams schema, roles, billing, shared permissions

### Slack/WhatsApp alerts

- Complexity: Medium-High
- Dependencies: notification routing and user preferences

### In-app onboarding tour

- Complexity: Low-Medium
- Dependencies: stable dashboard layout

## Suggested Next Sprint Order

1. Replace ADMIN_SECRET fallback with Clerk roles/organization permissions after beta.
2. Add data export/deletion controls.
3. Expand test coverage for database-backed API routes and integration flows.
4. Improve commitment UI with edit/create/manual complete.
5. Apply settings preferences to scoring.
6. Continue migration discipline and remove runtime schema guards later.
7. Start subscription schema and entitlement checks.

## Update Log - 2026-06-30

Completed in this pass:

- Improved Commitment v0 phrase coverage for casual personal/student tasks such as returning books by a deadline.
- Fixed dashboard action-block overflow for feedback, no-reply, and reply-draft controls.

Still remaining:

- Commitment v1 with editable commitments, completion detection, and stronger extraction.
- Real AI model integration.

## Update Log - 2026-06-30 UI Polish

Completed in this pass:

- Renamed the visible
not_important feedback option to "Ignore" for better fit and familiarity.
- Separated Commitments into its own dashboard card, independent from Production path.

## Update Log - 2026-06-30 Dashboard Layout Repair
- Completed: improved dashboard priority-card layout, commitments panel layout, and commitments empty-state presentation.
- Remaining: real AI model integration, robust background queues, production notifications, billing, Google OAuth verification, and commitment intelligence v1.

## Update Log - 2026-06-30 Dashboard Compact V2
- Completed: compact dashboard workspace layout for Production path, Commitments, Follow-ups, Daily Digest, and Latest arrivals.
- Remaining: visual QA on live Vercel after deployment, then continue with real AI, notification, billing, OAuth verification, monitoring, and queue hardening.

## Update Log - 2026-06-30 Dashboard Spacious Grid
- Completed: switched dashboard to a spacious 12-column SaaS layout with Daily Digest, Commitments, Latest Arrivals, Production path, Follow-up Radar, and Usage placed in balanced sections.
- Remaining: live visual QA after Vercel deployment, then continue production work on real AI, notifications, billing, OAuth verification, monitoring, security hardening, and durable background jobs.

## Update Log - 2026-06-30 Attention-First Dashboard Layout
- Completed: reorganized the dashboard around immediate user attention with a 12-column desktop layout and mobile priority order.
- Remaining: live deployment QA, real AI model integration, commitment intelligence v1, notifications, billing, OAuth verification, monitoring, security hardening, and durable background jobs.

## Update Log - 2026-07-01 Dashboard Performance Guardrails
- Completed: cached dashboard reads, per-source fallbacks, skeleton loader, route error boundary, and lightweight dashboard refresh behavior.
- Remaining: durable queue/background worker for Gmail push processing, real observability, cache invalidation strategy, and production monitoring.

## Update Log - 2026-07-01 DB-Only Live Dashboard Updates
- Completed: DB-only dashboard polling endpoint and client poller.
- Completed: Gmail sync now prefers Gmail history deltas from the stored watch cursor before falling back to a small latest-inbox window.
- Remaining: replace route refresh with fully client-rendered card patching if we want zero server component refresh, move fallback cron sync into a durable queue/worker, and configure a reliable production scheduler for `/api/cron/gmail-sync`.

## Update Log - 2026-07-01 Command Center Shell V2
- Completed: dashboard command-center shell based on the supplied HTML reference, with fixed desktop frame, independently scrolling priority inbox and right rail, and today-only latest-arrival list rows.
- Remaining: visual QA on live Vercel, then continue durable background jobs, real AI model integration, production notifications, billing, OAuth verification, monitoring, security hardening, and data export/deletion automation.

## Update Log - 2026-07-01 Command Center Shell V3
- Completed: refined command-center ordering and card presentation to match the screenshots more closely, including Daily Digest first in the right rail and Gmail-like priority email rows.
- Remaining: live deployment QA, then continue durable background jobs, real AI model integration, notification system, billing/subscription, Google OAuth verification, monitoring, and security hardening.

## Update Log - 2026-07-02 Durable Background Queue

Completed:

- Added DB-backed `background_jobs` queue with durable enqueueing, worker claiming, retries, backoff, completion, and failure state.
- Changed Gmail Pub/Sub push from direct inline sync to durable `gmail_sync` enqueueing.
- Changed scheduled Gmail sync endpoint to enqueue connected inbox jobs and process a small batch.
- Added protected `/api/jobs/run` worker endpoint.

Still remaining:

- Upgrade to a higher-frequency scheduler if daily recovery is not enough.
- Verify the `/api/cron/job-alerts` step fails the workflow when jobs are unhealthy.
- Move runtime schema creation into formal migrations.

## Update Log - 2026-07-02 Vercel Cron Scheduler

Completed:

- Added `vercel.json` daily Vercel Cron for `/api/cron/gmail-sync` at 8:00 AM IST.
- Added `CRON_SECRET` and optional `JOB_RUN_SECRET` to `.env.example`.

Still remaining:

- Confirm `CRON_SECRET` exists in Vercel Production environment variables.
- Watch the next Vercel deployment to verify the cron config is accepted.
- Verify the `/api/cron/job-alerts` step fails the workflow when jobs are unhealthy.

## Update Log - 2026-07-02 GitHub Actions 15-Minute Scheduler

Completed:

- Added `.github/workflows/mailodi-cron.yml` to trigger `/api/cron/gmail-sync` every 15 minutes.
- Kept the Vercel daily cron as a Hobby-safe backup.

Still remaining:

- Add GitHub repository secret `CRON_SECRET` with the same value used in Vercel.
- Verify the first scheduled/manual GitHub Actions run succeeds.
- Upgrade to Vercel Pro later if we want Vercel-native 15-minute or 1-minute cron.

## Update Log - 2026-07-02 Automatic Gmail Watch Renewal

Completed:

- Added shared Gmail watch renewal helper.
- Added durable `gmail_watch_renewal` queue job type.
- Cron now enqueues watch renewal jobs for missing or expiring watches.

Still remaining:

- Use the new jobs admin page during live QA.
- Verify watch-renewal failures appear in `/admin/jobs` and fail the job-alert workflow step.

## Update Log - 2026-07-02 Background Jobs Admin Monitor

Completed:

- Added `/admin/jobs?key=ADMIN_SECRET`.
- Added queue health cards for total, queued, running, retrying, failed, and stale running jobs.
- Added recent jobs table with payload and last error visibility.

Still remaining:

- Verify GitHub notification delivery from the job-alert workflow step.
- Replace query-key admin auth with Clerk role-based admin access.

## Update Log - 2026-07-02 Background Job Alerts

Completed:

- Added /api/cron/job-alerts as a protected DB-only health check for failed and stale-running jobs.
- Updated GitHub Actions scheduler to call the alert endpoint after /api/cron/gmail-sync.
- The workflow now fails when background jobs are unhealthy, which gives free GitHub failure notifications.
- Added optional JOB_ALERT_WEBHOOK_URL for a future webhook destination.

Still remaining:

- Verify the first manual or scheduled GitHub Actions run succeeds with CRON_SECRET.
- Replace query-key admin auth with Clerk role-based admin access.

## Update Log - 2026-07-02 Commitments Route Protection

Completed:

- Verified `/commitments(.*)` is already included in the Clerk `proxy.ts` protected route matcher.
- Removed the completed P0 item from the active production TODO list.

## Update Log - 2026-07-02 Migrations And Tests

Completed:

- Added formal baseline SQL migration in `migrations/0001_baseline.sql`.
- Added `schema_migrations` tracking and `npm run db:migrate`.
- Applied `0001_baseline` successfully to Neon.
- Added Vitest and 12 passing tests for priority, sender trust, commitment detection, and API helper bounds.
- Fixed the priority scorer so sender email domains do not accidentally trigger content keywords.

Still remaining:

- Add integration tests for DB-backed routes and background jobs.
- Gradually remove runtime schema creation once migrations are the only deploy path.

## Update Log - 2026-07-03 Security Privacy Rate Limits
- Completed first-pass beta safety layer: hashed DB rate limits, Clerk admin email allowlist, export/delete privacy controls, and formal migration 002_security_privacy_rate_limits.
- Remaining security work: replace secret fallback with Clerk roles/org permissions, add stronger CSRF posture for destructive form posts, add observability for rate-limit spikes, and complete lint cleanup.

## Update Log - 2026-07-07 Deterministic Rules Engine v0

Completed:

- Upgraded Free plan intelligence without using LLM tokens.
- Added modular deterministic rules under lib/rules/.
- Added chrono-node deadline parsing.
- Added category, deadline, commitment, sender, scam-risk, reply-blocking, and suggested-action rules.
- Kept existing dashboard/API storage outputs stable.
- Added tests/rules-v0.test.ts.
- Verified with npm test -- --run, npm run lint, and npm run build.

Still remaining:

- AI v1 for paid plans with model integration and cost controls.
- Commitment Intelligence v2 with thread-aware lifecycle tracking and safer completion automation.
- Stronger preference-aware scoring.
- DB-backed route and background job integration tests.
- Billing/subscription enforcement.
- Google OAuth production verification.
- Monitoring, alerting, and security hardening.

## Update Log - 2026-07-08 Commitment Intelligence v1

Completed:

- Manual create/edit commitment flows.
- Archive restore for completed/dismissed commitments.
- Due-state badges and counts.
- Conservative completion suggestions from later emails.
- Dashboard commitment summary fallback updated for v1 fields.
- Added commitment tests for due-state parsing and completion signals.

Still remaining:

- Commitment Intelligence v2 with thread-aware lifecycle tracking.
- Preference-aware scoring.
- AI v1 for paid plans.
- Real notifications.
- Billing/subscription enforcement.
- Google OAuth production verification.
## Update Log - 2026-07-08 Monitoring

Completed:

- Added Sentry Next.js instrumentation and source-map-ready config.
- Added PostHog client analytics provider with autocapture/session recording disabled.
- Added privacy-aware request scrubbing for Sentry events.
- Added monitoring env vars to `.env.example`.
- Verified tests, lint, and production build.

Still remaining:

- Add Sentry/PostHog keys to Vercel.
- Configure alert destinations and dashboards.
- Decide the first safe product events beyond pageviews.
