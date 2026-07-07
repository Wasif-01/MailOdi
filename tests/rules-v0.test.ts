import { describe, expect, it } from "vitest";
import { detectCategory } from "@/lib/rules/category-score";
import { detectCommitmentRule } from "@/lib/rules/commitment-score";
import { detectDeadline } from "@/lib/rules/deadline-score";
import { analyzePriorityV0 } from "@/lib/rules/priority-v0";
import { assessReplyBlocking } from "@/lib/rules/reply-blocking";
import { assessScamRisk } from "@/lib/rules/scam-risk";
import { scoreSender } from "@/lib/rules/sender-score";
import type { RuleMessage } from "@/lib/rules/types";

const baseMessage: RuleMessage = {
  subject: "Hello",
  fromEmail: "sender@example.com",
  fromName: "Sender",
  snippet: "Just checking in.",
  labelIds: [],
  currentUserEmail: "user@gmail.com",
};

describe("deterministic v0 rule engine", () => {
  it("detects deadline phrases with chrono-node", () => {
    const result = detectDeadline(
      {
        ...baseMessage,
        subject: "Physics book",
        snippet: "Please return my physics book by tomorrow before 5 PM.",
      },
      new Date("2026-07-07T10:00:00+05:30"),
    );

    expect(result.hasDeadline).toBe(true);
    expect(result.urgency).toBe("tomorrow");
    expect(result.scoreBoost).toBeGreaterThanOrEqual(20);
  });

  it("detects categories beyond business emails", () => {
    expect(detectCategory({ ...baseMessage, subject: "Assignment due", snippet: "Submit assignment by Friday." }).category).toBe("student");
    expect(detectCategory({ ...baseMessage, subject: "Doctor appointment", snippet: "Your clinic follow-up visit is today." }).category).toBe("health");
    expect(detectCategory({ ...baseMessage, subject: "Flight booking", snippet: "Your itinerary and ticket are confirmed." }).category).toBe("travel");
  });

  it("detects user commitments from polite request language", () => {
    const result = detectCommitmentRule({
      ...baseMessage,
      subject: "Document request",
      snippet: "Kindly share the signed documents by Friday.",
    });

    expect(result.hasCommitment).toBe(true);
    expect(result.kind).toBe("user_owes");
    expect(result.title).toBe("Send signed contract");
    expect(result.confidence).toBeGreaterThanOrEqual(90);
  });

  it("flags risky money pressure from free email senders", () => {
    const message: RuleMessage = {
      ...baseMessage,
      fromEmail: "dealbroker@gmail.com",
      subject: "Very important business deal",
      snippet: "Within 5 business days you will get 2 million dollars. Pay the processing fee immediately.",
    };
    const sender = scoreSender(message);
    const risk = assessScamRisk(message, sender);

    expect(risk.riskLabel).toBe("high");
    expect(risk.shouldVerifySender).toBe(true);
  });

  it("blocks replies for no-reply, OTP, security, promotion, and high-risk messages", () => {
    const noReply = {
      ...baseMessage,
      fromEmail: "no-reply@example.com",
      subject: "Automated update",
      snippet: "This mailbox is not monitored.",
    } satisfies RuleMessage;
    const noReplySender = scoreSender(noReply);
    const noReplyCategory = detectCategory(noReply);
    const noReplyRisk = assessScamRisk(noReply, noReplySender);

    expect(assessReplyBlocking({ message: noReply, sender: noReplySender, scamRisk: noReplyRisk, category: noReplyCategory }).shouldBlockReply).toBe(true);

    const otp = { ...baseMessage, subject: "001234 is your verification code", snippet: "Enter this one-time code to continue." } satisfies RuleMessage;
    const otpSender = scoreSender(otp);
    const otpCategory = detectCategory(otp);
    const otpRisk = assessScamRisk(otp, otpSender);

    expect(assessReplyBlocking({ message: otp, sender: otpSender, scamRisk: otpRisk, category: otpCategory }).shouldBlockReply).toBe(true);
  });

  it("keeps Free plan priority useful without LLM tokens", () => {
    const result = analyzePriorityV0({
      ...baseMessage,
      fromEmail: "friend@gmail.com",
      fromName: "Riju",
      subject: "Help me",
      snippet: "I am in trouble. Please help me. I am trapped in Kolkata.",
    });

    expect(result.priorityScore).toBeGreaterThanOrEqual(80);
    expect(result.priorityLabel).toBe("urgent");
    expect(result.suggestedAction).toBe("Verify and respond");
    expect(result.confidenceScore).toBeGreaterThan(40);
    expect(result.sender.senderTrustLabel).toBe("verify");
  });
});