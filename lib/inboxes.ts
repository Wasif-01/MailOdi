import { getSql } from "./db";
import type { MailodiUser } from "./users";

export type InboxConnection = {
  id: number;
  user_id: number;
  provider: string;
  provider_account_email: string | null;
  status: "setup_required" | "connected" | "needs_reconnect" | "error";
  scopes: string[] | null;
  access_token_encrypted?: string | null;
  refresh_token_encrypted?: string | null;
  token_expires_at?: string | null;
  last_sync_at: string | null;
  gmail_history_id: string | null;
  gmail_watch_expires_at: string | null;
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
      gmail_history_id TEXT,
      gmail_watch_expires_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE(user_id, provider)
    )
  `;

  await sql`ALTER TABLE inbox_connections ADD COLUMN IF NOT EXISTS gmail_history_id TEXT`;
  await sql`ALTER TABLE inbox_connections ADD COLUMN IF NOT EXISTS gmail_watch_expires_at TIMESTAMPTZ`;

  await sql`
    CREATE INDEX IF NOT EXISTS inbox_connections_user_id_idx ON inbox_connections (user_id)
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS inbox_connections_provider_email_idx
    ON inbox_connections (provider, lower(provider_account_email))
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
    SELECT id, user_id, provider, provider_account_email, status, scopes, access_token_encrypted, refresh_token_encrypted, token_expires_at, last_sync_at, gmail_history_id, gmail_watch_expires_at, created_at, updated_at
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
    RETURNING id, user_id, provider, provider_account_email, status, scopes, access_token_encrypted, refresh_token_encrypted, token_expires_at, last_sync_at, gmail_history_id, gmail_watch_expires_at, created_at, updated_at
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
    RETURNING id, user_id, provider, provider_account_email, status, scopes, access_token_encrypted, refresh_token_encrypted, token_expires_at, last_sync_at, gmail_history_id, gmail_watch_expires_at, created_at, updated_at
  `) as InboxConnection[];

  return connection;
}

export type ConnectedInboxConnection = InboxConnection & {
  user: MailodiUser;
};

function mapConnectedInboxConnection(row: InboxConnection & {
  clerk_user_id: string;
  email: string;
  first_name: string | null;
  last_name: string | null;
  image_url: string | null;
  plan: MailodiUser["plan"];
  daily_sync_limit: number;
  daily_sync_used: number;
  sync_usage_date: string | null;
  user_created_at: string;
  user_updated_at: string;
}) {
  return {
    id: row.id,
    user_id: row.user_id,
    provider: row.provider,
    provider_account_email: row.provider_account_email,
    status: row.status,
    scopes: row.scopes,
    access_token_encrypted: row.access_token_encrypted,
    refresh_token_encrypted: row.refresh_token_encrypted,
    token_expires_at: row.token_expires_at,
    last_sync_at: row.last_sync_at,
    gmail_history_id: row.gmail_history_id,
    gmail_watch_expires_at: row.gmail_watch_expires_at,
    created_at: row.created_at,
    updated_at: row.updated_at,
    user: {
      id: row.user_id,
      clerk_user_id: row.clerk_user_id,
      email: row.email,
      first_name: row.first_name,
      last_name: row.last_name,
      image_url: row.image_url,
      plan: row.plan,
      daily_sync_limit: row.daily_sync_limit,
      daily_sync_used: row.daily_sync_used,
      sync_usage_date: row.sync_usage_date,
      created_at: row.user_created_at,
      updated_at: row.user_updated_at,
    },
  } satisfies ConnectedInboxConnection;
}

export async function listConnectedInboxConnections(limit = 25, provider = "gmail") {
  await ensureInboxConnectionsTable();
  const sql = getSql();

  const rows = (await sql`
    SELECT
      inbox_connections.id,
      inbox_connections.user_id,
      inbox_connections.provider,
      inbox_connections.provider_account_email,
      inbox_connections.status,
      inbox_connections.scopes,
      inbox_connections.access_token_encrypted,
      inbox_connections.refresh_token_encrypted,
      inbox_connections.token_expires_at,
      inbox_connections.last_sync_at,
      inbox_connections.gmail_history_id,
      inbox_connections.gmail_watch_expires_at,
      inbox_connections.created_at,
      inbox_connections.updated_at,
      users.clerk_user_id,
      users.email,
      users.first_name,
      users.last_name,
      users.image_url,
      users.plan,
      users.daily_sync_limit,
      users.daily_sync_used,
      users.sync_usage_date,
      users.created_at AS user_created_at,
      users.updated_at AS user_updated_at
    FROM inbox_connections
    INNER JOIN users ON users.id = inbox_connections.user_id
    WHERE inbox_connections.provider = ${provider}
      AND inbox_connections.status = 'connected'
    ORDER BY COALESCE(inbox_connections.last_sync_at, inbox_connections.created_at) ASC
    LIMIT ${limit}
  `) as Array<Parameters<typeof mapConnectedInboxConnection>[0]>;

  return rows.map(mapConnectedInboxConnection);
}

export async function findConnectedInboxConnectionByEmail(emailAddress: string, provider = "gmail") {
  await ensureInboxConnectionsTable();
  const sql = getSql();

  const [row] = (await sql`
    SELECT
      inbox_connections.id,
      inbox_connections.user_id,
      inbox_connections.provider,
      inbox_connections.provider_account_email,
      inbox_connections.status,
      inbox_connections.scopes,
      inbox_connections.access_token_encrypted,
      inbox_connections.refresh_token_encrypted,
      inbox_connections.token_expires_at,
      inbox_connections.last_sync_at,
      inbox_connections.gmail_history_id,
      inbox_connections.gmail_watch_expires_at,
      inbox_connections.created_at,
      inbox_connections.updated_at,
      users.clerk_user_id,
      users.email,
      users.first_name,
      users.last_name,
      users.image_url,
      users.plan,
      users.daily_sync_limit,
      users.daily_sync_used,
      users.sync_usage_date,
      users.created_at AS user_created_at,
      users.updated_at AS user_updated_at
    FROM inbox_connections
    INNER JOIN users ON users.id = inbox_connections.user_id
    WHERE inbox_connections.provider = ${provider}
      AND inbox_connections.status = 'connected'
      AND lower(inbox_connections.provider_account_email) = lower(${emailAddress})
    LIMIT 1
  `) as Array<Parameters<typeof mapConnectedInboxConnection>[0]>;

  return row ? mapConnectedInboxConnection(row) : null;
}

export async function getConnectedInboxConnectionById(connectionId: number, provider = "gmail") {
  await ensureInboxConnectionsTable();
  const sql = getSql();

  const [row] = (await sql`
    SELECT
      inbox_connections.id,
      inbox_connections.user_id,
      inbox_connections.provider,
      inbox_connections.provider_account_email,
      inbox_connections.status,
      inbox_connections.scopes,
      inbox_connections.access_token_encrypted,
      inbox_connections.refresh_token_encrypted,
      inbox_connections.token_expires_at,
      inbox_connections.last_sync_at,
      inbox_connections.gmail_history_id,
      inbox_connections.gmail_watch_expires_at,
      inbox_connections.created_at,
      inbox_connections.updated_at,
      users.clerk_user_id,
      users.email,
      users.first_name,
      users.last_name,
      users.image_url,
      users.plan,
      users.daily_sync_limit,
      users.daily_sync_used,
      users.sync_usage_date,
      users.created_at AS user_created_at,
      users.updated_at AS user_updated_at
    FROM inbox_connections
    INNER JOIN users ON users.id = inbox_connections.user_id
    WHERE inbox_connections.id = ${connectionId}
      AND inbox_connections.provider = ${provider}
      AND inbox_connections.status = 'connected'
    LIMIT 1
  `) as Array<Parameters<typeof mapConnectedInboxConnection>[0]>;

  return row ? mapConnectedInboxConnection(row) : null;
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

export async function updateInboxWatchState({
  connectionId,
  historyId,
  expiresAt,
}: {
  connectionId: number;
  historyId: string;
  expiresAt: Date | null;
}) {
  await ensureInboxConnectionsTable();
  const sql = getSql();

  await sql`
    UPDATE inbox_connections
    SET gmail_history_id = ${historyId},
        gmail_watch_expires_at = ${expiresAt},
        updated_at = NOW()
    WHERE id = ${connectionId}
  `;
}

export async function updateInboxHistoryId(connectionId: number, historyId: string) {
  await ensureInboxConnectionsTable();
  const sql = getSql();

  await sql`
    UPDATE inbox_connections
    SET gmail_history_id = ${historyId},
        updated_at = NOW()
    WHERE id = ${connectionId}
  `;
}


export async function markInboxNeedsReconnect(connectionId: number) {
  await ensureInboxConnectionsTable();
  const sql = getSql();

  const [connection] = (await sql`
    UPDATE inbox_connections
    SET status = 'needs_reconnect',
        access_token_encrypted = NULL,
        refresh_token_encrypted = NULL,
        token_expires_at = NULL,
        gmail_watch_expires_at = NULL,
        updated_at = NOW()
    WHERE id = ${connectionId}
    RETURNING id, user_id, provider, provider_account_email, status, scopes, access_token_encrypted, refresh_token_encrypted, token_expires_at, last_sync_at, gmail_history_id, gmail_watch_expires_at, created_at, updated_at
  `) as InboxConnection[];

  return connection ?? null;
}
export async function disconnectInboxConnection(userId: number, provider = "gmail") {
  await ensureInboxConnectionsTable();
  const sql = getSql();

  const [connection] = (await sql`
    UPDATE inbox_connections
    SET status = 'setup_required',
        access_token_encrypted = NULL,
        refresh_token_encrypted = NULL,
        token_expires_at = NULL,
        gmail_history_id = NULL,
        gmail_watch_expires_at = NULL,
        updated_at = NOW()
    WHERE user_id = ${userId}
      AND provider = ${provider}
    RETURNING id, user_id, provider, provider_account_email, status, scopes, access_token_encrypted, refresh_token_encrypted, token_expires_at, last_sync_at, gmail_history_id, gmail_watch_expires_at, created_at, updated_at
  `) as InboxConnection[];

  return connection ?? null;
}
export type InboxConnectionHealth = {
  total: number;
  connected: number;
  needsReconnect: number;
  setupRequired: number;
  error: number;
  watchExpired: number;
  watchExpiringSoon: number;
  lastSyncAt: string | null;
  lastUpdatedAt: string | null;
};

export async function getInboxConnectionHealth(provider = "gmail"): Promise<InboxConnectionHealth> {
  await ensureInboxConnectionsTable();
  const sql = getSql();

  const [row] = (await sql`
    SELECT
      COUNT(*)::int AS total,
      COUNT(*) FILTER (WHERE status = 'connected')::int AS connected,
      COUNT(*) FILTER (WHERE status = 'needs_reconnect')::int AS needs_reconnect,
      COUNT(*) FILTER (WHERE status = 'setup_required')::int AS setup_required,
      COUNT(*) FILTER (WHERE status = 'error')::int AS error,
      COUNT(*) FILTER (
        WHERE status = 'connected'
          AND gmail_watch_expires_at IS NOT NULL
          AND gmail_watch_expires_at <= NOW()
      )::int AS watch_expired,
      COUNT(*) FILTER (
        WHERE status = 'connected'
          AND gmail_watch_expires_at IS NOT NULL
          AND gmail_watch_expires_at > NOW()
          AND gmail_watch_expires_at <= NOW() + INTERVAL '24 hours'
      )::int AS watch_expiring_soon,
      MAX(last_sync_at) AS last_sync_at,
      MAX(updated_at) AS last_updated_at
    FROM inbox_connections
    WHERE provider = ${provider}
  `) as Array<{
    total: number;
    connected: number;
    needs_reconnect: number;
    setup_required: number;
    error: number;
    watch_expired: number;
    watch_expiring_soon: number;
    last_sync_at: string | null;
    last_updated_at: string | null;
  }>;

  return {
    total: row?.total ?? 0,
    connected: row?.connected ?? 0,
    needsReconnect: row?.needs_reconnect ?? 0,
    setupRequired: row?.setup_required ?? 0,
    error: row?.error ?? 0,
    watchExpired: row?.watch_expired ?? 0,
    watchExpiringSoon: row?.watch_expiring_soon ?? 0,
    lastSyncAt: row?.last_sync_at ?? null,
    lastUpdatedAt: row?.last_updated_at ?? null,
  };
}
export async function getCachedInboxConnection(userId: number, provider = "gmail") {
  const sql = getSql();

  const [connection] = (await sql`
    SELECT id, user_id, provider, provider_account_email, status, scopes, access_token_encrypted, refresh_token_encrypted, token_expires_at, last_sync_at, gmail_history_id, gmail_watch_expires_at, created_at, updated_at
    FROM inbox_connections
    WHERE user_id = ${userId} AND provider = ${provider}
    LIMIT 1
  `) as InboxConnection[];

  return connection ?? null;
}
