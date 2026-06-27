import { getSql } from "./db";
import { sendPushToUser } from "./push-notifications";
import type { SavedGmailMessage } from "./gmail-messages";

export type MailodiNotification = {
  id: number;
  user_id: number;
  gmail_message_id: number | null;
  type: "priority_email";
  severity: "urgent" | "high";
  title: string;
  body: string;
  action_label: string;
  read_at: string | null;
  created_at: string;
};

let notificationsTableReady: Promise<void> | null = null;

async function setupNotificationsTable() {
  const sql = getSql();

  await sql`
    CREATE TABLE IF NOT EXISTS notifications (
      id BIGSERIAL PRIMARY KEY,
      user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      gmail_message_id BIGINT REFERENCES gmail_messages(id) ON DELETE CASCADE,
      type TEXT NOT NULL,
      severity TEXT NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      action_label TEXT NOT NULL,
      read_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE(user_id, gmail_message_id, type)
    )
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS notifications_user_created_idx
    ON notifications (user_id, created_at DESC)
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS notifications_user_unread_idx
    ON notifications (user_id, read_at, created_at DESC)
  `;
}

export async function ensureNotificationsTable() {
  notificationsTableReady ??= setupNotificationsTable().catch((error) => {
    notificationsTableReady = null;
    throw error;
  });

  return notificationsTableReady;
}

function notificationBody(message: SavedGmailMessage) {
  const sender = message.from_name ?? message.from_email ?? "Unknown sender";
  const reason = message.priority_reason ?? "Mailodi marked this as important";
  return `${sender}: ${reason}.`;
}

export async function createPriorityNotifications({
  userId,
  messages,
}: {
  userId: number;
  messages: SavedGmailMessage[];
}) {
  await ensureNotificationsTable();
  const sql = getSql();
  let createdCount = 0;

  const importantMessages = messages.filter((message) => (message.priority_score ?? 0) >= 75);

  for (const message of importantMessages) {
    const score = message.priority_score ?? 0;
    const severity = score >= 90 ? "urgent" : "high";
    const title = message.subject ? `Important email: ${message.subject}` : "Important email arrived";
    const actionLabel = message.suggested_action ?? (severity === "urgent" ? "Review now" : "Open email");

    const inserted = (await sql`
      INSERT INTO notifications (
        user_id,
        gmail_message_id,
        type,
        severity,
        title,
        body,
        action_label
      )
      VALUES (
        ${userId},
        ${message.id},
        ${"priority_email"},
        ${severity},
        ${title},
        ${notificationBody(message)},
        ${actionLabel}
      )
      ON CONFLICT (user_id, gmail_message_id, type) DO NOTHING
      RETURNING id
    `) as Array<{ id: number }>;

    createdCount += inserted.length;
  }

  return createdCount;
}

export async function getRecentNotifications(userId: number, limit = 5) {
  await ensureNotificationsTable();
  const sql = getSql();

  return (await sql`
    SELECT id, user_id, gmail_message_id, type, severity, title, body, action_label, read_at, created_at
    FROM notifications
    WHERE user_id = ${userId}
    ORDER BY created_at DESC
    LIMIT ${limit}
  `) as MailodiNotification[];
}

export async function getUnreadNotificationCount(userId: number) {
  await ensureNotificationsTable();
  const sql = getSql();

  const [row] = (await sql`
    SELECT COUNT(*)::INTEGER AS count
    FROM notifications
    WHERE user_id = ${userId}
      AND read_at IS NULL
  `) as Array<{ count: number }>;

  return row?.count ?? 0;
}

