import { describe, expect, it } from "vitest";
import { shouldShowDashboardOnboarding } from "@/lib/dashboard-onboarding";
import { getMessageStateRedirect } from "@/lib/message-state-redirect";

describe("dashboard onboarding visibility", () => {
  it("shows onboarding for a new user without Gmail", () => {
    expect(shouldShowDashboardOnboarding({ inboxConnection: null })).toBe(true);
  });

  it("shows onboarding for a connected user before the first sync", () => {
    expect(shouldShowDashboardOnboarding({
      inboxConnection: { status: "connected", last_sync_at: null },
    })).toBe(true);
  });

  it("hides onboarding for a previously synced user with zero current priorities", () => {
    expect(shouldShowDashboardOnboarding({
      inboxConnection: { status: "connected", last_sync_at: "2026-07-15T14:10:41.433Z" },
    })).toBe(false);
  });

  it("does not infer onboarding from a temporary cached connection read failure", () => {
    expect(shouldShowDashboardOnboarding({
      inboxConnection: null,
      connectionReadFailed: true,
    })).toBe(false);
  });

  it("remove then restore returns to the active restored email without onboarding", () => {
    const establishedInbox = { status: "connected", last_sync_at: "2026-07-15T14:10:41.433Z" };
    expect(getMessageStateRedirect({
      redirectTo: "/dashboard?view=resolved#priorities",
      state: "active",
      messageId: 42,
    })).toBe("/dashboard?state=active#message-42");
    expect(shouldShowDashboardOnboarding({ inboxConnection: establishedInbox })).toBe(false);
  });

  it("resolved and active query changes do not affect established onboarding state", () => {
    const establishedInbox = { status: "connected", last_sync_at: "2026-07-15T14:10:41.433Z" };
    expect(getMessageStateRedirect({
      redirectTo: "/dashboard?view=priorities#priorities",
      state: "resolved",
      messageId: 42,
    })).toBe("/dashboard?view=priorities&state=resolved#priorities");
    expect(shouldShowDashboardOnboarding({ inboxConnection: establishedInbox })).toBe(false);
  });
});
