import { decryptSecret, encryptSecret } from "./crypto";
import { upsertCommitmentsFromMessages } from "./commitments";
import { upsertGmailMessages, type GmailMessageInput } from "./gmail-messages";
import {
  markInboxSynced,
  updateInboxHistoryId,
  updateInboxAccessToken,
  type InboxConnection,
} from "./inboxes";
import { scoreEmailPriority } from "./priority";
import { assessSenderTrust } from "./sender-trust";
import { getUserEntitlements } from "./billing";
import { recordSyncUsage, type MailodiUser } from "./users";

type GmailListResponse = {
  messages?: Array<{ id: string; threadId: string }>;
  resultSizeEstimate?: number;
};

type GmailHistoryResponse = {
  history?: Array<{
    id?: string;
    messages?: GmailHistoryMessageRef[];
    messagesAdded?: Array<{
      message?: GmailHistoryMessageRef;
    }>;
    labelsAdded?: Array<{
      message?: GmailHistoryMessageRef;
      labelIds?: string[];
    }>;
  }>;
  historyId?: string;
  nextPageToken?: string;
};

type GmailHistoryMessageRef = { id?: string; threadId?: string; labelIds?: string[] };

type GmailMessageResponse = {
  id: string;
  threadId?: string;
  historyId?: string;
  labelIds?: string[];
  snippet?: string;
  internalDate?: string;
  payload?: {
    headers?: Array<{ name: string; value: string }>;
  };
};

type RefreshResponse = {
  access_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
};
type GmailAuthErrorLike = {
  message?: string;
  error?: string;
  error_description?: string;
};

export function isGmailReconnectRequiredError(error: unknown) {
  const errorLike = error as GmailAuthErrorLike;
  const message = [
    error instanceof Error ? error.message : null,
    errorLike?.error,
    errorLike?.error_description,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  return (
    message.includes("expired or revoked") ||
    message.includes("invalid_grant") ||
    message.includes("access_token_scope_insufficient") ||
    message.includes("insufficient scope") ||
    message.includes("insufficient authentication scopes") ||
    message.includes("refresh token is missing") ||
    message.includes("access token is missing") ||
    message.includes("reconnect gmail")
  );
}

function parseHeader(message: GmailMessageResponse, headerName: string) {
  return message.payload?.headers?.find(
    (header) => header.name.toLowerCase() === headerName.toLowerCase(),
  )?.value ?? null;
}

function parseFrom(value: string | null) {
  if (!value) {
    return { fromName: null, fromEmail: null };
  }

  const match = value.match(/^(.*)<([^>]+)>$/);

  if (!match) {
    return { fromName: null, fromEmail: value.trim() };
  }

  const fromName = match[1].trim().replace(/^"|"$/g, "") || null;
  const fromEmail = match[2].trim() || null;

  return { fromName, fromEmail };
}

function parseMessageDate(message: GmailMessageResponse) {
  const dateHeader = parseHeader(message, "Date");

  if (dateHeader) {
    const parsedDate = new Date(dateHeader);

    if (!Number.isNaN(parsedDate.getTime())) {
      return parsedDate;
    }
  }

  if (message.internalDate) {
    const parsedInternalDate = new Date(Number(message.internalDate));

    if (!Number.isNaN(parsedInternalDate.getTime())) {
      return parsedInternalDate;
    }
  }

  return null;
}

function decodeHtmlEntities(value: string | null) {
  if (!value) {
    return null;
  }

  return value
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

async function refreshAccessToken(refreshToken: string, connectionId: number) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    throw new Error("Google OAuth credentials are not configured.");
  }

  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
  });

  const data = (await response.json()) as RefreshResponse;

  if (!response.ok || data.error || !data.access_token) {
    throw new Error(data.error_description ?? data.error ?? "Google token refresh failed.");
  }

  const tokenExpiresAt = data.expires_in
    ? new Date(Date.now() + data.expires_in * 1000)
    : null;

  await updateInboxAccessToken({
    connectionId,
    accessTokenEncrypted: encryptSecret(data.access_token),
    tokenExpiresAt,
  });

  return data.access_token;
}

export async function getUsableAccessToken(connection: InboxConnection) {
  if (!connection.access_token_encrypted) {
    throw new Error("Gmail access token is missing. Reconnect Gmail.");
  }

  const expiresAt = connection.token_expires_at ? new Date(connection.token_expires_at) : null;
  const shouldRefresh = expiresAt ? expiresAt.getTime() < Date.now() + 60_000 : false;

  if (shouldRefresh) {
    if (!connection.refresh_token_encrypted) {
      throw new Error("Gmail refresh token is missing. Reconnect Gmail.");
    }

    return refreshAccessToken(decryptSecret(connection.refresh_token_encrypted), connection.id);
  }

  return decryptSecret(connection.access_token_encrypted);
}

async function fetchLatestGmailMessages(accessToken: string, maxResults: number) {
  const listUrl = new URL("https://gmail.googleapis.com/gmail/v1/users/me/messages");
  listUrl.searchParams.set("maxResults", String(maxResults));
  listUrl.searchParams.append("labelIds", "INBOX");

  const listResponse = await fetch(listUrl, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!listResponse.ok) {
    const errorText = await listResponse.text();
    throw new Error(`Could not list Gmail messages (${listResponse.status}): ${errorText}`);
  }

  const listData = (await listResponse.json()) as GmailListResponse;
  const messageRefs = listData.messages ?? [];

  const messages = await Promise.all(
    messageRefs.map(async (messageRef) => {
      const messageUrl = new URL(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${messageRef.id}`);
      messageUrl.searchParams.set("format", "metadata");
      messageUrl.searchParams.append("metadataHeaders", "Subject");
      messageUrl.searchParams.append("metadataHeaders", "From");
      messageUrl.searchParams.append("metadataHeaders", "Date");
      messageUrl.searchParams.append("metadataHeaders", "Reply-To");

      const messageResponse = await fetch(messageUrl, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      if (!messageResponse.ok) {
        console.error("Could not fetch Gmail message", messageRef.id, await messageResponse.text());
        return null;
      }

      return (await messageResponse.json()) as GmailMessageResponse;
    }),
  );

  return messages.filter((message): message is GmailMessageResponse => Boolean(message));
}

async function fetchCurrentGmailHistoryId(accessToken: string) {
  const profileResponse = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/profile", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!profileResponse.ok) {
    const errorText = await profileResponse.text();
    throw new Error(`Could not read Gmail profile (${profileResponse.status}): ${errorText}`);
  }

  const profileData = (await profileResponse.json()) as { historyId?: string };
  return profileData.historyId;
}

async function fetchGmailMessagesByRefs(
  accessToken: string,
  messageRefs: Array<{ id: string; threadId?: string | null }>,
) {
  const messages = await Promise.all(
    messageRefs.map(async (messageRef) => {
      const messageUrl = new URL(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${messageRef.id}`);
      messageUrl.searchParams.set("format", "metadata");
      messageUrl.searchParams.append("metadataHeaders", "Subject");
      messageUrl.searchParams.append("metadataHeaders", "From");
      messageUrl.searchParams.append("metadataHeaders", "Date");
      messageUrl.searchParams.append("metadataHeaders", "Reply-To");

      const messageResponse = await fetch(messageUrl, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      if (!messageResponse.ok) {
        console.error("Could not fetch Gmail message", messageRef.id, await messageResponse.text());
        return null;
      }

      return (await messageResponse.json()) as GmailMessageResponse;
    }),
  );

  return messages.filter((message): message is GmailMessageResponse => Boolean(message));
}

function addGmailHistoryMessageRef(
  refs: Map<string, { id: string; threadId?: string | null }>,
  message: GmailHistoryMessageRef | undefined,
  maxRefs: number,
) {
  if (!message?.id || refs.size >= maxRefs) {
    return;
  }

  refs.set(message.id, {
    id: message.id,
    threadId: message.threadId ?? null,
  });
}

export function collectGmailHistoryMessageRefs(historyData: GmailHistoryResponse, maxRefs: number) {
  const refs = new Map<string, { id: string; threadId?: string | null }>();

  for (const event of historyData.history ?? []) {
    for (const added of event.messagesAdded ?? []) {
      addGmailHistoryMessageRef(refs, added.message, maxRefs);
    }

    for (const message of event.messages ?? []) {
      addGmailHistoryMessageRef(refs, message, maxRefs);
    }

    for (const added of event.labelsAdded ?? []) {
      addGmailHistoryMessageRef(refs, added.message, maxRefs);
    }

    if (refs.size >= maxRefs) {
      break;
    }
  }

  return Array.from(refs.values());
}

async function fetchGmailHistoryMessages(accessToken: string, startHistoryId: string, maxResults: number) {
  const uniqueRefs = new Map<string, { id: string; threadId?: string | null }>();
  let nextPageToken: string | undefined;
  let latestHistoryId: string | undefined;

  do {
    const historyUrl = new URL("https://gmail.googleapis.com/gmail/v1/users/me/history");
    historyUrl.searchParams.set("startHistoryId", startHistoryId);
    historyUrl.searchParams.set("historyTypes", "messageAdded");
    historyUrl.searchParams.set("labelId", "INBOX");
    historyUrl.searchParams.set("maxResults", "100");

    if (nextPageToken) {
      historyUrl.searchParams.set("pageToken", nextPageToken);
    }

    const historyResponse = await fetch(historyUrl, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (!historyResponse.ok) {
      const errorText = await historyResponse.text();
      throw new Error(`Could not read Gmail history (${historyResponse.status}): ${errorText}`);
    }

    const historyData = (await historyResponse.json()) as GmailHistoryResponse;
    latestHistoryId = historyData.historyId ?? latestHistoryId;

    for (const messageRef of collectGmailHistoryMessageRefs(historyData, maxResults * 3)) {
      uniqueRefs.set(messageRef.id, messageRef);
    }

    nextPageToken = uniqueRefs.size >= maxResults ? undefined : historyData.nextPageToken;
  } while (nextPageToken);

  const candidateRefs = Array.from(uniqueRefs.values()).slice(0, maxResults * 3);
  const messages = await fetchGmailMessagesByRefs(accessToken, candidateRefs);
  const inboxMessages = messages.filter((message) => message.labelIds?.includes("INBOX")).slice(0, maxResults);

  return {
    messages: inboxMessages,
    historyId: latestHistoryId,
  };
}

export async function syncGmailConnection({
  user,
  connection,
}: {
  user: MailodiUser;
  connection: InboxConnection;
}) {
  const entitlements = await getUserEntitlements(user.id);

  if (entitlements.usageRemaining.emailsToday <= 0) {
    return {
      checkedCount: 0,
      savedCount: 0,
      newMessageCount: 0,
      limitReached: true,
    };
  }

  const accessToken = await getUsableAccessToken(connection);
  const syncStartedAt = new Date();
  const cursorDate = connection.last_sync_at ? new Date(connection.last_sync_at) : new Date(connection.created_at);
  const maxMessages = Math.min(20, entitlements.usageRemaining.emailsToday);
  let nextHistoryId: string | undefined;
  let gmailMessages: GmailMessageResponse[];

  if (connection.gmail_history_id) {
    try {
      const historyResult = await fetchGmailHistoryMessages(accessToken, connection.gmail_history_id, maxMessages);
      gmailMessages = historyResult.messages;
      nextHistoryId = historyResult.historyId;
    } catch (error) {
      console.warn("Gmail history sync failed; falling back to latest inbox window.", error);
      gmailMessages = await fetchLatestGmailMessages(accessToken, maxMessages);
      nextHistoryId = await fetchCurrentGmailHistoryId(accessToken);
    }
  } else {
    gmailMessages = await fetchLatestGmailMessages(accessToken, maxMessages);
    nextHistoryId = await fetchCurrentGmailHistoryId(accessToken);
  }
  const messageInputs: GmailMessageInput[] = gmailMessages.map((message) => {
    const subject = parseHeader(message, "Subject");
    const { fromName, fromEmail } = parseFrom(parseHeader(message, "From"));
    const { fromEmail: replyToEmail } = parseFrom(parseHeader(message, "Reply-To"));
    const snippet = decodeHtmlEntities(message.snippet ?? null);
    const labelIds = message.labelIds ?? [];
    const receivedAt = parseMessageDate(message);
    const internalDate = message.internalDate ? new Date(Number(message.internalDate)) : null;
    const priority = scoreEmailPriority({
      subject,
      fromEmail,
      fromName,
      snippet,
      labelIds,
      replyToEmail,
      currentUserEmail: user.email,
    });
    const senderTrust = assessSenderTrust({
      subject,
      fromEmail,
      fromName,
      replyToEmail,
      snippet,
      currentUserEmail: user.email,
    });

    return {
      userId: user.id,
      inboxConnectionId: connection.id,
      gmailMessageId: message.id,
      gmailThreadId: message.threadId ?? null,
      subject,
      fromEmail,
      fromName,
      snippet,
      labelIds,
      priority,
      senderTrust,
      internalDate,
      receivedAt,
    };
  });

  const savedMessages = await upsertGmailMessages(messageInputs);
  await upsertCommitmentsFromMessages(savedMessages);
  const newArrivalMessages = savedMessages.filter((message) => {
    if (!message.was_new) {
      return false;
    }

    const receivedAt = message.received_at ? new Date(message.received_at) : null;

    if (!receivedAt) {
      return true;
    }

    const graceWindowMs = 5 * 60 * 1000;
    return receivedAt.getTime() >= cursorDate.getTime() - graceWindowMs;
  });
  const newMessageCount = newArrivalMessages.length;
  const notificationCount = 0;

  await recordSyncUsage(user.id, newMessageCount);
  if (nextHistoryId) {
    await updateInboxHistoryId(connection.id, nextHistoryId);
  }
  await markInboxSynced(connection.id, syncStartedAt);

  return {
    checkedCount: gmailMessages.length,
    savedCount: savedMessages.length,
    newMessageCount,
    notificationCount,
    limitReached: false,
  };
}










