import crypto from "node:crypto";
import { describe, expect, it } from "vitest";
import { FALLBACK_PLANS, isSubscriptionEntitling, resolveUserEntitlements, type UsageSnapshot } from "@/lib/billing";
import { buildRazorpayCustomerRequest, getBillingEventInsertStatus, mapRazorpayEventToSubscriptionPatch, verifyRazorpayWebhookSignature } from "@/lib/razorpay";

const emptyUsage: UsageSnapshot = {
  emailsProcessedToday: 0,
  aiEmailAnalysisThisMonth: 0,
  aiReplyGenerationThisMonth: 0,
  commitmentScanThisMonth: 0,
};

const now = new Date("2026-07-14T10:00:00.000Z");
const futureUnix = Math.floor(new Date("2026-08-14T10:00:00.000Z").getTime() / 1000);
const pastUnix = Math.floor(new Date("2026-07-01T10:00:00.000Z").getTime() / 1000);

function signedBody(body: string, secret: string) {
  return crypto.createHmac("sha256", secret).update(body).digest("hex");
}

function subscriptionPayload(event: string, currentEnd = futureUnix) {
  return {
    event,
    payload: {
      subscription: {
        entity: {
          id: "sub_test_123",
          status: "active",
          customer_id: "cust_test_123",
          current_start: Math.floor(now.getTime() / 1000),
          current_end: currentEnd,
          notes: { mailodi_user_id: "567", mailodi_plan: "standard" },
        },
      },
    },
  };
}

describe("Razorpay Test Mode billing", () => {
  it("accepts a valid webhook signature", () => {
    const rawBody = JSON.stringify({ event: "subscription.activated" });
    const secret = "test_webhook_secret";
    const signature = signedBody(rawBody, secret);

    expect(verifyRazorpayWebhookSignature(rawBody, signature, secret)).toBe(true);
  });

  it("rejects an invalid webhook signature", () => {
    expect(verifyRazorpayWebhookSignature("{}", "deadbeef", "test_webhook_secret")).toBe(false);
  });

  it("classifies duplicate events without processing again", () => {
    expect(getBillingEventInsertStatus(true)).toBe("processed");
    expect(getBillingEventInsertStatus(false)).toBe("duplicate");
  });

  it("maps subscription activation to Standard access", () => {
    const patch = mapRazorpayEventToSubscriptionPatch(subscriptionPayload("subscription.activated"), now);
    expect(patch?.status).toBe("active");

    const entitlements = resolveUserEntitlements({
      plans: FALLBACK_PLANS,
      subscription: {
        plan_code: "standard",
        status: patch?.status ?? "none",
        provider_subscription_id: patch?.providerSubscriptionId,
        current_period_start: patch?.currentPeriodStart?.toISOString() ?? null,
        current_period_end: patch?.currentPeriodEnd?.toISOString() ?? null,
        grace_period_until: patch?.gracePeriodUntil?.toISOString() ?? null,
      },
      usage: emptyUsage,
      now,
    });

    expect(entitlements.plan).toBe("standard");
    expect(entitlements.source).toBe("subscription");
  });

  it("starts a grace period after failed payment", () => {
    const payload = {
      event: "payment.failed",
      payload: {
        payment: {
          entity: {
            id: "pay_failed_123",
            subscription_id: "sub_test_123",
            customer_id: "cust_test_123",
            notes: { mailodi_user_id: "567" },
          },
        },
      },
    };
    const patch = mapRazorpayEventToSubscriptionPatch(payload, now);

    expect(patch?.status).toBe("grace_period");
    expect(isSubscriptionEntitling({ plan_code: "standard", status: "grace_period", current_period_end: null, grace_period_until: patch?.gracePeriodUntil?.toISOString() ?? null }, now)).toBe(true);
  });

  it("maps pending subscription state to a grace period", () => {
    const patch = mapRazorpayEventToSubscriptionPatch(subscriptionPayload("subscription.pending"), now);

    expect(patch?.status).toBe("grace_period");
    expect(patch?.gracePeriodUntil?.getTime()).toBe(now.getTime() + 3 * 24 * 60 * 60 * 1000);
  });

  it("keeps Standard after cancellation until current period end", () => {
    const patch = mapRazorpayEventToSubscriptionPatch(subscriptionPayload("subscription.cancelled"), now);

    expect(patch?.status).toBe("active");
    expect(patch?.cancelAtPeriodEnd).toBe(true);

    const entitlements = resolveUserEntitlements({
      subscription: {
        plan_code: "standard",
        status: patch?.status ?? "none",
        current_period_end: patch?.currentPeriodEnd?.toISOString() ?? null,
        grace_period_until: null,
        cancel_at_period_end: patch?.cancelAtPeriodEnd,
      },
      usage: emptyUsage,
      now,
    });

    expect(entitlements.plan).toBe("standard");
    expect(entitlements.cancelAtPeriodEnd).toBe(true);
  });

  it("falls back to Free after completed subscription period has passed", () => {
    const patch = mapRazorpayEventToSubscriptionPatch(subscriptionPayload("subscription.completed", pastUnix), now);
    const entitlements = resolveUserEntitlements({
      subscription: { plan_code: "standard", status: patch?.status ?? "none", current_period_end: patch?.currentPeriodEnd?.toISOString() ?? null, grace_period_until: null },
      usage: emptyUsage,
      now,
    });

    expect(patch?.status).toBe("expired");
    expect(entitlements.plan).toBe("free");
  });

  it("founder override still wins over Razorpay", () => {
    const entitlements = resolveUserEntitlements({
      adminEntitlement: { plan_code: "standard", starts_at: "2026-01-01T00:00:00.000Z", ends_at: null, is_active: true },
      subscription: { plan_code: "free", status: "active", current_period_end: futureUnix.toString(), grace_period_until: null },
      usage: emptyUsage,
      now,
    });

    expect(entitlements.plan).toBe("standard");
    expect(entitlements.source).toBe("admin_override");
  });

  it("frontend success alone does not grant access", () => {
    const entitlements = resolveUserEntitlements({
      subscription: { plan_code: "standard", status: "created", current_period_end: null, grace_period_until: null },
      usage: emptyUsage,
      now,
    });

    expect(entitlements.plan).toBe("free");
    expect(entitlements.source).toBe("free");
    expect(entitlements.subscriptionStatus).toBe("created");
  });

  it("documents idempotent customer creation for an existing merchant customer", () => {
    const customerRequest = buildRazorpayCustomerRequest({ userId: 567, email: "founder@example.com", name: "Founder" });
    expect(customerRequest.fail_existing).toBe(0);
    expect(customerRequest.notes.mailodi_user_id).toBe("567");
  });
});
