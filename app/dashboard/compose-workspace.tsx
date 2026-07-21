"use client";

import Image from "next/image";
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
const MAX_ATTACHMENT_BYTES = 25 * 1024 * 1024;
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

function useComposeWorkspace() {
  const context = useContext(ComposeContext);
  if (!context) throw new Error("Compose actions must be rendered inside ComposeWorkspace.");
  return context;
}

export function ComposeWorkspace({ children, fromName, fromEmail }: { children: ReactNode; fromName?: string | null; fromEmail?: string | null }) {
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
  const firstFieldRef = useRef<HTMLInputElement>(null);
  const editorRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const keepEditingRef = useRef<HTMLButtonElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const attachmentsRef = useRef<LocalAttachment[]>([]);
  const isDirtyRef = useRef(false);
  const savedSelectionRef = useRef<Range | null>(null);
  const dialogTitleId = useId();
  const noticeId = useId();
  const isDirty = hasComposeDraftContent(draft, attachments.length);

  useEffect(() => { attachmentsRef.current = attachments; }, [attachments]);
  useEffect(() => { isDirtyRef.current = isDirty; }, [isDirty]);
  useEffect(() => () => attachmentsRef.current.forEach((attachment) => attachment.previewUrl && URL.revokeObjectURL(attachment.previewUrl)), []);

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
    setMode(nextMode);
    setDraft(nextDraft);
    setShowCc(Boolean(nextDraft.cc));
    setShowBcc(Boolean(nextDraft.bcc));
    setIsMinimized(false);
    setIsExpanded(false);
    setConfirmDiscard(false);
    setNotice("");
    setValidationError("");
    setIsOpen(true);
  }

  function closeAndReset() {
    setIsOpen(false);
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

  useEffect(() => {
    if (isOpen && !isMinimized) firstFieldRef.current?.focus();
  }, [isMinimized, isOpen]);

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
    const oversized = files.find((file) => file.size > MAX_ATTACHMENT_BYTES);
    if (oversized) setValidationError(`${oversized.name} is larger than the 25 MB local selection limit.`);
    const accepted = files.filter((file) => file.size <= MAX_ATTACHMENT_BYTES && !attachments.some((item) => item.file.name === file.name && item.file.size === file.size && item.file.lastModified === file.lastModified));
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

  function submitDraft() {
    const recipientError = [draft.to, draft.cc, draft.bcc].map(getComposeRecipientError).find(Boolean);
    if (recipientError) {
      setValidationError(recipientError);
      firstFieldRef.current?.focus();
      return;
    }
    setValidationError("");
    setNotice("Sending will be enabled after Gmail compose integration. Your draft remains open.");
  }

  const context: ComposeContextValue = {
    openCompose: (trigger) => beginDraft("compose", emptyDraft, trigger),
    openReply: (recipient, subject, trigger) => beginDraft("reply", { ...emptyDraft, to: recipient, subject: getComposeReplySubject(subject) }, trigger),
  };
  const identity = fromEmail ? `${fromName?.trim() || fromEmail} <${fromEmail}>` : "Connected Gmail account unavailable";

  return (
    <ComposeContext.Provider value={context}>
      {children}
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

          <form className="mailodiComposeForm" noValidate onSubmit={(event) => { event.preventDefault(); submitDraft(); }}>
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

            {attachments.length > 0 ? <div className="mailodiComposeAttachments" aria-label="Locally selected attachments">{attachments.map((attachment) => <div className="mailodiComposeAttachment" key={attachment.id}>{attachment.previewUrl ? <Image src={attachment.previewUrl} alt="" width={36} height={36} unoptimized /> : <span aria-hidden="true">📄</span>}<div><strong>{attachment.file.name}</strong><small>{formatAttachmentSize(attachment.file.size)} · Local only</small></div><button type="button" onClick={() => removeAttachment(attachment.id)} aria-label={`Remove ${attachment.file.name}`}>×</button></div>)}<p>Attachments will be included after Gmail draft integration is enabled.</p></div> : null}

            <footer className="mailodiComposeActions">
              <button className="mailodiComposeSend" type="submit">Send</button>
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
              <span id={noticeId} role="status" aria-live="polite">{validationError || notice}</span>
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
