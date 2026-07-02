import { processQueuedJobs } from "@/lib/jobs";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

function getRequestedLimit(request: Request) {
  const url = new URL(request.url);
  const requestedLimit = Number(url.searchParams.get("limit") ?? 10);

  if (!Number.isFinite(requestedLimit)) {
    return 10;
  }

  return Math.max(1, Math.min(25, Math.floor(requestedLimit)));
}

export async function GET(request: Request) {
  const jobRunSecret = process.env.JOB_RUN_SECRET ?? process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");

  if (!jobRunSecret || authHeader !== `Bearer ${jobRunSecret}`) {
    return new Response("Unauthorized", { status: 401 });
  }

  const results = await processQueuedJobs({
    limit: getRequestedLimit(request),
    workerId: "api-jobs-run",
  });

  return NextResponse.json({
    ok: true,
    processed: results.length,
    results,
  });
}
