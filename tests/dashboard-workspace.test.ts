import { describe, expect, it } from "vitest";
import {
  addOptimisticViewedMessageId,
  filterDashboardMessages,
  getDashboardIntelligence,
  getSelectedDashboardMessage,
  isDashboardMessageVisuallyUnread,
  type DashboardInboxMessage,
} from "@/app/dashboard/dashboard-workspace";
import {
  closeDashboardMobileReader,
  getDashboardReaderReturnLabel,
  isDashboardMobileReaderOpen,
  openDashboardMobileReader,
  resolveDashboardView,
  type DashboardView,
} from "@/app/dashboard/dashboard-view";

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
    viewedAt: null,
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

  it("keeps Gmail unread presentation until an explicit local view", () => {
    expect(isDashboardMessageVisuallyUnread(messages[0], new Set())).toBe(true);
    expect(isDashboardMessageVisuallyUnread(messages[0], new Set([messages[0].id]))).toBe(false);
    expect(isDashboardMessageVisuallyUnread(inboxMessage({ viewedAt: "2026-07-27T10:00:00.000Z" }), new Set())).toBe(false);
    expect(isDashboardMessageVisuallyUnread(inboxMessage({ labels: ["INBOX"] }), new Set())).toBe(false);
  });

  it("adds optimistic viewed state only after explicit selection", () => {
    const initialViewedIds = new Set<number>();
    const afterSelection = addOptimisticViewedMessageId(initialViewedIds, messages[0].id);

    expect(initialViewedIds.size).toBe(0);
    expect(afterSelection.has(messages[0].id)).toBe(true);
    expect(addOptimisticViewedMessageId(afterSelection, messages[0].id)).toBe(afterSelection);
  });

  it("resolves focused dashboard views from shareable query values", () => {
    expect(resolveDashboardView("latest")).toBe("latest");
    expect(resolveDashboardView("follow-ups")).toBe("follow-ups");
    expect(resolveDashboardView("digest")).toBe("digest");
    expect(resolveDashboardView("resolved")).toBe("resolved");
    expect(resolveDashboardView("priorities")).toBe("priorities");
    expect(resolveDashboardView("unknown")).toBe("latest");
    expect(resolveDashboardView()).toBe("latest");
  });

  it.each([
    ["latest", undefined],
    ["priorities", "priorities"],
    ["latest", "latest"],
    ["follow-ups", "follow-ups"],
    ["digest", "digest"],
  ] satisfies Array<[DashboardView, string | undefined]>)("closes the mobile reader without leaving the %s view", (view, queryView) => {
    const openState = openDashboardMobileReader(resolveDashboardView(queryView));
    const closedState = closeDashboardMobileReader(openState);

    expect(isDashboardMobileReaderOpen(openState, view)).toBe(true);
    expect(closedState).toEqual({ open: false, originView: view });
    expect(isDashboardMobileReaderOpen(closedState, view)).toBe(false);
  });

  it("does not keep a mobile reader open after the dashboard query view changes", () => {
    const reader = openDashboardMobileReader("latest");

    expect(isDashboardMobileReaderOpen(reader, "latest")).toBe(true);
    expect(isDashboardMobileReaderOpen(reader, "priorities")).toBe(false);
  });

  it("preserves the latest view when the dashboard is resolved after refresh", () => {
    expect(resolveDashboardView("latest")).toBe("latest");
  });

  it("keeps desktop message selection independent from mobile reader state", () => {
    const selected = getSelectedDashboardMessage(messages, 2);
    closeDashboardMobileReader(openDashboardMobileReader("follow-ups"));

    expect(selected?.id).toBe(2);
  });

  it("labels the mobile Back destination from the current dashboard view", () => {
    expect(getDashboardReaderReturnLabel("priorities")).toBe("Priorities");
    expect(getDashboardReaderReturnLabel("latest")).toBe("Latest Arrivals");
    expect(getDashboardReaderReturnLabel("follow-ups")).toBe("Follow-ups");
    expect(getDashboardReaderReturnLabel("digest")).toBe("Daily Digest");
  });

});
