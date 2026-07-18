import { describe, expect, it } from "vitest";
import { buildDraftResult, detectReplyDraftCategory, type ReplyDraftMessage } from "@/app/dashboard/reply-draft";

const baseMessage: ReplyDraftMessage = {
  gmailMessageId: "msg_123",
  gmailThreadId: "thread_456",
  subject: "Hello",
  fromEmail: "sender@example.com",
  fromName: "Sender",
  snippet: "Just checking in.",
  priorityScore: 50,
  priorityReason: null,
  senderTrustLabel: "trusted",
  senderTrustReason: null,
  suggestedAction: null,
};

describe("Reply Draft v0", () => {
  it("does not treat project reports as health emails", () => {
    const message: ReplyDraftMessage = {
      ...baseMessage,
      subject: "MAILODI FINAL PIPELINE TEST",
      fromEmail: "iu2426383@gmail.com",
      fromName: "Ui Iu",
      snippet: "Hi Wasif, Please send me the final project report by tomorrow evening. Thanks, Test Sender",
      priorityReason: "request includes a deadline.",
      senderTrustLabel: "verify",
      senderTrustReason: "free email sender, verify if money or business terms are involved.",
      suggestedAction: "Verify sender",
    };

    const result = buildDraftResult(message);

    expect(detectReplyDraftCategory(message)).toBe("student");
    expect(result.shouldDraft).toBe(true);
    expect(result.label).toBe("Student");
    expect(result.draft).toContain("final project report");
    expect(result.draft).toContain("by tomorrow evening");
    expect(result.draft).not.toMatch(/doctor|clinic|medical|emergency services/i);
  });

  it("keeps explicit medical reports in the health template", () => {
    const message: ReplyDraftMessage = {
      ...baseMessage,
      subject: "Medical report follow-up",
      fromName: "Clinic Desk",
      snippet: "Please review the medical report before your doctor appointment.",
    };

    const result = buildDraftResult(message);

    expect(result.category).toBe("healthcare");
    expect(result.draft).toMatch(/medical details|doctor|clinic/i);
  });

  it("continues blocking no-reply senders", () => {
    const result = buildDraftResult({
      ...baseMessage,
      fromEmail: "no-reply@example.com",
      snippet: "This is an automated message. Please do not reply.",
    });

    expect(result.category).toBe("noreply");
    expect(result.shouldDraft).toBe(false);
    expect(result.blockReason).toMatch(/no-reply/i);
  });
});
