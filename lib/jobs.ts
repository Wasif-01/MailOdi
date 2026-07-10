import { isGmailReconnectRequiredError, syncGmailConnection } from "./gmail-sync";
import { renewGmailWatchForConnection } from "./gmail-watch";
import {
  findConnectedInboxConnectionByEmail,
  getConnectedInboxConnectionById,
  markInboxNeedsReconnect,
  updateInboxHistoryId,
} from "./inboxes";
import { getSql } from "./db";

export type BackgroundJobType = "gmail_sync" | "gmail_watch_renewal";

export type GmailSyncJobPayload = {
  connectionId?: number;
  emailAddress?: string;
  historyId?: string;
  reason?: "pubsub" | "cron" | "manual";
  pubSubMessageId?: string;
};

export type GmailWatchRenewalJobPayload = {
  connectionId?: number;
  reason?: "cron" | "manual";
};

type BackgroundJobStatus = "queued" | "running" | "completed" | "failed";

type BackgroundJobRow = {
  id: string | number;
  job_type: BackgroundJobType;
  status: BackgroundJobStatus;
  dedupe_key: string | null;
  payload: unknown;
  attempts: number;
  max_attempts: number;
  run_after: string;
  locked_at: string | null;
  locked_by: string | null;
  last_error: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
};

export type BackgroundJob = {
  id: number;
  jobType: BackgroundJobType;
  status: BackgroundJobStatus;
  dedupeKey: string | null;
  payload: unknown;
  attempts: number;
  maxAttempts: number;
  runAfter: string;
  lockedAt: string | null;
  lockedBy: string | null;
  lastError: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ProcessedJobResult = {
  id: number;
  jobType: BackgroundJobType;
  status: "completed" | "retrying" | "failed";
  attempts: number;
  result?: unknown;
  error?: string;
};

export type BackgroundJobStats = {
  total: number;
  queued: number;
  dueQueued: number;
  running: number;
  completed: number;
  failed: number;
  retrying: number;
  staleRunning: number;
  oldestDueQueuedAt: string | null;
  oldestDueQueuedAgeMinutes: number | null;
  lastWorkerRunAt: string | null;
};
class NonRetryableJobError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "NonRetryableJobError";
  }
}

function isNonRetryableJobError(error: unknown) {
  return error instanceof NonRetryableJobError;
}

let backgroundJobsTableReady: Promise<void> | null = null;

function mapBackgroundJob(row: BackgroundJobRow): BackgroundJob {
  return {
    id: Number(row.id),
    jobType: row.job_type,
    status: row.status,
    dedupeKey: row.dedupe_key,
    payload: typeof row.payload === "string" ? JSON.parse(row.payload) : row.payload,
    attempts: row.attempts,
    maxAttempts: row.max_attempts,
    runAfter: row.run_after,
    lockedAt: row.locked_at,
    lockedBy: row.locked_by,
    lastError: row.last_error,
    completedAt: row.completed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function setupBackgroundJobsTable() {
  const sql = getSql();

  await sql`
    CREATE TABLE IF NOT EXISTS background_jobs (
      id BIGSERIAL PRIMARY KEY,
      job_type TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'queued',
      dedupe_key TEXT UNIQUE,
      payload JSONB NOT NULL DEFAULT '{}'::jsonb,
      attempts INTEGER NOT NULL DEFAULT 0,
      max_attempts INTEGER NOT NULL DEFAULT 5,
      run_after TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      locked_at TIMESTAMPTZ,
      locked_by TEXT,
      last_error TEXT,
      completed_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS background_jobs_ready_idx
    ON background_jobs (status, run_after, created_at)
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS background_jobs_type_status_idx
    ON background_jobs (job_type, status)
  `;
}

export async function ensureBackgroundJobsTable() {
  backgroundJobsTableReady ??= setupBackgroundJobsTable().catch((error) => {
    backgroundJobsTableReady = null;
    throw error;
  });

  return backgroundJobsTableReady;
}

export async function getBackgroundJobStats(): Promise<BackgroundJobStats> {
  await ensureBackgroundJobsTable();
  const sql = getSql();

  const [row] = (await sql`
    SELECT
      COUNT(*)::int AS total,
      COUNT(*) FILTER (WHERE status = 'queued')::int AS queued,
      COUNT(*) FILTER (WHERE status = 'queued' AND run_after <= NOW())::int AS due_queued,
      COUNT(*) FILTER (WHERE status = 'running')::int AS running,
      COUNT(*) FILTER (WHERE status = 'completed')::int AS completed,
      COUNT(*) FILTER (WHERE status = 'failed')::int AS failed,
      COUNT(*) FILTER (WHERE status = 'queued' AND last_error IS NOT NULL)::int AS retrying,
      COUNT(*) FILTER (
        WHERE status = 'running'
          AND locked_at IS NOT NULL
          AND locked_at < NOW() - INTERVAL '10 minutes'
      )::int AS stale_running,
      MIN(run_after) FILTER (WHERE status = 'queued' AND run_after <= NOW()) AS oldest_due_queued_at,
      FLOOR(EXTRACT(EPOCH FROM (NOW() - MIN(run_after) FILTER (WHERE status = 'queued' AND run_after <= NOW()))) / 60)::int AS oldest_due_queued_age_minutes,
      MAX(COALESCE(completed_at, locked_at)) FILTER (WHERE status IN ('completed', 'running')) AS last_worker_run_at
    FROM background_jobs
  `) as Array<{
    total: number;
    queued: number;
    due_queued: number;
    running: number;
    completed: number;
    failed: number;
    retrying: number;
    stale_running: number;
    oldest_due_queued_at: string | null;
    oldest_due_queued_age_minutes: number | null;
    last_worker_run_at: string | null;
  }>;

  return {
    total: row?.total ?? 0,
    queued: row?.queued ?? 0,
    dueQueued: row?.due_queued ?? 0,
    running: row?.running ?? 0,
    completed: row?.completed ?? 0,
    failed: row?.failed ?? 0,
    retrying: row?.retrying ?? 0,
    staleRunning: row?.stale_running ?? 0,
    oldestDueQueuedAt: row?.oldest_due_queued_at ?? null,
    oldestDueQueuedAgeMinutes: row?.oldest_due_queued_age_minutes ?? null,
    lastWorkerRunAt: row?.last_worker_run_at ?? null,
  };
}

export async function listBackgroundJobs(limit = 100) {
  await ensureBackgroundJobsTable();
  const sql = getSql();

  const rows = (await sql`
    SELECT *
    FROM background_jobs
    ORDER BY created_at DESC
    LIMIT ${limit}
  `) as BackgroundJobRow[];

  return rows.map(mapBackgroundJob);
}

export async function enqueueBackgroundJob({
  jobType,
  payload,
  dedupeKey = null,
  runAfter = new Date(),
  maxAttempts = 5,
}: {
  jobType: BackgroundJobType;
  payload: unknown;
  dedupeKey?: string | null;
  runAfter?: Date;
  maxAttempts?: number;
}) {
  await ensureBackgroundJobsTable();
  const sql = getSql();
  const payloadJson = JSON.stringify(payload ?? {});

  const [row] = (await sql`
    INSERT INTO background_jobs (job_type, payload, dedupe_key, run_after, max_attempts)
    VALUES (${jobType}, ${payloadJson}::jsonb, ${dedupeKey}, ${runAfter}, ${maxAttempts})
    ON CONFLICT (dedupe_key) DO UPDATE SET
      payload = EXCLUDED.payload,
      run_after = LEAST(background_jobs.run_after, EXCLUDED.run_after),
      max_attempts = GREATEST(background_jobs.max_attempts, EXCLUDED.max_attempts),
      updated_at = NOW()
    RETURNING *
  `) as BackgroundJobRow[];

  return mapBackgroundJob(row);
}

export async function claimReadyJobs({ limit = 10, workerId }: { limit?: number; workerId: string }) {
  await ensureBackgroundJobsTable();
  const sql = getSql();

  const rows = (await sql`
    UPDATE background_jobs
    SET status = 'running',
        locked_at = NOW(),
        locked_by = ${workerId},
        attempts = attempts + 1,
        updated_at = NOW()
    WHERE id IN (
      SELECT id
      FROM background_jobs
      WHERE status = 'queued'
        AND run_after <= NOW()
      ORDER BY created_at ASC
      LIMIT ${limit}
      FOR UPDATE SKIP LOCKED
    )
    RETURNING *
  `) as BackgroundJobRow[];

  return rows.map(mapBackgroundJob);
}

async function completeJob(jobId: number) {
  const sql = getSql();

  await sql`
    UPDATE background_jobs
    SET status = 'completed',
        completed_at = NOW(),
        locked_at = NULL,
        locked_by = NULL,
        last_error = NULL,
        updated_at = NOW()
    WHERE id = ${jobId}
  `;
}

async function failJob(job: BackgroundJob, errorMessage: string, shouldRetryOverride?: boolean) {
  const sql = getSql();
  const shouldRetry = shouldRetryOverride ?? job.attempts < job.maxAttempts;
  const delaySeconds = Math.min(900, Math.pow(2, Math.max(0, job.attempts - 1)) * 30);

  if (shouldRetry) {
    await sql`
      UPDATE background_jobs
      SET status = 'queued',
          run_after = NOW() + (${delaySeconds} * INTERVAL '1 second'),
          locked_at = NULL,
          locked_by = NULL,
          last_error = ${errorMessage},
          updated_at = NOW()
      WHERE id = ${job.id}
    `;
    return "retrying" as const;
  }

  await sql`
    UPDATE background_jobs
    SET status = 'failed',
        locked_at = NULL,
        locked_by = NULL,
        last_error = ${errorMessage},
        updated_at = NOW()
    WHERE id = ${job.id}
  `;

  return "failed" as const;
}

function getGmailSyncPayload(payload: unknown): GmailSyncJobPayload {
  if (!payload || typeof payload !== "object") {
    return {};
  }

  return payload as GmailSyncJobPayload;
}

function getGmailWatchRenewalPayload(payload: unknown): GmailWatchRenewalJobPayload {
  if (!payload || typeof payload !== "object") {
    return {};
  }

  return payload as GmailWatchRenewalJobPayload;
}

async function processGmailSyncJob(payload: GmailSyncJobPayload) {
  const connection = payload.connectionId
    ? await getConnectedInboxConnectionById(payload.connectionId)
    : payload.emailAddress
      ? await findConnectedInboxConnectionByEmail(payload.emailAddress)
      : null;

  if (!connection) {
    return {
      skipped: true,
      reason: "connected_inbox_not_found",
      emailAddress: payload.emailAddress ?? null,
      connectionId: payload.connectionId ?? null,
    };
  }

  let result;

  try {
    result = await syncGmailConnection({
      user: connection.user,
      connection,
    });
  } catch (error) {
    if (isGmailReconnectRequiredError(error)) {
      await markInboxNeedsReconnect(connection.id);
      throw new NonRetryableJobError("Gmail token expired or was revoked. Reconnect Gmail.");
    }

    throw error;
  }

  if (payload.historyId) {
    await updateInboxHistoryId(connection.id, payload.historyId);
  }

  return {
    connectionId: connection.id,
    userId: connection.user.id,
    emailAddress: connection.provider_account_email,
    checkedCount: result.checkedCount,
    savedCount: result.savedCount,
    newMessageCount: result.newMessageCount,
    limitReached: result.limitReached,
    reason: payload.reason ?? null,
  };
}

async function processGmailWatchRenewalJob(payload: GmailWatchRenewalJobPayload) {
  if (!payload.connectionId) {
    return {
      skipped: true,
      reason: "missing_connection_id",
    };
  }

  const connection = await getConnectedInboxConnectionById(payload.connectionId);

  if (!connection) {
    return {
      skipped: true,
      reason: "connected_inbox_not_found",
      connectionId: payload.connectionId,
    };
  }

  let result;

  try {
    result = await renewGmailWatchForConnection(connection);
  } catch (error) {
    if (isGmailReconnectRequiredError(error)) {
      await markInboxNeedsReconnect(connection.id);
      throw new NonRetryableJobError("Gmail token expired or was revoked. Reconnect Gmail.");
    }

    throw error;
  }

  return {
    ...result,
    userId: connection.user.id,
    emailAddress: connection.provider_account_email,
    reason: payload.reason ?? null,
  };
}

async function processBackgroundJob(job: BackgroundJob) {
  if (job.jobType === "gmail_sync") {
    return processGmailSyncJob(getGmailSyncPayload(job.payload));
  }

  if (job.jobType === "gmail_watch_renewal") {
    return processGmailWatchRenewalJob(getGmailWatchRenewalPayload(job.payload));
  }

  throw new Error(`Unsupported job type: ${job.jobType}`);
}

export async function processQueuedJobs({
  limit = 10,
  workerId = `mailodi-worker-${Date.now()}`,
}: {
  limit?: number;
  workerId?: string;
} = {}) {
  const jobs = await claimReadyJobs({ limit, workerId });
  const results: ProcessedJobResult[] = [];

  for (const job of jobs) {
    try {
      const result = await processBackgroundJob(job);
      await completeJob(job.id);
      results.push({
        id: job.id,
        jobType: job.jobType,
        status: "completed",
        attempts: job.attempts,
        result,
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Background job failed.";
      const status = await failJob(job, errorMessage, isNonRetryableJobError(error) ? false : undefined);
      results.push({
        id: job.id,
        jobType: job.jobType,
        status,
        attempts: job.attempts,
        error: errorMessage,
      });
    }
  }

  return results;
}
