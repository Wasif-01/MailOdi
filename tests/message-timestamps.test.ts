import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { LatestArrivals } from "@/app/dashboard/latest-arrivals";
import { formatGmailTimestamp, getGmailMessageDate, isGmailTimestampToday, sortByGmailInternalDate } from "@/lib/message-timestamps";

describe("Gmail message timestamps", () => {
  const now = new Date("2026-07-15T18:00:00.000Z");

  it("formats today and yesterday in the selected local timezone", () => {
    expect(formatGmailTimestamp("2026-07-15T15:12:00.000Z", { now, timeZone: "Asia/Kolkata" })).toBe("Today, 8:42 PM");
    expect(formatGmailTimestamp("2026-07-14T05:45:00.000Z", { now, timeZone: "Asia/Kolkata" })).toBe("Yesterday, 11:15 AM");
  });

  it("formats dates in the current year with local time", () => {
    expect(formatGmailTimestamp("2026-07-14T23:00:00.000Z", {
      now: new Date("2026-07-20T12:00:00.000Z"),
      timeZone: "America/New_York",
    })).toBe("Jul 14, 7:00 PM");
  });

  it("includes the year for messages outside the current local year", () => {
    expect(formatGmailTimestamp("2026-06-28T10:00:00.000Z", {
      now: new Date("2027-01-02T12:00:00.000Z"),
      timeZone: "UTC",
    })).toBe("Jun 28, 2026");
  });

  it("converts the same instant according to the user's timezone", () => {
    const value = "2026-07-15T00:30:00.000Z";
    const timezoneNow = new Date("2026-07-15T12:00:00.000Z");
    expect(formatGmailTimestamp(value, { now: timezoneNow, timeZone: "Asia/Kolkata" })).toBe("Today, 6:00 AM");
    expect(formatGmailTimestamp(value, { now: timezoneNow, timeZone: "America/Los_Angeles" })).toBe("Yesterday, 5:30 PM");
    expect(isGmailTimestampToday(value, { now: timezoneNow, timeZone: "Asia/Kolkata" })).toBe(true);
    expect(isGmailTimestampToday(value, { now: timezoneNow, timeZone: "America/Los_Angeles" })).toBe(false);
  });

  it("does not classify or format local dates during server rendering", () => {
    const html = renderToString(createElement(LatestArrivals, {
      messages: [{
        id: 1,
        gmailMessageId: "msg_123",
        gmailThreadId: "thread_456",
        subject: "Timezone-safe message",
        sender: "Sender",
        snippet: "Preview",
        score: 80,
        priorityReason: null,
        trustReason: null,
        suggestedAction: null,
        gmailInternalDate: "2026-07-15T15:12:00.000Z",
      }],
    }));

    expect(html).toContain("Loading local message times");
    expect(html).not.toContain("Today,");
    expect(html).not.toContain("Yesterday,");
    expect(html).not.toContain("8:42 PM");
  });

  it("handles midnight boundaries in the browser timezone", () => {
    const midnightNow = new Date("2026-07-15T07:05:00.000Z");
    const justBeforeLocalMidnight = "2026-07-15T06:55:00.000Z";
    expect(isGmailTimestampToday(justBeforeLocalMidnight, {
      now: midnightNow,
      timeZone: "America/Los_Angeles",
    })).toBe(false);
    expect(formatGmailTimestamp(justBeforeLocalMidnight, {
      now: midnightNow,
      timeZone: "America/Los_Angeles",
    })).toBe("Yesterday, 11:55 PM");
  });

  it("orders newest Gmail internal dates first and places null legacy dates last", () => {
    const messages = [
      { id: 1, gmail_internal_date: "2026-07-14T10:00:00.000Z" },
      { id: 2, gmail_internal_date: null },
      { id: 3, gmail_internal_date: "2026-07-15T10:00:00.000Z" },
    ];
    expect(sortByGmailInternalDate(messages).map((message) => message.id)).toEqual([3, 1, 2]);
  });

  it("uses legacy Gmail dates safely and rejects invalid values", () => {
    expect(getGmailMessageDate({ gmail_internal_date: null, internal_date: "2026-07-14T10:00:00.000Z" })).toBe("2026-07-14T10:00:00.000Z");
    expect(formatGmailTimestamp(null)).toBeNull();
    expect(formatGmailTimestamp("not-a-date")).toBeNull();
  });
});
