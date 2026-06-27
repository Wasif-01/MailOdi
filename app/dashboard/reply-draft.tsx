"use client";

import { useMemo, useState } from "react";

type ReplyDraftMessage = {
  subject: string | null;
  fromEmail: string | null;
  fromName: string | null;
  snippet: string | null;
  priorityScore: number | null;
  priorityReason: string | null;
  senderTrustLabel: "trusted" | "verify" | "risky" | null;
  senderTrustReason: string | null;
  suggestedAction: string | null;
};

function getFirstName(nameOrEmail: string | null) {
  if (!nameOrEmail) {
    return "there";
  }

  const beforeEmail = nameOrEmail.split("@")[0] ?? nameOrEmail;
  const firstWord = beforeEmail.trim().split(/\s+/)[0];
  return firstWord || "there";
}

function looksLikeDistress(message: ReplyDraftMessage) {
  const text = `${message.subject ?? ""} ${message.snippet ?? ""} ${message.priorityReason ?? ""}`.toLowerCase();
  return ["help me", "please help", "in trouble", "trapped", "stranded", "emergency", "unsafe"].some((term) =>
    text.includes(term),
  );
}

function looksLikeMeeting(message: ReplyDraftMessage) {
  const text = `${message.subject ?? ""} ${message.snippet ?? ""}`.toLowerCase();
  return ["meeting", "call", "schedule", "appointment", "available", "tomorrow", "today"].some((term) =>
    text.includes(term),
  );
}

function looksLikePayment(message: ReplyDraftMessage) {
  const text = `${message.subject ?? ""} ${message.snippet ?? ""}`.toLowerCase();
  return ["payment", "invoice", "refund", "receipt", "transaction", "bank", "emi"].some((term) =>
    text.includes(term),
  );
}

function looksLikeAcademic(message: ReplyDraftMessage) {
  const text = `${message.subject ?? ""} ${message.snippet ?? ""}`.toLowerCase();
  return ["assignment", "exam", "project", "internship", "placement", "scholarship", "semester"].some((term) =>
    text.includes(term),
  );
}

function generateDraft(message: ReplyDraftMessage) {
  const name = getFirstName(message.fromName ?? message.fromEmail);

  if (message.senderTrustLabel === "risky") {
    return `Hi ${name},\n\nI received your email. Before I take any action, please confirm your identity and share more details through a trusted channel.\n\nThanks.`;
  }

  if (looksLikeDistress(message)) {
    return `Hi ${name},\n\nI saw your message and I am concerned. Are you safe right now? Please send your current location and a reachable phone number. If this is an emergency, please contact local emergency services or someone nearby immediately.\n\nI will verify this and respond as soon as possible.`;
  }

  if (looksLikeMeeting(message)) {
    return `Hi ${name},\n\nThanks for reaching out. I saw your message about scheduling. Please share the time slots that work for you, and I will confirm one of them.\n\nBest,`;
  }

  if (looksLikePayment(message)) {
    return `Hi ${name},\n\nThanks for the update. I will review the payment details and get back to you if I need anything else.\n\nBest,`;
  }

  if (looksLikeAcademic(message)) {
    return `Hi ${name},\n\nThanks for the information. I will check the details and make sure I do not miss the deadline or required next step.\n\nBest,`;
  }

  if ((message.priorityScore ?? 0) >= 75) {
    return `Hi ${name},\n\nThanks for your email. I saw this is important, and I will review it carefully and get back to you soon.\n\nBest,`;
  }

  return `Hi ${name},\n\nThanks for your email. I have received it and will get back to you soon.\n\nBest,`;
}

export function ReplyDraft({ message }: { message: ReplyDraftMessage }) {
  const initialDraft = useMemo(() => generateDraft(message), [message]);
  const [isOpen, setIsOpen] = useState(false);
  const [draft, setDraft] = useState(initialDraft);
  const [copied, setCopied] = useState(false);
  const to = message.fromEmail ?? "";
  const subject = message.subject?.startsWith("Re:") ? message.subject : `Re: ${message.subject ?? "your email"}`;
  const mailtoHref = `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(draft)}`;

  async function copyDraft() {
    await navigator.clipboard.writeText(draft);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="replyDraft">
      <button type="button" className="replyDraftToggle" onClick={() => setIsOpen((value) => !value)}>
        {isOpen ? "Hide draft" : "Draft reply"}
      </button>

      {isOpen ? (
        <div className="replyDraftBox">
          <div className="replyDraftTopline">
            <span>Reply Draft v0</span>
            <small>{message.senderTrustLabel === "verify" ? "Verify sender before sensitive action" : "Editable draft"}</small>
          </div>
          <textarea value={draft} onChange={(event) => setDraft(event.target.value)} rows={8} />
          <div className="replyDraftActions">
            <button type="button" onClick={copyDraft}>{copied ? "Copied" : "Copy"}</button>
            <a href={mailtoHref}>Open compose</a>
          </div>
          <p>Direct sending needs a later Gmail send-permission upgrade. For now, review before sending.</p>
        </div>
      ) : null}
    </div>
  );
}
