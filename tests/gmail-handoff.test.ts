import { describe, expect, it } from "vitest";
import { buildGmailReplyUrl, buildOpenInGmailUrl, normalizeReplySubject } from "@/lib/gmail-handoff";

describe("Gmail handoff URLs", () => {
  it("opens a Gmail thread when available and falls back to the message", () => {
    expect(buildOpenInGmailUrl({ gmailMessageId: "msg_123", gmailThreadId: "thread_456" }))
      .toBe("https://mail.google.com/mail/u/0/#all/thread_456");
    expect(buildOpenInGmailUrl({ gmailMessageId: "msg_123", gmailThreadId: null }))
      .toBe("https://mail.google.com/mail/u/0/#all/msg_123");
  });

  it("falls back to the Gmail inbox for invalid message identifiers", () => {
    expect(buildOpenInGmailUrl({ gmailMessageId: "bad/id", gmailThreadId: null }))
      .toBe("https://mail.google.com/mail/u/0/#inbox");
    expect(buildOpenInGmailUrl({ gmailMessageId: null, gmailThreadId: null }))
      .toBe("https://mail.google.com/mail/u/0/#inbox");
  });

  it("prefills recipient, reply subject, and edited body", () => {
    const href = buildGmailReplyUrl({
      body: "Thanks — I will review this.",
      recipient: "sender@example.com",
      subject: "Project update",
    });
    const url = new URL(href!);

    expect(url.origin).toBe("https://mail.google.com");
    expect(url.searchParams.get("view")).toBe("cm");
    expect(url.searchParams.get("to")).toBe("sender@example.com");
    expect(url.searchParams.get("su")).toBe("Re: Project update");
    expect(url.searchParams.get("body")).toBe("Thanks — I will review this.");
  });

  it("preserves an existing Re subject without duplicating it", () => {
    expect(normalizeReplySubject("Re: Project update")).toBe("Re: Project update");
    expect(normalizeReplySubject("re: Project update")).toBe("re: Project update");
  });

  it("includes Gmail reply mode and thread context when available", () => {
    const href = buildGmailReplyUrl({
      body: "Reply body",
      gmailThreadId: "thread_456",
      recipient: "sender@example.com",
      subject: "Hello",
    });
    const url = new URL(href!);

    expect(url.searchParams.get("th")).toBe("thread_456");
    expect(url.searchParams.get("rm")).toBe("1");
  });

  it("rejects missing or invalid recipients", () => {
    expect(buildGmailReplyUrl({ body: "Reply", recipient: null, subject: "Hello" })).toBeNull();
    expect(buildGmailReplyUrl({ body: "Reply", recipient: "not-an-email", subject: "Hello" })).toBeNull();
  });
});
