import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { getEmailReaderMutationState, getFeedbackFailureState, getFeedbackSuccessState, getReaderBackAriaLabel, getReaderPrimaryActionLabel, getSenderInitials, getVisibleInsights, isMessageUnread, shouldShowReaderReplyButton, shouldShowSavedFeedbackStatus, type EmailReaderMessage } from "@/app/dashboard/email-reader-workspace";

const message: EmailReaderMessage = {
  id: 1,
  gmailMessageId: "gmail-1",
  gmailThreadId: "thread-1",
  subject: "Project update",
  senderName: "Ada Lovelace",
  senderEmail: "ada@example.com",
  timestamp: "2026-07-20T10:00:00.000Z",
  snippet: "An update",
  labels: ["INBOX", "UNREAD"],
  priorityLabel: "follow_up",
  priorityScore: 72,
  priorityReason: "A response is requested",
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
};

describe("email reader presentation helpers", () => {
  it("builds sender initials with email and unknown fallbacks", () => {
    expect(getSenderInitials("Ada Lovelace", "ada@example.com")).toBe("AL");
    expect(getSenderInitials(null, "mailodi@example.com")).toBe("M");
    expect(getSenderInitials(null, null)).toBe("?");
  });

  it("detects unread labels case-insensitively", () => {
    expect(isMessageUnread(message.labels)).toBe(true);
    expect(isMessageUnread(["inbox", "important"])).toBe(false);
  });

  it("shows only insights backed by available message data", () => {
    expect(getVisibleInsights(message)).toEqual([
      { label: "Summary", value: "A response is requested" },
      { label: "Action", value: "Reply today" },
    ]);
    expect(getVisibleInsights({ ...message, priorityReason: null, suggestedAction: null })).toEqual([]);
  });

  it("uses the existing dashboard action as the reader primary action", () => {
    expect(getReaderPrimaryActionLabel({ ...message, actionLabel: "Verify sender" })).toBe("Verify sender");
    expect(getReaderPrimaryActionLabel({ ...message, actionLabel: "No reply needed", suggestedAction: "Check security" })).toBe("Check security");
    expect(getReaderPrimaryActionLabel(message)).toBe("Reply today");
    expect(getReaderPrimaryActionLabel({ ...message, suggestedAction: null })).toBe("Open in Gmail");
  });

  it("does not render a duplicate Reply action", () => {
    expect(shouldShowReaderReplyButton({ ...message, actionLabel: "Reply" })).toBe(false);
    expect(shouldShowReaderReplyButton({ ...message, actionLabel: "Verify sender" })).toBe(true);
    expect(shouldShowReaderReplyButton({ ...message, actionLabel: "Verify sender", replyBlocked: true })).toBe(false);
  });

  it("describes the mobile Back destination with its originating view", () => {
    expect(getReaderBackAriaLabel("Priorities")).toBe("Back to Priorities");
    expect(getReaderBackAriaLabel("Latest Arrivals")).toBe("Back to Latest Arrivals");
    expect(getReaderBackAriaLabel("Follow-ups")).toBe("Back to Follow-ups");
    expect(getReaderBackAriaLabel("Daily Digest")).toBe("Back to Daily Digest");
  });

  it("disables conflicting actions while resolve or review is pending", () => {
    expect(getEmailReaderMutationState({ action: "resolved", pendingAction: "resolved", savedFeedback: null })).toEqual({
      disabled: true,
      pending: true,
      selected: false,
    });
    expect(getEmailReaderMutationState({ action: "reviewed", pendingAction: "resolved", savedFeedback: null })).toEqual({
      disabled: true,
      pending: false,
      selected: false,
    });
    expect(getEmailReaderMutationState({ action: "correct", pendingAction: "reviewed", savedFeedback: null }).disabled).toBe(true);
    expect(getEmailReaderMutationState({ action: "reviewed", pendingAction: "reviewed", savedFeedback: null })).toEqual({
      disabled: true,
      pending: true,
      selected: false,
    });
  });

  it("shows pending feedback without claiming it was persisted", () => {
    expect(getEmailReaderMutationState({ action: "too_high", pendingAction: "too_high", savedFeedback: null })).toEqual({
      disabled: true,
      pending: true,
      selected: false,
    });
  });

  it("preserves only the persisted feedback selection while another choice saves", () => {
    expect(getEmailReaderMutationState({ action: "correct", pendingAction: "not_important", savedFeedback: "correct" })).toEqual({
      disabled: true,
      pending: false,
      selected: true,
    });
    expect(getEmailReaderMutationState({ action: "not_important", pendingAction: "not_important", savedFeedback: "correct" })).toEqual({
      disabled: true,
      pending: true,
      selected: false,
    });
  });

  it("changes saved feedback only after success", () => {
    expect(getFeedbackSuccessState("not_important")).toEqual({
      savedFeedback: "not_important",
      pendingFeedback: null,
      feedbackError: null,
      locked: false,
    });
    expect(getEmailReaderMutationState({ action: "correct", pendingAction: null, savedFeedback: "correct" })).toEqual({
      disabled: false,
      pending: false,
      selected: true,
    });
  });

  it("renders selected and pending feedback with an explicit white foreground contract", () => {
    const readerSource = readFileSync("app/dashboard/email-reader-workspace.tsx", "utf8");
    const css = readFileSync("app/globals.css", "utf8");

    expect(readerSource).toContain("data-selected={feedbackState.selected || undefined}");
    expect(css).toContain('.emailReaderInline .emailReaderFeedbackBar button[data-selected="true"] span');
    expect(css).toContain('.emailReaderInline .emailReaderFeedbackBar button[data-pending="true"] span');
    expect(css).toMatch(/\.emailReaderInline \.emailReaderFeedbackBar button\[data-selected="true"\][\s\S]*?color: #fff;/);
  });

  it("rolls back a failed choice, preserves the old saved value, and releases the mutation lock", () => {
    expect(getFeedbackFailureState("correct")).toEqual({
      savedFeedback: "correct",
      pendingFeedback: null,
      feedbackError: "Couldn’t save feedback. Try again.",
      locked: false,
    });
    expect(shouldShowSavedFeedbackStatus("correct", "Couldn’t save feedback. Try again.")).toBe(false);
    expect(shouldShowSavedFeedbackStatus("correct", null)).toBe(true);
  });
});
