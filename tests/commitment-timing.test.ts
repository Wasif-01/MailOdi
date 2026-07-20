import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { readFileSync } from "node:fs";
import { renderToString } from "react-dom/server";
import { getCommitmentNextAction } from "@/app/commitments/commitment-presentation";
import { CommitmentTiming, getCommitmentTimingPresentation, parseCommitmentCalendarDate } from "@/app/commitments/commitment-timing";

describe("commitment timing presentation", () => {
  it("parses database date values as local calendar dates", () => {
    const date = parseCommitmentCalendarDate("2026-07-20");
    expect(date?.getFullYear()).toBe(2026);
    expect(date?.getMonth()).toBe(6);
    expect(date?.getDate()).toBe(20);
  });

  it("derives overdue, today, tomorrow, and due-soon labels", () => {
    const now = new Date(2026, 6, 20, 23, 59);
    expect(getCommitmentTimingPresentation("2026-07-19", "user_owes", "open", now)).toMatchObject({ statusLabel: "Overdue", relativeLabel: "1 day overdue" });
    expect(getCommitmentTimingPresentation("2026-07-20", "user_owes", "open", now)).toMatchObject({ statusLabel: "Due soon", relativeLabel: "Due today" });
    expect(getCommitmentTimingPresentation("2026-07-21", "user_owes", "open", now)).toMatchObject({ statusLabel: "Due soon", relativeLabel: "Due tomorrow" });
    expect(getCommitmentTimingPresentation("2026-07-24", "user_owes", "open", now)).toMatchObject({ statusLabel: "Due soon", relativeLabel: "Due in 4 days" });
  });

  it("uses local calendar boundaries across midnight", () => {
    const beforeMidnight = new Date(2026, 6, 20, 23, 59, 59);
    const afterMidnight = new Date(2026, 6, 21, 0, 0, 1);
    expect(getCommitmentTimingPresentation("2026-07-21", "user_owes", "open", beforeMidnight).relativeLabel).toBe("Due tomorrow");
    expect(getCommitmentTimingPresentation("2026-07-21", "user_owes", "open", afterMidnight).relativeLabel).toBe("Due today");
  });

  it("does not classify a due date with the server clock during SSR", () => {
    const html = renderToString(createElement(CommitmentTiming, { dueDate: "2026-07-20", kind: "user_owes", status: "open" }));
    expect(html).toContain("Due date");
    expect(html).not.toContain("Due today");
    expect(html).not.toContain("Overdue");
  });

  it("handles missing and invalid dates without throwing", () => {
    const now = new Date(2026, 6, 20);
    expect(getCommitmentTimingPresentation(null, "user_owes", "open", now)).toMatchObject({ dueState: "none", relativeLabel: "No due date", statusLabel: "Pending" });
    expect(getCommitmentTimingPresentation("not-a-date", "waiting_on_other", "waiting", now)).toMatchObject({ dueState: "none", relativeLabel: "No due date", statusLabel: "Waiting on them" });
  });

  it("keeps completed state and derives safe next actions from persisted state", () => {
    const now = new Date(2026, 6, 20);
    expect(getCommitmentTimingPresentation("2026-07-19", "user_owes", "completed", now).statusLabel).toBe("Completed");
    expect(getCommitmentTimingPresentation("2026-07-19", "user_owes", "dismissed", now).statusLabel).toBe("Dismissed");
    expect(getCommitmentNextAction("user_owes", "open")).toBe("Review and mark complete");
    expect(getCommitmentNextAction("waiting_on_other", "waiting")).toBe("Follow up when appropriate");
    expect(getCommitmentNextAction("user_owes", "completed")).toBeNull();
  });

  it("keeps executable commitment helpers out of Server Component imports from the client module", () => {
    const activeCommitment = { kind: "user_owes", status: "open" };
    const dashboardSource = readFileSync("app/dashboard/page.tsx", "utf8");
    const commitmentsSource = readFileSync("app/commitments/page.tsx", "utf8");

    expect(getCommitmentNextAction(activeCommitment.kind, activeCommitment.status)).toBe("Review and mark complete");
    expect(dashboardSource).not.toMatch(/getCommitmentNextAction[^\n]+commitment-timing/);
    expect(commitmentsSource).not.toMatch(/getCommitmentNextAction[^\n]+commitment-timing/);
  });
});
