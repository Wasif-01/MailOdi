"use client";

import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { getCommitmentNextAction } from "@/app/commitments/commitment-presentation";
import { CommitmentTiming } from "@/app/commitments/commitment-timing";
import { MessageTimestamp } from "./message-timestamp";
import { OpenInGmail } from "./open-in-gmail";
import { ReplyComposeButton } from "./compose-workspace";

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
  trustScore: number | null;
  trustLabel: string | null;
  trustReason: string | null;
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
    message.priorityReason ? { label: "AI Summary", value: message.priorityReason } : null,
    message.suggestedAction ? { label: "Action Required", value: message.suggestedAction } : null,
    message.trustReason ? { label: "Sender Trust", value: message.trustReason } : null,
  ].filter((insight): insight is { label: string; value: string } => insight !== null);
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

function EmailReader({ message, onClose }: { message: EmailReaderMessage; onClose: () => void }) {
  const titleId = useId();
  const dialogRef = useRef<HTMLElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const senderLabel = message.senderName ?? message.senderEmail ?? "Unknown sender";
  const insights = getVisibleInsights(message);

  useEffect(() => {
    closeButtonRef.current?.focus();
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }

      if (event.key === "Tab") {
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
  }, [onClose]);

  return (
    <div className="emailReaderBackdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <article ref={dialogRef} className="emailReaderDialog" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <header className="emailReaderHeader">
          <button ref={closeButtonRef} className="emailReaderClose" type="button" onClick={onClose} aria-label="Close email reader">×</button>
          <div className="emailReaderSubjectRow">
            <div>
              <p className="dashboardEyebrow">Email reader</p>
              <h1 id={titleId}>{message.subject?.trim() || "No subject"}</h1>
            </div>
            <div className="emailReaderBadges">
              {isMessageUnread(message.labels) ? <span className="emailReaderBadge unread">Unread</span> : null}
              {message.priorityLabel || message.priorityScore !== null ? <span className="emailReaderBadge priority">{message.priorityLabel?.replaceAll("_", " ") ?? `AI ${message.priorityScore}`}</span> : null}
            </div>
          </div>
          <div className="emailReaderSender">
            <span className="emailReaderAvatar" aria-hidden="true">{getSenderInitials(message.senderName, message.senderEmail)}</span>
            <div>
              <strong>{senderLabel}</strong>
              {message.senderName && message.senderEmail ? <span>{message.senderEmail}</span> : null}
            </div>
            <div className="emailReaderDate"><MessageTimestamp value={message.timestamp} /></div>
          </div>
        </header>

        <div className="emailReaderActionBar" aria-label="Email actions">
          {message.replyBlocked ? null : <ReplyComposeButton recipient={message.senderEmail} subject={message.subject} />}
          <OpenInGmail gmailMessageId={message.gmailMessageId} gmailThreadId={message.gmailThreadId} />
          <form action={`/api/gmail/messages/${message.id}/state`} method="post">
            <input type="hidden" name="redirectTo" value={message.redirectTo} />
            {message.resolved ? (
              <button type="submit" name="action" value="active">Restore</button>
            ) : (
              <>
                <button type="submit" name="action" value="reviewed">{message.reviewed ? "Reviewed" : "Mark Reviewed"}</button>
                <button type="submit" name="action" value="resolved">Resolve</button>
              </>
            )}
          </form>
        </div>

        <div className="emailReaderScrollArea">
          <section className="emailReaderBody" aria-labelledby="email-reader-message-title">
            <h2 className="srOnly" id="email-reader-message-title">Message</h2>
            {message.snippet ? <MessageBody value={message.snippet} /> : <p className="emailReaderEmpty">No message preview is available.</p>}
          </section>

          <section className="emailReaderSection" aria-labelledby="email-reader-insights-title">
            <div className="emailReaderSectionHeading">
              <p className="dashboardEyebrow">MailOdi AI</p>
              <h2 id="email-reader-insights-title">AI Insights</h2>
            </div>
            {insights.length > 0 ? (
              <div className="emailReaderInsightGrid">
                {insights.map((insight) => <div className="emailReaderInsightCard" key={insight.label}><span>{insight.label}</span><p>{insight.value}</p></div>)}
              </div>
            ) : <p className="emailReaderEmpty">No AI insights are available for this message yet.</p>}
          </section>

          <section className="emailReaderSection" aria-labelledby="email-reader-commitments-title">
            <div className="emailReaderSectionHeading"><h2 id="email-reader-commitments-title">Commitments</h2></div>
            {message.commitments.length > 0 ? (
              <div className="emailReaderCommitmentList">
                {message.commitments.map((commitment) => (
                  <article className="emailReaderCommitmentCard" key={commitment.id}>
                    <div className="emailReaderCommitmentHeading">
                      <strong>{commitment.title}</strong>
                      <CommitmentTiming dueDate={commitment.dueDate} kind={commitment.kind} status={commitment.status} />
                    </div>
                    <dl>
                      {commitment.owner ? <div><dt>Owner</dt><dd>{commitment.owner}</dd></div> : null}
                      {commitment.sourceSubject ? <div><dt>Source</dt><dd>{commitment.sourceSubject}</dd></div> : null}
                    </dl>
                    {getCommitmentNextAction(commitment.kind, commitment.status) ? (
                      <p className="emailReaderCommitmentNext"><strong>Next:</strong> {getCommitmentNextAction(commitment.kind, commitment.status)}</p>
                    ) : null}
                  </article>
                ))}
              </div>
            ) : <p className="emailReaderEmpty">No commitments were found in this email.</p>}
          </section>

          <ReaderMetadata message={message} />
        </div>
      </article>
    </div>
  );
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
      {message ? <EmailReader message={message} onClose={closeReader} /> : null}
    </EmailReaderContext.Provider>
  );
}

export function EmailReaderButton({ message }: { message: EmailReaderMessage }) {
  const context = useContext(EmailReaderContext);
  if (!context) throw new Error("EmailReaderButton must be rendered inside EmailReaderWorkspace.");

  return <button className="emailReaderTrigger" type="button" onClick={(event) => context.openReader(message, event.currentTarget)}>Read email</button>;
}
