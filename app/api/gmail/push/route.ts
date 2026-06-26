import { syncGmailConnection } from "@/lib/gmail-sync";
import { findConnectedInboxConnectionByEmail, updateInboxHistoryId } from "@/lib/inboxes";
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

async function handleGmailPush(notification: GmailPushNotification) {
  if (!notification.emailAddress) {
    console.warn("Gmail push skipped: missing emailAddress.");
    return;
  }

  const connection = await findConnectedInboxConnectionByEmail(notification.emailAddress);

  if (!connection) {
    console.warn(`Gmail push skipped: no connected inbox for ${notification.emailAddress}.`);
    return;
  }

  const result = await syncGmailConnection({ user: connection.user, connection });

  if (notification.historyId) {
    await updateInboxHistoryId(connection.id, notification.historyId);
  }

  console.log("Gmail push processed", {
    emailAddress: notification.emailAddress,
    checkedCount: result.checkedCount,
    newMessageCount: result.newMessageCount,
    limitReached: result.limitReached,
  });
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

  after(async () => {
    try {
      await handleGmailPush(notification);
    } catch (error) {
      console.error("Gmail push processing failed", error);
    }
  });

  return Response.json({ received: true });
}
