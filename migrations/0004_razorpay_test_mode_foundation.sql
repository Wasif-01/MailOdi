ALTER TABLE subscriptions DROP CONSTRAINT IF EXISTS subscriptions_status_check;
ALTER TABLE subscriptions ADD CONSTRAINT subscriptions_status_check CHECK (status IN ('created', 'authenticated', 'active', 'trialing', 'past_due', 'grace_period', 'cancelled', 'expired'));

CREATE TABLE IF NOT EXISTS billing_customers (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider TEXT NOT NULL,
  provider_customer_id TEXT NOT NULL,
  email TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT billing_customers_provider_check CHECK (provider IN ('razorpay'))
);

CREATE UNIQUE INDEX IF NOT EXISTS billing_customers_user_provider_uidx ON billing_customers (user_id, provider);
CREATE UNIQUE INDEX IF NOT EXISTS billing_customers_provider_customer_uidx ON billing_customers (provider, provider_customer_id);

ALTER TABLE billing_events ADD COLUMN IF NOT EXISTS processing_status TEXT NOT NULL DEFAULT 'processed';
ALTER TABLE billing_events ADD COLUMN IF NOT EXISTS error_message TEXT;
ALTER TABLE billing_events DROP CONSTRAINT IF EXISTS billing_events_processing_status_check;
ALTER TABLE billing_events ADD CONSTRAINT billing_events_processing_status_check CHECK (processing_status IN ('processed', 'duplicate', 'ignored', 'failed'));
