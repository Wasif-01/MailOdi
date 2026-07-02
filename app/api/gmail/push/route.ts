import { enqueueBackgroundJob, processQueuedJobs } from "@/lib/jobs";
import { after } from "next/server";

export const runtime = "nodejs";

type PubSubPushPayload = {
  message?: {
    data?: string;
    messageId?: string;
    publishTime?: string;
  };
  subscription?: string;
};

type GmailPushNotification = {
  emailAddress?: string;
  historyId?: string;
};

function decodePubSubData(data: string) {
  const decoded = Buffer.from(data, "base64").toString("utf8");
  return JSON.parse(decoded) as GmailPushNotification;
}

export async function POST(request: Request) {
  const expectedSecret = process.env.PUBSUB_PUSH_SECRET;
  const url = new URL(request.url);
  const providedSecret = request.headers.get("x-mailodi-push-secret") ?? url.searchParams.get("secret");

  if (!expectedSecret) {
    return Response.json({ error: "PUBSUB_PUSH_SECRET is not configured." }, { status: 503 });
  }

  if (providedSecret !== expectedSecret) {
    return Response.json({ error: "Unauthorized." }, { status: 401 });
  }

  let payload: PubSubPushPayload;

  try {
    payload = (await request.json()) as PubSubPushPayload;
  } catch {
    return Response.json({ error: "Invalid Pub/Sub payload." }, { status: 400 });
  }

  const data = payload.message?.data;

  if (!data) {
    return Response.json({ error: "Pub/Sub message data is missing." }, { status: 400 });
  }

  let notification: GmailPushNotification;

  try {
    notification = decodePubSubData(data);
  } catch {
    return Response.json({ error: "Could not decode Gmail push notification." }, { status: 400 });
  }

  if (!notification.emailAddress) {
    return Response.json({ error: "Gmail push notification is missing emailAddress." }, { status: 400 });
  }

  const job = await enqueueBackgroundJob({
    jobType: "gmail_sync",
    payload: {
      emailAddress: notification.emailAddress,
      historyId: notification.historyId,
      reason: "pubsub",
      pubSubMessageId: payload.message?.messageId,
    },
    dedupeKey: payload.message?.messageId
      ? `gmail-push:${payload.message.messageId}`
      : `gmail-push:${notification.emailAddress}:${notification.historyId ?? Date.now()}`,
  });

  after(async () => {
    try {
      await processQueuedJobs({ limit: 3, workerId: "gmail-push-after" });
    } catch (error) {
      console.error("Queued Gmail push processing failed", error);
    }
  });

  return Response.json({ received: true, queued: true, jobId: job.id });
}
