"use client";

import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { getCommitmentNextAction } from "@/app/commitments/commitment-presentation";
import { CommitmentTiming } from "@/app/commitments/commitment-timing";
import { PendingSubmitButton } from "@/components/pending-submit-button";
import { MessageTimestamp } from "./message-timestamp";
import { OpenInGmail } from "./open-in-gmail";
import { ReplyComposeButton } from "./compose-workspace";
import { ReplyDraft, ReplyDraftBlockReason } from "./reply-draft";

export type EmailReaderCommitment = {
  id: number;
  title: string;
  owner: string | null;
  dueDate: string | null;
  kind: string;
  status: string;
  sourceSubject: string | null;
};

export type EmailReaderMessage = {
  id: number;
  gmailMessageId: string | null;
  gmailThreadId: string | null;
  subject: string | null;
  senderName: string | null;
  senderEmail: string | null;
  timestamp: string | null;
  snippet: string | null;
  labels: string[];
  priorityLabel: string | null;
  priorityScore: number | null;
  priorityReason: string | null;
  suggestedAction: string | null;
  actionLabel?: string;
  trustScore: number | null;
  trustLabel: "trusted" | "verify" | "risky" | null;
  trustReason: string | null;
  feedbackType: string | null;
  viewedAt: string | null;
  reviewed: boolean;
  resolved: boolean;
  replyBlocked: boolean;
  redirectTo: string;
  commitments: EmailReaderCommitment[];
};

type EmailReaderContextValue = {
  openReader: (message: EmailReaderMessage, trigger: HTMLButtonElement) => void;
};

const EmailReaderContext = createContext<EmailReaderContextValue | null>(null);
const urlPattern = /(https?:\/\/[^\s<]+)/g;

export function getSenderInitials(name: string | null, email: string | null) {
  const source = name?.trim() || email?.split("@")[0]?.trim() || "?";
  const words = source.split(/\s+/).filter(Boolean);
  return words.slice(0, 2).map((word) => word[0]?.toUpperCase()).join("") || "?";
}

export function isMessageUnread(labels: string[]) {
  return labels.some((label) => label.toUpperCase() === "UNREAD");
}

export function getVisibleInsights(message: EmailReaderMessage) {
  return [
    message.priorityReason ? { label: "Summary", value: message.priorityReason } : null,
    message.suggestedAction ? { label: "Action", value: message.suggestedAction } : null,
    message.trustReason ? { label: "Trust", value: message.trustReason } : null,
  ].filter((insight): insight is { label: string; value: string } => insight !== null);
}

export function getReaderPrimaryActionLabel(message: EmailReaderMessage) {
  const actionLabel = message.actionLabel?.trim();
  if (actionLabel && actionLabel.toLowerCase() !== "no reply needed") return actionLabel;
  return message.suggestedAction?.trim() || "Open in Gmail";
}

export function shouldShowReaderReplyButton(message: EmailReaderMessage) {
  return !message.replyBlocked && getReaderPrimaryActionLabel(message).toLowerCase() !== "reply";
}

export function getReaderBackAriaLabel(viewLabel: string) {
  return `Back to ${viewLabel}`;
}

function MessageBody({ value }: { value: string }) {
  const parts = value.split(urlPattern);
  return (
    <div className="emailReaderBodyText">
      {parts.map((part, index) => part.match(/^https?:\/\//) ? (
        <a href={part} target="_blank" rel="noreferrer" key={`${part}-${index}`}>{part}</a>
      ) : <span key={`text-${index}`}>{part}</span>)}
    </div>
  );
}

function ReaderMetadata({ message }: { message: EmailReaderMessage }) {
  const visibleLabels = message.labels.filter((label) => !["INBOX", "UNREAD"].includes(label.toUpperCase()));
  const hasMetadata = message.priorityLabel || message.priorityScore !== null || message.trustScore !== null || message.trustLabel || visibleLabels.length > 0;

  if (!hasMetadata) return null;

  return (
    <section className="emailReaderSection emailReaderMetadata" aria-labelledby="email-reader-metadata-title">
      <h2 id="email-reader-metadata-title">Email metadata</h2>
      <dl>
        {message.priorityLabel ? <div><dt>Category</dt><dd>{message.priorityLabel.replaceAll("_", " ")}</dd></div> : null}
        {message.priorityScore !== null ? <div><dt>Priority score</dt><dd>{message.priorityScore}</dd></div> : null}
        {message.trustScore !== null || message.trustLabel ? <div><dt>Trust</dt><dd>{message.trustScore !== null ? `${message.trustScore}${message.trustLabel ? ` · ${message.trustLabel}` : ""}` : message.trustLabel}</dd></div> : null}
        {visibleLabels.length > 0 ? <div><dt>Labels</dt><dd>{visibleLabels.join(", ")}</dd></div> : null}
      </dl>
    </section>
  );
}

function getFeedbackLabel(value: string | null) {
  if (value === "correct") return "Correct";
  if (value === "too_high") return "Too high";
  if (value === "too_low") return "Too low";
  if (value === "not_important") return "Ignore";
  if (value === "risky_sender") return "Risky sender";
  return null;
}

export function EmailReaderPane({
  message,
  modal = false,
  onClose,
  backLabel = "Inbox",
}: {
  message: EmailReaderMessage;
  modal?: boolean;
  onClose?: () => void;
  backLabel?: string;
}) {
  const titleId = useId();
  const dialogRef = useRef<HTMLElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const senderLabel = message.senderName ?? message.senderEmail ?? "Unknown sender";
  const insights = getVisibleInsights(message);
  const hasSecondaryDetails = message.commitments.length > 0
    || Boolean(message.priorityLabel || message.priorityScore !== null || message.trustScore !== null || message.trustLabel || message.labels.some((label) => !["INBOX", "UNREAD"].includes(label.toUpperCase())));
  const replyDraftMessage = {
    gmailMessageId: message.gmailMessageId,
    gmailThreadId: message.gmailThreadId,
    subject: message.subject,
    fromEmail: message.senderEmail,
    fromName: message.senderName,
    snippet: message.snippet,
    priorityScore: message.priorityScore,
    priorityReason: message.priorityReason,
    senderTrustLabel: message.trustLabel,
    senderTrustReason: message.trustReason,
    suggestedAction: message.suggestedAction,
  };

  useEffect(() => {
    if (!onClose) return;
    if (modal) closeButtonRef.current?.focus();
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        if (!modal && !window.matchMedia("(max-width: 720px)").matches) return;
        event.preventDefault();
        onClose?.();
        return;
      }

      if (modal && event.key === "Tab") {
        const focusable = dialogRef.current?.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])');
        if (!focusable?.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    }
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [modal, onClose]);

  const reader = (
      <article ref={dialogRef} className={modal ? "emailReaderDialog" : "emailReaderInline"} role={modal ? "dialog" : undefined} aria-modal={modal ? true : undefined} aria-labelledby={titleId}>
        <header className="emailReaderHeader">
          {!modal && onClose ? (
            <div className="emailReaderMobileToolbar" aria-label="Email reader toolbar">
              <button ref={closeButtonRef} className="emailReaderMobileBack" type="button" onClick={onClose} aria-label={getReaderBackAriaLabel(backLabel)}>
                <span aria-hidden="true">←</span>
              </button>
              <OpenInGmail gmailMessageId={message.gmailMessageId} gmailThreadId={message.gmailThreadId} />
            </div>
          ) : null}
          {modal && onClose ? <button ref={closeButtonRef} className="emailReaderClose" type="button" onClick={onClose} aria-label="Close email reader">×</button> : null}
          <div className="emailReaderSubjectRow">
            <div>
              <p className="dashboardEyebrow">Email reader</p>
              <h1 id={titleId}>{message.subject?.trim() || "No subject"}</h1>
            </div>
          </div>
          <div className="emailReaderSender">
            <span className="emailReaderAvatar" aria-hidden="true">{getSenderInitials(message.senderName, message.senderEmail)}</span>
            <div>
              <strong>{senderLabel}</strong>
              {message.senderName && message.senderEmail ? <span>{message.senderEmail}{message.trustLabel ? ` · ${message.trustLabel}` : ""}</span> : null}
            </div>
            <div className="emailReaderDate"><MessageTimestamp value={message.timestamp} /></div>
            <div className="emailReaderBadges">
              {isMessageUnread(message.labels) ? <span className="emailReaderBadge unread">Unread</span> : null}
              {message.priorityLabel || message.priorityScore !== null ? <span className="emailReaderBadge priority">{message.priorityScore !== null ? `AI ${message.priorityScore}` : message.priorityLabel?.replaceAll("_", " ")}</span> : null}
            </div>
          </div>
        </header>

        <div className="emailReaderActionSurface">
          <div className="emailReaderActionBar" aria-label="Email actions">
            <div className="emailReaderActionGroup emailReaderPrimaryActions" role="group" aria-label="Primary email actions">
              <OpenInGmail gmailMessageId={message.gmailMessageId} gmailThreadId={message.gmailThreadId} label={getReaderPrimaryActionLabel(message)} primary />
              {shouldShowReaderReplyButton(message) ? <ReplyComposeButton recipient={message.senderEmail} subject={message.subject} /> : null}
            </div>
            <div className="emailReaderActionGroup emailReaderDraftAction" role="group" aria-label="AI draft action">
              <ReplyDraftBlockReason message={replyDraftMessage} />
              {message.replyBlocked ? null : <ReplyDraft message={replyDraftMessage} />}
            </div>
            <form className="emailReaderActionGroup emailReaderWorkflowActions" action={`/api/gmail/messages/${message.id}/state`} method="post" aria-label="Message workflow">
              <input type="hidden" name="redirectTo" value={message.redirectTo} />
              {message.resolved ? (
                <PendingSubmitButton type="submit" name="action" value="active" pendingText="Restoring…">Restore</PendingSubmitButton>
              ) : (
                <>
                  <PendingSubmitButton type="submit" name="action" value="reviewed" pendingText="Saving…">{message.reviewed ? "Reviewed" : "Mark Reviewed"}</PendingSubmitButton>
                  <PendingSubmitButton type="submit" name="action" value="resolved" pendingText="Resolving…">Resolve</PendingSubmitButton>
                </>
              )}
            </form>
          </div>

          <form className={`messageFeedbackActions emailReaderFeedback emailReaderFeedbackBar ${message.feedbackType ? "isSaved" : ""}`} action={`/api/gmail/messages/${message.id}/feedback`} method="post" aria-label="Priority feedback">
            <input type="hidden" name="redirectTo" value={message.redirectTo} />
            <span className="emailReaderFeedbackLabel">Priority feedback</span>
            {message.feedbackType ? <small className="emailReaderFeedbackStatus">Saved: {getFeedbackLabel(message.feedbackType)}</small> : null}
            <button className={message.feedbackType === "correct" ? "saved" : ""} type="submit" name="feedback" value="correct" aria-pressed={message.feedbackType === "correct"}>Correct</button>
            <button className={message.feedbackType === "too_high" ? "saved" : ""} type="submit" name="feedback" value="too_high" aria-pressed={message.feedbackType === "too_high"}>Too high</button>
            <button className={message.feedbackType === "too_low" ? "saved" : ""} type="submit" name="feedback" value="too_low" aria-pressed={message.feedbackType === "too_low"}>Too low</button>
            <button className={message.feedbackType === "not_important" ? "saved" : ""} type="submit" name="feedback" value="not_important" aria-pressed={message.feedbackType === "not_important"}>Ignore</button>
          </form>
        </div>

        <div className="emailReaderScrollArea">
          <section className="emailReaderBody" aria-label="Message preview">
            {message.snippet ? <><MessageBody value={message.snippet} /><p className="emailReaderPreviewNote">MailOdi currently has a message preview for this email.</p></> : <p className="emailReaderEmpty">No message preview is available.</p>}
          </section>

          <section className="emailReaderSection emailReaderAnalysis" aria-labelledby="email-reader-insights-title">
            <h2 className="emailReaderAnalysisTitle" id="email-reader-insights-title">MailOdi analysis</h2>
            {insights.length > 0 ? (
              <div className="emailReaderInsightGrid">
                {insights.map((insight) => <div className="emailReaderInsightCard" key={insight.label}><span>{insight.label}</span><p>{insight.value}</p></div>)}
              </div>
            ) : <p className="emailReaderEmpty">No AI insights are available for this message yet.</p>}
          </section>

          {hasSecondaryDetails ? (
            <details className="emailReaderDetails">
              <summary>Details</summary>
              {message.commitments.length > 0 ? (
                <section className="emailReaderSection" aria-labelledby="email-reader-commitments-title">
                  <div className="emailReaderSectionHeading"><h2 id="email-reader-commitments-title">Commitments</h2></div>
                  <div className="emailReaderCommitmentList">
                    {message.commitments.map((commitment) => (
                      <article className="emailReaderCommitmentCard" key={commitment.id}>
                        <div className="emailReaderCommitmentHeading"><strong>{commitment.title}</strong><CommitmentTiming dueDate={commitment.dueDate} kind={commitment.kind} status={commitment.status} /></div>
                        <dl>{commitment.owner ? <div><dt>Owner</dt><dd>{commitment.owner}</dd></div> : null}{commitment.sourceSubject ? <div><dt>Source</dt><dd>{commitment.sourceSubject}</dd></div> : null}</dl>
                        {getCommitmentNextAction(commitment.kind, commitment.status) ? <p className="emailReaderCommitmentNext"><strong>Next:</strong> {getCommitmentNextAction(commitment.kind, commitment.status)}</p> : null}
                      </article>
                    ))}
                  </div>
                </section>
              ) : null}
              <ReaderMetadata message={message} />
            </details>
          ) : null}
        </div>
      </article>
  );

  return modal ? (
    <div className="emailReaderBackdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose?.()}>
      {reader}
    </div>
  ) : reader;
}

export function EmailReaderWorkspace({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<EmailReaderMessage | null>(null);
  const returnFocusRef = useRef<HTMLButtonElement | null>(null);

  function closeReader() {
    setMessage(null);
    window.requestAnimationFrame(() => returnFocusRef.current?.focus());
  }

  return (
    <EmailReaderContext.Provider value={{ openReader: (nextMessage, trigger) => {
      returnFocusRef.current = trigger;
      setMessage(nextMessage);
    } }}>
      {children}
      {message ? <EmailReaderPane message={message} modal onClose={closeReader} /> : null}
    </EmailReaderContext.Provider>
  );
}

export function EmailReaderButton({ message }: { message: EmailReaderMessage }) {
  const context = useContext(EmailReaderContext);
  if (!context) throw new Error("EmailReaderButton must be rendered inside EmailReaderWorkspace.");

  return <button className="emailReaderTrigger" type="button" onClick={(event) => context.openReader(message, event.currentTarget)}>Read email</button>;
}
