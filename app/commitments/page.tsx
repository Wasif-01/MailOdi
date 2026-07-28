import { UserButton } from "@clerk/nextjs";
import Link from "next/link";
import { MailodiLogo } from "@/components/mailodi-logo";
import { PendingLink } from "@/components/pending-link";
import { PendingSubmitButton } from "@/components/pending-submit-button";
import { getCommitmentSummary, type Commitment } from "@/lib/commitments";
import { createDailyDigest } from "@/lib/digest";
import { hasGmailSendScope } from "@/lib/gmail-send";
import { getCachedRecentGmailMessages } from "@/lib/gmail-messages";
import { getInboxConnection } from "@/lib/inboxes";
import { getCurrentMailodiUser } from "@/lib/users";
import { getCommitmentNextAction } from "./commitment-presentation";
import { CommitmentTiming } from "./commitment-timing";
import { ComposeWorkspace } from "@/app/dashboard/compose-workspace";
import { DashboardNavigation } from "@/app/dashboard/dashboard-navigation";

type SearchParams = Promise<{ commitment?: string; view?: string }>;

function getDateInputValue(value: string | null) {
  if (!value) return "";
  return new Date(value).toISOString().slice(0, 10);
}

function getCommitmentNotice(status?: string) {
  if (status === "created") return "Commitment added.";
  if (status === "updated") return "Commitment updated.";
  if (status === "completed") return "Commitment marked complete.";
  if (status === "dismissed") return "Commitment removed from your active list.";
  if (status === "open" || status === "waiting") return "Commitment restored.";
  if (status === "missing") return "That commitment was not found for your account.";
  if (status === "invalid") return "That commitment needs a title and valid type.";
  if (status === "rate-limited") return "Too many commitment changes. Please wait a moment.";
  return null;
}

function CreateCommitmentForm() {
  return (
    <details className="dashboardPanel commitmentCreatePanel">
      <summary><span>Add commitment</span><small>Manual capture</small></summary>
      <form className="commitmentEditForm" action="/api/commitments" method="post">
        <input type="hidden" name="redirectTo" value="/commitments" />
        <label>
          <span>Type</span>
          <select name="kind" defaultValue="user_owes">
            <option value="user_owes">You owe</option>
            <option value="waiting_on_other">Waiting on others</option>
          </select>
        </label>
        <label>
          <span>Title</span>
          <input name="title" placeholder="Send proposal to Rahul" required maxLength={180} />
        </label>
        <label>
          <span>Person / company</span>
          <input name="counterparty" placeholder="Rahul" maxLength={180} />
        </label>
        <label>
          <span>Due date</span>
          <input name="dueDate" placeholder="Friday, tomorrow, 12 July" maxLength={80} />
        </label>
        <label className="commitmentFormWide">
          <span>Note</span>
          <input name="note" placeholder="Optional context" maxLength={300} />
        </label>
        <PendingSubmitButton className="connectButton" type="submit" pendingText="Adding…">Add commitment</PendingSubmitButton>
      </form>
    </details>
  );
}

function CommitmentCard({ commitment, archived = false }: { commitment: Commitment; archived?: boolean }) {
  const restoreStatus = commitment.kind === "waiting_on_other" ? "waiting" : "open";
  const owner = commitment.kind === "user_owes" ? "You" : commitment.counterparty;
  const nextAction = getCommitmentNextAction(commitment.kind, commitment.status);

  return (
    <article className="commitmentCard">
      <div className="commitmentCardContent">
        <div className="commitmentCardTopline">
          <span className={commitment.kind === "waiting_on_other" ? "commitmentKind waiting" : "commitmentKind"}>
            {commitment.kind === "waiting_on_other" ? "Waiting on them" : "Waiting on me"}
          </span>
          <CommitmentTiming dueDate={commitment.due_date} kind={commitment.kind} status={commitment.status} />
        </div>
        <h3>{commitment.title}</h3>
        {nextAction ? <p className="commitmentNextAction"><strong>Next:</strong> {nextAction}</p> : null}
        <dl className="commitmentDetails">
          {owner ? <div><dt>Owner</dt><dd>{owner}</dd></div> : null}
          {commitment.source_subject ? <div><dt>Source</dt><dd>{commitment.source_subject}</dd></div> : null}
          {commitment.kind === "user_owes" && commitment.counterparty ? <div><dt>From</dt><dd>{commitment.counterparty}</dd></div> : null}
          <div><dt>Confidence</dt><dd>{commitment.confidence}%</dd></div>
        </dl>
        {commitment.source_snippet ? <p className="commitmentSourceSnippet">{commitment.source_snippet}</p> : null}
      </div>

      <form className="commitmentActions" action={`/api/commitments/${commitment.id}/state`} method="post">
        <input type="hidden" name="redirectTo" value="/commitments" />
        {archived ? (
          <PendingSubmitButton type="submit" name="status" value={restoreStatus} pendingText="Restoring…">Restore</PendingSubmitButton>
        ) : (
          <>
            <PendingSubmitButton type="submit" name="status" value="completed" pendingText="Saving…">Done</PendingSubmitButton>
            <PendingSubmitButton type="submit" name="status" value="dismissed" pendingText="Saving…">Dismiss</PendingSubmitButton>
            <PendingSubmitButton type="submit" name="status" value={restoreStatus} pendingText="Saving…">Keep active</PendingSubmitButton>
          </>
        )}
      </form>

      {!archived ? (
        <details className="commitmentEditDetails">
          <summary>Edit commitment</summary>
          <form className="commitmentEditForm" action={`/api/commitments/${commitment.id}/edit`} method="post">
            <input type="hidden" name="redirectTo" value="/commitments" />
            <label>
              <span>Type</span>
              <select name="kind" defaultValue={commitment.kind}>
                <option value="user_owes">You owe</option>
                <option value="waiting_on_other">Waiting on others</option>
              </select>
            </label>
            <label>
              <span>Title</span>
              <input name="title" defaultValue={commitment.title} required maxLength={180} />
            </label>
            <label>
              <span>Person / company</span>
              <input name="counterparty" defaultValue={commitment.counterparty ?? ""} maxLength={180} />
            </label>
            <label>
              <span>Due date</span>
              <input name="dueDate" type="date" defaultValue={getDateInputValue(commitment.due_date)} />
            </label>
            <PendingSubmitButton className="connectButton subtle" type="submit" pendingText="Saving…">Save changes</PendingSubmitButton>
          </form>
        </details>
      ) : null}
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

  const [summary, inboxConnection, recentMessages] = await Promise.all([
    getCommitmentSummary(user.id),
    getInboxConnection(user.id),
    getCachedRecentGmailMessages(user.id, 10, "active"),
  ]);
  const notice = getCommitmentNotice(params.commitment);
  const hasCommitments = summary.openCount > 0;
  const showArchive = params.view === "archive";

  const composeFromName = [user.first_name, user.last_name].filter(Boolean).join(" ");
  const composeFromEmail = inboxConnection?.provider_account_email ?? user.email;
  const gmailCanSend = inboxConnection?.status === "connected" && hasGmailSendScope(inboxConnection.scopes);
  const priorityCount = recentMessages.filter((message) => (message.priority_score ?? 0) >= 55).length;
  const followUpCount = createDailyDigest(recentMessages).followUpCount;

  return (
    <ComposeWorkspace fromName={composeFromName} fromEmail={composeFromEmail} canSend={gmailCanSend}>
    <main className="dashboardPage commitmentsPage">
      <aside className="dashboardSidebar">
        <Link href="/" className="dashboardLogo" aria-label="MailOdi home">
          <MailodiLogo priority />
        </Link>
        <DashboardNavigation key="commitments-navigation" activeView="commitments" priorityCount={priorityCount} followUpCount={followUpCount} commitmentCount={summary.openCount} collapsible />
      </aside>

      <section className="dashboardMain">
        <header className="dashboardHeader commitmentsHero">
          <div>
            <p className="dashboardEyebrow">Commitment Intelligence v1</p>
            <h1>Commitment Intelligence</h1>
            <p>Track promises, requests, and deadlines from Gmail.</p>
            <div className="commitmentHeroActions">
              <PendingLink className="connectButton" href="/dashboard" loadingLabel="dashboard">Back to dashboard</PendingLink>
              <PendingLink className="connectButton secondary" href={inboxConnection?.status === "connected" ? "/api/gmail/sync" : "/api/gmail/connect"} loadingLabel={inboxConnection?.status === "connected" ? "new Gmail" : "Gmail connection"}>
                {inboxConnection?.status === "connected" ? "Check new Gmail" : "Connect Gmail"}
              </PendingLink>
              <PendingLink className="connectButton subtle" href={showArchive ? "/commitments" : "/commitments?view=archive"}>
                {showArchive ? "Show active" : "Show archive"}
              </PendingLink>
            </div>
          </div>
          <UserButton />
        </header>

        {notice ? <div className="dashboardNotice">{notice}</div> : null}

        <div className="dashboardMetrics commitmentMetrics">
          <div><span>Open</span><strong>{summary.openCount}</strong></div>
          <div><span>Overdue</span><strong>{summary.overdueCount}</strong></div>
          <div><span>Due today</span><strong>{summary.dueTodayCount}</strong></div>
          <div><span>Waiting</span><strong>{summary.waitingOnOthers.length}</strong></div>
        </div>

        <CreateCommitmentForm />

        {summary.completionSuggestions.length > 0 ? (
          <section className="dashboardPanel commitmentSection">
            <div className="panelHeader compact">
              <div>
                <p className="dashboardEyebrow">Looks Completed?</p>
                <h2>Confirm before MailOdi clears these</h2>
              </div>
              <span className="liveStatus">{summary.completionSuggestions.length}</span>
            </div>
            <div className="commitmentList">
              {summary.completionSuggestions.map((suggestion) => (
                <article className="commitmentSuggestion" key={`${suggestion.commitment.id}-${suggestion.message.id}`}>
                  <div>
                    <strong>{suggestion.commitment.title}</strong>
                    <p>{suggestion.reason} Source: {suggestion.message.subject ?? suggestion.message.snippet ?? "Recent email"}</p>
                  </div>
                  <form className="commitmentActions" action={`/api/commitments/${suggestion.commitment.id}/state`} method="post">
                    <input type="hidden" name="redirectTo" value="/commitments" />
                    <PendingSubmitButton type="submit" name="status" value="completed" pendingText="Saving…">Yes, done</PendingSubmitButton>
                    <PendingSubmitButton type="submit" name="status" value="open" pendingText="Saving…">Not yet</PendingSubmitButton>
                  </form>
                </article>
              ))}
            </div>
          </section>
        ) : null}

        {showArchive ? (
          <section className="dashboardPanel commitmentSection">
            <div className="panelHeader compact">
              <div>
                <p className="dashboardEyebrow">Archive</p>
                <h2>Completed and dismissed</h2>
              </div>
              <span className="liveStatus">{summary.recentInactive.length}</span>
            </div>
            {summary.recentInactive.length > 0 ? (
              <div className="commitmentList">
                {summary.recentInactive.map((commitment) => <CommitmentCard key={commitment.id} commitment={commitment} archived />)}
              </div>
            ) : (
              <p className="setupNote">Nothing archived yet.</p>
            )}
          </section>
        ) : hasCommitments ? (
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
              <h2>MailOdi will build this list as new email arrives.</h2>
              <p>MailOdi has not found any commitments in your synced emails yet.</p>
              <PendingLink className="connectButton" href={inboxConnection?.status === "connected" ? "/api/gmail/sync" : "/api/gmail/connect"} loadingLabel={inboxConnection?.status === "connected" ? "new Gmail" : "Gmail connection"}>
                {inboxConnection?.status === "connected" ? "Check new Gmail" : "Connect Gmail"}
              </PendingLink>
            </div>
            <div className="commitmentEmptyGuide" aria-label="How commitments are created">
              <div><span>01</span><strong>New request arrives</strong><small>MailOdi looks for promises, asks, and due dates.</small></div>
              <div><span>02</span><strong>Commitment appears</strong><small>Only confident items become open tasks.</small></div>
              <div><span>03</span><strong>You clear the list</strong><small>Mark done, dismiss, edit, or restore later.</small></div>
            </div>
          </section>
        )}
      </section>
    </main>
    </ComposeWorkspace>
  );
}
