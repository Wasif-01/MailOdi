import { describe, expect, it } from "vitest";
import { assessSenderTrust } from "@/lib/sender-trust";

describe("assessSenderTrust", () => {
  it("trusts known provider domains", () => {
    const result = assessSenderTrust({
      fromEmail: "security@google.com",
      fromName: "Google",
      subject: "Security alert",
      snippet: "New sign-in to your account.",
      currentUserEmail: "user@gmail.com",
    });

    expect(result.senderTrustLabel).toBe("trusted");
    expect(result.senderTrustScore).toBeGreaterThanOrEqual(80);
  });

  it("flags mismatched reply-to domains as risky", () => {
    const result = assessSenderTrust({
      fromEmail: "support@trusted-company.com",
      replyToEmail: "cashout@gmail.com",
      fromName: "Support",
      subject: "Payment update",
      snippet: "Reply here to receive funds.",
      currentUserEmail: "user@gmail.com",
    });

    expect(result.senderTrustLabel).toBe("risky");
    expect(result.senderTrustReason).toContain("reply-to domain");
  });

  it("asks verification for distress messages from free email senders", () => {
    const result = assessSenderTrust({
      fromEmail: "friend@gmail.com",
      fromName: "Friend",
      subject: "Help me",
      snippet: "I am trapped and need help.",
      currentUserEmail: "user@gmail.com",
    });

    expect(result.senderTrustLabel).toBe("verify");
    expect(result.senderTrustReason).toContain("verify identity");
  });
});