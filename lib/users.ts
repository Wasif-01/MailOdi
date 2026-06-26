import { currentUser } from "@clerk/nextjs/server";
import { getSql } from "./db";

export type MailodiUser = {
  id: number;
  clerk_user_id: string;
  email: string;
  first_name: string | null;
  last_name: string | null;
  image_url: string | null;
  created_at: string;
  updated_at: string;
};

let usersTableReady: Promise<void> | null = null;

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
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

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
    RETURNING id, clerk_user_id, email, first_name, last_name, image_url, created_at, updated_at
  `) as MailodiUser[];

  return user;
}
