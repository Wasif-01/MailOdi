import { getSql } from "./db";
import { ensureGmailMessagesTable } from "./gmail-messages";

export type MessageFeedbackType = "correct" | "too_high" | "too_low" | "not_important" | "risky_sender";

let messageFeedbackTableReady: Promise<void> | null = null;

async function setupMessageFeedbackTable() {
  await ensureGmailMessagesTable();
  const sql = getSql();

  await sql`
    CREATE TABLE IF NOT EXISTS gmail_message_feedback (
      id BIGSERIAL PRIMARY KEY,
      user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      gmail_message_id BIGINT NOT NULL REFERENCES gmail_messages(id) ON DELETE CASCADE,
      feedback_type TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE(user_id, gmail_message_id, feedback_type)
    )
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS gmail_message_feedback_user_idx
    ON gmail_message_feedback (user_id, created_at DESC)
  `;
}

export async function ensureMessageFeedbackTable() {
  messageFeedbackTableReady ??= setupMessageFeedbackTable().catch((error) => {
    messageFeedbackTableReady = null;
    throw error;
  });

  return messageFeedbackTableReady;
}

export async function recordMessageFeedback({
  userId,
  messageId,
  feedbackType,
}: {
  userId: number;
  messageId: number;
  feedbackType: MessageFeedbackType;
}) {
  await ensureMessageFeedbackTable();
  const sql = getSql();

  const [feedback] = (await sql`
    INSERT INTO gmail_message_feedback (user_id, gmail_message_id, feedback_type)
    SELECT ${userId}, id, ${feedbackType}
    FROM gmail_messages
    WHERE id = ${messageId}
      AND user_id = ${userId}
    ON CONFLICT (user_id, gmail_message_id, feedback_type) DO UPDATE SET
      updated_at = NOW()
    RETURNING id, user_id, gmail_message_id, feedback_type, created_at, updated_at
  `) as Array<{
    id: number;
    user_id: number;
    gmail_message_id: number;
    feedback_type: MessageFeedbackType;
    created_at: string;
    updated_at: string;
  }>;
  if (feedback) {
    await sql`
      UPDATE gmail_messages
      SET feedback_type = ${feedbackType},
          feedback_at = NOW(),
          updated_at = NOW()
      WHERE id = ${messageId}
        AND user_id = ${userId}
    `;
  }

  return feedback ?? null;
}
