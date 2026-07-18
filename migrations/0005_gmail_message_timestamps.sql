ALTER TABLE gmail_messages
  ADD COLUMN IF NOT EXISTS gmail_internal_date TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS synced_at TIMESTAMPTZ;

UPDATE gmail_messages
SET gmail_internal_date = COALESCE(internal_date, received_at)
WHERE gmail_internal_date IS NULL;

UPDATE gmail_messages
SET synced_at = COALESCE(created_at, NOW())
WHERE synced_at IS NULL;

ALTER TABLE gmail_messages
  ALTER COLUMN synced_at SET DEFAULT NOW(),
  ALTER COLUMN synced_at SET NOT NULL;

CREATE INDEX IF NOT EXISTS gmail_messages_user_internal_date_idx
  ON gmail_messages (user_id, gmail_internal_date DESC);
