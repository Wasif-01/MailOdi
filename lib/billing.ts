import { getSql } from "./db";

export type BillingPlanCode = "free" | "standard" | "pro" | "business";
export type EntitlementSource = "admin_override" | "subscription" | "free";
export type SubscriptionStatus = "created" | "authenticated" | "active" | "trialing" | "past_due" | "grace_period" | "cancelled" | "expired" | "none";
export type UsageType = "emails_processed" | "ai_email_analysis" | "ai_reply_generation" | "commitment_scan";

export type BillingPlan = {
  code: BillingPlanCode;
  name: string;
  status: "active" | "coming_soon" | "hidden";
  monthly_price_inr: number;
  regular_price_inr: number | null;
  daily_email_limit: number;
  reply_draft_limit: number;
  monthly_ai_allowance: number;
  features: string[];
};

type AdminEntitlementRow = {
  plan_code: BillingPlanCode;
  starts_at: string | null;
  ends_at: string | null;
  is_active: boolean;
};

type SubscriptionRow = {
  plan_code: BillingPlanCode;
  status: SubscriptionStatus;
  provider_subscription_id?: string | null;
  current_period_start?: string | null;
  current_period_end: string | null;
  grace_period_until: string | null;
  cancel_at_period_end?: boolean;
};

export type UsageSnapshot = {
  emailsProcessedToday: number;
  aiEmailAnalysisThisMonth: number;
  aiReplyGenerationThisMonth: number;
  commitmentScanThisMonth: number;
};

export type UserEntitlements = {
  plan: BillingPlanCode;
  planName: string;
  source: EntitlementSource;
  subscriptionStatus: SubscriptionStatus;
  providerSubscriptionId: string | null;
  currentPeriodStart: string | null;
  currentPeriodEnd: string | null;
  gracePeriodUntil: string | null;
  cancelAtPeriodEnd: boolean;
  enabledFeatures: string[];
  dailyEmailLimit: number;
  replyDraftLimit: number;
  monthlyAIAllowance: number;
  usage: UsageSnapshot;
  usageRemaining: {
    emailsToday: number;
    aiThisMonth: number;
    replyDraftsToday: number;
  };
  upgradeCta: boolean;
  pricing: {
    monthlyPriceInr: number;
    regularPriceInr: number | null;
    foundingMemberPrice: boolean;
  };
};

export function formatBillingDisplayDate(value: string | null | undefined) {
  if (!value) return null;

  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

export function getPlanDisplayLabel(entitlements: UserEntitlements | null | undefined) {
  if (!entitlements) return "Free";

  if (entitlements.plan === "standard" && entitlements.source === "subscription" && entitlements.cancelAtPeriodEnd) {
    const activeUntil = formatBillingDisplayDate(entitlements.currentPeriodEnd);
    return activeUntil ? `Standard (Active until ${activeUntil})` : "Standard (Active until period end)";
  }

  return entitlements.planName;
}

export const FALLBACK_PLANS: Record<BillingPlanCode, BillingPlan> = {
  free: {
    code: "free",
    name: "Free",
    status: "active",
    monthly_price_inr: 0,
    regular_price_inr: null,
    daily_email_limit: 20,
    reply_draft_limit: 5,
    monthly_ai_allowance: 0,
    features: ["Deterministic Priority v0", "Commitment Intelligence v1", "Reply Draft v0", "Sender trust and scam checks"],
  },
  standard: {
    code: "standard",
    name: "Standard",
    status: "active",
    monthly_price_inr: 149,
    regular_price_inr: 199,
    daily_email_limit: 50,
    reply_draft_limit: 25,
    monthly_ai_allowance: 0,
    features: ["Everything in Free", "50 processed emails per day", "AI Priority v1 when implemented", "AI Reply v1 when implemented", "Higher usage and reply limits"],
  },
  pro: {
    code: "pro",
    name: "Pro",
    status: "coming_soon",
    monthly_price_inr: 0,
    regular_price_inr: null,
    daily_email_limit: 100,
    reply_draft_limit: 50,
    monthly_ai_allowance: 0,
    features: ["Coming soon"],
  },
  business: {
    code: "business",
    name: "Business",
    status: "coming_soon",
    monthly_price_inr: 0,
    regular_price_inr: null,
    daily_email_limit: 500,
    reply_draft_limit: 200,
    monthly_ai_allowance: 0,
    features: ["Coming soon"],
  },
};

export function getBillingUsageDate(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

function getIndiaDayWindow(now = new Date()) {
  const usageDate = getBillingUsageDate(now);
  const start = new Date(`${usageDate}T00:00:00+05:30`);
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  return { usageDate, start, end };
}

function getUtcMonthWindow(now = new Date()) {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
  return { start, end };
}

function isActiveAdminEntitlement(row: AdminEntitlementRow | null | undefined, now = new Date()): row is AdminEntitlementRow {
  if (!row?.is_active) return false;
  const startsAt = row.starts_at ? new Date(row.starts_at) : null;
  const endsAt = row.ends_at ? new Date(row.ends_at) : null;
  if (startsAt && startsAt.getTime() > now.getTime()) return false;
  if (endsAt && endsAt.getTime() <= now.getTime()) return false;
  return true;
}

export function isSubscriptionEntitling(row: SubscriptionRow | null | undefined, now = new Date()): row is SubscriptionRow {
  if (!row) return false;
  if (row.status === "active" || row.status === "trialing") {
    if (row.cancel_at_period_end) {
      const currentPeriodEnd = row.current_period_end ? new Date(row.current_period_end) : null;
      return Boolean(currentPeriodEnd && currentPeriodEnd.getTime() > now.getTime());
    }

    return true;
  }
  if (row.status === "grace_period") {
    const graceUntil = row.grace_period_until ? new Date(row.grace_period_until) : null;
    return Boolean(graceUntil && graceUntil.getTime() > now.getTime());
  }
  return false;
}

export function resolveUserEntitlements({
  plans = FALLBACK_PLANS,
  adminEntitlement = null,
  subscription = null,
  usage,
  now = new Date(),
}: {
  plans?: Record<BillingPlanCode, BillingPlan>;
  adminEntitlement?: AdminEntitlementRow | null;
  subscription?: SubscriptionRow | null;
  usage: UsageSnapshot;
  now?: Date;
}): UserEntitlements {
  let planCode: BillingPlanCode = "free";
  let source: EntitlementSource = "free";
  let subscriptionStatus: SubscriptionStatus = subscription?.status ?? "none";

  if (isActiveAdminEntitlement(adminEntitlement, now)) {
    planCode = adminEntitlement.plan_code;
    source = "admin_override";
    subscriptionStatus = "active";
  } else if (isSubscriptionEntitling(subscription, now)) {
    planCode = subscription.plan_code;
    source = "subscription";
    subscriptionStatus = subscription.status;
  }

  const plan = plans[planCode] ?? FALLBACK_PLANS.free;
  const aiUsed = usage.aiEmailAnalysisThisMonth + usage.aiReplyGenerationThisMonth;

  return {
    plan: plan.code,
    planName: plan.name,
    source,
    subscriptionStatus,
    providerSubscriptionId: subscription?.provider_subscription_id ?? null,
    currentPeriodStart: subscription?.current_period_start ?? null,
    currentPeriodEnd: subscription?.current_period_end ?? null,
    gracePeriodUntil: subscription?.grace_period_until ?? null,
    cancelAtPeriodEnd: Boolean(subscription?.cancel_at_period_end),
    enabledFeatures: plan.features,
    dailyEmailLimit: plan.daily_email_limit,
    replyDraftLimit: plan.reply_draft_limit,
    monthlyAIAllowance: plan.monthly_ai_allowance,
    usage,
    usageRemaining: {
      emailsToday: Math.max(0, plan.daily_email_limit - usage.emailsProcessedToday),
      aiThisMonth: Math.max(0, plan.monthly_ai_allowance - aiUsed),
      replyDraftsToday: Math.max(0, plan.reply_draft_limit),
    },
    upgradeCta: plan.code === "free",
    pricing: {
      monthlyPriceInr: plan.monthly_price_inr,
      regularPriceInr: plan.regular_price_inr,
      foundingMemberPrice: plan.code === "standard" && plan.monthly_price_inr === 149 && plan.regular_price_inr === 199,
    },
  };
}

function normalizePlan(row: BillingPlan): BillingPlan {
  return {
    ...row,
    features: Array.isArray(row.features) ? row.features.map(String) : FALLBACK_PLANS[row.code]?.features ?? [],
  };
}

export async function getPlans() {
  const sql = getSql();
  const rows = (await sql`
    SELECT code, name, status, monthly_price_inr, regular_price_inr, daily_email_limit, reply_draft_limit, monthly_ai_allowance, features
    FROM plans
    ORDER BY CASE code WHEN 'free' THEN 1 WHEN 'standard' THEN 2 WHEN 'pro' THEN 3 WHEN 'business' THEN 4 ELSE 5 END
  `) as BillingPlan[];

  if (rows.length === 0) {
    return Object.values(FALLBACK_PLANS);
  }

  return rows.map(normalizePlan);
}

export async function getUserEntitlements(userId: number): Promise<UserEntitlements> {
  const sql = getSql();
  const now = new Date();
  const dayWindow = getIndiaDayWindow(now);
  const monthWindow = getUtcMonthWindow(now);

  const [planRows, adminRows, subscriptionRows, dailyUsageRows, monthlyUsageRows] = await Promise.all([
    sql`
      SELECT code, name, status, monthly_price_inr, regular_price_inr, daily_email_limit, reply_draft_limit, monthly_ai_allowance, features
      FROM plans
    `,
    sql`
      SELECT plan_code, starts_at, ends_at, is_active
      FROM admin_entitlements
      WHERE user_id = ${userId}
        AND is_active = TRUE
        AND starts_at <= NOW()
        AND (ends_at IS NULL OR ends_at > NOW())
      ORDER BY starts_at DESC, id DESC
      LIMIT 1
    `,
    sql`
      SELECT plan_code, status, provider_subscription_id, current_period_start, current_period_end, grace_period_until, cancel_at_period_end
      FROM subscriptions
      WHERE user_id = ${userId}
      ORDER BY updated_at DESC, id DESC
      LIMIT 1
    `,
    sql`
      SELECT COALESCE(SUM(amount), 0)::int AS total
      FROM usage_ledger
      WHERE user_id = ${userId}
        AND usage_type = 'emails_processed'
        AND created_at >= ${dayWindow.start.toISOString()}
        AND created_at < ${dayWindow.end.toISOString()}
    `,
    sql`
      SELECT usage_type, COALESCE(SUM(amount), 0)::int AS total
      FROM usage_ledger
      WHERE user_id = ${userId}
        AND usage_type IN ('ai_email_analysis', 'ai_reply_generation', 'commitment_scan')
        AND created_at >= ${monthWindow.start.toISOString()}
        AND created_at < ${monthWindow.end.toISOString()}
      GROUP BY usage_type
    `,
  ]);

  const planMap = { ...FALLBACK_PLANS };
  for (const row of planRows as BillingPlan[]) {
    planMap[row.code] = normalizePlan(row);
  }

  const monthlyUsage = new Map((monthlyUsageRows as Array<{ usage_type: UsageType; total: number }>).map((row) => [row.usage_type, Number(row.total)]));
  const usage: UsageSnapshot = {
    emailsProcessedToday: Number((dailyUsageRows as Array<{ total: number }>)[0]?.total ?? 0),
    aiEmailAnalysisThisMonth: monthlyUsage.get("ai_email_analysis") ?? 0,
    aiReplyGenerationThisMonth: monthlyUsage.get("ai_reply_generation") ?? 0,
    commitmentScanThisMonth: monthlyUsage.get("commitment_scan") ?? 0,
  };

  return resolveUserEntitlements({
    plans: planMap,
    adminEntitlement: (adminRows as AdminEntitlementRow[])[0] ?? null,
    subscription: (subscriptionRows as SubscriptionRow[])[0] ?? null,
    usage,
    now,
  });
}

export async function recordUsage(userId: number, usageType: UsageType, amount: number, source = "system", metadata: Record<string, unknown> = {}) {
  if (amount <= 0) {
    return;
  }

  const sql = getSql();
  await sql`
    INSERT INTO usage_ledger (user_id, usage_type, amount, source, metadata)
    VALUES (${userId}, ${usageType}, ${amount}, ${source}, ${JSON.stringify(metadata)}::jsonb)
  `;
}
