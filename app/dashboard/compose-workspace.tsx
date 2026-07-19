"use client";

import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";

type ComposeDraft = {
  to: string;
  cc: string;
  bcc: string;
  subject: string;
  body: string;
};

type ComposeMode = "compose" | "reply";

type ComposeContextValue = {
  openCompose: (trigger: HTMLElement | null) => void;
  openReply: (recipient: string, subject: string | null, trigger: HTMLElement | null) => void;
};

const emptyDraft: ComposeDraft = { to: "", cc: "", bcc: "", subject: "", body: "" };
const ComposeContext = createContext<ComposeContextValue | null>(null);

export function getComposeReplySubject(subject: string | null) {
  const normalized = subject?.trim() ?? "";
  if (!normalized) {
    return "Re:";
  }

  return /^re\s*:/i.test(normalized) ? normalized : `Re: ${normalized}`;
}

export function hasComposeDraftContent(draft: ComposeDraft) {
  return Object.values(draft).some((value) => value.trim().length > 0);
}

function useComposeWorkspace() {
  const context = useContext(ComposeContext);
  if (!context) {
    throw new Error("Compose actions must be rendered inside ComposeWorkspace.");
  }
  return context;
}

export function ComposeWorkspace({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [mode, setMode] = useState<ComposeMode>("compose");
  const [draft, setDraft] = useState<ComposeDraft>(emptyDraft);
  const [showCc, setShowCc] = useState(false);
  const [showBcc, setShowBcc] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [notice, setNotice] = useState("");
  const firstFieldRef = useRef<HTMLInputElement>(null);
  const keepEditingRef = useRef<HTMLButtonElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const dialogTitleId = useId();
  const noticeId = useId();
  const isDirty = hasComposeDraftContent(draft);

  function beginDraft(nextMode: ComposeMode, nextDraft: ComposeDraft, trigger: HTMLElement | null) {
    if (isOpen && isDirty) {
      setNotice("Finish or discard the open draft before starting another message.");
      firstFieldRef.current?.focus();
      return;
    }

    returnFocusRef.current = trigger;
    setMode(nextMode);
    setDraft(nextDraft);
    setShowCc(Boolean(nextDraft.cc));
    setShowBcc(Boolean(nextDraft.bcc));
    setConfirmDiscard(false);
    setNotice("");
    setIsOpen(true);
  }

  function closeAndReset() {
    setIsOpen(false);
    setConfirmDiscard(false);
    setNotice("");
    setDraft(emptyDraft);
    window.requestAnimationFrame(() => returnFocusRef.current?.focus());
  }

  function requestClose() {
    if (isDirty) {
      setConfirmDiscard(true);
      return;
    }
    closeAndReset();
  }

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    if (confirmDiscard) {
      keepEditingRef.current?.focus();
    } else {
      firstFieldRef.current?.focus();
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") {
        return;
      }
      event.preventDefault();
      if (confirmDiscard) {
        setConfirmDiscard(false);
      } else if (isDirty) {
        setConfirmDiscard(true);
      } else {
        setIsOpen(false);
        setNotice("");
        setDraft(emptyDraft);
        window.requestAnimationFrame(() => returnFocusRef.current?.focus());
      }
    }

    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [confirmDiscard, isDirty, isOpen]);

  const context: ComposeContextValue = {
    openCompose: (trigger) => beginDraft("compose", emptyDraft, trigger),
    openReply: (recipient, subject, trigger) => beginDraft("reply", {
      ...emptyDraft,
      to: recipient,
      subject: getComposeReplySubject(subject),
    }, trigger),
  };

  return (
    <ComposeContext.Provider value={context}>
      {children}
      {isOpen ? (
        <section className="mailodiComposeWindow" role="dialog" aria-labelledby={dialogTitleId} aria-describedby={notice ? noticeId : undefined}>
          <header className="mailodiComposeHeader">
            <div>
              <span className="mailodiComposeMode">{mode === "reply" ? "Reply" : "Compose"}</span>
              <strong id={dialogTitleId}>{mode === "reply" ? "Reply message" : "New message"}</strong>
            </div>
            <button type="button" onClick={requestClose} aria-label="Close compose window">×</button>
          </header>

          <form className="mailodiComposeForm" noValidate onSubmit={(event) => {
            event.preventDefault();
            setNotice("Sending will be enabled after Gmail compose integration.");
          }}>
            <div className="mailodiComposeRecipientRow">
              <label htmlFor="mailodi-compose-to">To</label>
              <input
                ref={firstFieldRef}
                id="mailodi-compose-to"
                type="email"
                multiple
                value={draft.to}
                onChange={(event) => setDraft((current) => ({ ...current, to: event.target.value }))}
                autoComplete="email"
              />
              <div className="mailodiComposeRecipientToggles">
                <button type="button" onClick={() => setShowCc((value) => !value)} aria-expanded={showCc}>Cc</button>
                <button type="button" onClick={() => setShowBcc((value) => !value)} aria-expanded={showBcc}>Bcc</button>
              </div>
            </div>

            {showCc ? (
              <div className="mailodiComposeFieldRow">
                <label htmlFor="mailodi-compose-cc">Cc</label>
                <input id="mailodi-compose-cc" type="email" multiple value={draft.cc} onChange={(event) => setDraft((current) => ({ ...current, cc: event.target.value }))} />
              </div>
            ) : null}

            {showBcc ? (
              <div className="mailodiComposeFieldRow">
                <label htmlFor="mailodi-compose-bcc">Bcc</label>
                <input id="mailodi-compose-bcc" type="email" multiple value={draft.bcc} onChange={(event) => setDraft((current) => ({ ...current, bcc: event.target.value }))} />
              </div>
            ) : null}

            <div className="mailodiComposeFieldRow">
              <label htmlFor="mailodi-compose-subject">Subject</label>
              <input id="mailodi-compose-subject" value={draft.subject} onChange={(event) => setDraft((current) => ({ ...current, subject: event.target.value }))} />
            </div>

            {mode === "reply" ? <p className="mailodiComposeReplyContext">Replying to {draft.to}</p> : null}

            <label className="srOnly" htmlFor="mailodi-compose-body">Message body</label>
            <textarea
              id="mailodi-compose-body"
              value={draft.body}
              onChange={(event) => setDraft((current) => ({ ...current, body: event.target.value }))}
              placeholder="Write your message"
            />

            <footer className="mailodiComposeActions">
              <button className="mailodiComposeSend" type="submit">Send</button>
              <span id={noticeId} role="status" aria-live="polite">{notice}</span>
              <button className="mailodiComposeDiscard" type="button" onClick={() => isDirty ? setConfirmDiscard(true) : closeAndReset()} aria-label="Discard draft">Discard</button>
            </footer>
          </form>

          {confirmDiscard ? (
            <div className="mailodiComposeDiscardConfirm" role="alertdialog" aria-modal="true" aria-label="Discard this draft?">
              <div>
                <strong>Discard this draft?</strong>
                <p>Your message has not been saved.</p>
                <div>
                  <button ref={keepEditingRef} type="button" onClick={() => setConfirmDiscard(false)}>Keep editing</button>
                  <button className="danger" type="button" onClick={closeAndReset}>Discard</button>
                </div>
              </div>
            </div>
          ) : null}
        </section>
      ) : null}
    </ComposeContext.Provider>
  );
}

export function ComposeButton({ className }: { className: string }) {
  const { openCompose } = useComposeWorkspace();
  return (
    <button className={className} type="button" onClick={(event) => openCompose(event.currentTarget)} aria-label="Compose a new email">
      <span aria-hidden="true">＋</span>
      Compose
    </button>
  );
}

export function ReplyComposeButton({ recipient, subject }: { recipient: string | null; subject: string | null }) {
  const { openReply } = useComposeWorkspace();
  const canReply = Boolean(recipient);
  return (
    <button
      className="mailodiReplyButton"
      type="button"
      disabled={!canReply}
      onClick={(event) => recipient && openReply(recipient, subject, event.currentTarget)}
      aria-label={canReply ? "Reply in MailOdi compose" : "Reply unavailable because the sender email is missing"}
    >
      Reply
    </button>
  );
}
