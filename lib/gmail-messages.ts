import { getSql } from "./db";
import { scoreEmailPriority, type PriorityResult } from "./priority";
import { assessSenderTrust, type SenderTrustResult } from "./sender-trust";
import type { MailodiUser } from "./users";

export type GmailMessage = {
  id: number;
  user_id: number;
  inbox_connection_id: number;
  gmail_message_id: string;
  gmail_thread_id: string | null;
  subject: string | null;
  from_email: string | null;
  from_name: string | null;
  snippet: string | null;
  label_ids: string[] | null;
  priority_score: number | null;
  priority_label: "urgent" | "follow_up" | "watch" | "low" | null;
  priority_reason: string | null;
  suggested_action: string | null;
  sender_trust_score: number | null;
  sender_trust_label: "trusted" | "verify" | "risky" | null;
  sender_trust_reason: string | null;
  feedback_type: string | null;
  feedback_at: string | null;
  viewed_at: string | null;
  reviewed_at: string | null;
  resolved_at: string | null;
  gmail_internal_date: string | null;
  synced_at: string;
  internal_date: string | null;
  received_at: string | null;
  created_at: string;
  updated_at: string;
};

export type SavedGmailMessage = GmailMessage & {
  was_new: boolean;
};

export type GmailMessageInput = {
  userId: number;
  inboxConnectionId: number;
  gmailMessageId: string;
  gmailThreadId: string | null;
  subject: string | null;
  fromEmail: string | null;
  fromName: string | null;
  snippet: string | null;
  labelIds: string[];
  internalDate: Date | null;
  receivedAt: Date | null;
  priority: PriorityResult;
  senderTrust: SenderTrustResult;
};

export type GmailMessageVisibility = "active" | "resolved" | "all";
export type GmailMessageStateAction = "reviewed" | "resolved" | "active";


let gmailMessagesTableReady: Promise<void> | null = null;

async function setupGmailMessagesTable() {
  const sql = getSql();

  await sql`
    CREATE TABLE IF NOT EXISTS gmail_messages (
      id BIGSERIAL PRIMARY KEY,
      user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      inbox_connection_id BIGINT NOT NULL REFERENCES inbox_connections(id) ON DELETE CASCADE,
      gmail_message_id TEXT NOT NULL,
      gmail_thread_id TEXT,
      subject TEXT,
      from_email TEXT,
      from_name TEXT,
      snippet TEXT,
      label_ids TEXT[],
      priority_score INTEGER,
      priority_label TEXT,
      priority_reason TEXT,
      suggested_action TEXT,
      sender_trust_score INTEGER,
      sender_trust_label TEXT,
      sender_trust_reason TEXT,
      feedback_type TEXT,
      feedback_at TIMESTAMPTZ,
      viewed_at TIMESTAMPTZ,
      reviewed_at TIMESTAMPTZ,
      resolved_at TIMESTAMPTZ,
      gmail_internal_date TIMESTAMPTZ,
      synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      internal_date TIMESTAMPTZ,
      received_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE(inbox_connection_id, gmail_message_id)
    )
  `;

  await sql`ALTER TABLE gmail_messages ADD COLUMN IF NOT EXISTS priority_score INTEGER`;
  await sql`ALTER TABLE gmail_messages ADD COLUMN IF NOT EXISTS priority_label TEXT`;
  await sql`ALTER TABLE gmail_messages ADD COLUMN IF NOT EXISTS priority_reason TEXT`;
  await sql`ALTER TABLE gmail_messages ADD COLUMN IF NOT EXISTS suggested_action TEXT`;
  await sql`ALTER TABLE gmail_messages ADD COLUMN IF NOT EXISTS sender_trust_score INTEGER`;
  await sql`ALTER TABLE gmail_messages ADD COLUMN IF NOT EXISTS sender_trust_label TEXT`;
  await sql`ALTER TABLE gmail_messages ADD COLUMN IF NOT EXISTS sender_trust_reason TEXT`;
  await sql`ALTER TABLE gmail_messages ADD COLUMN IF NOT EXISTS feedback_type TEXT`;
  await sql`ALTER TABLE gmail_messages ADD COLUMN IF NOT EXISTS feedback_at TIMESTAMPTZ`;
  await sql`ALTER TABLE gmail_messages ADD COLUMN IF NOT EXISTS viewed_at TIMESTAMPTZ`;
  await sql`ALTER TABLE gmail_messages ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ`;
  await sql`ALTER TABLE gmail_messages ADD COLUMN IF NOT EXISTS resolved_at TIMESTAMPTZ`;
  await sql`ALTER TABLE gmail_messages ADD COLUMN IF NOT EXISTS gmail_internal_date TIMESTAMPTZ`;
  await sql`ALTER TABLE gmail_messages ADD COLUMN IF NOT EXISTS synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`;
  await sql`UPDATE gmail_messages SET gmail_internal_date = COALESCE(internal_date, received_at) WHERE gmail_internal_date IS NULL`;

  await sql`
    CREATE INDEX IF NOT EXISTS gmail_messages_user_internal_date_idx
    ON gmail_messages (user_id, gmail_internal_date DESC)
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS gmail_messages_user_received_idx
    ON gmail_messages (user_id, received_at DESC)
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS gmail_messages_user_priority_idx
    ON gmail_messages (user_id, priority_score DESC)
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS gmail_messages_user_resolved_idx
    ON gmail_messages (user_id, resolved_at)
  `;
}

export async function ensureGmailMessagesTable() {
  gmailMessagesTableReady ??= setupGmailMessagesTable().catch((error) => {
    gmailMessagesTableReady = null;
    throw error;
  });

  return gmailMessagesTableReady;
}

export async function upsertGmailMessages(messages: GmailMessageInput[]) {
  await ensureGmailMessagesTable();

  if (messages.length === 0) {
    return [];
  }

  const sql = getSql();
  const savedMessages: SavedGmailMessage[] = [];

  for (const message of messages) {
    const existingRows = (await sql`
      SELECT id
      FROM gmail_messages
      WHERE inbox_connection_id = ${message.inboxConnectionId}
        AND gmail_message_id = ${message.gmailMessageId}
      LIMIT 1
    `) as Array<{ id: number }>;
    const wasNew = existingRows.length === 0;
    const [savedMessage] = (await sql`
      INSERT INTO gmail_messages (
        user_id,
        inbox_connection_id,
        gmail_message_id,
        gmail_thread_id,
        subject,
        from_email,
        from_name,
        snippet,
        label_ids,
        priority_score,
        priority_label,
        priority_reason,
        suggested_action,
        sender_trust_score,
        sender_trust_label,
        sender_trust_reason,
        gmail_internal_date,
        internal_date,
        received_at
      )
      VALUES (
        ${message.userId},
        ${message.inboxConnectionId},
        ${message.gmailMessageId},
        ${message.gmailThreadId},
        ${message.subject},
        ${message.fromEmail},
        ${message.fromName},
        ${message.snippet},
        ${message.labelIds},
        ${message.priority.priorityScore},
        ${message.priority.priorityLabel},
        ${message.priority.priorityReason},
        ${message.priority.suggestedAction},
        ${message.senderTrust.senderTrustScore},
        ${message.senderTrust.senderTrustLabel},
        ${message.senderTrust.senderTrustReason},
        ${message.internalDate},
        ${message.internalDate},
        ${message.receivedAt}
      )
      ON CONFLICT (inbox_connection_id, gmail_message_id) DO UPDATE SET
        gmail_thread_id = EXCLUDED.gmail_thread_id,
        subject = EXCLUDED.subject,
        from_email = EXCLUDED.from_email,
        from_name = EXCLUDED.from_name,
        snippet = EXCLUDED.snippet,
        label_ids = EXCLUDED.label_ids,
        priority_score = EXCLUDED.priority_score,
        priority_label = EXCLUDED.priority_label,
        priority_reason = EXCLUDED.priority_reason,
        suggested_action = EXCLUDED.suggested_action,
        sender_trust_score = EXCLUDED.sender_trust_score,
        sender_trust_label = EXCLUDED.sender_trust_label,
        sender_trust_reason = EXCLUDED.sender_trust_reason,
        gmail_internal_date = COALESCE(gmail_messages.gmail_internal_date, EXCLUDED.gmail_internal_date),
        updated_at = NOW()
      RETURNING id, user_id, inbox_connection_id, gmail_message_id, gmail_thread_id, subject, from_email, from_name, snippet, label_ids, priority_score, priority_label, priority_reason, suggested_action, sender_trust_score, sender_trust_label, sender_trust_reason, feedback_type, feedback_at, viewed_at, reviewed_at, resolved_at, gmail_internal_date, synced_at, internal_date, received_at, created_at, updated_at
    `) as GmailMessage[];

    savedMessages.push({ ...savedMessage, was_new: wasNew });
  }

  return savedMessages;
}

export async function getRecentGmailMessages(userId: number, limit = 10, visibility: GmailMessageVisibility = "active") {
  await ensureGmailMessagesTable();
  const sql = getSql();

  if (visibility === "resolved") {
    return (await sql`
      SELECT id, user_id, inbox_connection_id, gmail_message_id, gmail_thread_id, subject, from_email, from_name, snippet, label_ids, priority_score, priority_label, priority_reason, suggested_action, sender_trust_score, sender_trust_label, sender_trust_reason, feedback_type, feedback_at, viewed_at, reviewed_at, resolved_at, gmail_internal_date, synced_at, internal_date, received_at, created_at, updated_at
      FROM gmail_messages
      WHERE user_id = ${userId}
        AND resolved_at IS NOT NULL
      ORDER BY resolved_at DESC, COALESCE(priority_score, 0) DESC, COALESCE(gmail_internal_date, internal_date, received_at, synced_at, created_at) DESC
      LIMIT ${limit}
    `) as GmailMessage[];
  }

  if (visibility === "all") {
    return (await sql`
      SELECT id, user_id, inbox_connection_id, gmail_message_id, gmail_thread_id, subject, from_email, from_name, snippet, label_ids, priority_score, priority_label, priority_reason, suggested_action, sender_trust_score, sender_trust_label, sender_trust_reason, feedback_type, feedback_at, viewed_at, reviewed_at, resolved_at, gmail_internal_date, synced_at, internal_date, received_at, created_at, updated_at
      FROM gmail_messages
      WHERE user_id = ${userId}
      ORDER BY COALESCE(priority_score, 0) DESC, COALESCE(gmail_internal_date, internal_date, received_at, synced_at, created_at) DESC
      LIMIT ${limit}
    `) as GmailMessage[];
  }

  return (await sql`
      SELECT id, user_id, inbox_connection_id, gmail_message_id, gmail_thread_id, subject, from_email, from_name, snippet, label_ids, priority_score, priority_label, priority_reason, suggested_action, sender_trust_score, sender_trust_label, sender_trust_reason, feedback_type, feedback_at, viewed_at, reviewed_at, resolved_at, gmail_internal_date, synced_at, internal_date, received_at, created_at, updated_at
    FROM gmail_messages
    WHERE user_id = ${userId}
      AND resolved_at IS NULL
      ORDER BY COALESCE(priority_score, 0) DESC, COALESCE(gmail_internal_date, internal_date, received_at, synced_at, created_at) DESC
    LIMIT ${limit}
  `) as GmailMessage[];
}

export async function getLatestGmailMessages(userId: number, limit = 5, visibility: GmailMessageVisibility = "active") {
  await ensureGmailMessagesTable();
  const sql = getSql();

  if (visibility === "resolved") {
    return (await sql`
      SELECT id, user_id, inbox_connection_id, gmail_message_id, gmail_thread_id, subject, from_email, from_name, snippet, label_ids, priority_score, priority_label, priority_reason, suggested_action, sender_trust_score, sender_trust_label, sender_trust_reason, feedback_type, feedback_at, viewed_at, reviewed_at, resolved_at, gmail_internal_date, synced_at, internal_date, received_at, created_at, updated_at
      FROM gmail_messages
      WHERE user_id = ${userId}
        AND resolved_at IS NOT NULL
      ORDER BY resolved_at DESC, COALESCE(gmail_internal_date, internal_date, received_at, synced_at, created_at) DESC, id DESC
      LIMIT ${limit}
    `) as GmailMessage[];
  }

  if (visibility === "all") {
    return (await sql`
      SELECT id, user_id, inbox_connection_id, gmail_message_id, gmail_thread_id, subject, from_email, from_name, snippet, label_ids, priority_score, priority_label, priority_reason, suggested_action, sender_trust_score, sender_trust_label, sender_trust_reason, feedback_type, feedback_at, viewed_at, reviewed_at, resolved_at, gmail_internal_date, synced_at, internal_date, received_at, created_at, updated_at
      FROM gmail_messages
      WHERE user_id = ${userId}
      ORDER BY COALESCE(gmail_internal_date, internal_date, received_at, synced_at, created_at) DESC, id DESC
      LIMIT ${limit}
    `) as GmailMessage[];
  }

  return (await sql`
      SELECT id, user_id, inbox_connection_id, gmail_message_id, gmail_thread_id, subject, from_email, from_name, snippet, label_ids, priority_score, priority_label, priority_reason, suggested_action, sender_trust_score, sender_trust_label, sender_trust_reason, feedback_type, feedback_at, viewed_at, reviewed_at, resolved_at, gmail_internal_date, synced_at, internal_date, received_at, created_at, updated_at
    FROM gmail_messages
    WHERE user_id = ${userId}
      AND resolved_at IS NULL
      ORDER BY COALESCE(gmail_internal_date, internal_date, received_at, synced_at, created_at) DESC, id DESC
    LIMIT ${limit}
  `) as GmailMessage[];
}

export async function countResolvedGmailMessages(userId: number) {
  await ensureGmailMessagesTable();
  const sql = getSql();

  const [row] = (await sql`
    SELECT COUNT(*)::INTEGER AS count
    FROM gmail_messages
    WHERE user_id = ${userId}
      AND resolved_at IS NOT NULL
  `) as Array<{ count: number }>;

  return row?.count ?? 0;
}

export async function markGmailMessageViewed(userId: number, messageId: number) {
  await ensureGmailMessagesTable();
  const sql = getSql();

  const [message] = (await sql`
    UPDATE gmail_messages
    SET viewed_at = COALESCE(viewed_at, NOW())
    WHERE id = ${messageId}
      AND user_id = ${userId}
    RETURNING id, viewed_at, reviewed_at, resolved_at, label_ids
  `) as Array<Pick<GmailMessage, "id" | "viewed_at" | "reviewed_at" | "resolved_at" | "label_ids">>;

  return message ?? null;
}

export async function updateGmailMessageState(userId: number, messageId: number, action: GmailMessageStateAction) {
  await ensureGmailMessagesTable();
  const sql = getSql();

  if (action === "resolved") {
    const [message] = (await sql`
      UPDATE gmail_messages
      SET reviewed_at = COALESCE(reviewed_at, NOW()),
          resolved_at = NOW(),
          updated_at = NOW()
      WHERE id = ${messageId}
        AND user_id = ${userId}
      RETURNING id, user_id, inbox_connection_id, gmail_message_id, gmail_thread_id, subject, from_email, from_name, snippet, label_ids, priority_score, priority_label, priority_reason, suggested_action, sender_trust_score, sender_trust_label, sender_trust_reason, feedback_type, feedback_at, viewed_at, reviewed_at, resolved_at, gmail_internal_date, synced_at, internal_date, received_at, created_at, updated_at
    `) as GmailMessage[];

    return message ?? null;
  }

  if (action === "active") {
    const [message] = (await sql`
      UPDATE gmail_messages
      SET reviewed_at = NULL,
          resolved_at = NULL,
          updated_at = NOW()
      WHERE id = ${messageId}
        AND user_id = ${userId}
      RETURNING id, user_id, inbox_connection_id, gmail_message_id, gmail_thread_id, subject, from_email, from_name, snippet, label_ids, priority_score, priority_label, priority_reason, suggested_action, sender_trust_score, sender_trust_label, sender_trust_reason, feedback_type, feedback_at, viewed_at, reviewed_at, resolved_at, gmail_internal_date, synced_at, internal_date, received_at, created_at, updated_at
    `) as GmailMessage[];

    return message ?? null;
  }

  const [message] = (await sql`
    UPDATE gmail_messages
    SET reviewed_at = NOW(),
        updated_at = NOW()
    WHERE id = ${messageId}
      AND user_id = ${userId}
    RETURNING id, user_id, inbox_connection_id, gmail_message_id, gmail_thread_id, subject, from_email, from_name, snippet, label_ids, priority_score, priority_label, priority_reason, suggested_action, sender_trust_score, sender_trust_label, sender_trust_reason, feedback_type, feedback_at, viewed_at, reviewed_at, resolved_at, gmail_internal_date, synced_at, internal_date, received_at, created_at, updated_at
  `) as GmailMessage[];

  return message ?? null;
}

export async function rescoreStoredGmailMessages(user: MailodiUser, limit = 50) {
  await ensureGmailMessagesTable();
  const sql = getSql();

  const messages = (await sql`
      SELECT id, user_id, inbox_connection_id, gmail_message_id, gmail_thread_id, subject, from_email, from_name, snippet, label_ids, priority_score, priority_label, priority_reason, suggested_action, sender_trust_score, sender_trust_label, sender_trust_reason, feedback_type, feedback_at, viewed_at, reviewed_at, resolved_at, gmail_internal_date, synced_at, internal_date, received_at, created_at, updated_at
    FROM gmail_messages
    WHERE user_id = ${user.id}
      ORDER BY COALESCE(gmail_internal_date, internal_date, received_at, synced_at, created_at) DESC, id DESC
    LIMIT ${limit}
  `) as GmailMessage[];

  for (const message of messages) {
    const priority = scoreEmailPriority({
      subject: message.subject,
      fromEmail: message.from_email,
      fromName: message.from_name,
      snippet: message.snippet,
      labelIds: message.label_ids ?? [],
      currentUserEmail: user.email,
    });
    const senderTrust = assessSenderTrust({
      subject: message.subject,
      fromEmail: message.from_email,
      fromName: message.from_name,
      snippet: message.snippet,
      currentUserEmail: user.email,
    });

    await sql`
      UPDATE gmail_messages
      SET priority_score = ${priority.priorityScore},
          priority_label = ${priority.priorityLabel},
          priority_reason = ${priority.priorityReason},
          suggested_action = ${priority.suggestedAction},
          sender_trust_score = ${senderTrust.senderTrustScore},
          sender_trust_label = ${senderTrust.senderTrustLabel},
          sender_trust_reason = ${senderTrust.senderTrustReason},
          updated_at = NOW()
      WHERE id = ${message.id}
        AND user_id = ${user.id}
    `;
  }

  return messages.length;
}

async function queryRecentGmailMessages(userId: number, limit = 10, visibility: GmailMessageVisibility = "active") {
  const sql = getSql();

  if (visibility === "resolved") {
    return (await sql`
      SELECT id, user_id, inbox_connection_id, gmail_message_id, gmail_thread_id, subject, from_email, from_name, snippet, label_ids, priority_score, priority_label, priority_reason, suggested_action, sender_trust_score, sender_trust_label, sender_trust_reason, feedback_type, feedback_at, viewed_at, reviewed_at, resolved_at, gmail_internal_date, synced_at, internal_date, received_at, created_at, updated_at
      FROM gmail_messages
      WHERE user_id = ${userId}
        AND resolved_at IS NOT NULL
      ORDER BY resolved_at DESC, COALESCE(priority_score, 0) DESC, COALESCE(gmail_internal_date, internal_date, received_at, synced_at, created_at) DESC
      LIMIT ${limit}
    `) as GmailMessage[];
  }

  if (visibility === "all") {
    return (await sql`
      SELECT id, user_id, inbox_connection_id, gmail_message_id, gmail_thread_id, subject, from_email, from_name, snippet, label_ids, priority_score, priority_label, priority_reason, suggested_action, sender_trust_score, sender_trust_label, sender_trust_reason, feedback_type, feedback_at, viewed_at, reviewed_at, resolved_at, gmail_internal_date, synced_at, internal_date, received_at, created_at, updated_at
      FROM gmail_messages
      WHERE user_id = ${userId}
      ORDER BY COALESCE(priority_score, 0) DESC, COALESCE(gmail_internal_date, internal_date, received_at, synced_at, created_at) DESC
      LIMIT ${limit}
    `) as GmailMessage[];
  }

  return (await sql`
      SELECT id, user_id, inbox_connection_id, gmail_message_id, gmail_thread_id, subject, from_email, from_name, snippet, label_ids, priority_score, priority_label, priority_reason, suggested_action, sender_trust_score, sender_trust_label, sender_trust_reason, feedback_type, feedback_at, viewed_at, reviewed_at, resolved_at, gmail_internal_date, synced_at, internal_date, received_at, created_at, updated_at
    FROM gmail_messages
    WHERE user_id = ${userId}
      AND resolved_at IS NULL
      ORDER BY COALESCE(priority_score, 0) DESC, COALESCE(gmail_internal_date, internal_date, received_at, synced_at, created_at) DESC
    LIMIT ${limit}
  `) as GmailMessage[];
}

async function queryLatestGmailMessages(userId: number, limit = 5, visibility: GmailMessageVisibility = "active") {
  const sql = getSql();

  if (visibility === "resolved") {
    return (await sql`
      SELECT id, user_id, inbox_connection_id, gmail_message_id, gmail_thread_id, subject, from_email, from_name, snippet, label_ids, priority_score, priority_label, priority_reason, suggested_action, sender_trust_score, sender_trust_label, sender_trust_reason, feedback_type, feedback_at, viewed_at, reviewed_at, resolved_at, gmail_internal_date, synced_at, internal_date, received_at, created_at, updated_at
      FROM gmail_messages
      WHERE user_id = ${userId}
        AND resolved_at IS NOT NULL
      ORDER BY resolved_at DESC, COALESCE(gmail_internal_date, internal_date, received_at, synced_at, created_at) DESC, id DESC
      LIMIT ${limit}
    `) as GmailMessage[];
  }

  if (visibility === "all") {
    return (await sql`
      SELECT id, user_id, inbox_connection_id, gmail_message_id, gmail_thread_id, subject, from_email, from_name, snippet, label_ids, priority_score, priority_label, priority_reason, suggested_action, sender_trust_score, sender_trust_label, sender_trust_reason, feedback_type, feedback_at, viewed_at, reviewed_at, resolved_at, gmail_internal_date, synced_at, internal_date, received_at, created_at, updated_at
      FROM gmail_messages
      WHERE user_id = ${userId}
      ORDER BY COALESCE(gmail_internal_date, internal_date, received_at, synced_at, created_at) DESC, id DESC
      LIMIT ${limit}
    `) as GmailMessage[];
  }

  return (await sql`
      SELECT id, user_id, inbox_connection_id, gmail_message_id, gmail_thread_id, subject, from_email, from_name, snippet, label_ids, priority_score, priority_label, priority_reason, suggested_action, sender_trust_score, sender_trust_label, sender_trust_reason, feedback_type, feedback_at, viewed_at, reviewed_at, resolved_at, gmail_internal_date, synced_at, internal_date, received_at, created_at, updated_at
    FROM gmail_messages
    WHERE user_id = ${userId}
      AND resolved_at IS NULL
      ORDER BY COALESCE(gmail_internal_date, internal_date, received_at, synced_at, created_at) DESC, id DESC
    LIMIT ${limit}
  `) as GmailMessage[];
}

async function queryResolvedGmailMessageCount(userId: number) {
  const sql = getSql();
  const [row] = (await sql`
    SELECT COUNT(*)::INTEGER AS count
    FROM gmail_messages
    WHERE user_id = ${userId}
      AND resolved_at IS NOT NULL
  `) as Array<{ count: number }>;

  return row?.count ?? 0;
}

export async function getCachedRecentGmailMessages(userId: number, limit = 10, visibility: GmailMessageVisibility = "active") {
  return queryRecentGmailMessages(userId, limit, visibility);
}

export async function getCachedLatestGmailMessages(userId: number, limit = 5, visibility: GmailMessageVisibility = "active") {
  return queryLatestGmailMessages(userId, limit, visibility);
}

export async function countCachedResolvedGmailMessages(userId: number) {
  return queryResolvedGmailMessageCount(userId);
}
