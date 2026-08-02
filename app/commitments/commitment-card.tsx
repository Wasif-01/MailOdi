import { PendingSubmitButton } from "@/components/pending-submit-button";
import type { Commitment } from "@/lib/commitments";
import { getCommitmentNextAction } from "./commitment-presentation";
import { CommitmentTiming } from "./commitment-timing";

function getDateInputValue(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString().slice(0, 10);
}

export function CommitmentCard({
  commitment,
  archived = false,
  compact = false,
}: {
  commitment: Commitment;
  archived?: boolean;
  compact?: boolean;
}) {
  const restoreStatus = commitment.kind === "waiting_on_other" ? "waiting" : "open";
  const owner = commitment.kind === "user_owes" ? "You" : commitment.counterparty;
  const nextAction = getCommitmentNextAction(commitment.kind, commitment.status);

  return (
    <article className={`commitmentWorkCard ${commitment.kind === "waiting_on_other" ? "waiting" : "mine"} ${archived ? "archived" : ""} ${compact ? "compact" : ""}`.trim()}>
      <div className="commitmentWorkCardTop">
        <div className="commitmentBadges">
          <span className={`commitmentKind ${commitment.kind === "waiting_on_other" ? "waiting" : ""}`}>
            {commitment.kind === "waiting_on_other" ? "Waiting on them" : "Waiting on me"}
          </span>
          <CommitmentTiming dueDate={commitment.due_date} kind={commitment.kind} status={commitment.status} />
        </div>
        <span className="commitmentConfidence">{commitment.confidence}% confidence</span>
      </div>

      <div className="commitmentWorkCardBody">
        <h3>{commitment.title}</h3>
        {nextAction ? <p className="commitmentNextAction"><strong>Next:</strong> {nextAction}</p> : null}
        <dl className="commitmentDetails">
          {owner ? <div><dt>Owner</dt><dd>{owner}</dd></div> : null}
          {commitment.source_subject ? <div><dt>Source</dt><dd>{commitment.source_subject}</dd></div> : null}
          {commitment.kind === "user_owes" && commitment.counterparty ? <div><dt>From</dt><dd>{commitment.counterparty}</dd></div> : null}
        </dl>
        {commitment.source_snippet ? <blockquote className="commitmentSourceSnippet">“{commitment.source_snippet}”</blockquote> : null}

        {!archived ? (
          <details className="commitmentEditDetails">
            <summary><span className="commitmentDisclosureClosed">▶</span><span className="commitmentDisclosureOpen">▼</span> Edit commitment</summary>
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
      </div>

      <form className="commitmentActions" action={`/api/commitments/${commitment.id}/state`} method="post">
        <input type="hidden" name="redirectTo" value="/commitments" />
        {archived ? (
          <PendingSubmitButton type="submit" name="status" value={restoreStatus} pendingText="Restoring…">Restore</PendingSubmitButton>
        ) : (
          <>
            <PendingSubmitButton className="commitmentDoneAction" type="submit" name="status" value="completed" pendingText="Saving…">✓ Done</PendingSubmitButton>
            <PendingSubmitButton type="submit" name="status" value="dismissed" pendingText="Saving…">Dismiss</PendingSubmitButton>
            <PendingSubmitButton type="submit" name="status" value={restoreStatus} pendingText="Saving…">Keep active</PendingSubmitButton>
          </>
        )}
      </form>
    </article>
  );
}
