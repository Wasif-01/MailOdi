-- Mailodi baseline schema
-- Apply with: npm run db:migrate

CREATE TABLE IF NOT EXISTS schema_migrations (
  version TEXT PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS waitlist_subscribers (
  id BIGSERIAL PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  source TEXT NOT NULL DEFAULT 'landing_page',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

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
);

ALTER TABLE users ADD COLUMN IF NOT EXISTS first_name TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_name TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS image_url TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS plan TEXT NOT NULL DEFAULT 'free';
ALTER TABLE users ADD COLUMN IF NOT EXISTS daily_sync_limit INTEGER NOT NULL DEFAULT 20;
ALTER TABLE users ADD COLUMN IF NOT EXISTS daily_sync_used INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS sync_usage_date TEXT;

UPDATE users SET plan = 'free' WHERE plan = 'basic';
CREATE INDEX IF NOT EXISTS users_email_idx ON users (email);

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
);

ALTER TABLE inbox_connections ADD COLUMN IF NOT EXISTS provider_account_email TEXT;
ALTER TABLE inbox_connections ADD COLUMN IF NOT EXISTS scopes TEXT[];
ALTER TABLE inbox_connections ADD COLUMN IF NOT EXISTS access_token_encrypted TEXT;
ALTER TABLE inbox_connections ADD COLUMN IF NOT EXISTS refresh_token_encrypted TEXT;
ALTER TABLE inbox_connections ADD COLUMN IF NOT EXISTS token_expires_at TIMESTAMPTZ;
ALTER TABLE inbox_connections ADD COLUMN IF NOT EXISTS last_sync_at TIMESTAMPTZ;
ALTER TABLE inbox_connections ADD COLUMN IF NOT EXISTS gmail_history_id TEXT;
ALTER TABLE inbox_connections ADD COLUMN IF NOT EXISTS gmail_watch_expires_at TIMESTAMPTZ;
CREATE INDEX IF NOT EXISTS inbox_connections_user_id_idx ON inbox_connections (user_id);
CREATE INDEX IF NOT EXISTS inbox_connections_provider_email_idx ON inbox_connections (provider, lower(provider_account_email));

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
);

ALTER TABLE gmail_messages ADD COLUMN IF NOT EXISTS gmail_thread_id TEXT;
ALTER TABLE gmail_messages ADD COLUMN IF NOT EXISTS subject TEXT;
ALTER TABLE gmail_messages ADD COLUMN IF NOT EXISTS from_email TEXT;
ALTER TABLE gmail_messages ADD COLUMN IF NOT EXISTS from_name TEXT;
ALTER TABLE gmail_messages ADD COLUMN IF NOT EXISTS snippet TEXT;
ALTER TABLE gmail_messages ADD COLUMN IF NOT EXISTS label_ids TEXT[];
ALTER TABLE gmail_messages ADD COLUMN IF NOT EXISTS priority_score INTEGER;
ALTER TABLE gmail_messages ADD COLUMN IF NOT EXISTS priority_label TEXT;
ALTER TABLE gmail_messages ADD COLUMN IF NOT EXISTS priority_reason TEXT;
ALTER TABLE gmail_messages ADD COLUMN IF NOT EXISTS suggested_action TEXT;
ALTER TABLE gmail_messages ADD COLUMN IF NOT EXISTS sender_trust_score INTEGER;
ALTER TABLE gmail_messages ADD COLUMN IF NOT EXISTS sender_trust_label TEXT;
ALTER TABLE gmail_messages ADD COLUMN IF NOT EXISTS sender_trust_reason TEXT;
ALTER TABLE gmail_messages ADD COLUMN IF NOT EXISTS feedback_type TEXT;
ALTER TABLE gmail_messages ADD COLUMN IF NOT EXISTS feedback_at TIMESTAMPTZ;
ALTER TABLE gmail_messages ADD COLUMN IF NOT EXISTS viewed_at TIMESTAMPTZ;
ALTER TABLE gmail_messages ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ;
ALTER TABLE gmail_messages ADD COLUMN IF NOT EXISTS resolved_at TIMESTAMPTZ;
ALTER TABLE gmail_messages ADD COLUMN IF NOT EXISTS gmail_internal_date TIMESTAMPTZ;
ALTER TABLE gmail_messages ADD COLUMN IF NOT EXISTS synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE gmail_messages ADD COLUMN IF NOT EXISTS internal_date TIMESTAMPTZ;
ALTER TABLE gmail_messages ADD COLUMN IF NOT EXISTS received_at TIMESTAMPTZ;
CREATE INDEX IF NOT EXISTS gmail_messages_user_received_idx ON gmail_messages (user_id, received_at DESC);
CREATE INDEX IF NOT EXISTS gmail_messages_user_internal_date_idx ON gmail_messages (user_id, gmail_internal_date DESC);
CREATE INDEX IF NOT EXISTS gmail_messages_user_priority_idx ON gmail_messages (user_id, priority_score DESC);
CREATE INDEX IF NOT EXISTS gmail_messages_user_resolved_idx ON gmail_messages (user_id, resolved_at);

CREATE TABLE IF NOT EXISTS gmail_message_feedback (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  gmail_message_id BIGINT NOT NULL REFERENCES gmail_messages(id) ON DELETE CASCADE,
  feedback_type TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, gmail_message_id, feedback_type)
);
CREATE INDEX IF NOT EXISTS gmail_message_feedback_user_idx ON gmail_message_feedback (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS user_preferences (
  user_id BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  daily_digest_time TEXT NOT NULL DEFAULT '08:00',
  priority_sensitivity TEXT NOT NULL DEFAULT 'balanced',
  focus_categories TEXT[] NOT NULL DEFAULT ARRAY['business', 'personal', 'student', 'finance', 'health'],
  trusted_senders TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE user_preferences ADD COLUMN IF NOT EXISTS daily_digest_time TEXT NOT NULL DEFAULT '08:00';
ALTER TABLE user_preferences ADD COLUMN IF NOT EXISTS priority_sensitivity TEXT NOT NULL DEFAULT 'balanced';
ALTER TABLE user_preferences ADD COLUMN IF NOT EXISTS focus_categories TEXT[] NOT NULL DEFAULT ARRAY['business', 'personal', 'student', 'finance', 'health'];
ALTER TABLE user_preferences ADD COLUMN IF NOT EXISTS trusted_senders TEXT NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS commitments (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  gmail_message_id BIGINT REFERENCES gmail_messages(id) ON DELETE SET NULL,
  kind TEXT NOT NULL DEFAULT 'user_owes',
  title TEXT NOT NULL,
  counterparty TEXT,
  due_date DATE,
  status TEXT NOT NULL DEFAULT 'open',
  confidence INTEGER NOT NULL DEFAULT 70,
  source_subject TEXT,
  source_snippet TEXT,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, gmail_message_id, title)
);

ALTER TABLE commitments ADD COLUMN IF NOT EXISTS gmail_message_id BIGINT REFERENCES gmail_messages(id) ON DELETE SET NULL;
ALTER TABLE commitments ADD COLUMN IF NOT EXISTS kind TEXT NOT NULL DEFAULT 'user_owes';
ALTER TABLE commitments ADD COLUMN IF NOT EXISTS counterparty TEXT;
ALTER TABLE commitments ADD COLUMN IF NOT EXISTS due_date DATE;
ALTER TABLE commitments ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'open';
ALTER TABLE commitments ADD COLUMN IF NOT EXISTS confidence INTEGER NOT NULL DEFAULT 70;
ALTER TABLE commitments ADD COLUMN IF NOT EXISTS source_subject TEXT;
ALTER TABLE commitments ADD COLUMN IF NOT EXISTS source_snippet TEXT;
ALTER TABLE commitments ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ;
CREATE INDEX IF NOT EXISTS commitments_user_status_due_idx ON commitments (user_id, status, due_date);
CREATE INDEX IF NOT EXISTS commitments_user_kind_idx ON commitments (user_id, kind);

CREATE TABLE IF NOT EXISTS background_jobs (
  id BIGSERIAL PRIMARY KEY,
  job_type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'queued',
  dedupe_key TEXT UNIQUE,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  attempts INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 5,
  run_after TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  locked_at TIMESTAMPTZ,
  locked_by TEXT,
  last_error TEXT,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS background_jobs_ready_idx ON background_jobs (status, run_after, created_at);
CREATE INDEX IF NOT EXISTS background_jobs_type_status_idx ON background_jobs (job_type, status);
