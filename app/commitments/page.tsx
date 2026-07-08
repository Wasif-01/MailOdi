import { UserButton } from "@clerk/nextjs";
import Link from "next/link";
import { MailodiLogo } from "@/components/mailodi-logo";
import { getCommitmentDueState, getCommitmentSummary, type Commitment } from "@/lib/commitments";
import { getInboxConnection } from "@/lib/inboxes";
import { getCurrentMailodiUser } from "@/lib/users";

type SearchParams = Promise<{ commitment?: string; view?: string }>;

function formatDueDate(value: string | null) {
  if (!value) return "No deadline found";

  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "Asia/Kolkata",
  }).format(new Date(value));
}

function getDateInputValue(value: string | null) {
  if (!value) return "";
  return new Date(value).toISOString().slice(0, 10);
}

function getDueLabel(value: string | null) {
  const state = getCommitmentDueState(value);
  if (state === "overdue") return "Overdue";
  if (state === "today") return "Due today";
  if (state === "tomorrow") return "Due tomorrow";
  if (state === "this_week") return "Due this week";
  if (state === "later") return `Due ${formatDueDate(value)}`;
  return "No due date";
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
    <section className="dashboardPanel commitmentCreatePanel">
      <div className="panelHeader compact">
        <div>
          <p className="dashboardEyebrow">Manual Capture</p>
          <h2>Add a commitment</h2>
        </div>
        <span className="liveStatus">v1</span>
      </div>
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
        <button className="connectButton" type="submit">Add commitment</button>
      </form>
    </section>
  );
}

function CommitmentCard({ commitment, archived = false }: { commitment: Commitment; archived?: boolean }) {
  const restoreStatus = commitment.kind === "waiting_on_other" ? "waiting" : "open";
  const dueState = getCommitmentDueState(commitment.due_date);
  const dueClass = `commitmentDue ${dueState}`;

  return (
    <article className="commitmentCard">
      <div>
        <div className="commitmentCardTopline">
          <span className={commitment.kind === "waiting_on_other" ? "commitmentKind waiting" : "commitmentKind"}>
            {commitment.kind === "waiting_on_other" ? "Waiting" : "You owe"}
          </span>
          <span className={dueClass}>{getDueLabel(commitment.due_date)}</span>
        </div>
        <h3>{commitment.title}</h3>
        <p>{commitment.source_snippet ?? commitment.source_subject ?? "Detected from your Gmail inbox."}</p>
        <div className="commitmentMeta">
          <span>{commitment.counterparty ?? "Unknown sender"}</span>
          <span>Confidence {commitment.confidence}%</span>
          <span>{commitment.status}</span>
        </div>
      </div>

      <form className="commitmentActions" action={`/api/commitments/${commitment.id}/state`} method="post">
        <input type="hidden" name="redirectTo" value="/commitments" />
        {archived ? (
          <button type="submit" name="status" value={restoreStatus}>Restore</button>
        ) : (
          <>
            <button type="submit" name="status" value="completed">Done</button>
            <button type="submit" name="status" value="dismissed">Dismiss</button>
            <button type="submit" name="status" value={restoreStatus}>Keep active</button>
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
            <button className="connectButton subtle" type="submit">Save changes</button>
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

  const [summary, inboxConnection] = await Promise.all([
    getCommitmentSummary(user.id),
    getInboxConnection(user.id),
  ]);
  const notice = getCommitmentNotice(params.commitment);
  const hasCommitments = summary.openCount > 0;
  const showArchive = params.view === "archive";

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
            <p className="dashboardEyebrow">Commitment Intelligence v1</p>
            <h1>Things your inbox says you owe.</h1>
            <p>Mailodi detects requests, due dates, and promises from new Gmail arrivals, then lets you edit, restore, and clear them like a real worklist.</p>
            <div className="commitmentHeroActions">
              <Link className="connectButton" href="/dashboard">Back to dashboard</Link>
              <Link className="connectButton secondary" href={inboxConnection?.status === "connected" ? "/api/gmail/sync" : "/api/gmail/connect"}>
                {inboxConnection?.status === "connected" ? "Check new Gmail" : "Connect Gmail"}
              </Link>
              <Link className="connectButton subtle" href={showArchive ? "/commitments" : "/commitments?view=archive"}>
                {showArchive ? "Show active" : "Show archive"}
              </Link>
            </div>
          </div>
          <UserButton />
        </header>

        {notice ? <div className="dashboardNotice">{notice}</div> : null}

        <div className="dashboardMetrics commitmentMetrics">
          <div><span>Open commitments</span><strong>{summary.openCount}</strong></div>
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
                <h2>Confirm before Mailodi clears these</h2>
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
                    <button type="submit" name="status" value="completed">Yes, done</button>
                    <button type="submit" name="status" value="open">Not yet</button>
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
              <h2>Mailodi will build this list as new email arrives.</h2>
              <p>Try sending a test email like: &quot;Can you send the proposal by Friday?&quot; After the next sync, it should appear here with a due date and confidence score.</p>
              <Link className="connectButton" href={inboxConnection?.status === "connected" ? "/api/gmail/sync" : "/api/gmail/connect"}>
                {inboxConnection?.status === "connected" ? "Check new Gmail" : "Connect Gmail"}
              </Link>
            </div>
            <div className="commitmentEmptyGuide" aria-label="How commitments are created">
              <div><span>01</span><strong>New request arrives</strong><small>Mailodi looks for promises, asks, and due dates.</small></div>
              <div><span>02</span><strong>Commitment appears</strong><small>Only confident items become open tasks.</small></div>
              <div><span>03</span><strong>You clear the list</strong><small>Mark done, dismiss, edit, or restore later.</small></div>
            </div>
          </section>
        )}
      </section>
    </main>
  );
}