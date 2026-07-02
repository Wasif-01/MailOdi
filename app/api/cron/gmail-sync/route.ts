import { enqueueBackgroundJob, processQueuedJobs } from "@/lib/jobs";
import { listConnectedInboxConnections } from "@/lib/inboxes";
import { NextResponse } from "next/server";

function getTenMinuteBucket() {
  return Math.floor(Date.now() / (10 * 60 * 1000)).toString();
}

export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return new Response("Unauthorized", { status: 401 });
  }

  const connections = await listConnectedInboxConnections(25);
  const bucket = getTenMinuteBucket();
  const enqueuedJobs = [];

  for (const connection of connections) {
    const job = await enqueueBackgroundJob({
      jobType: "gmail_sync",
      payload: {
        connectionId: connection.id,
        reason: "cron",
      },
      dedupeKey: `gmail-sync-cron:${connection.id}:${bucket}`,
    });

    enqueuedJobs.push(job);
  }

  const results = await processQueuedJobs({
    limit: Math.min(10, Math.max(1, connections.length)),
    workerId: "cron-gmail-sync",
  });

  const newMessages = results.reduce((total, job) => {
    if (!job.result || typeof job.result !== "object" || !("newMessageCount" in job.result)) {
      return total;
    }

    const count = Number(job.result.newMessageCount);
    return Number.isFinite(count) ? total + count : total;
  }, 0);

  return NextResponse.json({
    ok: true,
    enqueued: enqueuedJobs.length,
    processed: results.length,
    newMessages,
    results,
  });
}
