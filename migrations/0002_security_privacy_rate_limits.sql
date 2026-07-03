CREATE TABLE IF NOT EXISTS rate_limits (
  key TEXT NOT NULL,
  bucket_start TIMESTAMPTZ NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (key, bucket_start)
);

CREATE INDEX IF NOT EXISTS rate_limits_updated_at_idx ON rate_limits (updated_at);

CREATE TABLE IF NOT EXISTS data_deletion_requests (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
  clerk_user_id TEXT,
  email TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'completed',
  requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS data_deletion_requests_email_idx ON data_deletion_requests (lower(email));
CREATE INDEX IF NOT EXISTS data_deletion_requests_requested_at_idx ON data_deletion_requests (requested_at DESC);
