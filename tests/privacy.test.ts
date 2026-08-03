import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFile } from "node:fs/promises";

const currentUser = {
  id: 567,
  clerk_user_id: "user_founder",
  email: "founder@example.com",
  first_name: "Founder",
  last_name: null,
  image_url: null,
  plan: "standard" as const,
  daily_sync_limit: 50,
  daily_sync_used: 3,
  sync_usage_date: "2026-07-15",
  created_at: "2026-06-27T09:28:17.219Z",
  updated_at: "2026-07-15T13:31:47.216Z",
};

describe("privacy data helpers", () => {
  beforeEach(() => vi.resetModules());

  it("exports current-schema data and excludes OAuth tokens and private billing payloads", async () => {
    const queries: string[] = [];
    const rows = [
      [{ id: 1, provider: "gmail", created_at: new Date("2026-07-15T00:00:00Z") }],
      [{ id: 2, subject: "Hello" }],
      [], [], [], [], [], [{ usage_type: "emails_processed", metadata: { source: "sync" } }],
    ];
    const sql = (strings: TemplateStringsArray) => {
      queries.push(strings.join("?"));
      return Promise.resolve(rows[queries.length - 1]);
    };

    vi.doMock("@/lib/db", () => ({ getSql: () => sql }));
    vi.doMock("@/lib/inboxes", () => ({ getInboxConnection: vi.fn() }));
    vi.doMock("@/lib/crypto", () => ({ decryptSecret: vi.fn() }));
    const { exportUserData } = await import("@/lib/privacy");
    const exported = await exportUserData(currentUser);
    const json = JSON.stringify(exported);

    expect(json).toContain("Hello");
    expect(json).not.toContain("access_token_encrypted");
    expect(json).not.toContain("refresh_token_encrypted");
    expect(json).not.toContain("billing_events");
    expect(queries.every((query) => query.includes("user_id =") || query.includes("WHERE user_id ="))).toBe(true);
  });

  it("deletes user-owned records in one transaction", async () => {
    const transactionQueries: string[] = [];
    const sql = Object.assign(vi.fn(), {
      transaction: vi.fn(async (build: (tx: (strings: TemplateStringsArray) => unknown) => unknown[]) => {
        const tx = (strings: TemplateStringsArray) => {
          transactionQueries.push(strings.join("?"));
          return { query: strings.join("?") };
        };
        const queries = build(tx);
        return queries.map((_, index) => index === 0 ? [{ id: 42 }] : []);
      }),
    });

    vi.doMock("@/lib/db", () => ({ getSql: () => sql }));
    vi.doMock("@/lib/inboxes", () => ({ getInboxConnection: vi.fn().mockResolvedValue(null) }));
    vi.doMock("@/lib/crypto", () => ({ decryptSecret: vi.fn() }));
    const { deleteUserData } = await import("@/lib/privacy");

    await expect(deleteUserData(currentUser)).resolves.toBe("42");
    expect(sql.transaction).toHaveBeenCalledOnce();
    expect(transactionQueries.join("\n")).toContain("DELETE FROM gmail_messages");
    expect(transactionQueries.join("\n")).toContain("DELETE FROM subscriptions");
    expect(transactionQueries.join("\n")).toContain("DELETE FROM background_jobs");
    expect(transactionQueries.join("\n")).toContain("DELETE FROM users");
    expect(transactionQueries.join("\n")).not.toContain("notifications");
    expect(transactionQueries.join("\n")).not.toContain("push_subscriptions");
  });

  it("retires legacy notification tables from the canonical migrated schema", async () => {
    const migration = await readFile("migrations/0007_retire_legacy_notifications.sql", "utf8");

    expect(migration).toContain("DROP TABLE IF EXISTS push_subscriptions;");
    expect(migration).toContain("DROP TABLE IF EXISTS notifications;");
    expect(migration).not.toContain("CASCADE");
  });
});

describe("privacy route authentication and ownership", () => {
  beforeEach(() => vi.resetModules());

  async function loadExportRoute(user: typeof currentUser | null) {
    const exportUserData = vi.fn().mockResolvedValue({ user: { id: user?.id } });
    vi.doMock("@/lib/users", () => ({ getCurrentMailodiUser: vi.fn().mockResolvedValue(user) }));
    vi.doMock("@/lib/privacy", () => ({ exportUserData }));
    vi.doMock("@/lib/rate-limit", () => ({
      enforceRateLimit: vi.fn().mockResolvedValue({ allowed: true }),
      rateLimitResponse: vi.fn(),
    }));
    const route = await import("@/app/api/privacy/export/route");
    return { route, exportUserData };
  }

  async function loadDeleteRoute(user: typeof currentUser | null) {
    const deleteUserData = vi.fn().mockResolvedValue("42");
    vi.doMock("@/lib/users", () => ({ getCurrentMailodiUser: vi.fn().mockResolvedValue(user) }));
    vi.doMock("@/lib/privacy", () => ({ deleteUserData }));
    vi.doMock("@/lib/rate-limit", () => ({
      enforceRateLimit: vi.fn().mockResolvedValue({ allowed: true }),
      rateLimitResponse: vi.fn(),
    }));
    const route = await import("@/app/api/privacy/delete/route");
    return { route, deleteUserData };
  }

  it("authenticated export succeeds for the session user", async () => {
    const { route, exportUserData } = await loadExportRoute(currentUser);
    const response = await route.GET(new Request("https://www.mailodi.com/api/privacy/export?userId=999"));
    expect(response.status).toBe(200);
    expect(exportUserData).toHaveBeenCalledWith(currentUser);
  });

  it("unauthenticated export is rejected", async () => {
    const { route } = await loadExportRoute(null);
    expect((await route.GET(new Request("https://www.mailodi.com/api/privacy/export"))).status).toBe(401);
  });

  it("authenticated confirmed deletion succeeds for the session user only", async () => {
    const { route, deleteUserData } = await loadDeleteRoute(currentUser);
    const body = new URLSearchParams({ confirmation: "DELETE", userId: "999" });
    const response = await route.POST(new Request("https://www.mailodi.com/api/privacy/delete", { method: "POST", body }));
    expect(response.status).toBe(200);
    expect(deleteUserData).toHaveBeenCalledWith(currentUser);
  });

  it("rejects deletion without explicit confirmation", async () => {
    const { route, deleteUserData } = await loadDeleteRoute(currentUser);
    const response = await route.POST(new Request("https://www.mailodi.com/api/privacy/delete", { method: "POST", body: new URLSearchParams() }));
    expect(response.status).toBe(400);
    expect(deleteUserData).not.toHaveBeenCalled();
  });

  it("unauthenticated deletion is rejected", async () => {
    const { route } = await loadDeleteRoute(null);
    const response = await route.POST(new Request("https://www.mailodi.com/api/privacy/delete", { method: "POST", body: new URLSearchParams({ confirmation: "DELETE" }) }));
    expect(response.status).toBe(401);
  });
});
