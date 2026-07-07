import type { CommitmentRuleResult, RuleMessage } from "./types";
import { getMessageText, includesAny } from "./utils";
import { detectDeadline } from "./deadline-score";

const requestTerms = ["can you", "could you", "please send", "please share", "kindly share", "kindly send", "please submit", "please provide", "send over", "share the", "submit the", "attach", "upload", "reply with", "confirm", "need you to", "you need to", "you have to", "have to give", "have to return", "request you to", "give me", "give my", "give back", "return my", "return the", "bring my", "bring the", "due by"];
const waitingTerms = ["waiting for", "i will send", "i'll send", "we will send", "we'll send", "i will get back", "we will get back", "will update you", "decision by", "payment will be", "we owe you"];

export function inferCommitmentTitle(text: string, subject: string | null) {
  if (includesAny(text, ["proposal", "quotation", "quote"])) return "Send proposal";
  if (includesAny(text, ["invoice", "bill"])) return "Send invoice";
  if (includesAny(text, ["resume", "cv"])) return "Send updated resume";
  if (includesAny(text, ["pitch deck", "deck"])) return "Send pitch deck";
  if (includesAny(text, ["contract", "agreement", "signed copy", "signature", "signed document", "signed documents"])) return "Send signed contract";
  if (includesAny(text, ["assignment", "homework"])) return "Submit assignment";
  if (includesAny(text, ["document", "documents", "docs", "file", "files"])) return "Send requested documents";
  if (includesAny(text, ["availability", "available", "schedule", "meeting time"])) return "Share availability";
  if (includesAny(text, ["book", "books", "library"])) return "Return book";
  if (includesAny(text, ["payment", "pay", "receipt"])) return "Check payment request";
  if (includesAny(text, ["reply", "respond", "confirm"])) return "Reply and confirm";
  return subject ? `Review and respond: ${subject}` : "Review and respond";
}

export function detectCommitmentRule(message: RuleMessage): CommitmentRuleResult {
  const text = getMessageText(message);
  if (!text.trim()) {
    return { hasCommitment: false, kind: null, title: null, confidence: 0, scoreBoost: 0, reason: null };
  }

  const deadline = detectDeadline(message);
  const hasRequest = includesAny(text, requestTerms);
  const hasWaiting = includesAny(text, waitingTerms);

  if (hasRequest) {
    const confidence = Math.min(96, deadline.hasDeadline ? 92 : 78);
    return {
      hasCommitment: true,
      kind: "user_owes",
      title: inferCommitmentTitle(text, message.subject),
      confidence,
      scoreBoost: deadline.hasDeadline ? 25 : 15,
      reason: deadline.hasDeadline ? "request includes a deadline" : "message asks you to do something",
    };
  }

  if (hasWaiting) {
    const confidence = deadline.hasDeadline ? 82 : 72;
    return {
      hasCommitment: true,
      kind: "waiting_on_other",
      title: message.fromName ? `Waiting for ${message.fromName}` : "Waiting for update",
      confidence,
      scoreBoost: 15,
      reason: "message suggests someone else owes an update",
    };
  }

  return { hasCommitment: false, kind: null, title: null, confidence: 0, scoreBoost: 0, reason: null };
}