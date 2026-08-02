import { UserButton } from "@clerk/nextjs";
import Link from "next/link";
import { MailodiLogo } from "@/components/mailodi-logo";
import { PendingLink } from "@/components/pending-link";
import { PendingSubmitButton } from "@/components/pending-submit-button";
import { DashboardNavigation } from "@/app/dashboard/dashboard-navigation";
import type { CommitmentSummary } from "@/lib/commitments";
import { CommitmentCard } from "./commitment-card";
import { CommitmentManualCapture } from "./commitment-manual-capture";

export type CommitmentWorkspaceProps = {
  summary: CommitmentSummary;
  notice: string | null;
  showArchive: boolean;
  priorityCount: number;
  followUpCount: number;
  gmailStatus: "connected" | "needs_reconnect" | "not_connected" | string;
  gmailCanSend: boolean;
  gmailActionHref: string;
  gmailActionLabel: string;
  planLabel: string;
};

export function getCommitmentsGmailCapability(gmailStatus: string, gmailCanSend: boolean) {
  if (gmailStatus === "connected") return gmailCanSend ? "Gmail read + send" : "Gmail read access";
  return gmailStatus === "needs_reconnect" ? "Reconnect Gmail" : "Gmail not connected";
}

export function CommitmentStats({ summary }: { summary: CommitmentSummary }) {
  const stats = [
    { icon: "□", value: summary.openCount, label: "Open", tone: "open" },
    { icon: "●", value: summary.overdueCount, label: "Overdue", tone: "overdue" },
    { icon: "◷", value: summary.dueTodayCount, label: "Due today", tone: "today" },
    { icon: "⌛", value: summary.waitingOnOthers.length, label: "Waiting", tone: "waiting" },
  ];

  return (
    <section className="commitmentStats" aria-label="Commitment summary">
      {stats.map((stat) => (
        <div className={`commitmentStat ${stat.tone}`} key={stat.label}>
          <span className="commitmentStatIcon" aria-hidden="true">{stat.icon}</span>
          <div><strong>{stat.value}</strong><span>{stat.label}</span></div>
        </div>
      ))}
    </section>
  );
}

function CompletionSuggestions({ summary }: { summary: CommitmentSummary }) {
  if (summary.completionSuggestions.length === 0) return null;

  return (
    <section className="commitmentSuggestionPanel" aria-labelledby="commitment-suggestions-title">
      <div className="commitmentSectionHeading">
        <div><p className="dashboardEyebrow">Looks completed?</p><h2 id="commitment-suggestions-title">Confirm before MailOdi clears these</h2></div>
        <span>{summary.completionSuggestions.length}</span>
      </div>
      <div className="commitmentSuggestionList">
        {summary.completionSuggestions.map((suggestion) => (
          <article className="commitmentSuggestion" key={`${suggestion.commitment.id}-${suggestion.message.id}`}>
            <div><strong>{suggestion.commitment.title}</strong><p>{suggestion.reason} Source: {suggestion.message.subject ?? suggestion.message.snippet ?? "Recent email"}</p></div>
            <form className="commitmentActions" action={`/api/commitments/${suggestion.commitment.id}/state`} method="post">
              <input type="hidden" name="redirectTo" value="/commitments" />
              <PendingSubmitButton type="submit" name="status" value="completed" pendingText="Saving…">Yes, done</PendingSubmitButton>
              <PendingSubmitButton type="submit" name="status" value="open" pendingText="Saving…">Not yet</PendingSubmitButton>
            </form>
          </article>
        ))}
      </div>
    </section>
  );
}

export function WaitingOnOthers({ summary }: { summary: CommitmentSummary }) {
  return (
    <section className="commitmentRailPanel" aria-labelledby="waiting-on-others-title">
      <div className="commitmentSectionHeading">
        <div><p className="dashboardEyebrow">Waiting on others</p><h2 id="waiting-on-others-title">Promises and pending replies</h2></div>
        <span className="waitingCount">{summary.waitingOnOthers.length}</span>
      </div>
      {summary.waitingOnOthers.length > 0 ? (
        <div className="commitmentCompactList">
          {summary.waitingOnOthers.map((commitment) => <CommitmentCard commitment={commitment} compact key={commitment.id} />)}
        </div>
      ) : (
        <div className="commitmentRailEmpty">
          <span aria-hidden="true">▣</span>
          <strong>No pending promises detected</strong>
          <p>When MailOdi detects that someone owes you a reply or promised something, it will appear here automatically.</p>
        </div>
      )}
    </section>
  );
}

export function HowCommitmentsWork() {
  return (
    <section className="commitmentRailPanel commitmentHowPanel" aria-labelledby="commitment-how-title">
      <div className="commitmentSectionHeading"><div><p className="dashboardEyebrow">How it works</p><h2 id="commitment-how-title">Commitment detection</h2></div></div>
      <ul>
        <li><span aria-hidden="true">◎</span><div><strong>Eligible messages are analyzed</strong><p>MailOdi&apos;s deterministic rules look for requests, promises, and deadlines in synced email.</p></div></li>
        <li><span aria-hidden="true">↔</span><div><strong>Two-way tracking</strong><p>Things you owe are tracked separately from things others owe you.</p></div></li>
        <li><span aria-hidden="true">◷</span><div><strong>Overdue alerts</strong><p>Past deadlines are surfaced clearly so important work does not disappear.</p></div></li>
      </ul>
    </section>
  );
}

export function CommitmentWorkspace({
  summary,
  notice,
  showArchive,
  priorityCount,
  followUpCount,
  gmailStatus,
  gmailCanSend,
  gmailActionHref,
  gmailActionLabel,
  planLabel,
}: CommitmentWorkspaceProps) {
  const gmailCapability = getCommitmentsGmailCapability(gmailStatus, gmailCanSend);

  return (
    <main className="commitmentsPage">
      <header className="mailWorkspaceTopbar commitmentsTopbar">
        <Link href="/" className="mailWorkspaceBrand" aria-label="MailOdi home"><MailodiLogo priority /></Link>
        <div className="commitmentsTopbarStatus"><span>{gmailCapability}</span><span>{planLabel}</span></div>
        <div className="mailWorkspaceTopbarEnd commitmentsTopbarAccount"><span className="commitmentsLiveStatus"><i aria-hidden="true" />Live from Neon</span><UserButton /></div>
      </header>

      <div className="commitmentsShell">
        <aside className="dashboardSidebar commitmentsSidebar">
          <DashboardNavigation key="commitments-navigation" activeView="commitments" priorityCount={priorityCount} followUpCount={followUpCount} commitmentCount={summary.openCount} collapsible />
        </aside>

        <section className="commitmentsMain">
        <header className="commitmentsHero dashboardPanel">
          <div className="commitmentsHeroCopy"><p className="dashboardEyebrow">Commitment Intelligence v1</p><h1>Commitment Intelligence</h1><p>Track promises, requests, and deadlines detected from Gmail.</p></div>
          <div className="commitmentHeroActions">
            <PendingLink className="connectButton commitmentBackAction" href="/dashboard" loadingLabel="dashboard">← Back to dashboard</PendingLink>
            <PendingLink className="connectButton secondary" href={gmailActionHref} loadingLabel={gmailStatus === "connected" ? "new Gmail" : "Gmail connection"}>{gmailActionLabel}</PendingLink>
            <PendingLink className="connectButton subtle" href={showArchive ? "/commitments" : "/commitments?view=archive"}>{showArchive ? "Show active" : "Show archive"}</PendingLink>
          </div>
        </header>

        {notice ? <div className="dashboardNotice" role="status">{notice}</div> : null}
        <CommitmentStats summary={summary} />
        <CommitmentManualCapture />

        {showArchive ? (
          <section className="commitmentPrimaryPanel commitmentArchivePanel" aria-labelledby="commitment-archive-title">
            <div className="commitmentSectionHeading"><div><p className="dashboardEyebrow">Archive</p><h2 id="commitment-archive-title">Completed and dismissed</h2></div><span>{summary.recentInactive.length}</span></div>
            {summary.recentInactive.length > 0 ? <div className="commitmentWorkList">{summary.recentInactive.map((commitment) => <CommitmentCard commitment={commitment} archived key={commitment.id} />)}</div> : <div className="commitmentListEmpty"><strong>Nothing archived yet</strong><p>Completed and dismissed commitments will appear here.</p></div>}
          </section>
        ) : (
          <div className="commitmentWorkspaceGrid">
            <section className="commitmentPrimaryPanel" aria-labelledby="my-commitments-title">
              <div className="commitmentSectionHeading"><div><p className="dashboardEyebrow">My commitments</p><h2 id="my-commitments-title">Things you owe others</h2></div><span>{summary.myCommitments.length}</span></div>
              <CompletionSuggestions summary={summary} />
              {summary.myCommitments.length > 0 ? <div className="commitmentWorkList">{summary.myCommitments.map((commitment) => <CommitmentCard commitment={commitment} key={commitment.id} />)}</div> : <div className="commitmentListEmpty"><span aria-hidden="true">✓</span><strong>You&apos;re all caught up</strong><p>No active commitments are waiting on you. New requests detected from synced email will appear here.</p></div>}
            </section>
            <aside className="commitmentSecondaryRail"><WaitingOnOthers summary={summary} /><HowCommitmentsWork /></aside>
          </div>
        )}
        </section>
      </div>
    </main>
  );
}
