import { getSql } from "./db";
import type { MailodiUser } from "./users";

export type InboxConnection = {
  id: number;
  user_id: number;
  provider: string;
  provider_account_email: string | null;
  status: "setup_required" | "connected" | "error";
  scopes: string[] | null;
  access_token_encrypted?: string | null;
  refresh_token_encrypted?: string | null;
  token_expires_at?: string | null;
  last_sync_at: string | null;
  created_at: string;
  updated_at: string;
};

let inboxConnectionsTableReady: Promise<void> | null = null;

async function setupInboxConnectionsTable() {
  const sql = getSql();

  await sql`
    CREATE TABLE IF NOT EXISTS inbox_connections (
      id BIGSERIAL PRIMARY KEY,
      user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      provider TEXT NOT NULL,
      provider_account_email TEXT,
      status TEXT NOT NULL DEFAULT 'setup_required',
      scopes TEXT[],
      access_token_encrypted TEXT,
      refresh_token_encrypted TEXT,
      token_expires_at TIMESTAMPTZ,
      last_sync_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE(user_id, provider)
    )
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS inbox_connections_user_id_idx ON inbox_connections (user_id)
  `;
}

export async function ensureInboxConnectionsTable() {
  inboxConnectionsTableReady ??= setupInboxConnectionsTable().catch((error) => {
    inboxConnectionsTableReady = null;
    throw error;
  });

  return inboxConnectionsTableReady;
}

export async function getInboxConnection(userId: number, provider = "gmail") {
  await ensureInboxConnectionsTable();
  const sql = getSql();

  const [connection] = (await sql`
    SELECT id, user_id, provider, provider_account_email, status, scopes, access_token_encrypted, refresh_token_encrypted, token_expires_at, last_sync_at, created_at, updated_at
    FROM inbox_connections
    WHERE user_id = ${userId} AND provider = ${provider}
    LIMIT 1
  `) as InboxConnection[];

  return connection ?? null;
}

export async function createSetupRequiredInboxConnection(user: MailodiUser, provider = "gmail") {
  await ensureInboxConnectionsTable();
  const sql = getSql();

  const [connection] = (await sql`
    INSERT INTO inbox_connections (user_id, provider, provider_account_email, status, scopes)
    VALUES (${user.id}, ${provider}, ${user.email}, 'setup_required', ARRAY['gmail.readonly']::TEXT[])
    ON CONFLICT (user_id, provider) DO UPDATE SET
      provider_account_email = COALESCE(inbox_connections.provider_account_email, EXCLUDED.provider_account_email),
      updated_at = NOW()
    RETURNING id, user_id, provider, provider_account_email, status, scopes, last_sync_at, created_at, updated_at
  `) as InboxConnection[];

  return connection;
}

export async function markInboxConnectionConnected({
  userId,
  provider = "gmail",
  providerAccountEmail,
  scopes,
  accessTokenEncrypted,
  refreshTokenEncrypted,
  tokenExpiresAt,
}: {
  userId: number;
  provider?: string;
  providerAccountEmail: string;
  scopes: string[];
  accessTokenEncrypted: string;
  refreshTokenEncrypted: string | null;
  tokenExpiresAt: Date | null;
}) {
  await ensureInboxConnectionsTable();
  const sql = getSql();

  const [connection] = (await sql`
    INSERT INTO inbox_connections (
      user_id,
      provider,
      provider_account_email,
      status,
      scopes,
      access_token_encrypted,
      refresh_token_encrypted,
      token_expires_at,
      last_sync_at
    )
    VALUES (
      ${userId},
      ${provider},
      ${providerAccountEmail},
      'connected',
      ${scopes},
      ${accessTokenEncrypted},
      ${refreshTokenEncrypted},
      ${tokenExpiresAt},
      NOW()
    )
    ON CONFLICT (user_id, provider) DO UPDATE SET
      provider_account_email = EXCLUDED.provider_account_email,
      status = 'connected',
      scopes = EXCLUDED.scopes,
      access_token_encrypted = EXCLUDED.access_token_encrypted,
      refresh_token_encrypted = COALESCE(EXCLUDED.refresh_token_encrypted, inbox_connections.refresh_token_encrypted),
      token_expires_at = EXCLUDED.token_expires_at,
      last_sync_at = COALESCE(inbox_connections.last_sync_at, NOW()),
      updated_at = NOW()
    RETURNING id, user_id, provider, provider_account_email, status, scopes, last_sync_at, created_at, updated_at
  `) as InboxConnection[];

  return connection;
}

export async function updateInboxAccessToken({
  connectionId,
  accessTokenEncrypted,
  tokenExpiresAt,
}: {
  connectionId: number;
  accessTokenEncrypted: string;
  tokenExpiresAt: Date | null;
}) {
  const sql = getSql();

  await sql`
    UPDATE inbox_connections
    SET access_token_encrypted = ${accessTokenEncrypted},
        token_expires_at = ${tokenExpiresAt},
        updated_at = NOW()
    WHERE id = ${connectionId}
  `;
}

export async function markInboxSynced(connectionId: number, syncedAt = new Date()) {
  const sql = getSql();

  await sql`
    UPDATE inbox_connections
    SET last_sync_at = ${syncedAt},
        updated_at = NOW()
    WHERE id = ${connectionId}
  `;
}

