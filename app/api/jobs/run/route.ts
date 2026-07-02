import { getBoundedIntegerParam } from "@/lib/api-helpers";
import { processQueuedJobs } from "@/lib/jobs";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

function getRequestedLimit(request: Request) {
  const url = new URL(request.url);

  return getBoundedIntegerParam({
    value: url.searchParams.get("limit"),
    defaultValue: 10,
    min: 1,
    max: 25,
  });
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
