import { getInboxConnectionHealth } from "@/lib/inboxes";
import { getBackgroundJobStats, listBackgroundJobs } from "@/lib/jobs";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

const DEFAULT_DUE_QUEUED_ALERT_THRESHOLD = 25;

function isAuthorized(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");

  return Boolean(cronSecret && authHeader === `Bearer ${cronSecret}`);
}

function isStaleRunningJob(job: { status: string; lockedAt: string | null }) {
  if (job.status !== "running" || !job.lockedAt) {
    return false;
  }

  const lockedAt = new Date(job.lockedAt).getTime();
  return Number.isFinite(lockedAt) && lockedAt < Date.now() - 10 * 60 * 1000;
}

function summarizeJob(job: {
  id: number;
  jobType: string;
  status: string;
  attempts: number;
  maxAttempts: number;
  lastError: string | null;
  lockedAt: string | null;
  createdAt: string;
}) {
  return {
    id: job.id,
    jobType: job.jobType,
    status: job.status,
    attempts: job.attempts,
    maxAttempts: job.maxAttempts,
    lastError: job.lastError,
    lockedAt: job.lockedAt,
    createdAt: job.createdAt,
  };
}

async function sendWebhookAlert(payload: unknown) {
  const webhookUrl = process.env.JOB_ALERT_WEBHOOK_URL;

  if (!webhookUrl) {
    return { sent: false, reason: "JOB_ALERT_WEBHOOK_URL is not configured" };
  }

  try {
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });

    return {
      sent: response.ok,
      status: response.status,
      statusText: response.statusText,
    };
  } catch (error) {
    return {
      sent: false,
      reason: error instanceof Error ? error.message : "Webhook alert failed",
    };
  }
}

export async function GET(request: Request) {
  if (!isAuthorized(request)) {
    return new Response("Unauthorized", { status: 401 });
  }

  const [stats, recentJobs, inboxHealth] = await Promise.all([
    getBackgroundJobStats(),
    listBackgroundJobs(50),
    getInboxConnectionHealth(),
  ]);

  const failedJobs = recentJobs.filter((job) => job.status === "failed").map(summarizeJob);
  const staleRunningJobs = recentJobs.filter(isStaleRunningJob).map(summarizeJob);
  const dueQueuedThreshold = Number(process.env.JOB_ALERT_DUE_QUEUED_THRESHOLD ?? DEFAULT_DUE_QUEUED_ALERT_THRESHOLD);
  const dueQueuedLimit = Number.isFinite(dueQueuedThreshold) ? dueQueuedThreshold : DEFAULT_DUE_QUEUED_ALERT_THRESHOLD;
  const unhealthy =
    stats.failed > 0 ||
    stats.staleRunning > 0 ||
    stats.dueQueued > dueQueuedLimit ||
    inboxHealth.needsReconnect > 0 ||
    inboxHealth.watchExpired > 0;

  const payload = {
    ok: !unhealthy,
    checkedAt: new Date().toISOString(),
    stats,
    thresholds: {
      dueQueued: dueQueuedLimit,
    },
    inboxHealth,
    failedJobs,
    staleRunningJobs,
    adminUrl: `${process.env.NEXT_PUBLIC_APP_URL ?? "https://mail-odi.vercel.app"}/admin/jobs`,
  };

  const webhook = unhealthy ? await sendWebhookAlert(payload) : { sent: false, reason: "healthy" };

  return NextResponse.json(
    {
      ...payload,
      webhook,
      message: unhealthy
        ? "Background jobs or Gmail connections need attention. Check /admin/jobs."
        : "Background jobs are healthy.",
    },
    // The endpoint succeeded even when jobs are unhealthy; alerts carry the health signal.
    { status: 200 },
  );
}
