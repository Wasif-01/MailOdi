import webPush from "web-push";
import { getSql } from "./db";

export type BrowserPushSubscription = {
  endpoint: string;
  expirationTime?: number | null;
  keys: {
    p256dh: string;
    auth: string;
  };
};

type PushPayload = {
  title: string;
  body: string;
  url?: string;
};

let pushSubscriptionsTableReady: Promise<void> | null = null;
let webPushConfigured = false;

async function setupPushSubscriptionsTable() {
  const sql = getSql();

  await sql`
    CREATE TABLE IF NOT EXISTS push_subscriptions (
      id BIGSERIAL PRIMARY KEY,
      user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      endpoint TEXT NOT NULL UNIQUE,
      subscription JSONB NOT NULL,
      user_agent TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS push_subscriptions_user_idx
    ON push_subscriptions (user_id, updated_at DESC)
  `;
}

export async function ensurePushSubscriptionsTable() {
  pushSubscriptionsTableReady ??= setupPushSubscriptionsTable().catch((error) => {
    pushSubscriptionsTableReady = null;
    throw error;
  });

  return pushSubscriptionsTableReady;
}

export function getWebPushPublicKey() {
  return process.env.WEB_PUSH_PUBLIC_KEY ?? process.env.NEXT_PUBLIC_WEB_PUSH_PUBLIC_KEY ?? null;
}

function configureWebPush() {
  if (webPushConfigured) {
    return true;
  }

  const publicKey = getWebPushPublicKey();
  const privateKey = process.env.WEB_PUSH_PRIVATE_KEY;
  const subject = process.env.WEB_PUSH_SUBJECT ?? "mailto:support@mailodi.app";

  if (!publicKey || !privateKey) {
    return false;
  }

  webPush.setVapidDetails(subject, publicKey, privateKey);
  webPushConfigured = true;
  return true;
}

export async function savePushSubscription({
  userId,
  subscription,
  userAgent,
}: {
  userId: number;
  subscription: BrowserPushSubscription;
  userAgent: string | null;
}) {
  await ensurePushSubscriptionsTable();
  const sql = getSql();

  await sql`
    INSERT INTO push_subscriptions (user_id, endpoint, subscription, user_agent)
    VALUES (${userId}, ${subscription.endpoint}, ${JSON.stringify(subscription)}, ${userAgent})
    ON CONFLICT (endpoint) DO UPDATE SET
      user_id = EXCLUDED.user_id,
      subscription = EXCLUDED.subscription,
      user_agent = EXCLUDED.user_agent,
      updated_at = NOW()
  `;
}

export async function sendPushToUser(userId: number, payload: PushPayload) {
  if (!configureWebPush()) {
    return { sentCount: 0, skipped: "missing-vapid" };
  }

  await ensurePushSubscriptionsTable();
  const sql = getSql();
  const rows = (await sql`
    SELECT id, subscription
    FROM push_subscriptions
    WHERE user_id = ${userId}
    ORDER BY updated_at DESC
  `) as Array<{ id: number; subscription: BrowserPushSubscription }>;

  let sentCount = 0;

  for (const row of rows) {
    try {
      await webPush.sendNotification(row.subscription, JSON.stringify(payload));
      sentCount += 1;
    } catch (error) {
      const statusCode = typeof error === "object" && error && "statusCode" in error
        ? Number((error as { statusCode?: number }).statusCode)
        : null;

      if (statusCode === 404 || statusCode === 410) {
        await sql`DELETE FROM push_subscriptions WHERE id = ${row.id}`;
      } else {
        console.error("Push notification failed", error);
      }
    }
  }

  return { sentCount };
}
