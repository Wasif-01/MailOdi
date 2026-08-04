import { beforeEach, describe, expect, it, vi } from "vitest";

const user = { id: 42, clerk_user_id: "user_42", email: "owner@example.com" };

function mutationRequest(path: string, values: Record<string, string>, json = true) {
  const body = new FormData();
  Object.entries(values).forEach(([key, value]) => body.set(key, value));
  return new Request(`https://www.mailodi.com${path}`, {
    method: "POST",
    headers: json ? { accept: "application/json" } : undefined,
    body,
  });
}

describe("email reader mutation routes", () => {
  beforeEach(() => vi.resetModules());

  async function loadStateRoute(result: object | null = { id: 7 }) {
    const updateGmailMessageState = vi.fn().mockResolvedValue(result);
    vi.doMock("@/lib/users", () => ({ getCurrentMailodiUser: vi.fn().mockResolvedValue(user) }));
    vi.doMock("@/lib/gmail-messages", () => ({ updateGmailMessageState }));
    vi.doMock("@/lib/rate-limit", () => ({ enforceRateLimit: vi.fn().mockResolvedValue({ allowed: true }) }));
    const route = await import("@/app/api/gmail/messages/[id]/state/route");
    return { route, updateGmailMessageState };
  }

  it("confirms resolve before returning its filtered-dashboard destination", async () => {
    const { route, updateGmailMessageState } = await loadStateRoute();
    const response = await route.POST(
      mutationRequest("/api/gmail/messages/7/state", { action: "resolved", redirectTo: "/dashboard?view=priorities#message-7" }),
      { params: Promise.resolve({ id: "7" }) },
    );

    expect(updateGmailMessageState).toHaveBeenCalledWith(user.id, 7, "resolved");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      ok: true,
      redirectTo: "/dashboard?view=priorities&state=resolved#message-7",
    });
  });

  it("keeps failures in place by returning an accessible client error response", async () => {
    const { route } = await loadStateRoute(null);
    const response = await route.POST(
      mutationRequest("/api/gmail/messages/7/state", { action: "resolved", redirectTo: "/dashboard#message-7" }),
      { params: Promise.resolve({ id: "7" }) },
    );

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "This email could not be found." });
  });

  it("preserves the existing redirect response for non-JavaScript submissions", async () => {
    const { route } = await loadStateRoute();
    const response = await route.POST(
      mutationRequest("/api/gmail/messages/7/state", { action: "reviewed", redirectTo: "/dashboard#message-7" }, false),
      { params: Promise.resolve({ id: "7" }) },
    );

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("https://www.mailodi.com/dashboard?state=reviewed#message-7");
  });

  it("confirms feedback persistence before returning its selected-state destination", async () => {
    const recordMessageFeedback = vi.fn().mockResolvedValue({ id: 1 });
    vi.doMock("@/lib/users", () => ({ getCurrentMailodiUser: vi.fn().mockResolvedValue(user) }));
    vi.doMock("@/lib/message-feedback", () => ({ recordMessageFeedback }));
    vi.doMock("@/lib/rate-limit", () => ({ enforceRateLimit: vi.fn().mockResolvedValue({ allowed: true }) }));
    const route = await import("@/app/api/gmail/messages/[id]/feedback/route");
    const response = await route.POST(
      mutationRequest("/api/gmail/messages/7/feedback", { feedback: "too_high", redirectTo: "/dashboard?view=priorities#message-7" }),
      { params: Promise.resolve({ id: "7" }) },
    );

    expect(recordMessageFeedback).toHaveBeenCalledWith({ userId: user.id, messageId: 7, feedbackType: "too_high" });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      ok: true,
      redirectTo: "/dashboard?view=priorities&state=feedback&feedbackId=7&feedback=too_high#message-7",
    });
  });
});
