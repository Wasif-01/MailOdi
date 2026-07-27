import { describe, expect, it } from "vitest";
import { detectCommitmentFromMessage, detectCompletionSignalFromMessage, getCommitmentDueState, normalizeCommitmentSummary, parseCommitmentDueDate } from "@/lib/commitments";
import type { GmailMessage } from "@/lib/gmail-messages";

function message(overrides: Partial<GmailMessage>): GmailMessage {
  return {
    id: 1,
    user_id: 10,
    inbox_connection_id: 20,
    gmail_message_id: "gmail-1",
    gmail_thread_id: null,
    subject: null,
    from_email: "rahul@example.com",
    from_name: "Rahul",
    snippet: null,
    label_ids: [],
    priority_score: null,
    priority_label: null,
    priority_reason: null,
    suggested_action: null,
    sender_trust_score: null,
    sender_trust_label: null,
    sender_trust_reason: null,
    feedback_type: null,
    feedback_at: null,
    viewed_at: null,
    reviewed_at: null,
    resolved_at: null,
    gmail_internal_date: null,
    synced_at: new Date().toISOString(),
    internal_date: null,
    received_at: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    ...overrides,
  };
}

describe("detectCommitmentFromMessage", () => {
  it("detects casual return-book requests with a deadline", () => {
    const result = detectCommitmentFromMessage(message({
      subject: "Book return",
      snippet: "Hey Wasif, you have to give my physics book by tomorrow.",
    }));

    expect(result).not.toBeNull();
    expect(result?.kind).toBe("user_owes");
    expect(result?.title).toBe("Return book");
    expect(result?.confidence).toBeGreaterThanOrEqual(90);
    expect(result?.dueDate).toBeInstanceOf(Date);
  });

  it("detects waiting-on-other promises", () => {
    const result = detectCommitmentFromMessage(message({
      subject: "Proposal update",
      snippet: "I will send the proposal by Friday.",
      from_name: "Client",
    }));

    expect(result).not.toBeNull();
    expect(result?.kind).toBe("waiting_on_other");
    expect(result?.title).toBe("Waiting for Client");
  });


  it("classifies due states for daily planning", () => {
    const reference = new Date("2026-07-08T10:00:00+05:30");

    expect(getCommitmentDueState(new Date("2026-07-07T10:00:00+05:30"), reference)).toBe("overdue");
    expect(getCommitmentDueState(new Date("2026-07-08T18:00:00+05:30"), reference)).toBe("today");
    expect(getCommitmentDueState(new Date("2026-07-09T10:00:00+05:30"), reference)).toBe("tomorrow");
    expect(getCommitmentDueState(null, reference)).toBe("none");
  });

  it("parses natural due dates for manual commitments", () => {
    const dueDate = parseCommitmentDueDate("tomorrow before 5 PM", new Date("2026-07-08T10:00:00+05:30"));

    expect(dueDate).toBeInstanceOf(Date);
    expect(dueDate?.getDate()).toBe(9);
  });

  it("detects completion language without auto-completing", () => {
    const result = detectCompletionSignalFromMessage(message({
      subject: "Proposal sent",
      snippet: "Attached is the final proposal. Done from my side.",
    }));

    expect(result).not.toBeNull();
    expect(result?.confidence).toBeGreaterThanOrEqual(70);
  });
  it("normalizes partial dashboard commitment summaries", () => {
    const summary = normalizeCommitmentSummary({
      openCount: "bad-value",
      myCommitments: null,
      waitingOnOthers: [{ id: 7, title: "Send proposal", kind: "waiting_on_other", status: "waiting", due_date: new Date("2026-07-25T00:00:00.000Z") }],
    });

    expect(summary.myCommitments).toEqual([]);
    expect(summary.waitingOnOthers).toHaveLength(1);
    expect(summary.waitingOnOthers[0].due_date).toBe("2026-07-25");
    expect(summary.openCount).toBe(1);
    expect(summary.completionSuggestions).toEqual([]);
    expect(summary.overdueCount).toBe(0);
  });
  it("ignores no-reply and verification messages", () => {
    const result = detectCommitmentFromMessage(message({
      from_email: "no-reply@example.com",
      subject: "Your verification code",
      snippet: "Your one-time code is 123456.",
    }));

    expect(result).toBeNull();
  });
});
