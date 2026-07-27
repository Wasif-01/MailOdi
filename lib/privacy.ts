import { getSql } from "./db";
import { decryptSecret } from "./crypto";
import { getInboxConnection } from "./inboxes";
import type { MailodiUser } from "./users";

async function revokeGoogleTokenForUser(userId: number) {
  const connection = await getInboxConnection(userId);
  const encryptedToken = connection?.refresh_token_encrypted ?? connection?.access_token_encrypted;

  if (!connection || !encryptedToken) return;

  try {
    await fetch("https://oauth2.googleapis.com/revoke", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ token: decryptSecret(encryptedToken) }),
    });
  } catch (error) {
    // Revocation is best effort. The database transaction below still removes the tokens.
    console.error("Google token revoke failed during data deletion", error);
  }
}

export function toJsonSafe(value: unknown): unknown {
  if (value === null || value === undefined) return value ?? null;
  if (typeof value === "bigint") return value.toString();
  if (value instanceof Date) return value.toISOString();
  if (Buffer.isBuffer(value)) return value.toString("base64");
  if (Array.isArray(value)) return value.map(toJsonSafe);
  if (typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, toJsonSafe(item)]));
  }
  return value;
}

export async function exportUserData(user: MailodiUser) {
  const sql = getSql();
  const [inboxConnections, gmailMessages, feedback, commitments, preferences, subscriptions, entitlements, usage] = await Promise.all([
    sql`
      SELECT id, provider, provider_account_email, status, scopes, last_sync_at,
             gmail_history_id, gmail_watch_expires_at, created_at, updated_at
      FROM inbox_connections WHERE user_id = ${user.id} ORDER BY created_at DESC
    `,
    sql`
      SELECT id, gmail_message_id, gmail_thread_id, from_name, from_email, subject,
             snippet, label_ids, gmail_internal_date, synced_at, received_at, internal_date, priority_score,
             priority_label, priority_reason, suggested_action, sender_trust_score,
             sender_trust_label, sender_trust_reason, feedback_type, feedback_at,
             viewed_at, reviewed_at, resolved_at, created_at, updated_at
      FROM gmail_messages WHERE user_id = ${user.id}
      ORDER BY COALESCE(gmail_internal_date, internal_date, received_at, synced_at, created_at) DESC
    `,
    sql`
      SELECT id, gmail_message_id, feedback_type, created_at, updated_at
      FROM gmail_message_feedback WHERE user_id = ${user.id}
      ORDER BY created_at DESC
    `,
    sql`
      SELECT id, gmail_message_id, kind, title, counterparty, due_date, status,
             confidence, source_subject, source_snippet, completed_at, created_at, updated_at
      FROM commitments WHERE user_id = ${user.id} ORDER BY created_at DESC
    `,
    sql`
      SELECT daily_digest_time, priority_sensitivity, focus_categories, trusted_senders,
             created_at, updated_at
      FROM user_preferences WHERE user_id = ${user.id} LIMIT 1
    `,
    sql`
      SELECT plan_code, provider, status, current_period_start, current_period_end,
             cancel_at_period_end, grace_period_until, created_at, updated_at
      FROM subscriptions WHERE user_id = ${user.id} ORDER BY created_at DESC
    `,
    sql`
      SELECT plan_code, reason, starts_at, ends_at, is_active, created_at, updated_at
      FROM admin_entitlements WHERE user_id = ${user.id} ORDER BY created_at DESC
    `,
    sql`
      SELECT usage_type, amount, source, metadata, created_at
      FROM usage_ledger WHERE user_id = ${user.id} ORDER BY created_at DESC
    `,
  ]);

  return toJsonSafe({
    exportedAt: new Date(),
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
    inboxConnections,
    gmailMessages,
    feedback,
    commitments,
    preferences: preferences[0] ?? null,
    subscriptions,
    adminEntitlements: entitlements,
    usage,
  });
}

export async function deleteUserData(user: MailodiUser) {
  const sql = getSql();
  await revokeGoogleTokenForUser(user.id);

  const results = await sql.transaction((tx) => [
    tx`
      INSERT INTO data_deletion_requests (user_id, clerk_user_id, email, status)
      VALUES (${user.id}, ${user.clerk_user_id}, ${user.email}, 'processing')
      RETURNING id
    `,
    tx`
      DELETE FROM background_jobs
      WHERE payload->>'connectionId' IN (
        SELECT id::text FROM inbox_connections WHERE user_id = ${user.id}
      ) OR lower(payload->>'emailAddress') = lower(${user.email})
    `,
    tx`DELETE FROM billing_events WHERE user_id = ${user.id}`,
    tx`DELETE FROM gmail_message_feedback WHERE user_id = ${user.id}`,
    tx`DELETE FROM notifications WHERE user_id = ${user.id}`,
    tx`DELETE FROM push_subscriptions WHERE user_id = ${user.id}`,
    tx`DELETE FROM commitments WHERE user_id = ${user.id}`,
    tx`DELETE FROM user_preferences WHERE user_id = ${user.id}`,
    tx`DELETE FROM usage_ledger WHERE user_id = ${user.id}`,
    tx`DELETE FROM subscriptions WHERE user_id = ${user.id}`,
    tx`DELETE FROM admin_entitlements WHERE user_id = ${user.id}`,
    tx`DELETE FROM billing_customers WHERE user_id = ${user.id}`,
    tx`DELETE FROM gmail_messages WHERE user_id = ${user.id}`,
    tx`DELETE FROM inbox_connections WHERE user_id = ${user.id}`,
    tx`DELETE FROM users WHERE id = ${user.id} AND clerk_user_id = ${user.clerk_user_id}`,
    tx`
      UPDATE data_deletion_requests
      SET user_id = NULL, status = 'completed', completed_at = NOW()
      WHERE clerk_user_id = ${user.clerk_user_id} AND status = 'processing'
    `,
  ]);

  const requestId = (results[0] as Array<{ id: string | number }>)[0]?.id;
  if (!requestId) throw new Error("Could not create the data deletion audit record.");
  return String(requestId);
}
