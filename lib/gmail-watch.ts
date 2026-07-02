import { getUsableAccessToken } from "./gmail-sync";
import { updateInboxWatchState, type InboxConnection } from "./inboxes";

type GmailWatchResponse = {
  historyId?: string;
  expiration?: string;
  error?: {
    message?: string;
  };
};

export type GmailWatchRenewalResult = {
  connectionId: number;
  historyId: string;
  expiresAt: string | null;
};

export function shouldRenewGmailWatch(connection: InboxConnection, renewWithinHours = 24) {
  if (connection.status !== "connected") {
    return false;
  }

  if (!connection.gmail_watch_expires_at) {
    return true;
  }

  const expiresAt = new Date(connection.gmail_watch_expires_at).getTime();

  if (!Number.isFinite(expiresAt)) {
    return true;
  }

  return expiresAt <= Date.now() + renewWithinHours * 60 * 60 * 1000;
}

export async function renewGmailWatchForConnection(connection: InboxConnection): Promise<GmailWatchRenewalResult> {
  const topicName = process.env.GOOGLE_PUBSUB_TOPIC;

  if (!topicName) {
    throw new Error("GOOGLE_PUBSUB_TOPIC is not configured.");
  }

  const accessToken = await getUsableAccessToken(connection);
  const response = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/watch", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      topicName,
      labelIds: ["INBOX"],
      labelFilterBehavior: "INCLUDE",
    }),
  });

  const data = (await response.json()) as GmailWatchResponse;

  if (!response.ok || !data.historyId) {
    throw new Error(data.error?.message ?? "Could not start Gmail watch.");
  }

  const expiresAt = data.expiration ? new Date(Number(data.expiration)) : null;

  await updateInboxWatchState({
    connectionId: connection.id,
    historyId: data.historyId,
    expiresAt,
  });

  return {
    connectionId: connection.id,
    historyId: data.historyId,
    expiresAt: expiresAt?.toISOString() ?? null,
  };
}
