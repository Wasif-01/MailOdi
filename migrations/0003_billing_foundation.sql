CREATE TABLE IF NOT EXISTS plans (
  id BIGSERIAL PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'coming_soon',
  monthly_price_inr INTEGER NOT NULL DEFAULT 0,
  regular_price_inr INTEGER,
  daily_email_limit INTEGER NOT NULL DEFAULT 20,
  reply_draft_limit INTEGER NOT NULL DEFAULT 5,
  monthly_ai_allowance INTEGER NOT NULL DEFAULT 0,
  features JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT plans_code_check CHECK (code IN ('free', 'standard', 'pro', 'business')),
  CONSTRAINT plans_status_check CHECK (status IN ('active', 'coming_soon', 'hidden'))
);

CREATE TABLE IF NOT EXISTS subscriptions (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plan_code TEXT NOT NULL REFERENCES plans(code),
  provider TEXT NOT NULL DEFAULT 'manual',
  provider_customer_id TEXT,
  provider_subscription_id TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  current_period_start TIMESTAMPTZ,
  current_period_end TIMESTAMPTZ,
  cancel_at_period_end BOOLEAN NOT NULL DEFAULT FALSE,
  grace_period_until TIMESTAMPTZ,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT subscriptions_provider_check CHECK (provider IN ('razorpay', 'manual', 'admin_override')),
  CONSTRAINT subscriptions_status_check CHECK (status IN ('active', 'trialing', 'past_due', 'grace_period', 'cancelled', 'expired'))
);

CREATE INDEX IF NOT EXISTS subscriptions_user_status_idx ON subscriptions (user_id, status, updated_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS subscriptions_provider_subscription_uidx ON subscriptions (provider, provider_subscription_id) WHERE provider_subscription_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS admin_entitlements (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plan_code TEXT NOT NULL REFERENCES plans(code),
  reason TEXT NOT NULL,
  starts_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ends_at TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by TEXT NOT NULL DEFAULT 'system',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS admin_entitlements_active_user_idx ON admin_entitlements (user_id, is_active, starts_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS admin_entitlements_permanent_active_uidx ON admin_entitlements (user_id, plan_code, reason) WHERE is_active = TRUE AND ends_at IS NULL;

CREATE TABLE IF NOT EXISTS usage_ledger (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  usage_type TEXT NOT NULL,
  amount INTEGER NOT NULL DEFAULT 1,
  source TEXT NOT NULL DEFAULT 'system',
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT usage_ledger_type_check CHECK (usage_type IN ('emails_processed', 'ai_email_analysis', 'ai_reply_generation', 'commitment_scan')),
  CONSTRAINT usage_ledger_amount_check CHECK (amount > 0)
);

CREATE INDEX IF NOT EXISTS usage_ledger_user_type_created_idx ON usage_ledger (user_id, usage_type, created_at DESC);

CREATE TABLE IF NOT EXISTS billing_events (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
  provider TEXT NOT NULL,
  event_type TEXT NOT NULL,
  provider_event_id TEXT,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  redacted BOOLEAN NOT NULL DEFAULT TRUE,
  processed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT billing_events_provider_check CHECK (provider IN ('razorpay', 'manual', 'system'))
);

CREATE UNIQUE INDEX IF NOT EXISTS billing_events_provider_event_uidx ON billing_events (provider, provider_event_id) WHERE provider_event_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS billing_events_user_created_idx ON billing_events (user_id, created_at DESC);

INSERT INTO plans (code, name, status, monthly_price_inr, regular_price_inr, daily_email_limit, reply_draft_limit, monthly_ai_allowance, features)
VALUES
  ('free', 'Free', 'active', 0, NULL, 20, 5, 0, '["Deterministic Priority v0", "Commitment Intelligence v1", "Reply Draft v0", "Sender trust and scam checks"]'::jsonb),
  ('standard', 'Standard', 'active', 149, 199, 50, 25, 0, '["Everything in Free", "50 processed emails per day", "AI Priority v1 when implemented", "AI Reply v1 when implemented", "Higher reply limits"]'::jsonb),
  ('pro', 'Pro', 'coming_soon', 0, NULL, 100, 50, 0, '["Coming soon"]'::jsonb),
  ('business', 'Business', 'coming_soon', 0, NULL, 500, 200, 0, '["Coming soon"]'::jsonb)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  status = EXCLUDED.status,
  monthly_price_inr = EXCLUDED.monthly_price_inr,
  regular_price_inr = EXCLUDED.regular_price_inr,
  daily_email_limit = EXCLUDED.daily_email_limit,
  reply_draft_limit = EXCLUDED.reply_draft_limit,
  monthly_ai_allowance = EXCLUDED.monthly_ai_allowance,
  features = EXCLUDED.features,
  updated_at = NOW();

INSERT INTO admin_entitlements (user_id, plan_code, reason, starts_at, ends_at, is_active, created_by)
SELECT id, 'standard', 'founder_standard_override', NOW(), NULL, TRUE, 'migration_0003'
FROM users
WHERE lower(email) = 'iamwasifali9734@gmail.com'
ON CONFLICT DO NOTHING;

UPDATE users
SET plan = 'standard', daily_sync_limit = 50, updated_at = NOW()
WHERE lower(email) = 'iamwasifali9734@gmail.com';
