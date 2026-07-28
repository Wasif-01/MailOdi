"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useId, useRef, useState, type ChangeEvent, type ReactNode } from "react";

type ComposeDraft = { to: string; cc: string; bcc: string; subject: string; body: string };
type ComposeMode = "compose" | "reply";
type LocalAttachment = { id: string; file: File; previewUrl: string | null };
type ComposeContextValue = {
  openCompose: (trigger: HTMLElement | null) => void;
  openReply: (recipient: string, subject: string | null, trigger: HTMLElement | null) => void;
};

const emptyDraft: ComposeDraft = { to: "", cc: "", bcc: "", subject: "", body: "" };
const ComposeContext = createContext<ComposeContextValue | null>(null);
const MAX_ATTACHMENT_BYTES = 3 * 1024 * 1024;
const PENDING_DRAFT_KEY = "mailodi:pending-gmail-reconnect-draft";
const emojiOptions = ["🙂", "👍", "🎉", "🙏", "✅", "❤️"];

export function getComposeReplySubject(subject: string | null) {
  const normalized = subject?.trim() ?? "";
  if (!normalized) return "Re:";
  return /^re\s*:/i.test(normalized) ? normalized : `Re: ${normalized}`;
}

export function hasComposeDraftContent(draft: ComposeDraft, attachmentCount = 0) {
  return attachmentCount > 0 || Object.values(draft).some((value) => value.trim().length > 0);
}

export function isSafeComposeLink(value: string) {
  try {
    const url = new URL(value);
    return ["http:", "https:", "mailto:"].includes(url.protocol);
  } catch {
    return false;
  }
}

export function getComposeRecipientError(value: string) {
  const recipients = value.split(/[;,]/).map((recipient) => recipient.trim()).filter(Boolean);
  const invalid = recipients.find((recipient) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient));
  return invalid ? `Check the email address: ${invalid}` : null;
}

export function formatAttachmentSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function getComposeSendButtonPresentation(isSending: boolean) {
  return {
    disabled: isSending,
    label: isSending ? "Sending…" : "Send",
  };
}

export function getComposeInitialFocusTarget(mode: ComposeMode) {
  return mode === "reply" ? "body" : "recipient";
}

export function shouldApplyComposeInitialFocus(isOpen: boolean, hasAppliedInitialFocus: boolean) {
  return isOpen && !hasAppliedInitialFocus;
}

function useComposeWorkspace() {
  const context = useContext(ComposeContext);
  if (!context) throw new Error("Compose actions must be rendered inside ComposeWorkspace.");
  return context;
}

export function ComposeWorkspace({ children, fromName, fromEmail, canSend = false }: { children: ReactNode; fromName?: string | null; fromEmail?: string | null; canSend?: boolean }) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [mode, setMode] = useState<ComposeMode>("compose");
  const [draft, setDraft] = useState<ComposeDraft>(emptyDraft);
  const [attachments, setAttachments] = useState<LocalAttachment[]>([]);
  const [showCc, setShowCc] = useState(false);
  const [showBcc, setShowBcc] = useState(false);
  const [showLinkDialog, setShowLinkDialog] = useState(false);
  const [showEmoji, setShowEmoji] = useState(false);
  const [linkText, setLinkText] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [notice, setNotice] = useState("");
  const [validationError, setValidationError] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [isReconnecting, setIsReconnecting] = useState(false);
  const [needsReconnect, setNeedsReconnect] = useState(false);
  const [toast, setToast] = useState("");
  const firstFieldRef = useRef<HTMLInputElement>(null);
  const editorRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const keepEditingRef = useRef<HTMLButtonElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const attachmentsRef = useRef<LocalAttachment[]>([]);
  const isDirtyRef = useRef(false);
  const isSendingRef = useRef(false);
  const initialFocusAppliedRef = useRef(false);
  const initialFocusTargetRef = useRef<"recipient" | "body">("recipient");
  const savedSelectionRef = useRef<Range | null>(null);
  const dialogTitleId = useId();
  const noticeId = useId();
  const isDirty = hasComposeDraftContent(draft, attachments.length);

  useEffect(() => { attachmentsRef.current = attachments; }, [attachments]);
  useEffect(() => { isDirtyRef.current = isDirty; }, [isDirty]);
  useEffect(() => () => attachmentsRef.current.forEach((attachment) => attachment.previewUrl && URL.revokeObjectURL(attachment.previewUrl)), []);
  useEffect(() => {
    if (!toast) return;
    const timeoutId = window.setTimeout(() => setToast(""), 4_000);
    return () => window.clearTimeout(timeoutId);
  }, [toast]);

  useEffect(() => {
    if (!canSend) return;
    const storedDraft = window.sessionStorage.getItem(PENDING_DRAFT_KEY);
    if (!storedDraft) return;

    window.sessionStorage.removeItem(PENDING_DRAFT_KEY);
    try {
      const pending = JSON.parse(storedDraft) as { draft?: ComposeDraft; mode?: ComposeMode };
      if (!pending.draft || !["compose", "reply"].includes(pending.mode ?? "")) return;
      const timeoutId = window.setTimeout(() => {
        setDraft(pending.draft!);
        setMode(pending.mode!);
        setShowCc(Boolean(pending.draft!.cc));
        setShowBcc(Boolean(pending.draft!.bcc));
        setNeedsReconnect(false);
        setNotice("Gmail reconnected. Review your draft, then send.");
        initialFocusAppliedRef.current = false;
        initialFocusTargetRef.current = getComposeInitialFocusTarget(pending.mode!);
        setIsOpen(true);
      }, 0);
      return () => window.clearTimeout(timeoutId);
    } catch {
      window.sessionStorage.removeItem(PENDING_DRAFT_KEY);
    }
  }, [canSend]);

  function resetAttachments() {
    attachmentsRef.current.forEach((attachment) => attachment.previewUrl && URL.revokeObjectURL(attachment.previewUrl));
    attachmentsRef.current = [];
    setAttachments([]);
  }

  function beginDraft(nextMode: ComposeMode, nextDraft: ComposeDraft, trigger: HTMLElement | null) {
    if (isOpen && isDirty) {
      setNotice("Finish or discard the open draft before starting another message.");
      setIsMinimized(false);
      firstFieldRef.current?.focus();
      return;
    }
    returnFocusRef.current = trigger;
    initialFocusAppliedRef.current = false;
    initialFocusTargetRef.current = getComposeInitialFocusTarget(nextMode);
    setMode(nextMode);
    setDraft(nextDraft);
    setShowCc(Boolean(nextDraft.cc));
    setShowBcc(Boolean(nextDraft.bcc));
    setIsMinimized(false);
    setIsExpanded(false);
    setConfirmDiscard(false);
    setNotice(canSend ? "" : "Reconnect Gmail to enable sending.");
    setNeedsReconnect(!canSend);
    setValidationError("");
    setIsOpen(true);
  }

  function closeAndReset() {
    setIsOpen(false);
    initialFocusAppliedRef.current = false;
    setIsMinimized(false);
    setIsExpanded(false);
    setConfirmDiscard(false);
    setShowLinkDialog(false);
    setShowEmoji(false);
    setNotice("");
    setValidationError("");
    setDraft(emptyDraft);
    resetAttachments();
    window.requestAnimationFrame(() => returnFocusRef.current?.focus());
  }

  function requestClose() {
    if (isDirty) setConfirmDiscard(true);
    else closeAndReset();
  }

  function reconnectGmail() {
    if (isReconnecting) return;

    window.sessionStorage.setItem(PENDING_DRAFT_KEY, JSON.stringify({ draft, mode }));
    setValidationError("");
    setNotice(attachments.length > 0
      ? "Reconnecting to Gmail… Reattach your selected files after returning."
      : "Reconnecting to Gmail…");
    setIsReconnecting(true);

    const timeoutId = window.setTimeout(() => {
      setIsReconnecting(false);
      setValidationError("Gmail reconnect did not open. Please try again.");
    }, 5_000);

    try {
      window.location.assign("/api/gmail/connect");
    } catch {
      window.clearTimeout(timeoutId);
      setIsReconnecting(false);
      setValidationError("Gmail reconnect did not open. Please try again.");
    }
  }

  useEffect(() => {
    if (!shouldApplyComposeInitialFocus(isOpen, initialFocusAppliedRef.current)) return;
    if (draft.body && editorRef.current && !editorRef.current.innerText) {
      editorRef.current.innerText = draft.body;
    }
    initialFocusAppliedRef.current = true;
    const target = initialFocusTargetRef.current === "body" ? editorRef.current : firstFieldRef.current;
    target?.focus();
  }, [draft.body, isOpen]);

  useEffect(() => {
    if (confirmDiscard) keepEditingRef.current?.focus();
  }, [confirmDiscard]);

  useEffect(() => {
    if (!isOpen || isMinimized) return;
    function handleEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      event.preventDefault();
      if (showLinkDialog) setShowLinkDialog(false);
      else if (showEmoji) setShowEmoji(false);
      else if (confirmDiscard) setConfirmDiscard(false);
      else if (isDirtyRef.current) setConfirmDiscard(true);
      else {
        setIsOpen(false);
        setIsMinimized(false);
        setIsExpanded(false);
        window.requestAnimationFrame(() => returnFocusRef.current?.focus());
      }
    }
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [confirmDiscard, isMinimized, isOpen, showEmoji, showLinkDialog]);

  function syncEditorBody() {
    setDraft((current) => ({ ...current, body: editorRef.current?.innerText ?? "" }));
  }

  function runFormat(command: string) {
    const editor = editorRef.current;
    if (!editor) return;
    editor.focus();
    const selection = window.getSelection();
    const range = savedSelectionRef.current;
    if (range && editor.contains(range.commonAncestorContainer)) {
      selection?.removeAllRanges();
      selection?.addRange(range);
    }
    document.execCommand(command, false);
    saveEditorSelection();
    syncEditorBody();
  }

  function saveEditorSelection() {
    const selection = window.getSelection();
    if (selection?.rangeCount && editorRef.current?.contains(selection.anchorNode)) savedSelectionRef.current = selection.getRangeAt(0).cloneRange();
  }

  function insertTextAtCursor(text: string) {
    const editor = editorRef.current;
    if (!editor) return;
    editor.focus();
    const selection = window.getSelection();
    const range = savedSelectionRef.current ?? (selection?.rangeCount ? selection.getRangeAt(0) : null);
    if (range && editor.contains(range.commonAncestorContainer)) {
      range.deleteContents();
      const node = document.createTextNode(text);
      range.insertNode(node);
      range.setStartAfter(node);
      range.collapse(true);
      selection?.removeAllRanges();
      selection?.addRange(range);
    } else {
      editor.append(document.createTextNode(text));
    }
    savedSelectionRef.current = null;
    syncEditorBody();
  }

  function insertLink() {
    const normalizedUrl = linkUrl.trim();
    if (!isSafeComposeLink(normalizedUrl)) {
      setValidationError("Use a safe http, https, or mailto link.");
      return;
    }
    const editor = editorRef.current;
    if (!editor) return;
    editor.focus();
    const selection = window.getSelection();
    const range = savedSelectionRef.current;
    const anchor = document.createElement("a");
    anchor.href = normalizedUrl;
    anchor.target = "_blank";
    anchor.rel = "noreferrer";
    anchor.textContent = linkText.trim() || normalizedUrl;
    if (range && editor.contains(range.commonAncestorContainer)) {
      range.deleteContents();
      range.insertNode(anchor);
      range.setStartAfter(anchor);
      range.collapse(true);
      selection?.removeAllRanges();
      selection?.addRange(range);
    } else editor.append(anchor);
    savedSelectionRef.current = null;
    setShowLinkDialog(false);
    setLinkText("");
    setLinkUrl("");
    setValidationError("");
    syncEditorBody();
  }

  function selectAttachments(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    const existingBytes = attachments.reduce((total, attachment) => total + attachment.file.size, 0);
    const selectedBytes = files.reduce((total, file) => total + file.size, 0);
    const oversized = files.find((file) => file.size > MAX_ATTACHMENT_BYTES);

    if (oversized || existingBytes + selectedBytes > MAX_ATTACHMENT_BYTES) {
      setValidationError("The attachments exceed MailOdi's 3 MB sending limit.");
      event.target.value = "";
      return;
    }

    const accepted = files.filter((file) => !attachments.some((item) => item.file.name === file.name && item.file.size === file.size && item.file.lastModified === file.lastModified));
    setAttachments((current) => [...current, ...accepted.map((file) => ({
      id: `${file.name}-${file.size}-${file.lastModified}`,
      file,
      previewUrl: file.type.startsWith("image/") ? URL.createObjectURL(file) : null,
    }))]);
    event.target.value = "";
  }

  function removeAttachment(id: string) {
    setAttachments((current) => current.filter((attachment) => {
      if (attachment.id !== id) return true;
      if (attachment.previewUrl) URL.revokeObjectURL(attachment.previewUrl);
      return false;
    }));
  }

  async function submitDraft() {
    if (isSendingRef.current) return;
    if (!canSend || needsReconnect) {
      setValidationError("Reconnect Gmail to enable sending.");
      return;
    }
    const recipientError = [draft.to, draft.cc, draft.bcc].map(getComposeRecipientError).find(Boolean);
    if (recipientError) {
      setValidationError(recipientError);
      firstFieldRef.current?.focus();
      return;
    }
    if (!draft.to.trim()) {
      setValidationError("Add at least one recipient.");
      firstFieldRef.current?.focus();
      return;
    }

    setValidationError("");
    setNotice("");
    isSendingRef.current = true;
    setIsSending(true);

    const formData = new FormData();
    formData.set("to", draft.to);
    formData.set("cc", draft.cc);
    formData.set("bcc", draft.bcc);
    formData.set("subject", draft.subject);
    formData.set("textBody", draft.body);
    formData.set("htmlBody", editorRef.current?.innerHTML ?? "");
    attachments.forEach((attachment) => formData.append("attachments", attachment.file, attachment.file.name));

    try {
      const response = await fetch("/api/gmail/send", { method: "POST", body: formData });
      const result = await response.json().catch(() => null) as { ok?: boolean; code?: string; message?: string } | null;

      if (!response.ok || !result?.ok) {
        if (["GMAIL_RECONNECT_REQUIRED", "GMAIL_SEND_SCOPE_MISSING", "GMAIL_TOKEN_EXPIRED"].includes(result?.code ?? "") || response.status === 401) {
          setNeedsReconnect(true);
          router.refresh();
        }
        setValidationError(result?.message || (response.status === 401 || response.status === 403
          ? "Reconnect Gmail to enable sending."
          : response.status === 413
            ? "The attachments exceed MailOdi's 3 MB sending limit."
            : "Gmail could not send this email. Please try again."));
        return;
      }

      closeAndReset();
      setToast("Email sent successfully.");
      router.refresh();
    } catch {
      setValidationError("Could not reach Gmail. Check your connection and try again.");
    } finally {
      isSendingRef.current = false;
      setIsSending(false);
    }
  }

  const context: ComposeContextValue = {
    openCompose: (trigger) => beginDraft("compose", emptyDraft, trigger),
    openReply: (recipient, subject, trigger) => beginDraft("reply", { ...emptyDraft, to: recipient, subject: getComposeReplySubject(subject) }, trigger),
  };
  const identity = fromEmail ? `${fromName?.trim() || fromEmail} <${fromEmail}>` : "Connected Gmail account unavailable";
  const sendButton = getComposeSendButtonPresentation(isSending);
  const sendUnavailable = !canSend || needsReconnect;

  return (
    <ComposeContext.Provider value={context}>
      {children}
      {toast ? <div className="mailodiComposeToast" role="status" aria-live="polite">{toast}</div> : null}
      {isOpen ? (
        <section className={`mailodiComposeWindow ${isMinimized ? "isMinimized" : ""} ${isExpanded ? "isExpanded" : ""}`} role="dialog" aria-modal="false" aria-labelledby={dialogTitleId} aria-describedby={notice || validationError ? noticeId : undefined}>
          <header className="mailodiComposeHeader">
            <button className="mailodiComposeRestore" type="button" onClick={() => setIsMinimized(false)} aria-label="Restore compose window">
              <strong id={dialogTitleId}>{mode === "reply" ? "Reply message" : "New message"}</strong>
            </button>
            <div className="mailodiComposeWindowControls">
              <button type="button" onClick={() => setIsMinimized(true)} aria-label="Minimize compose window" title="Minimize">—</button>
              <button type="button" onClick={() => setIsExpanded((value) => !value)} aria-label={isExpanded ? "Restore floating compose window" : "Expand compose window"} title={isExpanded ? "Restore" : "Expand"}>{isExpanded ? "↙" : "↗"}</button>
              <button type="button" onClick={requestClose} aria-label="Close compose window" title="Close">×</button>
            </div>
          </header>

          <form className="mailodiComposeForm" noValidate onSubmit={(event) => { event.preventDefault(); void submitDraft(); }}>
            <div className="mailodiComposeFromRow"><span>From</span><strong>{identity}</strong></div>
            <div className="mailodiComposeRecipientRow">
              <label htmlFor="mailodi-compose-to">To</label>
              <input ref={firstFieldRef} id="mailodi-compose-to" type="text" inputMode="email" value={draft.to} onChange={(event) => setDraft((current) => ({ ...current, to: event.target.value }))} autoComplete="email" aria-describedby={validationError ? noticeId : undefined} />
              <div className="mailodiComposeRecipientToggles"><button type="button" onClick={() => setShowCc((value) => !value)} aria-expanded={showCc}>Cc</button><button type="button" onClick={() => setShowBcc((value) => !value)} aria-expanded={showBcc}>Bcc</button></div>
            </div>
            {showCc ? <div className="mailodiComposeFieldRow"><label htmlFor="mailodi-compose-cc">Cc</label><input id="mailodi-compose-cc" type="text" inputMode="email" value={draft.cc} onChange={(event) => setDraft((current) => ({ ...current, cc: event.target.value }))} /></div> : null}
            {showBcc ? <div className="mailodiComposeFieldRow"><label htmlFor="mailodi-compose-bcc">Bcc</label><input id="mailodi-compose-bcc" type="text" inputMode="email" value={draft.bcc} onChange={(event) => setDraft((current) => ({ ...current, bcc: event.target.value }))} /></div> : null}
            <div className="mailodiComposeFieldRow"><label htmlFor="mailodi-compose-subject">Subject</label><input id="mailodi-compose-subject" value={draft.subject} onChange={(event) => setDraft((current) => ({ ...current, subject: event.target.value }))} /></div>
            {mode === "reply" ? <p className="mailodiComposeReplyContext">Replying to {draft.to}</p> : null}

            <div className="mailodiComposeEditorWrap">
              {!draft.body ? <span className="mailodiComposeEditorPlaceholder">Write your message</span> : null}
              <div ref={editorRef} className="mailodiComposeEditor" contentEditable suppressContentEditableWarning role="textbox" aria-multiline="true" aria-label="Message body" onInput={syncEditorBody} onKeyUp={saveEditorSelection} onMouseUp={saveEditorSelection} />
            </div>

            {attachments.length > 0 ? <div className="mailodiComposeAttachments" aria-label="Selected attachments">{attachments.map((attachment) => <div className="mailodiComposeAttachment" key={attachment.id}>{attachment.previewUrl ? <Image src={attachment.previewUrl} alt="" width={36} height={36} unoptimized /> : <span aria-hidden="true">📄</span>}<div><strong>{attachment.file.name}</strong><small>{formatAttachmentSize(attachment.file.size)}</small></div><button type="button" onClick={() => removeAttachment(attachment.id)} aria-label={`Remove ${attachment.file.name}`}>×</button></div>)}</div> : null}

            <footer className="mailodiComposeActions">
              <button className="mailodiComposeSend" type="submit" disabled={sendButton.disabled || sendUnavailable} aria-busy={isSending}>
                {isSending ? <span className="mailodiComposeSendSpinner" aria-hidden="true" /> : null}
                {sendButton.label}
              </button>
              <div className="mailodiComposeToolbar" role="toolbar" aria-label="Message formatting" onMouseDown={(event) => { if ((event.target as HTMLElement).closest("button[data-editor-action]")) { event.preventDefault(); saveEditorSelection(); } }}>
                <button data-editor-action type="button" onClick={() => runFormat("bold")} aria-label="Bold" title="Bold"><strong>B</strong></button>
                <button data-editor-action type="button" onClick={() => runFormat("italic")} aria-label="Italic" title="Italic"><em>I</em></button>
                <button data-editor-action type="button" onClick={() => runFormat("underline")} aria-label="Underline" title="Underline"><u>U</u></button>
                <button data-editor-action type="button" onClick={() => runFormat("insertUnorderedList")} aria-label="Bulleted list" title="Bulleted list">•≡</button>
                <button data-editor-action type="button" onClick={() => runFormat("insertOrderedList")} aria-label="Numbered list" title="Numbered list">1.</button>
                <button data-editor-action type="button" onClick={() => runFormat("removeFormat")} aria-label="Remove formatting" title="Remove formatting">Tx</button>
                <button data-editor-action type="button" onClick={() => { setShowLinkDialog(true); setShowEmoji(false); }} aria-label="Insert link" title="Insert link">🔗</button>
                <button data-editor-action type="button" onClick={() => { setShowEmoji((value) => !value); setShowLinkDialog(false); }} aria-label="Insert emoji" title="Insert emoji">☺</button>
                <button type="button" onClick={() => fileInputRef.current?.click()} aria-label="Attach files" title="Attach files">📎</button>
                <input ref={fileInputRef} type="file" multiple hidden onChange={selectAttachments} aria-label="Select local attachments" />
                {showEmoji ? <div className="mailodiComposeEmojiPicker" role="group" aria-label="Emoji options">{emojiOptions.map((emoji) => <button type="button" onClick={() => { insertTextAtCursor(emoji); setShowEmoji(false); }} key={emoji}>{emoji}</button>)}</div> : null}
                {showLinkDialog ? <div className="mailodiComposeLinkDialog" role="dialog" aria-label="Insert link"><label>Text<input value={linkText} onChange={(event) => setLinkText(event.target.value)} /></label><label>URL<input value={linkUrl} onChange={(event) => setLinkUrl(event.target.value)} placeholder="https://" /></label><div><button type="button" onClick={() => setShowLinkDialog(false)}>Cancel</button><button type="button" onClick={insertLink}>Insert</button></div></div> : null}
              </div>
              <span id={noticeId} role="status" aria-live="polite">
                {validationError || notice}
                {sendUnavailable ? (
                  <button className="mailodiComposeReconnect" type="button" disabled={isReconnecting} aria-busy={isReconnecting} onClick={reconnectGmail}>
                    {isReconnecting ? "Opening Gmail…" : "Reconnect Gmail"}
                  </button>
                ) : null}
              </span>
              <button className="mailodiComposeDiscard" type="button" onClick={() => isDirty ? setConfirmDiscard(true) : closeAndReset()} aria-label="Discard draft" title="Discard draft"><span aria-hidden="true">⌫</span><span className="mailodiComposeDiscardText">Discard</span></button>
            </footer>
          </form>

          {confirmDiscard ? <div className="mailodiComposeDiscardConfirm" role="alertdialog" aria-modal="true" aria-label="Discard this draft?"><div><strong>Discard this draft?</strong><p>Your message and locally selected attachments have not been saved.</p><div><button ref={keepEditingRef} type="button" onClick={() => setConfirmDiscard(false)}>Keep editing</button><button className="danger" type="button" onClick={closeAndReset}>Discard</button></div></div></div> : null}
        </section>
      ) : null}
    </ComposeContext.Provider>
  );
}

export function ComposeButton({ className }: { className: string }) {
  const { openCompose } = useComposeWorkspace();
  return <button className={className} type="button" onClick={(event) => openCompose(event.currentTarget)} aria-label="Compose a new email"><span aria-hidden="true">＋</span>Compose</button>;
}

export function ReplyComposeButton({ recipient, subject }: { recipient: string | null; subject: string | null }) {
  const { openReply } = useComposeWorkspace();
  const canReply = Boolean(recipient);
  return <button className="mailodiReplyButton" type="button" disabled={!canReply} onClick={(event) => recipient && openReply(recipient, subject, event.currentTarget)} aria-label={canReply ? "Reply in MailOdi compose" : "Reply unavailable because the sender email is missing"}>Reply</button>;
}
