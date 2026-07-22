import { describe, expect, it } from "vitest";
import { filterDashboardMessages, getDashboardIntelligence, getDashboardRailTarget, getSelectedDashboardMessage, type DashboardInboxMessage } from "@/app/dashboard/dashboard-workspace";

function inboxMessage(overrides: Partial<DashboardInboxMessage> = {}): DashboardInboxMessage {
  return {
    id: 1,
    gmailMessageId: "gmail-1",
    gmailThreadId: "thread-1",
    subject: "Project deadline",
    senderName: "Ada Lovelace",
    senderEmail: "ada@example.com",
    timestamp: "2026-07-20T10:00:00.000Z",
    snippet: "Please send the final report",
    labels: ["INBOX", "UNREAD"],
    priorityLabel: "urgent",
    priorityScore: 90,
    priorityReason: "A deadline needs attention",
    suggestedAction: "Reply today",
    trustScore: 90,
    trustLabel: "trusted",
    trustReason: null,
    feedbackType: null,
    reviewed: false,
    resolved: false,
    replyBlocked: false,
    redirectTo: "/dashboard#priorities",
    commitments: [],
    actionLabel: "Reply today",
    ...overrides,
  };
}

describe("dashboard workspace selection and local filtering", () => {
  const messages = [
    inboxMessage(),
    inboxMessage({ id: 2, subject: "Security alert", senderName: "Google", snippet: "A new sign-in was detected", priorityScore: 70, priorityLabel: "watch", replyBlocked: true }),
    inboxMessage({ id: 3, subject: "Reviewed note", snippet: "An informational update", priorityScore: 40, priorityLabel: "low", reviewed: true }),
  ];

  it("selects the first loaded message and falls back when selection is unavailable", () => {
    expect(getSelectedDashboardMessage(messages, null)?.id).toBe(1);
    expect(getSelectedDashboardMessage(messages, 2)?.id).toBe(2);
    expect(getSelectedDashboardMessage(messages.slice(1), 1)?.id).toBe(2);
  });

  it("filters only the already loaded messages by sender, subject, or preview", () => {
    expect(filterDashboardMessages(messages, "google", "all").map((message) => message.id)).toEqual([2]);
    expect(filterDashboardMessages(messages, "final report", "all").map((message) => message.id)).toEqual([1]);
  });

  it("supports urgent, blocked, and reviewed filters without refetching", () => {
    expect(filterDashboardMessages(messages, "", "urgent").map((message) => message.id)).toEqual([1]);
    expect(filterDashboardMessages(messages, "", "blocked").map((message) => message.id)).toEqual([2]);
    expect(filterDashboardMessages(messages, "", "reviewed").map((message) => message.id)).toEqual([3]);
  });

  it("builds hover intelligence only from available loaded fields", () => {
    expect(getDashboardIntelligence(messages[0])).toEqual([
      { label: "Summary", value: "A deadline needs attention" },
      { label: "Action", value: "Reply today" },
      { label: "Trust", value: "trusted" },
    ]);
    expect(getDashboardIntelligence(inboxMessage({ priorityReason: null, suggestedAction: null, actionLabel: "", trustReason: null, trustLabel: null }))).toEqual([]);
  });

  it("recognizes only the existing responsive right-rail destinations", () => {
    expect(getDashboardRailTarget("#digest")).toBe("digest");
    expect(getDashboardRailTarget("#followups")).toBe("followups");
    expect(getDashboardRailTarget("#priorities")).toBeNull();
    expect(getDashboardRailTarget("/commitments")).toBeNull();
  });
});
