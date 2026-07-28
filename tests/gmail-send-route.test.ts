import { beforeEach, describe, expect, it, vi } from "vitest";

const user = { id: 42, email: "owner@example.com" };
const connection = {
  id: 9,
  user_id: 42,
  provider: "gmail",
  provider_account_email: "owner@example.com",
  status: "connected",
  scopes: ["https://www.googleapis.com/auth/gmail.send"],
};

describe("POST /api/gmail/send", () => {
  beforeEach(() => vi.resetModules());

  async function loadRoute({
    sendResult = { id: "sent-1", threadId: "thread-1" },
    sendError,
  }: {
    sendResult?: { id: string; threadId: string | null };
    sendError?: { message: string; code: "gmail_api_failure"; status: number };
  } = {}) {
    const sendGmailMessage = vi.fn();
    vi.doMock("@/lib/users", () => ({ getCurrentMailodiUser: vi.fn().mockResolvedValue(user) }));
    vi.doMock("@/lib/inboxes", () => ({
      getInboxConnection: vi.fn().mockResolvedValue(connection),
      markInboxNeedsReconnect: vi.fn().mockResolvedValue(undefined),
    }));
    vi.doMock("@/lib/rate-limit", () => ({
      enforceRateLimit: vi.fn().mockResolvedValue({ allowed: true }),
      rateLimitResponse: vi.fn(),
    }));
    vi.doMock("@/lib/gmail-send", async (importOriginal) => {
      const actual = await importOriginal<typeof import("@/lib/gmail-send")>();
      if (sendError) {
        sendGmailMessage.mockRejectedValue(new actual.GmailSendError(sendError.message, sendError.code, sendError.status));
      } else {
        sendGmailMessage.mockResolvedValue(sendResult);
      }
      return { ...actual, sendGmailMessage };
    });
    return { route: await import("@/app/api/gmail/send/route"), sendGmailMessage };
  }

  function makeRequest() {
    const formData = new FormData();
    formData.set("to", "recipient@example.com");
    formData.set("cc", "copy@example.com");
    formData.set("subject", "Project update");
    formData.set("textBody", "Attached is the report.");
    formData.set("htmlBody", "<p>Attached is the <strong>report</strong>.</p>");
    formData.append("attachments", new File(["report contents"], "report.txt", { type: "text/plain" }));
    return new Request("https://www.mailodi.com/api/gmail/send", { method: "POST", body: formData });
  }

  it("sends an authenticated message and passes uploaded attachments", async () => {
    const { route, sendGmailMessage } = await loadRoute();
    const response = await route.POST(makeRequest());
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload).toMatchObject({ ok: true, messageId: "sent-1" });
    expect(sendGmailMessage).toHaveBeenCalledWith(expect.objectContaining({
      connection,
      input: expect.objectContaining({
        to: ["recipient@example.com"],
        cc: ["copy@example.com"],
        attachments: [expect.objectContaining({ name: "report.txt", type: "text/plain" })],
      }),
    }));
  });

  it("returns the Gmail failure message to the compose client", async () => {
    const { route } = await loadRoute({
      sendError: { message: "Gmail denied permission to send this email.", code: "gmail_api_failure", status: 403 },
    });
    const response = await route.POST(makeRequest());

    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({
      ok: false,
      code: "GMAIL_SEND_FAILED",
      message: "Gmail denied permission to send this email.",
    });
  });

  it("rejects a connection without send scope before calling Gmail", async () => {
    const { route, sendGmailMessage } = await loadRoute();
    connection.scopes = ["https://www.googleapis.com/auth/gmail.readonly"];
    const response = await route.POST(makeRequest());

    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({
      ok: false,
      code: "GMAIL_SEND_SCOPE_MISSING",
    });
    expect(sendGmailMessage).not.toHaveBeenCalled();
    connection.scopes = ["https://www.googleapis.com/auth/gmail.send"];
  });
});
