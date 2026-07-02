# Mailodi API Documentation

Last updated: 2026-07-02

## Conventions

- Authenticated user routes call Clerk through `getCurrentMailodiUser()`.
- Many mutation routes redirect rather than return JSON because they are used by forms/buttons.
- Admin pages are not API routes and use `?key=ADMIN_SECRET`.

## POST /api/waitlist

Purpose: add landing page email to waitlist.

Auth: public.

Request body:

```json
{ "email": "user@example.com" }
```

Success response:

```json
{ "ok": true, "duplicate": false, "email": "user@example.com" }
```

Errors:

- 400 invalid email
- 500 missing `DATABASE_URL`

Status: implemented.

## GET /api/gmail/connect

Purpose: start Google OAuth for Gmail read-only access.

Auth: Clerk required. Redirects to `/sign-in` if missing.

Request: no body.

Behavior:

- Creates/updates setup-required inbox connection.
- Redirects to Google OAuth.
- Uses `GOOGLE_CLIENT_ID`, `GOOGLE_REDIRECT_URI`, `NEXT_PUBLIC_APP_URL`.

Response: redirect.

Status: implemented.

## GET /api/gmail/callback

Purpose: complete Google OAuth callback.

Auth: Clerk required. Redirects to `/sign-in` if missing.

Query params:

- `code` from Google
- `error` optional from Google

Behavior:

- Exchanges code for tokens.
- Fetches Google account email.
- Rejects if Gmail does not match Clerk email.
- Encrypts and stores tokens.
- Runs initial Gmail sync.

Response: redirect to dashboard with status query.

Status: implemented.

## GET /api/gmail/sync

Purpose: manually sync connected Gmail.

Auth: Clerk required.

Request: no body.

Behavior:

- Loads user's Gmail connection.
- Calls `syncGmailConnection()`.
- Redirects with `gmail=synced`, `count`, `new`, or `limit-reached`.

Response: redirect.

Status: implemented.

## GET /api/gmail/live

Purpose: dashboard polling endpoint for live sync.

Auth: Clerk required.

Request: no body.

Success response:

```json
{
  "ok": true,
  "checkedCount": 10,
  "savedCount": 10,
  "newMessageCount": 1,
  "notificationCount": 0,
  "limitReached": false
}
```

Errors:

- 401 not authenticated
- 409 Gmail not connected
- 500 sync failure

Status: implemented.

## GET /api/gmail/watch

Purpose: start or renew Gmail Pub/Sub watch.

Auth: Clerk required.

Request: no body.

Behavior:

- Requires `GOOGLE_PUBSUB_TOPIC`.
- Calls shared Gmail watch renewal helper, which calls Gmail `users.watch` for INBOX.
- Stores `gmail_history_id` and `gmail_watch_expires_at`.

Response: redirect to dashboard.

Status: implemented. Automatic renewal is handled by queued cron work.

## POST /api/gmail/push

Purpose: receive Google Pub/Sub push notifications from Gmail.

Auth: shared secret via `?secret=` or `x-mailodi-push-secret`.

Request body: Google Pub/Sub push envelope.

Example:

```json
{
  "message": {
    "data": "base64-json",
    "messageId": "123",
    "publishTime": "2026-06-30T00:00:00Z"
  },
  "subscription": "projects/.../subscriptions/..."
}
```

Decoded message data:

```json
{ "emailAddress": "user@gmail.com", "historyId": "12345" }
```

Success response:

```json
{ "received": true, "queued": true, "jobId": 123 }
```

Errors:

- 503 missing `PUBSUB_PUSH_SECRET`
- 401 bad secret
- 400 invalid payload/data

Behavior:

- Validates `PUBSUB_PUSH_SECRET`.
- Decodes the Gmail notification.
- Enqueues a durable `gmail_sync` job in `background_jobs`.
- Attempts a small best-effort queue drain with `after()`, but the queued row remains the durable source of truth if processing fails.

Status: implemented with durable queue foundation.

## GET /api/gmail/rescore

Purpose: rescore recent stored Gmail messages with latest rules.

Auth: Clerk required.

Request: no body.

Behavior: rescoring limit is 50 messages.

Response: redirect to dashboard with count.

Status: implemented.

## POST /api/gmail/disconnect

Purpose: revoke Google token and disconnect Gmail locally.

Auth: Clerk required.

Request body: none.

Behavior:

- Attempts Google token revoke.
- Clears encrypted tokens, token expiry, history id, watch expiry.
- Sets status to `setup_required`.

Response: redirect to settings.

Status: implemented.

## POST /api/gmail/messages/[id]/state

Purpose: mark email reviewed, removed/resolved, or active/restored.

Auth: Clerk required.

Form body:

- `action`: `reviewed`, `resolved`, or `active`
- `redirectTo`: dashboard path, optional

Response: redirect to dashboard.

Status: implemented.

## POST /api/gmail/messages/[id]/feedback

Purpose: save user feedback on Mailodi priority/trust result.

Auth: Clerk required.

Form body:

- `feedback`: `correct`, `too_high`, `too_low`, `not_important`, `risky_sender`
- `redirectTo`: dashboard path, optional

Response: redirect to dashboard anchored to message.

Status: implemented.

## POST /api/commitments/[id]/state

Purpose: update commitment status.

Auth: Clerk required.

Form body:

- `status`: `open`, `waiting`, `completed`, `dismissed`
- `redirectTo`: path, optional

Response: redirect.

Status: implemented.

## POST /api/preferences

Purpose: save user settings/preferences.

Auth: Clerk required.

Form body:

- `dailyDigestTime`: HH:mm string
- `prioritySensitivity`: `low`, `balanced`, or `strict`
- `focusCategories`: repeated values from business/personal/student/finance/health
- `trustedSenders`: comma/newline separated text

Response: redirect to settings.

Status: implemented storage; partial product effect.

## GET /api/cron/gmail-sync

Purpose: scheduled fallback sync endpoint for connected inboxes.

Auth: `Authorization: Bearer CRON_SECRET`.

Request: no body.

Success response:

```json
{
  "ok": true,
  "enqueued": 1,
  "enqueuedWatchRenewals": 1,
  "processed": 1,
  "newMessages": 1,
  "results": []
}
```

Behavior:

- Lists up to 25 connected inboxes.
- Enqueues one durable `gmail_sync` job per connection using a 10-minute dedupe bucket.
- Enqueues one durable `gmail_watch_renewal` job for any connection whose watch is missing or expires within 24 hours.
- Processes a small ready-job batch immediately.

Schedule:

- Configured in `vercel.json` as `30 2 * * *`, a daily Hobby-safe recovery run at 8:00 AM India time.
- Also triggered by `.github/workflows/mailodi-cron.yml` every 15 minutes through GitHub Actions.

Status: implemented endpoint with daily Vercel Cron schedule and 15-minute GitHub Actions fallback.


## GET /api/cron/job-alerts

Purpose: protected background job health check used by GitHub Actions after each scheduler run.

Auth: `Authorization: Bearer CRON_SECRET`.

Request: no body.

Success response when healthy:

```json
{
  "ok": true,
  "message": "Background jobs are healthy.",
  "stats": {
    "failed": 0,
    "staleRunning": 0
  }
}
```

Failure response when unhealthy:

```json
{
  "ok": false,
  "message": "Background jobs need attention. Check /admin/jobs.",
  "failedJobs": [],
  "staleRunningJobs": []
}
```

Status: implemented. Returns HTTP 500 when failed or stale-running jobs exist, causing the 15-minute GitHub Actions workflow to fail and notify the repo owner. Optional `JOB_ALERT_WEBHOOK_URL` can receive the JSON payload.
## GET /api/jobs/run

Purpose: protected durable queue worker endpoint.

Auth: `Authorization: Bearer JOB_RUN_SECRET`. If `JOB_RUN_SECRET` is not set, falls back to `CRON_SECRET`.

Query params:

- `limit`: optional number from 1 to 25. Defaults to 10.

Success response:

```json
{
  "ok": true,
  "processed": 2,
  "results": [
    {
      "id": 123,
      "jobType": "gmail_sync",
      "status": "completed",
      "attempts": 1,
      "result": {
        "connectionId": 1,
        "userId": 1,
        "checkedCount": 3,
        "savedCount": 3,
        "newMessageCount": 1,
        "limitReached": false
      }
    }
  ]
}
```

Errors:

- 401 missing/bad bearer token

Status: implemented.

## Non-API Admin Routes

### GET /admin/waitlist?key=ADMIN_SECRET

Purpose: view waitlist subscribers.

Status: implemented with query-key auth.

### GET /admin/users?key=ADMIN_SECRET

Purpose: view synced app users.

Status: implemented with query-key auth.

### GET /admin/jobs?key=ADMIN_SECRET

Purpose: view durable background queue health, recent jobs, failed jobs, retrying jobs, payload previews, attempts, and last errors.

Status: implemented with query-key auth.

## Update Log - 2026-06-30

- No API route contract changes in this pass.
- /api/gmail/sync behavior improved indirectly because commitment detection now recognizes more casual request phrases during sync.

## Update Log - 2026-06-30 UI Polish

- No API contract changes.
- The 
not_important feedback value remains unchanged internally; only the user-facing label is now "Ignore".


## Update Log - 2026-06-30 Dashboard Layout Repair
- No API contract changes. Existing Gmail, message state, feedback, and commitment state routes remain unchanged.


## Update Log - 2026-06-30 Dashboard Compact V2
- No API route changes. Latest arrivals display now limits client-visible dashboard items to four, using the same existing Gmail data source.

## Update Log - 2026-06-30 Dashboard Spacious Grid
- No API changes. Dashboard data sources and route contracts are unchanged.

## Update Log - 2026-06-30 Attention-First Dashboard Layout
- No API changes. Dashboard cards continue using the same existing server-side data sources.

## Update Log - 2026-07-01 Dashboard Performance Guardrails
- No API contract changes. Dashboard auto-refresh no longer calls `/api/gmail/live`; explicit Gmail sync routes remain available for user-triggered or background sync flows.

## `GET /api/dashboard/updates`

Auth: signed-in user required.

Status: implemented.

Purpose: lightweight dashboard polling endpoint. Reads cached MailOdi database rows only. Does not call Gmail API, run full sync, or rescore AI.

Response body:
- `ok`: boolean
- `lastUpdated`: ISO timestamp based on cached message rows
- `failedCards`: card labels that failed cached reads
- `usage`: plan/activity summary
- `priorityInbox`: cached Gmail priority rows
- `latestArrivals`: cached Gmail latest rows
- `commitments`: cached commitment summary
- `digest`: derived digest from cached priority rows

## Update Log - 2026-07-01 Command Center Shell V2

- No API contract changes.
- Dashboard still uses cached database reads and `/api/dashboard/updates` for lightweight polling.
- Latest Arrivals is now filtered/presented in the dashboard UI as today-only rows with local client-side More/detail behavior; it does not call Gmail API directly.

## Update Log - 2026-07-02 Durable Background Queue

- `/api/gmail/push` now returns `{ received, queued, jobId }` after writing a durable `gmail_sync` job.
- `/api/cron/gmail-sync` now enqueues connected inbox jobs before processing a small batch.
- Added `/api/jobs/run` as the protected worker endpoint for draining queued jobs.

## Update Log - 2026-07-02 Vercel Cron Scheduler

- Added `vercel.json` daily cron for `/api/cron/gmail-sync` using schedule `30 2 * * *`.
- The cron endpoint still requires `CRON_SECRET` in Vercel environment variables.

## Update Log - 2026-07-02 GitHub Actions 15-Minute Scheduler

- Added `.github/workflows/mailodi-cron.yml`, which calls `/api/cron/gmail-sync` every 15 minutes.
- The GitHub workflow requires a repository secret named `CRON_SECRET`.

## Update Log - 2026-07-02 Automatic Gmail Watch Renewal

- `/api/gmail/watch` now uses shared watch renewal logic.
- `/api/cron/gmail-sync` now enqueues `gmail_watch_renewal` jobs for missing or soon-expiring Gmail watches.
- Queue worker now supports both `gmail_sync` and `gmail_watch_renewal` job types.

## Update Log - 2026-07-02 Background Jobs Admin Monitor

- Added non-API admin route `/admin/jobs?key=ADMIN_SECRET`.
- Existing users and waitlist admin pages now link to the jobs monitor.


## Update Log - 2026-07-02 Background Job Alerts

- Added /api/cron/job-alerts, a protected DB-only health check for failed and stale-running jobs.
- Updated the 15-minute GitHub Actions scheduler to call the alert endpoint after the sync endpoint.
- Added optional JOB_ALERT_WEBHOOK_URL for JSON webhook alerts; GitHub Actions failure notifications work without it.
