import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ComposeWorkspace } from "@/app/dashboard/compose-workspace";
import { DashboardNavigation } from "@/app/dashboard/dashboard-navigation";
import { CommitmentCard } from "@/app/commitments/commitment-card";
import { CommitmentManualCapture } from "@/app/commitments/commitment-manual-capture";
import {
  CommitmentWorkspace,
  CommitmentStats,
  WaitingOnOthers,
  getCommitmentsGmailCapability,
} from "@/app/commitments/commitment-workspace";
import { emptyCommitmentSummary, type Commitment, type CommitmentSummary } from "@/lib/commitments";

vi.mock("@clerk/nextjs", () => ({ UserButton: () => <button type="button">Account</button> }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

function commitment(overrides: Partial<Commitment> = {}): Commitment {
  return {
    id: 7,
    user_id: 2,
    gmail_message_id: 9,
    kind: "user_owes",
    title: "Send the final report",
    counterparty: "Rahul",
    due_date: "2026-07-12",
    status: "open",
    confidence: 92,
    source_subject: "Project report",
    source_snippet: "Please send the final report tomorrow.",
    completed_at: null,
    created_at: "2026-07-10T10:00:00.000Z",
    updated_at: "2026-07-10T10:00:00.000Z",
    ...overrides,
  };
}

function summary(overrides: Partial<CommitmentSummary> = {}): CommitmentSummary {
  return { ...emptyCommitmentSummary, ...overrides };
}

describe("commitment intelligence workspace", () => {
  it("uses the shared inbox-first navigation order and preserves counts", () => {
    const html = renderToStaticMarkup(
      <ComposeWorkspace>
        <DashboardNavigation activeView="latest" priorityCount={10} followUpCount={2} commitmentCount={3} collapsible />
      </ComposeWorkspace>,
    );

    const latestIndex = html.indexOf("Latest Arrivals");
    const prioritiesIndex = html.indexOf("Priorities");
    const followUpsIndex = html.indexOf("Follow-ups");
    const commitmentsIndex = html.indexOf("Commitments");
    const digestIndex = html.indexOf("Daily Digest");

    expect(latestIndex).toBeGreaterThan(-1);
    expect(latestIndex).toBeLessThan(prioritiesIndex);
    expect(prioritiesIndex).toBeLessThan(followUpsIndex);
    expect(followUpsIndex).toBeLessThan(commitmentsIndex);
    expect(commitmentsIndex).toBeLessThan(digestIndex);
    expect(html).toContain('href="/dashboard"');
    expect(html).toContain('href="/dashboard?view=priorities"');
    expect(html).toContain('class="active pendingLink');
    expect(html).toContain("Priorities<b>10</b>");
    expect(html).toContain("Follow-ups<b>2</b>");
    expect(html).toContain("Commitments<b>3</b>");
  });

  it("renders the complete shell and all primary content regions", () => {
    const openCommitment = commitment();
    const html = renderToStaticMarkup(
      <ComposeWorkspace fromName="Wasif Ali" fromEmail="wasif@example.com" canSend>
        <CommitmentWorkspace
          summary={summary({ myCommitments: [openCommitment], openCount: 1 })}
          notice={null}
          showArchive={false}
          priorityCount={3}
          followUpCount={1}
          gmailStatus="connected"
          gmailCanSend
          gmailActionHref="/api/gmail/sync"
          gmailActionLabel="Check new Gmail"
          planLabel="Standard Plan"
        />
      </ComposeWorkspace>,
    );

    expect(html).toContain('class="mailWorkspaceTopbar commitmentsTopbar"');
    expect(html).toContain('class="mailWorkspaceBrand"');
    expect(html).toContain('class="mailWorkspaceTopbarEnd commitmentsTopbarAccount"');
    expect(html).toContain('class="commitmentsShell"');
    expect(html).toContain('class="dashboardSidebar commitmentsSidebar"');
    expect(html).toContain('class="sharedDashboardNavigationTopbar"');
    expect(html.match(/aria-label="MailOdi home"/g)).toHaveLength(2);
    expect(html).toContain('class="commitmentsMain"');
    expect(html).toContain("Commitment Intelligence");
    expect(html).toContain("Add a commitment manually");
    expect(html).toContain("Things you owe others");
    expect(html).toContain("Promises and pending replies");
    expect(html).toContain("Commitment detection");
  });

  it("renders the four summary metrics from the commitment summary", () => {
    const html = renderToStaticMarkup(<CommitmentStats summary={summary({ openCount: 4, overdueCount: 2, dueTodayCount: 1, waitingOnOthers: [commitment({ id: 8, kind: "waiting_on_other", status: "waiting" })] })} />);

    expect(html).toContain(">4<");
    expect(html).toContain("Open");
    expect(html).toContain(">2<");
    expect(html).toContain("Overdue");
    expect(html).toContain("Due today");
    expect(html).toContain("Waiting");
  });

  it("keeps manual capture collapsed while preserving every existing field", () => {
    const html = renderToStaticMarkup(<CommitmentManualCapture />);

    expect(html).toContain("<details");
    expect(html).not.toContain("<details open");
    expect(html).toContain('action="/api/commitments"');
    expect(html).toContain('name="kind"');
    expect(html).toContain('name="title"');
    expect(html).toContain('name="counterparty"');
    expect(html).toContain('name="dueDate"');
    expect(html).toContain('name="note"');
  });

  it("renders active commitment metadata, editing, and state actions", () => {
    const html = renderToStaticMarkup(<CommitmentCard commitment={commitment()} />);

    expect(html).toContain("Send the final report");
    expect(html).toContain("Project report");
    expect(html).toContain("Rahul");
    expect(html).toContain("92% confidence");
    expect(html).toContain('action="/api/commitments/7/edit"');
    expect(html).toContain('action="/api/commitments/7/state"');
    expect(html).toContain("✓ Done");
    expect(html).toContain("Dismiss");
    expect(html).toContain("Keep active");
  });

  it("renders archive restoration without active editing controls", () => {
    const html = renderToStaticMarkup(<CommitmentCard commitment={commitment({ status: "completed" })} archived />);

    expect(html).toContain("Restore");
    expect(html).not.toContain("Edit commitment");
    expect(html).not.toContain("Dismiss");
  });

  it("renders waiting-on-others empty and populated states", () => {
    const emptyHtml = renderToStaticMarkup(<WaitingOnOthers summary={summary()} />);
    const waiting = commitment({ id: 10, kind: "waiting_on_other", status: "waiting", title: "Waiting for proposal" });
    const populatedHtml = renderToStaticMarkup(<WaitingOnOthers summary={summary({ waitingOnOthers: [waiting] })} />);

    expect(emptyHtml).toContain("No pending promises detected");
    expect(populatedHtml).toContain("Waiting for proposal");
    expect(populatedHtml).toContain("Waiting on them");
  });

  it("reports current Gmail capabilities and never claims read-only access", () => {
    expect(getCommitmentsGmailCapability("connected", true)).toBe("Gmail read + send");
    expect(getCommitmentsGmailCapability("connected", false)).toBe("Gmail read access");
    expect(getCommitmentsGmailCapability("needs_reconnect", false)).toBe("Reconnect Gmail");
    expect(getCommitmentsGmailCapability("not_connected", false)).toBe("Gmail not connected");
    expect(readFileSync("app/commitments/commitment-workspace.tsx", "utf8")).not.toContain("Read-only Gmail");
  });

  it("keeps a stable flex shell and the intended desktop, tablet, and mobile layout breakpoints", () => {
    const css = readFileSync("app/globals.css", "utf8");
    const workspace = readFileSync("app/commitments/commitment-workspace.tsx", "utf8");

    expect(workspace).toContain('className="commitmentsShell"');
    expect(css).toContain(".commitmentsShell {");
    expect(css).toContain("display: flex");
    expect(css).toContain("flex: 0 0 220px");
    expect(css).toContain("flex: 1 1 auto");
    expect(css).toContain("grid-template-columns: minmax(0, 2fr) minmax(280px, .8fr)");
    expect(css).toContain("@media (max-width: 860px) and (min-width: 721px)");
    expect(css).toContain("@media (max-width: 720px)");
    expect(css).toContain(".commitmentStats { grid-template-columns: repeat(2, minmax(0, 1fr));");
    expect(css).toContain(".commitmentWorkCard.mine:has(.commitmentStatus.overdue)");
  });

  it("keeps the expanded mobile navigation in normal flow above the page content", () => {
    const css = readFileSync("app/globals.css", "utf8");
    const navigation = readFileSync("app/dashboard/dashboard-navigation.tsx", "utf8");

    expect(css).toContain(".sharedDashboardNavigation.isCollapsible {");
    expect(css).toContain("grid-template-rows: auto auto");
    expect(css).toContain(".sharedDashboardNavigationTopbar {");
    expect(css).toContain("justify-content: space-between");
    expect(css).toContain("min-height: 68px");
    expect(css).toContain("width: clamp(120px, 34vw, 150px)");
    expect(css).toContain("max-height: none");
    expect(css).toContain("overflow-y: visible");
    expect(css).toContain("grid-column: 1 / -1");
    expect(css).toContain("position: static");
    expect(navigation).toContain('mobileOpen ? "×" : "☰"');
    expect(navigation).toContain("aria-expanded={mobileOpen}");
    expect(navigation).toContain("onClick={() => setMobileOpen(false)}");
  });
});
