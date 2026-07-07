import { UserButton } from "@clerk/nextjs";
import Link from "next/link";
import { MailodiLogo } from "@/components/mailodi-logo";
import { getCommitmentSummary, type Commitment } from "@/lib/commitments";
import { getInboxConnection } from "@/lib/inboxes";
import { getCurrentMailodiUser } from "@/lib/users";

type SearchParams = Promise<{ commitment?: string }>;

function formatDueDate(value: string | null) {
  if (!value) {
    return "No deadline found";
  }

  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "Asia/Kolkata",
  }).format(new Date(value));
}

function getCommitmentNotice(status?: string) {
  if (status === "completed") {
    return "Commitment marked complete.";
  }

  if (status === "dismissed") {
    return "Commitment removed from your active list.";
  }

  if (status === "open" || status === "waiting") {
    return "Commitment restored.";
  }

  if (status === "missing") {
    return "That commitment was not found for your account.";
  }

  return null;
}

function CommitmentCard({ commitment }: { commitment: Commitment }) {
  const completeStatus = commitment.kind === "waiting_on_other" ? "waiting" : "open";

  return (
    <article className="commitmentCard">
      <div>
        <span className={commitment.kind === "waiting_on_other" ? "commitmentKind waiting" : "commitmentKind"}>
          {commitment.kind === "waiting_on_other" ? "Waiting" : "You owe"}
        </span>
        <h3>{commitment.title}</h3>
        <p>{commitment.source_snippet ?? commitment.source_subject ?? "Detected from your Gmail inbox."}</p>
        <div className="commitmentMeta">
          <span>{commitment.counterparty ?? "Unknown sender"}</span>
          <span>Due: {formatDueDate(commitment.due_date)}</span>
          <span>Confidence {commitment.confidence}%</span>
        </div>
      </div>
      <form className="commitmentActions" action={`/api/commitments/${commitment.id}/state`} method="post">
        <input type="hidden" name="redirectTo" value="/commitments" />
        <button type="submit" name="status" value="completed">Done</button>
        <button type="submit" name="status" value="dismissed">Dismiss</button>
        <button type="submit" name="status" value={completeStatus}>Keep active</button>
      </form>
    </article>
  );
}

export default async function CommitmentsPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const user = await getCurrentMailodiUser();

  if (!user) {
    return (
      <main className="settingsPage">
        <section className="settingsShell">
          <div className="settingsHeader">
            <div>
              <p className="dashboardEyebrow">Commitments</p>
              <h1>Sign in to see commitments.</h1>
            </div>
            <Link className="settingsButton" href="/sign-in">Sign in</Link>
          </div>
        </section>
      </main>
    );
  }

  const [summary, inboxConnection] = await Promise.all([
    getCommitmentSummary(user.id),
    getInboxConnection(user.id),
  ]);
  const notice = getCommitmentNotice(params.commitment);
  const hasCommitments = summary.openCount > 0;

  return (
    <main className="dashboardPage commitmentsPage">
      <aside className="dashboardSidebar">
        <Link href="/" className="dashboardLogo" aria-label="Mailodi home">
          <MailodiLogo priority />
        </Link>
        <nav className="dashboardNav" aria-label="Dashboard navigation">
          <Link href="/dashboard#priorities">Priorities</Link>
          <Link href="/commitments" className="active">Commitments</Link>
          <Link href="/dashboard#followups">Follow-ups</Link>
          <Link href="/dashboard#digest">Daily Digest</Link>
          <Link href="/profile">Profile</Link>
          <Link href="/settings">Settings</Link>
        </nav>
      </aside>

      <section className="dashboardMain">
        <header className="dashboardHeader commitmentsHero">
          <div>
            <p className="dashboardEyebrow">Commitment Intelligence v0</p>
            <h1>Things your inbox says you owe.</h1>
            <p>Mailodi detects requests, due dates, and promises from new Gmail arrivals so important work does not stay buried in threads.</p>
            <div className="commitmentHeroActions">
              <Link className="connectButton" href="/dashboard">Back to dashboard</Link>
              <Link className="connectButton secondary" href={inboxConnection?.status === "connected" ? "/api/gmail/sync" : "/api/gmail/connect"}>
                {inboxConnection?.status === "connected" ? "Check new Gmail" : "Connect Gmail"}
              </Link>
            </div>
          </div>
          <UserButton />
        </header>

        {notice ? <div className="dashboardNotice">{notice}</div> : null}

        <div className="dashboardMetrics commitmentMetrics">
          <div><span>Open commitments</span><strong>{summary.openCount}</strong></div>
          <div><span>Due soon</span><strong>{summary.dueSoonCount}</strong></div>
          <div><span>You owe</span><strong>{summary.myCommitments.length}</strong></div>
          <div><span>Waiting on others</span><strong>{summary.waitingOnOthers.length}</strong></div>
        </div>

        {hasCommitments ? (
          <div className="commitmentSections">
            <section className="dashboardPanel commitmentSection">
              <div className="panelHeader compact">
                <div>
                  <p className="dashboardEyebrow">My Commitments</p>
                  <h2>Things you owe others</h2>
                </div>
                <span className="liveStatus">{summary.myCommitments.length}</span>
              </div>
              {summary.myCommitments.length > 0 ? (
                <div className="commitmentList">
                  {summary.myCommitments.map((commitment) => <CommitmentCard key={commitment.id} commitment={commitment} />)}
                </div>
              ) : (
                <p className="setupNote">No active requests for you yet.</p>
              )}
            </section>

            <section className="dashboardPanel commitmentSection">
              <div className="panelHeader compact">
                <div>
                  <p className="dashboardEyebrow">Waiting On Others</p>
                  <h2>Promises and pending replies</h2>
                </div>
                <span className="liveStatus">{summary.waitingOnOthers.length}</span>
              </div>
              {summary.waitingOnOthers.length > 0 ? (
                <div className="commitmentList">
                  {summary.waitingOnOthers.map((commitment) => <CommitmentCard key={commitment.id} commitment={commitment} />)}
                </div>
              ) : (
                <p className="setupNote">No pending promises detected yet.</p>
              )}
            </section>
          </div>
        ) : (
          <section className="dashboardPanel commitmentEmpty commitmentEmptyWorkspace">
            <div>
              <p className="dashboardEyebrow">No commitments yet</p>
              <h2>Mailodi will build this list as new email arrives.</h2>
              <p>Try sending a test email like: &quot;Can you send the proposal by Friday?&quot; After the next sync, it should appear here with a due date and confidence score.</p>
              <Link className="connectButton" href={inboxConnection?.status === "connected" ? "/api/gmail/sync" : "/api/gmail/connect"}>
                {inboxConnection?.status === "connected" ? "Check new Gmail" : "Connect Gmail"}
              </Link>
            </div>
            <div className="commitmentEmptyGuide" aria-label="How commitments are created">
              <div><span>01</span><strong>New request arrives</strong><small>Mailodi looks for promises, asks, and due dates.</small></div>
              <div><span>02</span><strong>Commitment appears</strong><small>Only confident items become open tasks.</small></div>
              <div><span>03</span><strong>You clear the list</strong><small>Mark done, dismiss, or keep active.</small></div>
            </div>
          </section>
        )}
      </section>
    </main>
  );
}



