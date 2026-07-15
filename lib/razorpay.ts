import crypto from "node:crypto";
import { getSql } from "./db";
import { type SubscriptionStatus } from "./billing";

export type RazorpayCheckoutData = {
  keyId: string;
  subscriptionId: string;
  customerId: string;
  name: string;
  email: string;
  description: string;
  testMode: true;
};

type RazorpaySubscriptionEntity = {
  id?: string;
  status?: string;
  customer_id?: string;
  plan_id?: string;
  current_start?: number | null;
  current_end?: number | null;
  ended_at?: number | null;
  charge_at?: number | null;
  notes?: Record<string, string | number | null | undefined> | null;
};

type RazorpayPaymentEntity = {
  id?: string;
  status?: string;
  subscription_id?: string;
  customer_id?: string;
  amount?: number;
  currency?: string;
  error_code?: string | null;
  error_description?: string | null;
  notes?: Record<string, string | number | null | undefined> | null;
};

type RazorpayWebhookPayload = {
  event?: string;
  created_at?: number;
  payload?: {
    subscription?: { entity?: RazorpaySubscriptionEntity };
    payment?: { entity?: RazorpayPaymentEntity };
  };
};

export type SubscriptionPatch = {
  providerSubscriptionId: string | null;
  providerCustomerId: string | null;
  userId: number | null;
  status: SubscriptionStatus | null;
  currentPeriodStart: Date | null;
  currentPeriodEnd: Date | null;
  gracePeriodUntil: Date | null;
  cancelAtPeriodEnd: boolean;
};

function getRazorpayKeyId() {
  const keyId = process.env.RAZORPAY_KEY_ID;
  if (!keyId) throw new Error("RAZORPAY_KEY_ID is not configured.");
  return keyId;
}

function getRazorpayKeySecret() {
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keySecret) throw new Error("RAZORPAY_KEY_SECRET is not configured.");
  return keySecret;
}

function getStandardPlanId() {
  const planId = process.env.RAZORPAY_STANDARD_PLAN_ID;
  if (!planId) throw new Error("RAZORPAY_STANDARD_PLAN_ID is not configured.");
  return planId;
}

function getWebhookSecret() {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) throw new Error("RAZORPAY_WEBHOOK_SECRET is not configured.");
  return secret;
}

function toRazorpayAuthHeader() {
  return `Basic ${Buffer.from(`${getRazorpayKeyId()}:${getRazorpayKeySecret()}`).toString("base64")}`;
}

async function razorpayFetch<T>(path: string, init: RequestInit = {}) {
  const response = await fetch(`https://api.razorpay.com/v1${path}`, {
    ...init,
    headers: {
      Authorization: toRazorpayAuthHeader(),
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = typeof data === "object" && data && "error" in data
      ? JSON.stringify(data.error)
      : `Razorpay API failed with ${response.status}`;
    throw new Error(message);
  }
  return data as T;
}

function unixToDate(value: number | null | undefined) {
  return typeof value === "number" && Number.isFinite(value) ? new Date(value * 1000) : null;
}

function readUserId(notes?: Record<string, string | number | null | undefined> | null) {
  const raw = notes?.mailodi_user_id;
  const parsed = typeof raw === "number" ? raw : typeof raw === "string" ? Number.parseInt(raw, 10) : Number.NaN;
  return Number.isFinite(parsed) ? parsed : null;
}

export function verifyRazorpayWebhookSignature(rawBody: string, signature: string | null, secret = getWebhookSecret()) {
  if (!signature) return false;
  const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
  const expectedBuffer = Buffer.from(expected, "hex");
  const receivedBuffer = Buffer.from(signature, "hex");
  return expectedBuffer.length === receivedBuffer.length && crypto.timingSafeEqual(expectedBuffer, receivedBuffer);
}

export function redactRazorpayEvent(payload: RazorpayWebhookPayload) {
  const subscription = payload.payload?.subscription?.entity;
  const payment = payload.payload?.payment?.entity;
  return {
    event: payload.event ?? null,
    created_at: payload.created_at ?? null,
    subscription: subscription ? {
      id: subscription.id ?? null,
      status: subscription.status ?? null,
      customer_id: subscription.customer_id ?? null,
      plan_id: subscription.plan_id ?? null,
      current_start: subscription.current_start ?? null,
      current_end: subscription.current_end ?? null,
      ended_at: subscription.ended_at ?? null,
      charge_at: subscription.charge_at ?? null,
      mailodi_user_id: subscription.notes?.mailodi_user_id ?? null,
    } : null,
    payment: payment ? {
      id: payment.id ?? null,
      status: payment.status ?? null,
      subscription_id: payment.subscription_id ?? null,
      customer_id: payment.customer_id ?? null,
      amount: payment.amount ?? null,
      currency: payment.currency ?? null,
      error_code: payment.error_code ?? null,
    } : null,
  };
}

export function mapRazorpayEventToSubscriptionPatch(payload: RazorpayWebhookPayload, now = new Date()): SubscriptionPatch | null {
  const event = payload.event;
  const subscription = payload.payload?.subscription?.entity;
  const payment = payload.payload?.payment?.entity;
  const providerSubscriptionId = subscription?.id ?? payment?.subscription_id ?? null;
  const providerCustomerId = subscription?.customer_id ?? payment?.customer_id ?? null;
  const userId = readUserId(subscription?.notes) ?? readUserId(payment?.notes);
  const currentPeriodStart = unixToDate(subscription?.current_start ?? null);
  const currentPeriodEnd = unixToDate(subscription?.current_end ?? subscription?.ended_at ?? null);

  if (!providerSubscriptionId) return null;

  if (event === "subscription.activated" || event === "subscription.charged") {
    return { providerSubscriptionId, providerCustomerId, userId, status: "active", currentPeriodStart, currentPeriodEnd, gracePeriodUntil: null, cancelAtPeriodEnd: false };
  }

  if (event === "payment.failed" || event === "subscription.pending" || event === "subscription.halted" || event === "subscription.paused") {
    return { providerSubscriptionId, providerCustomerId, userId, status: "grace_period", currentPeriodStart, currentPeriodEnd, gracePeriodUntil: new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000), cancelAtPeriodEnd: false };
  }

  if (event === "subscription.cancelled") {
    const hasRemainingPeriod = Boolean(currentPeriodEnd && currentPeriodEnd.getTime() > now.getTime());
    return { providerSubscriptionId, providerCustomerId, userId, status: hasRemainingPeriod ? "active" : "cancelled", currentPeriodStart, currentPeriodEnd, gracePeriodUntil: null, cancelAtPeriodEnd: hasRemainingPeriod };
  }

  if (event === "subscription.completed") {
    const hasRemainingPeriod = Boolean(currentPeriodEnd && currentPeriodEnd.getTime() > now.getTime());
    return { providerSubscriptionId, providerCustomerId, userId, status: hasRemainingPeriod ? "active" : "expired", currentPeriodStart, currentPeriodEnd, gracePeriodUntil: null, cancelAtPeriodEnd: hasRemainingPeriod };
  }

  return null;
}

export function getBillingEventInsertStatus(inserted: boolean) {
  return inserted ? "processed" : "duplicate";
}

export function buildRazorpayCustomerRequest({ userId, email, name }: { userId: number; email: string; name: string }) {
  return {
    name,
    email,
    fail_existing: 0,
    notes: { mailodi_user_id: String(userId) },
  };
}

export async function createOrGetRazorpayCustomer({ userId, email, name }: { userId: number; email: string; name: string }) {
  const sql = getSql();
  const existing = (await sql`
    SELECT provider_customer_id
    FROM billing_customers
    WHERE user_id = ${userId} AND provider = 'razorpay'
    LIMIT 1
  `) as Array<{ provider_customer_id: string }>;

  if (existing[0]?.provider_customer_id) return existing[0].provider_customer_id;

  const customer = await razorpayFetch<{ id: string }>("/customers", {
    method: "POST",
    body: JSON.stringify(buildRazorpayCustomerRequest({ userId, email, name })),
  });

  await sql`
    INSERT INTO billing_customers (user_id, provider, provider_customer_id, email)
    VALUES (${userId}, 'razorpay', ${customer.id}, ${email.toLowerCase()})
    ON CONFLICT (user_id, provider) DO UPDATE SET
      provider_customer_id = EXCLUDED.provider_customer_id,
      email = EXCLUDED.email,
      updated_at = NOW()
  `;

  return customer.id;
}

export async function createStandardRazorpaySubscription({ userId, customerId }: { userId: number; customerId: string }) {
  const sql = getSql();
  const existing = (await sql`
    SELECT provider_subscription_id
    FROM subscriptions
    WHERE user_id = ${userId}
      AND provider = 'razorpay'
      AND plan_code = 'standard'
      AND status IN ('created', 'authenticated')
      AND provider_subscription_id IS NOT NULL
      AND created_at >= NOW() - INTERVAL '1 hour'
    ORDER BY created_at DESC, id DESC
    LIMIT 1
  `) as Array<{ provider_subscription_id: string }>;

  if (existing[0]?.provider_subscription_id) {
    return existing[0].provider_subscription_id;
  }

  const subscription = await razorpayFetch<{ id: string; status?: string; current_start?: number | null; current_end?: number | null }>("/subscriptions", {
    method: "POST",
    body: JSON.stringify({
      plan_id: getStandardPlanId(),
      total_count: 120,
      quantity: 1,
      customer_notify: true,
      notes: { mailodi_user_id: String(userId), mailodi_plan: "standard" },
    }),
  });

  await sql`
    INSERT INTO subscriptions (user_id, plan_code, provider, provider_customer_id, provider_subscription_id, status, current_period_start, current_period_end, metadata)
    VALUES (${userId}, 'standard', 'razorpay', ${customerId}, ${subscription.id}, 'created', ${unixToDate(subscription.current_start ?? null)?.toISOString() ?? null}, ${unixToDate(subscription.current_end ?? null)?.toISOString() ?? null}, ${JSON.stringify({ testMode: true })}::jsonb)
    ON CONFLICT (provider, provider_subscription_id) WHERE provider_subscription_id IS NOT NULL DO UPDATE SET
      user_id = EXCLUDED.user_id,
      provider_customer_id = EXCLUDED.provider_customer_id,
      updated_at = NOW()
  `;

  return subscription.id;
}

export async function buildStandardCheckoutData({ userId, email, name }: { userId: number; email: string; name: string }): Promise<RazorpayCheckoutData> {
  const customerId = await createOrGetRazorpayCustomer({ userId, email, name });
  const subscriptionId = await createStandardRazorpaySubscription({ userId, customerId });
  return {
    keyId: getRazorpayKeyId(),
    subscriptionId,
    customerId,
    name: "MailOdi Standard",
    email,
    description: "Standard plan - Test Mode - ₹149/month",
    testMode: true,
  };
}

export async function cancelRazorpaySubscriptionAtPeriodEnd(providerSubscriptionId: string) {
  await razorpayFetch(`/subscriptions/${providerSubscriptionId}/cancel`, {
    method: "POST",
    body: JSON.stringify({ cancel_at_cycle_end: 1 }),
  });

  const sql = getSql();
  await sql`
    UPDATE subscriptions
    SET cancel_at_period_end = TRUE,
        updated_at = NOW()
    WHERE provider = 'razorpay' AND provider_subscription_id = ${providerSubscriptionId}
  `;
}

export async function insertBillingEvent({ eventId, eventType, payload, userId = null, processingStatus = "processed", errorMessage = null }: { eventId: string; eventType: string; payload: unknown; userId?: number | null; processingStatus?: "processed" | "duplicate" | "ignored" | "failed"; errorMessage?: string | null }) {
  const sql = getSql();
  const rows = (await sql`
    INSERT INTO billing_events (user_id, provider, event_type, provider_event_id, payload, redacted, processed_at, processing_status, error_message)
    VALUES (${userId}, 'razorpay', ${eventType}, ${eventId}, ${JSON.stringify(payload)}::jsonb, TRUE, NOW(), ${processingStatus}, ${errorMessage})
    ON CONFLICT (provider, provider_event_id) WHERE provider_event_id IS NOT NULL DO NOTHING
    RETURNING id
  `) as Array<{ id: string }>;
  return rows.length > 0;
}

export async function applySubscriptionPatch(patch: SubscriptionPatch) {
  if (!patch.providerSubscriptionId) return;
  const sql = getSql();
  const existing = (await sql`
    SELECT user_id
    FROM subscriptions
    WHERE provider = 'razorpay' AND provider_subscription_id = ${patch.providerSubscriptionId}
    LIMIT 1
  `) as Array<{ user_id: string }>;
  const userId = patch.userId ?? (existing[0]?.user_id ? Number(existing[0].user_id) : null);
  if (!userId || !patch.status) return;

  await sql`
    INSERT INTO subscriptions (user_id, plan_code, provider, provider_customer_id, provider_subscription_id, status, current_period_start, current_period_end, grace_period_until, cancel_at_period_end, metadata)
    VALUES (${userId}, 'standard', 'razorpay', ${patch.providerCustomerId}, ${patch.providerSubscriptionId}, ${patch.status}, ${patch.currentPeriodStart?.toISOString() ?? null}, ${patch.currentPeriodEnd?.toISOString() ?? null}, ${patch.gracePeriodUntil?.toISOString() ?? null}, ${patch.cancelAtPeriodEnd}, ${JSON.stringify({ testMode: true })}::jsonb)
    ON CONFLICT (provider, provider_subscription_id) WHERE provider_subscription_id IS NOT NULL DO UPDATE SET
      user_id = EXCLUDED.user_id,
      plan_code = 'standard',
      provider_customer_id = COALESCE(EXCLUDED.provider_customer_id, subscriptions.provider_customer_id),
      status = EXCLUDED.status,
      current_period_start = COALESCE(EXCLUDED.current_period_start, subscriptions.current_period_start),
      current_period_end = COALESCE(EXCLUDED.current_period_end, subscriptions.current_period_end),
      grace_period_until = EXCLUDED.grace_period_until,
      cancel_at_period_end = EXCLUDED.cancel_at_period_end,
      updated_at = NOW()
  `;
}
