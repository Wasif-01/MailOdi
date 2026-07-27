import { beforeEach, describe, expect, it, vi } from "vitest";

const user = {
  id: 42,
  clerk_user_id: "user_42",
  email: "owner@example.com",
};

describe("MailOdi viewed message persistence", () => {
  beforeEach(() => vi.resetModules());

  it("normalizes database viewed timestamps to serializable ISO strings or null", async () => {
    const { normalizeViewedAt } = await import("@/lib/message-viewed");

    expect(normalizeViewedAt(new Date("2026-07-27T10:00:00+05:30"))).toBe("2026-07-27T04:30:00.000Z");
    expect(normalizeViewedAt("2026-07-27 10:00:00+05:30")).toBe("2026-07-27T04:30:00.000Z");
    expect(normalizeViewedAt(null)).toBeNull();
    expect(normalizeViewedAt("invalid")).toBeNull();
  });

  it("updates only viewed_at for a message owned by the current user", async () => {
    const queries: string[] = [];
    const sql = (strings: TemplateStringsArray) => {
      const query = strings.join("?");
      queries.push(query);
      if (query.includes("UPDATE gmail_messages") && query.includes("SET viewed_at")) {
        return Promise.resolve([{
          id: 7,
          viewed_at: "2026-07-27T10:00:00.000Z",
          reviewed_at: null,
          resolved_at: null,
          label_ids: ["INBOX", "UNREAD"],
        }]);
      }
      return Promise.resolve([]);
    };

    vi.doMock("@/lib/db", () => ({ getSql: () => sql }));
    const { markGmailMessageViewed } = await import("@/lib/gmail-messages");
    const result = await markGmailMessageViewed(user.id, 7);
    const mutation = queries.find((query) => query.includes("SET viewed_at")) ?? "";

    expect(result).toMatchObject({ id: 7, reviewed_at: null, label_ids: ["INBOX", "UNREAD"] });
    expect(mutation).toContain("viewed_at = COALESCE(viewed_at, NOW())");
    expect(mutation).toContain("AND user_id =");
    expect(mutation).not.toContain("SET reviewed_at");
    expect(mutation).not.toContain("label_ids =");
  });

  async function loadRoute(currentUser: typeof user | null, markResult: object | null = { id: 7 }) {
    const markGmailMessageViewed = vi.fn().mockResolvedValue(markResult);
    vi.doMock("@/lib/users", () => ({ getCurrentMailodiUser: vi.fn().mockResolvedValue(currentUser) }));
    vi.doMock("@/lib/gmail-messages", () => ({ markGmailMessageViewed }));
    vi.doMock("@/lib/rate-limit", () => ({
      enforceRateLimit: vi.fn().mockResolvedValue({ allowed: true }),
      rateLimitResponse: vi.fn(),
    }));
    const route = await import("@/app/api/gmail/messages/[id]/viewed/route");
    return { route, markGmailMessageViewed };
  }

  it("lets an authenticated owner mark a message viewed repeatedly", async () => {
    const { route, markGmailMessageViewed } = await loadRoute(user);
    const context = { params: Promise.resolve({ id: "7" }) };
    const first = await route.POST(new Request("https://www.mailodi.com/api/gmail/messages/7/viewed", { method: "POST" }), context);
    const second = await route.POST(new Request("https://www.mailodi.com/api/gmail/messages/7/viewed", { method: "POST" }), context);

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(markGmailMessageViewed).toHaveBeenNthCalledWith(1, user.id, 7);
    expect(markGmailMessageViewed).toHaveBeenNthCalledWith(2, user.id, 7);
  });

  it("rejects unauthenticated and non-owned message updates", async () => {
    const unauthenticated = await loadRoute(null);
    expect((await unauthenticated.route.POST(
      new Request("https://www.mailodi.com/api/gmail/messages/7/viewed", { method: "POST" }),
      { params: Promise.resolve({ id: "7" }) },
    )).status).toBe(401);

    vi.resetModules();
    const notOwned = await loadRoute(user, null);
    expect((await notOwned.route.POST(
      new Request("https://www.mailodi.com/api/gmail/messages/999/viewed", { method: "POST" }),
      { params: Promise.resolve({ id: "999" }) },
    )).status).toBe(404);
  });

  it("rejects malformed message IDs before querying message ownership", async () => {
    const { route, markGmailMessageViewed } = await loadRoute(user);
    const response = await route.POST(
      new Request("https://www.mailodi.com/api/gmail/messages/7-invalid/viewed", { method: "POST" }),
      { params: Promise.resolve({ id: "7-invalid" }) },
    );

    expect(response.status).toBe(400);
    expect(markGmailMessageViewed).not.toHaveBeenCalled();
  });
});
