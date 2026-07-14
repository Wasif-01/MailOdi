import { describe, expect, it } from "vitest";
import { FALLBACK_PLANS, getPlanDisplayLabel, isSubscriptionEntitling, resolveUserEntitlements, type UsageSnapshot } from "@/lib/billing";

const emptyUsage: UsageSnapshot = {
  emailsProcessedToday: 0,
  aiEmailAnalysisThisMonth: 0,
  aiReplyGenerationThisMonth: 0,
  commitmentScanThisMonth: 0,
};

const now = new Date("2026-07-14T10:00:00.000Z");

describe("billing entitlements", () => {
  it("admin override beats paid subscription", () => {
    const entitlements = resolveUserEntitlements({
      plans: FALLBACK_PLANS,
      adminEntitlement: { plan_code: "standard", starts_at: "2026-01-01T00:00:00.000Z", ends_at: null, is_active: true },
      subscription: { plan_code: "free", status: "active", current_period_end: null, grace_period_until: null },
      usage: emptyUsage,
      now,
    });

    expect(entitlements.plan).toBe("standard");
    expect(entitlements.source).toBe("admin_override");
    expect(entitlements.dailyEmailLimit).toBe(50);
  });

  it("paid subscription beats Free fallback", () => {
    const entitlements = resolveUserEntitlements({
      subscription: { plan_code: "standard", status: "active", current_period_end: "2026-08-01T00:00:00.000Z", grace_period_until: null },
      usage: emptyUsage,
      now,
    });

    expect(entitlements.plan).toBe("standard");
    expect(entitlements.source).toBe("subscription");
  });

  it("expired override is ignored", () => {
    const entitlements = resolveUserEntitlements({
      adminEntitlement: { plan_code: "standard", starts_at: "2026-01-01T00:00:00.000Z", ends_at: "2026-07-01T00:00:00.000Z", is_active: true },
      usage: emptyUsage,
      now,
    });

    expect(entitlements.plan).toBe("free");
    expect(entitlements.source).toBe("free");
  });

  it("cancelled or expired subscriptions fall back to Free", () => {
    for (const status of ["cancelled", "expired"] as const) {
      const entitlements = resolveUserEntitlements({
        subscription: { plan_code: "standard", status, current_period_end: null, grace_period_until: null },
        usage: emptyUsage,
        now,
      });

      expect(entitlements.plan).toBe("free");
      expect(entitlements.source).toBe("free");
      expect(entitlements.subscriptionStatus).toBe(status);
    }
  });

  it("treats active grace period as entitling", () => {
    expect(isSubscriptionEntitling({ plan_code: "standard", status: "grace_period", current_period_end: null, grace_period_until: "2026-07-15T00:00:00.000Z" }, now)).toBe(true);

    const entitlements = resolveUserEntitlements({
      subscription: { plan_code: "standard", status: "grace_period", current_period_end: null, grace_period_until: "2026-07-15T00:00:00.000Z" },
      usage: emptyUsage,
      now,
    });

    expect(entitlements.plan).toBe("standard");
    expect(entitlements.subscriptionStatus).toBe("grace_period");
  });

  it("keeps cancelled-at-period-end subscription active until current period end", () => {
    const entitlements = resolveUserEntitlements({
      subscription: {
        plan_code: "standard",
        status: "active",
        current_period_end: "2026-08-01T00:00:00.000Z",
        grace_period_until: null,
        cancel_at_period_end: true,
      },
      usage: emptyUsage,
      now,
    });

    expect(entitlements.plan).toBe("standard");
    expect(entitlements.cancelAtPeriodEnd).toBe(true);
    expect(getPlanDisplayLabel(entitlements)).toContain("Standard (Active until");
  });

  it("falls back to Free after cancelled-at-period-end subscription period passes", () => {
    const entitlements = resolveUserEntitlements({
      subscription: {
        plan_code: "standard",
        status: "active",
        current_period_end: "2026-07-01T00:00:00.000Z",
        grace_period_until: null,
        cancel_at_period_end: true,
      },
      usage: emptyUsage,
      now,
    });

    expect(entitlements.plan).toBe("free");
    expect(entitlements.source).toBe("free");
    expect(entitlements.subscriptionStatus).toBe("active");
  });

  it("founder receives Standard through override shape", () => {
    const entitlements = resolveUserEntitlements({
      adminEntitlement: { plan_code: "standard", starts_at: "2026-07-14T00:00:00.000Z", ends_at: null, is_active: true },
      usage: emptyUsage,
      now,
    });

    expect(entitlements.planName).toBe("Standard");
    expect(entitlements.source).toBe("admin_override");
    expect(entitlements.pricing.monthlyPriceInr).toBe(149);
  });

  it("unknown or missing billing records safely fall back to Free", () => {
    const entitlements = resolveUserEntitlements({ usage: emptyUsage, now });

    expect(entitlements.plan).toBe("free");
    expect(entitlements.dailyEmailLimit).toBe(20);
    expect(entitlements.monthlyAIAllowance).toBe(0);
  });

  it("calculates daily limit remaining", () => {
    const entitlements = resolveUserEntitlements({
      adminEntitlement: { plan_code: "standard", starts_at: "2026-01-01T00:00:00.000Z", ends_at: null, is_active: true },
      usage: { ...emptyUsage, emailsProcessedToday: 17 },
      now,
    });

    expect(entitlements.dailyEmailLimit).toBe(50);
    expect(entitlements.usageRemaining.emailsToday).toBe(33);
  });
});
