import { getSql } from "./db";
import { disconnectInboxConnection, getInboxConnection } from "./inboxes";
import { decryptSecret } from "./crypto";
import type { MailodiUser } from "./users";

async function revokeGoogleTokenForUser(userId: number) {
  const connection = await getInboxConnection(userId);
  const encryptedToken = connection?.refresh_token_encrypted ?? connection?.access_token_encrypted;

  if (!connection || !encryptedToken) {
    return;
  }

  try {
    await fetch("https://oauth2.googleapis.com/revoke", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ token: decryptSecret(encryptedToken) }),
    });
  } catch (error) {
    console.error("Google token revoke failed during data deletion", error);
  }

  await disconnectInboxConnection(userId);
}

export async function exportUserData(user: MailodiUser) {
  const sql = getSql();
  const [inboxConnection, gmailMessages, feedback, commitments, preferences] = await Promise.all([
    sql`
      SELECT id, provider, provider_account_email, status, scopes, last_sync_at, gmail_history_id, gmail_watch_expires_at, created_at, updated_at
      FROM inbox_connections
      WHERE user_id = ${user.id}
      ORDER BY created_at DESC
    `,
    sql`
      SELECT id, gmail_message_id, thread_id, from_name, from_email, subject, snippet, received_at, priority_score, priority_reason, trust_label, trust_reason, state, reply_category, created_at, updated_at
      FROM gmail_messages
      WHERE user_id = ${user.id}
      ORDER BY received_at DESC
      LIMIT 1000
    `,
    sql`
      SELECT gmail_message_feedback.id, gmail_message_feedback.message_id, gmail_message_feedback.feedback_type, gmail_message_feedback.created_at
      FROM gmail_message_feedback
      INNER JOIN gmail_messages ON gmail_messages.id = gmail_message_feedback.message_id
      WHERE gmail_message_feedback.user_id = ${user.id}
      ORDER BY gmail_message_feedback.created_at DESC
      LIMIT 1000
    `,
    sql`
      SELECT id, email_id, title, description, due_at, direction, status, confidence, source, created_at, updated_at
      FROM commitments
      WHERE user_id = ${user.id}
      ORDER BY created_at DESC
      LIMIT 1000
    `,
    sql`
      SELECT daily_digest_time, priority_sensitivity, focus_categories, trusted_senders, created_at, updated_at
      FROM user_preferences
      WHERE user_id = ${user.id}
      LIMIT 1
    `,
  ]);

  return {
    exportedAt: new Date().toISOString(),
    user: {
      id: user.id,
      clerkUserId: user.clerk_user_id,
      email: user.email,
      firstName: user.first_name,
      lastName: user.last_name,
      plan: user.plan,
      dailySyncLimit: user.daily_sync_limit,
      dailySyncUsed: user.daily_sync_used,
      syncUsageDate: user.sync_usage_date,
      createdAt: user.created_at,
      updatedAt: user.updated_at,
    },
    inboxConnection,
    gmailMessages,
    feedback,
    commitments,
    preferences: preferences[0] ?? null,
  };
}

export async function deleteUserData(user: MailodiUser) {
  const sql = getSql();

  await revokeGoogleTokenForUser(user.id);

  const [deletionRequest] = await sql`
    INSERT INTO data_deletion_requests (user_id, clerk_user_id, email, status, completed_at)
    VALUES (${user.id}, ${user.clerk_user_id}, ${user.email}, 'completed', NOW())
    RETURNING id
  ` as Array<{ id: number }>;

  await sql`DELETE FROM gmail_message_feedback WHERE user_id = ${user.id}`;
  await sql`DELETE FROM commitments WHERE user_id = ${user.id}`;
  await sql`DELETE FROM user_preferences WHERE user_id = ${user.id}`;
  await sql`DELETE FROM gmail_messages WHERE user_id = ${user.id}`;
  await sql`DELETE FROM inbox_connections WHERE user_id = ${user.id}`;
  await sql`DELETE FROM users WHERE id = ${user.id}`;

  await sql`
    UPDATE data_deletion_requests
    SET user_id = NULL,
        completed_at = COALESCE(completed_at, NOW())
    WHERE id = ${deletionRequest.id}
  `;

  return deletionRequest.id;
}
