# Mailodi API Documentation

Last updated: 2026-07-08

## Notes

Mailodi is a Next.js App Router application. API route handlers live under app/api.

The upgraded deterministic v0 rules engine is not exposed as a standalone public API. It runs inside Gmail sync/rescore flows through:

- lib/priority.ts
- lib/sender-trust.ts
- lib/rules/priority-v0.ts
- lib/rules/*

Stored API-facing outputs remain stable:

- priority_score
- priority_label
- priority_reason
- suggested_action
- sender_trust_score
- sender_trust_label
- sender_trust_reason

Internal deterministic outputs include confidence, category, deadline, commitment, scam risk, sender analysis, and reply-blocking details. These are currently computed in code and not returned as a dedicated API contract.

## Public Routes

### POST /api/waitlist

Status: implemented.

Authentication: public, rate-limited.

Request body:

```json
{
  "email": "user@example.com"
}
```

Response:

```json
{
  "ok": true
}
```

## Gmail Routes

### GET /api/gmail/connect

Status: implemented.

Authentication: Clerk user required.

Behavior:

- Ensures a Mailodi user row.
- Creates or updates a Gmail inbox connection as setup-required.
- Redirects to Google OAuth.

### GET /api/gmail/callback

Status: implemented.

Authentication: Clerk user required.

Behavior:

- Exchanges Google OAuth code for tokens.
- Fetches Google profile email.
- Requires Google email to match the signed-in Clerk email.
- Encrypts and stores Gmail tokens.
- Runs initial Gmail sync.
- Redirects to dashboard with status.

### GET /api/gmail/sync

Status: implemented.

Authentication: Clerk user required, rate-limited.

Behavior:

- Refreshes Gmail access token if needed.
- Fetches new Gmail messages or recent inbox fallback.
- Runs deterministic v0 priority, sender trust, scam risk, reply blocking, deadline, category, and commitment rules.
- Stores message priority/trust outputs in gmail_messages.
- Stores detected commitments in commitments.
- Updates daily usage.

Response: redirects to dashboard with sync status.

### GET /api/gmail/live

Status: implemented.

Authentication: Clerk user required, rate-limited.

Behavior: lightweight live check/sync endpoint used by the app when explicitly needed. Dashboard auto-polling should prefer /api/dashboard/updates.

### GET /api/gmail/watch

Status: implemented.

Authentication: Clerk user required, rate-limited.

Behavior: starts or renews Gmail Pub/Sub watch for the connected inbox.

### POST /api/gmail/push

Status: implemented.

Authentication: PUBSUB_PUSH_SECRET query parameter.

Behavior:

- Accepts Google Pub/Sub push notifications.
- Decodes Gmail email/history data.
- Enqueues a durable gmail_sync background job.
- Returns quickly to Pub/Sub.

### GET /api/gmail/rescore

Status: implemented.

Authentication: Clerk user required, rate-limited.

Behavior:

- Re-runs deterministic v0 priority and sender trust over recent stored Gmail messages.
- Does not call an LLM.

### POST /api/gmail/disconnect

Status: implemented.

Authentication: Clerk user required, rate-limited.

Behavior:

- Revokes Google token when possible.
- Clears encrypted tokens locally.
- Marks inbox disconnected/setup-required.

## Gmail Message State Routes

### POST /api/gmail/messages/[id]/state

Status: implemented.

Authentication: Clerk user required, rate-limited.

Request body:

```json
{
  "action": "reviewed"
}
```

Allowed actions: reviewed, resolved, active.

Response: redirects or returns state update depending caller flow.

### POST /api/gmail/messages/[id]/feedback

Status: implemented.

Authentication: Clerk user required, rate-limited.

Request body:

```json
{
  "feedback": "correct"
}
```

Allowed feedback: correct, too_high, too_low, not_important, risky_sender.

Behavior:

- Stores feedback in gmail_message_feedback.
- Updates latest feedback fields on gmail_messages.
- Feedback is training signal for future scoring improvements; deterministic v0 does not yet learn from it automatically.

## Dashboard Routes

### GET /api/dashboard/updates

Status: implemented.

Authentication: Clerk user required, rate-limited.

Behavior:

- Reads cached Neon data only.
- Does not call Gmail API.
- Does not run full sync or deterministic rescoring.

Response shape:

```json
{
  "latestArrivals": [],
  "priorityInbox": [],
  "commitments": {},
  "usage": {},
  "digest": {},
  "lastUpdated": "2026-07-07T00:00:00.000Z"
}
```

## Commitments

### POST /api/commitments

Status: implemented.

Authentication: Clerk user required, rate-limited.

Request form fields:

- title: required
- kind: user_owes or waiting_on_other
- counterparty: optional
- dueDate: optional natural date such as tomorrow, Friday, or 2026-07-12
- note: optional
- redirectTo: optional local path

Behavior: creates a manual commitment using the existing commitments table. No AI API is used.

### POST /api/commitments/[id]/edit

Status: implemented.

Authentication: Clerk user required, rate-limited.

Request form fields:

- title: required
- kind: user_owes or waiting_on_other
- counterparty: optional
- dueDate: optional date
- redirectTo: optional local path

Behavior: updates title, kind, counterparty, and due date for a user-owned commitment.

### POST /api/commitments/[id]/state

Status: implemented.

Authentication: Clerk user required, rate-limited.

Request body:

```json
{
  "status": "completed"
}
```

Allowed status values: open, completed, dismissed, waiting.

## Preferences

### POST /api/preferences

Status: implemented.

Authentication: Clerk user required, rate-limited.

Behavior: stores digest time, priority sensitivity, focus categories, and trusted senders. Preferences are stored, but deterministic v0 scoring only lightly uses the wider preference model today.

## Privacy

### GET /api/privacy/export

Status: implemented.

Authentication: Clerk user required, rate-limited.

Behavior: exports user data from Mailodi-owned tables.

### POST /api/privacy/delete

Status: implemented.

Authentication: Clerk user required, rate-limited.

Behavior: deletes Mailodi-owned user data and writes a deletion audit row.

## Background Jobs And Cron

### GET /api/cron/gmail-sync

Status: implemented.

Authentication: Authorization: Bearer CRON_SECRET.

Behavior:

- Enqueues Gmail sync jobs for connected inboxes.
- Enqueues watch-renewal jobs for missing/expiring Gmail watches.
- Processes a small ready-job batch.

### GET /api/jobs/run

Status: implemented.

Authentication: Authorization: Bearer JOB_RUN_SECRET or Authorization: Bearer CRON_SECRET.

Behavior: drains queued background jobs.

### GET /api/cron/job-alerts

Status: implemented.

Authentication: Authorization: Bearer CRON_SECRET.

Behavior: checks failed and stale-running jobs so GitHub Actions can fail and notify.

## Admin Pages

Admin pages are rendered pages, not JSON APIs:

- /admin/waitlist?key=ADMIN_SECRET
- /admin/users?key=ADMIN_SECRET
- /admin/jobs?key=ADMIN_SECRET

Status: implemented for beta, but query-secret admin access should be replaced by Clerk roles or organization permissions.

## Monitoring Notes

Status: implemented in code, provider configuration required in production.

Sentry:

- Client instrumentation: `instrumentation-client.ts`
- Server instrumentation: `sentry.server.config.ts`
- Edge instrumentation: `sentry.edge.config.ts`
- Request error hook: `instrumentation.ts`
- Global error boundary: `app/global-error.tsx`
- Dashboard error boundary capture: `app/dashboard/error.tsx`
- Request cookies, auth headers, and request body data are scrubbed before sending.

PostHog:

- Provider: `app/posthog-provider.tsx`
- Manual `$pageview` capture only.
- Autocapture disabled.
- Session recording disabled.
- Do not capture Gmail subject, sender, snippets, body text, or reply drafts without explicit future privacy review.

Environment variables:

- `NEXT_PUBLIC_SENTRY_DSN`
- `SENTRY_DSN`
- `SENTRY_ORG`
- `SENTRY_PROJECT`
- `SENTRY_AUTH_TOKEN`
- `SENTRY_TRACES_SAMPLE_RATE`
- `NEXT_PUBLIC_POSTHOG_KEY`
- `NEXT_PUBLIC_POSTHOG_HOST`
