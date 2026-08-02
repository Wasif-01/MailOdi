import { PendingSubmitButton } from "@/components/pending-submit-button";

export function CommitmentManualCapture() {
  return (
    <details className="commitmentManualCapture dashboardPanel">
      <summary>
        <span className="commitmentManualIcon" aria-hidden="true">+</span>
        <strong>Add a commitment manually</strong>
        <small>Manual capture <span aria-hidden="true">→</span></small>
      </summary>
      <form className="commitmentEditForm commitmentManualForm" action="/api/commitments" method="post">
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
