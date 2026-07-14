import { currentUser } from "@clerk/nextjs/server";
import { getSql } from "./db";
import { getBillingUsageDate, recordUsage, type UserEntitlements } from "./billing";

export type MailodiPlan = "free" | "standard" | "pro" | "business" | "basic";

export type MailodiUser = {
  id: number;
  clerk_user_id: string;
  email: string;
  first_name: string | null;
  last_name: string | null;
  image_url: string | null;
  plan: MailodiPlan;
  daily_sync_limit: number;
  daily_sync_used: number;
  sync_usage_date: string | null;
  created_at: string;
  updated_at: string;
};

export type SyncAllowance = {
  plan: MailodiPlan;
  dailySyncLimit: number;
  dailySyncUsed: number;
  remainingSyncs: number;
  usageDate: string;
};

let usersTableReady: Promise<void> | null = null;

function getUsageDate() {
  return getBillingUsageDate();
}

async function setupUsersTable() {
  const sql = getSql();

  await sql`
    CREATE TABLE IF NOT EXISTS users (
      id BIGSERIAL PRIMARY KEY,
      clerk_user_id TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL,
      first_name TEXT,
      last_name TEXT,
      image_url TEXT,
      plan TEXT NOT NULL DEFAULT 'free',
      daily_sync_limit INTEGER NOT NULL DEFAULT 20,
      daily_sync_used INTEGER NOT NULL DEFAULT 0,
      sync_usage_date TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS plan TEXT NOT NULL DEFAULT 'free'`;
  await sql`ALTER TABLE users ALTER COLUMN plan SET DEFAULT 'free'`;
  await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS daily_sync_limit INTEGER NOT NULL DEFAULT 20`;
  await sql`ALTER TABLE users ALTER COLUMN daily_sync_limit SET DEFAULT 20`;
  await sql`UPDATE users SET plan = 'free', daily_sync_limit = 20, updated_at = NOW() WHERE plan = 'basic'`;
  await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS daily_sync_used INTEGER NOT NULL DEFAULT 0`;
  await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS sync_usage_date TEXT`;

  await sql`
    CREATE INDEX IF NOT EXISTS users_email_idx ON users (email)
  `;
}

export async function ensureUsersTable() {
  usersTableReady ??= setupUsersTable().catch((error) => {
    usersTableReady = null;
    throw error;
  });

  return usersTableReady;
}

export function getSyncAllowance(user: MailodiUser): SyncAllowance {
  const usageDate = getUsageDate();
  const dailySyncUsed = user.sync_usage_date === usageDate ? user.daily_sync_used : 0;
  const remainingSyncs = Math.max(0, user.daily_sync_limit - dailySyncUsed);

  return {
    plan: user.plan === "basic" ? "free" : user.plan,
    dailySyncLimit: user.daily_sync_limit,
    dailySyncUsed,
    remainingSyncs,
    usageDate,
  };
}


export function getSyncAllowanceFromEntitlements(entitlements: UserEntitlements): SyncAllowance {
  return {
    plan: entitlements.plan,
    dailySyncLimit: entitlements.dailyEmailLimit,
    dailySyncUsed: entitlements.usage.emailsProcessedToday,
    remainingSyncs: entitlements.usageRemaining.emailsToday,
    usageDate: getUsageDate(),
  };
}

export function getPlanLabel(plan: MailodiPlan) {
  if (plan === "basic") {
    return "Free";
  }

  return plan.charAt(0).toUpperCase() + plan.slice(1);
}
export async function recordSyncUsage(userId: number, count: number) {
  if (count <= 0) {
    return;
  }

  await ensureUsersTable();
  const sql = getSql();
  const usageDate = getUsageDate();

  await recordUsage(userId, "emails_processed", count, "gmail_sync");

  await sql`
    UPDATE users
    SET daily_sync_used = CASE
          WHEN sync_usage_date = ${usageDate} THEN daily_sync_used + ${count}
          ELSE ${count}
        END,
        sync_usage_date = ${usageDate},
        updated_at = NOW()
    WHERE id = ${userId}
  `;
}

export async function getCurrentMailodiUser() {
  const clerkUser = await currentUser();

  if (!clerkUser) {
    return null;
  }

  const primaryEmail = clerkUser.emailAddresses.find(
    (email) => email.id === clerkUser.primaryEmailAddressId,
  );

  const email = primaryEmail?.emailAddress ?? clerkUser.emailAddresses[0]?.emailAddress;

  if (!email) {
    throw new Error("Signed in user does not have an email address.");
  }

  await ensureUsersTable();

  const sql = getSql();
  const [user] = (await sql`
    INSERT INTO users (clerk_user_id, email, first_name, last_name, image_url)
    VALUES (
      ${clerkUser.id},
      ${email.toLowerCase()},
      ${clerkUser.firstName},
      ${clerkUser.lastName},
      ${clerkUser.imageUrl}
    )
    ON CONFLICT (clerk_user_id) DO UPDATE SET
      email = EXCLUDED.email,
      first_name = EXCLUDED.first_name,
      last_name = EXCLUDED.last_name,
      image_url = EXCLUDED.image_url,
      updated_at = NOW()
    RETURNING id, clerk_user_id, email, first_name, last_name, image_url, plan, daily_sync_limit, daily_sync_used, sync_usage_date, created_at, updated_at
  `) as MailodiUser[];

  return user;
}
