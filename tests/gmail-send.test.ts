import { beforeEach, describe, expect, it, vi } from "vitest";

const connection = {
  id: 9,
  user_id: 42,
  provider: "gmail",
  provider_account_email: "owner@example.com",
  status: "connected" as const,
  scopes: ["https://www.googleapis.com/auth/gmail.readonly", "https://www.googleapis.com/auth/gmail.send"],
  access_token_encrypted: "encrypted",
  refresh_token_encrypted: "refresh",
  token_expires_at: "2026-08-01T00:00:00.000Z",
  last_sync_at: null,
  gmail_history_id: null,
  gmail_watch_expires_at: null,
  created_at: "2026-07-01T00:00:00.000Z",
  updated_at: "2026-07-01T00:00:00.000Z",
};

const input = {
  to: ["recipient@example.com"],
  cc: ["copy@example.com"],
  bcc: [],
  subject: "MailOdi test",
  textBody: "Hello from MailOdi",
  htmlBody: "<p>Hello from <strong>MailOdi</strong></p>",
  attachments: [],
};

describe("Gmail sending", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.restoreAllMocks();
  });

  it("builds multipart MIME with uploaded attachments", async () => {
    const { buildGmailMimeMessage } = await import("@/lib/gmail-send");
    const mime = buildGmailMimeMessage({
      ...input,
      attachments: [{
        name: "report.txt",
        type: "text/plain",
        bytes: new TextEncoder().encode("attachment contents"),
      }],
    });

    expect(mime).toContain("Content-Type: multipart/mixed");
    expect(mime).toContain("Content-Type: multipart/alternative");
    expect(mime).toContain('filename="report.txt"');
    expect(mime).toContain(Buffer.from("attachment contents").toString("base64"));
  });

  it("sends the MIME payload through users.messages.send", async () => {
    vi.doMock("@/lib/gmail-sync", () => ({
      getUsableAccessToken: vi.fn().mockResolvedValue("access-token"),
      isGmailReconnectRequiredError: vi.fn().mockReturnValue(false),
    }));
    const fetchImpl = vi.fn().mockResolvedValue(Response.json({ id: "sent-1", threadId: "thread-1" }));
    const { sendGmailMessage } = await import("@/lib/gmail-send");
    const result = await sendGmailMessage({ connection, input, fetchImpl });

    expect(result).toEqual({ id: "sent-1", threadId: "thread-1" });
    expect(fetchImpl).toHaveBeenCalledWith(
      "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
      expect.objectContaining({ method: "POST" }),
    );
    expect(JSON.parse(fetchImpl.mock.calls[0][1].body)).toHaveProperty("raw");
  });

  it("surfaces Gmail API failures without reporting success", async () => {
    vi.doMock("@/lib/gmail-sync", () => ({
      getUsableAccessToken: vi.fn().mockResolvedValue("access-token"),
      isGmailReconnectRequiredError: vi.fn().mockReturnValue(false),
    }));
    const fetchImpl = vi.fn().mockResolvedValue(Response.json(
      { error: { code: 403, message: "Gmail API has not been used", status: "PERMISSION_DENIED" } },
      { status: 403 },
    ));
    const { GmailSendError, sendGmailMessage } = await import("@/lib/gmail-send");

    await expect(sendGmailMessage({ connection, input, fetchImpl })).rejects.toEqual(expect.objectContaining({
      name: GmailSendError.name,
      code: "gmail_api_failure",
      message: "Gmail API has not been used",
    }));
  });

  it("requires reconnect when the OAuth token is expired or revoked", async () => {
    vi.doMock("@/lib/gmail-sync", () => ({
      getUsableAccessToken: vi.fn().mockRejectedValue(new Error("invalid_grant: Token has been expired or revoked")),
      isGmailReconnectRequiredError: vi.fn().mockReturnValue(true),
    }));
    const { sendGmailMessage } = await import("@/lib/gmail-send");

    await expect(sendGmailMessage({ connection, input })).rejects.toEqual(expect.objectContaining({
      code: "reconnect_required",
      message: "Reconnect Gmail to enable sending.",
    }));
  });
});
