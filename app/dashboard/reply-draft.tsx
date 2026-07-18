"use client";

import { useId, useMemo, useState } from "react";
import { buildGmailReplyUrl } from "@/lib/gmail-handoff";

export type ReplyDraftMessage = {
  gmailMessageId: string | null;
  gmailThreadId: string | null;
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

export type ReplyCategory =
  | "business"
  | "legal"
  | "security_alert"
  | "personal_friend"
  | "personal_distress"
  | "student"
  | "healthcare"
  | "finance"
  | "spam"
  | "noreply"
  | "promotional"
  | "verification_code"
  | "unknown";

export type DraftResult = {
  category: ReplyCategory;
  shouldDraft: boolean;
  label: string;
  tone: string;
  blockReason?: string;
  draft?: string;
};

const CATEGORY_LABELS: Record<ReplyCategory, string> = {
  business: "Business",
  legal: "Legal",
  security_alert: "Security",
  personal_friend: "Personal",
  personal_distress: "Distress",
  student: "Student",
  healthcare: "Health",
  finance: "Finance",
  spam: "Risky",
  noreply: "No reply",
  promotional: "Promo",
  verification_code: "OTP",
  unknown: "General",
};

function compactText(message: ReplyDraftMessage) {
  return [
    message.subject,
    message.fromEmail,
    message.fromName,
    message.snippet,
    message.priorityReason,
    message.senderTrustReason,
    message.suggestedAction,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

function includesAny(text: string, terms: string[]) {
  return terms.some((term) => text.includes(term));
}

function getDomain(email: string | null) {
  return email?.split("@")[1]?.toLowerCase() ?? "";
}

function getFirstName(nameOrEmail: string | null) {
  if (!nameOrEmail) {
    return "there";
  }

  const cleanName = nameOrEmail.replace(/["<>]/g, " ").trim();
  const beforeEmail = cleanName.split("@")[0] ?? cleanName;
  const firstWord = beforeEmail.trim().split(/\s+/)[0];
  return firstWord || "there";
}

function looksNoReply(message: ReplyDraftMessage, text: string) {
  const email = message.fromEmail?.toLowerCase() ?? "";
  return (
    /(^|[._-])(no-?reply|do-?not-?reply|donotreply|noreply|mailer-daemon|postmaster|bounce)(@|[._-])/.test(email) ||
    /(^|[._-])(notifications?|alerts?|updates?|auto|automated)(@|[._-])/.test(email) ||
    includesAny(text, ["do not reply", "please do not reply", "this mailbox is not monitored", "automated message"])
  );
}

export function detectReplyDraftCategory(message: ReplyDraftMessage): ReplyCategory {
  const text = compactText(message);
  const domain = getDomain(message.fromEmail);
  const sender = `${message.fromName ?? ""} ${message.fromEmail ?? ""}`.toLowerCase();

  const securityTerms = [
    "security alert",
    "new sign-in",
    "new login",
    "password changed",
    "passkey",
    "suspicious activity",
    "account activity",
    "verify your account",
    "recovery email",
  ];
  const trustedSecuritySenders = ["google", "microsoft", "apple", "github", "clerk", "vercel", "neon"];
  if (includesAny(text, securityTerms) && trustedSecuritySenders.some((provider) => domain.includes(provider) || sender.includes(provider))) {
    return "security_alert";
  }

  const verificationTerms = ["verification code", "one-time code", "otp", "login code", "passcode", "2fa code"];
  if (includesAny(text, verificationTerms)) {
    return "verification_code";
  }

  if (looksNoReply(message, text)) {
    return "noreply";
  }

  const scamTerms = [
    "casino",
    "roulette",
    "jackpot",
    "lottery",
    "winner",
    "you won",
    "claim prize",
    "free money",
    "betting",
    "gambling",
    "bet on",
    "put a bet",
    "place a bet",
    "stake.com",
    "crypto investment",
    "seed phrase",
    "wallet recovery",
    "inheritance",
    "urgent transfer",
    "wire transfer",
    "million dollars",
    "crore",
    "guaranteed job",
    "work for them",
    "too good to be true",
    "send otp",
    "share otp",
    "send code",
  ];
  if (message.senderTrustLabel === "risky" || includesAny(text, scamTerms)) {
    return "spam";
  }

  const distressTerms = [
    "help me",
    "please help",
    "i need help",
    "in trouble",
    "trapped",
    "stranded",
    "unsafe",
    "emergency",
    "hospital",
    "accident",
    "lost my phone",
    "send money urgently",
    "kidnapped",
    "threatened",
  ];
  if (includesAny(text, distressTerms)) {
    return "personal_distress";
  }

  const businessTerms = [
    "deal",
    "partnership",
    "shares",
    "equity",
    "investor",
    "acquisition",
    "proposal",
    "contract",
    "client",
    "invoice",
    "payment",
    "due diligence",
    "nda",
    "meeting",
    "sales",
    "vendor",
  ];

  const promoTerms = [
    "unsubscribe",
    "newsletter",
    "sponsored",
    "sponsor",
    "sponsorship",
    "advertisement",
    "limited time",
    "discount",
    "coupon",
    "sale ends",
    "offer expires",
    "marketing",
    "campaign",
  ];
  if (includesAny(text, promoTerms) && !includesAny(text, businessTerms)) {
    return "promotional";
  }

  const legalTerms = ["lawyer", "legal", "court", "legal notice", "agreement", "compliance", "signed docs", "signature"];
  if (includesAny(text, legalTerms)) {
    return "legal";
  }

  if (includesAny(text, businessTerms)) {
    return "business";
  }

  const studentTerms = [
    "project report",
    "final project",
    "final report",
    "assignment",
    "homework",
    "school",
    "college",
    "class",
    "semester",
    "scholarship",
    "internship",
    "placement",
    "admission",
    "submit",
    "submission",
    "deadline",
  ];
  if (includesAny(text, studentTerms)) {
    return "student";
  }

  const healthTerms = ["doctor", "medical", "clinic", "prescription", "lab test", "medicine", "medical report", "test report", "health report"];
  if (includesAny(text, healthTerms)) {
    return "healthcare";
  }

  const financeTerms = ["bank", "refund", "transaction", "receipt", "emi", "tax", "salary", "balance", "statement"];
  if (includesAny(text, financeTerms)) {
    return "finance";
  }

  const friendTerms = ["friend", "brother", "long time", "remember me", "how are you", "contact you"];
  if (includesAny(text, friendTerms)) {
    return "personal_friend";
  }

  return "unknown";
}

function describeStudentDeliverable(text: string) {
  if (text.includes("final project report")) return "the final project report";
  if (text.includes("project report")) return "the project report";
  if (text.includes("final report")) return "the final report";
  if (text.includes("assignment")) return "the assignment";
  if (text.includes("homework")) return "the homework";
  if (text.includes("report")) return "the report";
  return "the requested work";
}

function describeDeadline(text: string) {
  if (text.includes("tomorrow evening")) return "by tomorrow evening";
  if (text.includes("tomorrow morning")) return "by tomorrow morning";
  if (text.includes("tomorrow")) return "by tomorrow";
  if (text.includes("today evening")) return "by this evening";
  if (text.includes("today")) return "today";
  if (text.includes("friday")) return "by Friday";
  if (text.includes("monday")) return "by Monday";
  if (text.includes("deadline") || text.includes("due")) return "by the deadline";
  return "on time";
}

function makeDraft(message: ReplyDraftMessage, category: ReplyCategory) {
  const text = compactText(message);
  const name = getFirstName(message.fromName ?? message.fromEmail);

  if (category === "personal_distress") {
    return `Hi ${name},\n\nI saw your message and I am concerned. Are you safe right now? Please send your current location and a reachable phone number. If this is an emergency, please contact local emergency services or someone nearby immediately.\n\nBefore I send money or share sensitive information, I need to verify that this is really you. I will respond as soon as I can.`;
  }

  if (category === "business") {
    if (includesAny(text, ["shares", "equity", "partnership", "investor", "percentage", "ownership"])) {
      return `Hi ${name},\n\nThanks for sharing the partnership terms. I will review the ownership split carefully before agreeing to anything. Please send the full proposal, roles, responsibilities, and any legal documents so I can evaluate it properly.\n\nI would also prefer to discuss this on a call after I review the details.`;
    }

    if (includesAny(text, ["payment", "invoice", "refund", "transaction"])) {
      return `Hi ${name},\n\nThanks for the payment update. I will review the invoice and transaction details. Please share the official payment reference and any supporting documents through a trusted channel.\n\nI will get back to you after checking it.`;
    }

    if (includesAny(text, ["acquisition", "due diligence", "nda", "deal"])) {
      return `Hi ${name},\n\nThanks for the update. I will review the deal context and due diligence items carefully. Please send the latest documents and the exact next action you need from me.\n\nI will respond after reviewing the details.`;
    }

    return `Hi ${name},\n\nThanks for reaching out. I saw your message and it looks business-related. Please send the key details, expected timeline, and the decision needed from my side.\n\nI will review it and get back to you soon.`;
  }

  if (category === "legal") {
    return `Hi ${name},\n\nThanks for sending this. I will review the legal details carefully before giving a final response. Please share the relevant documents, deadline, and the exact action required from my side.\n\nIf needed, I may consult a legal professional before proceeding.`;
  }

  if (category === "healthcare") {
    return `Hi ${name},\n\nThanks for the update. I will review the appointment or medical details carefully. If this is urgent, please contact the doctor, clinic, or local emergency services directly.\n\nPlease send any important report, timing, or next step I should know.`;
  }

  if (category === "student") {
    const deliverable = describeStudentDeliverable(text);
    const deadline = describeDeadline(text);

    if (includesAny(text, ["please send", "send me", "submit", "submission", "by tomorrow", "deadline", "due"])) {
      return `Hi ${name},

Thanks for the reminder. I will send ${deliverable} ${deadline}.

I will let you know if I need any extra details.`;
    }

    return `Hi ${name},

Thanks for the information. I will check the details, deadline, and required next step so I do not miss anything.

Please send any documents or links I need to review.`;
  }

  if (category === "finance") {
    return `Hi ${name},\n\nThanks for the update. I will review the finance details carefully. For sensitive account or payment information, please use an official trusted channel.\n\nI will get back to you after checking it.`;
  }

  if (category === "personal_friend") {
    return `Hi ${name},\n\nGood to hear from you. It has been a long time. Send me a little more context so I can recognize you properly, and we can catch up from there.\n\nThanks for reaching out.`;
  }

  return `Hi ${name},\n\nThanks for your email. I received it and will review the details. If there is a specific action you need from me, please send the deadline and the key context.\n\nI will get back to you soon.`;
}

export function buildDraftResult(message: ReplyDraftMessage): DraftResult {
  const category = detectReplyDraftCategory(message);
  const label = CATEGORY_LABELS[category];

  if (category === "noreply") {
    return {
      category,
      shouldDraft: false,
      label,
      tone: "Blocked",
      blockReason: "This looks like an automated or no-reply email. MailOdi will not draft a reply to it.",
    };
  }

  if (category === "security_alert") {
    return {
      category,
      shouldDraft: false,
      label,
      tone: "Blocked",
      blockReason: "Security alerts should be handled from the official account page, not by replying to the email.",
    };
  }

  if (category === "verification_code") {
    return {
      category,
      shouldDraft: false,
      label,
      tone: "Blocked",
      blockReason: "Verification code emails should never be replied to or forwarded. Use the code only inside the app that requested it.",
    };
  }

  if (category === "promotional") {
    return {
      category,
      shouldDraft: false,
      label,
      tone: "Blocked",
      blockReason: "This looks promotional or sponsored. MailOdi will not spend your reply attention here.",
    };
  }

  if (category === "spam") {
    return {
      category,
      shouldDraft: false,
      label,
      tone: "Blocked",
      blockReason: "This has scam, gambling, or risky sender signals. Avoid replying or clicking links.",
    };
  }

  const verifyNote = message.senderTrustLabel === "verify" ? "Verify sender first" : "Editable draft";
  const tone = category === "personal_distress" ? "Careful and safety-first" : verifyNote;

  return {
    category,
    shouldDraft: true,
    label,
    tone,
    draft: makeDraft(message, category),
  };
}

export function ReplyDraftBlockReason({ message }: { message: ReplyDraftMessage }) {
  const result = useMemo(() => buildDraftResult(message), [message]);

  if (result.shouldDraft || !result.blockReason) {
    return null;
  }

  return <small className="replyDraftInlineReason">{result.blockReason}</small>;
}

export function ReplyDraft({ message }: { message: ReplyDraftMessage }) {
  const result = useMemo(() => buildDraftResult(message), [message]);
  const initialDraft = result.draft ?? "";
  const [isOpen, setIsOpen] = useState(false);
  const [draft, setDraft] = useState(initialDraft);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isCopying, setIsCopying] = useState(false);
  const [isOpening, setIsOpening] = useState(false);
  const draftPanelId = useId();

  const gmailReplyHref = buildGmailReplyUrl({
    body: draft,
    gmailThreadId: message.gmailThreadId,
    recipient: message.fromEmail,
    subject: message.subject,
  });

  async function copyDraft() {
    setIsCopying(true);
    setFeedback(null);
    try {
      await navigator.clipboard.writeText(draft);
      setFeedback("Draft copied to clipboard.");
    } catch {
      setFeedback("Could not copy the draft. Select the text and copy it manually.");
    } finally {
      setIsCopying(false);
    }
  }

  function openReplyInGmail() {
    setIsOpening(true);
    setFeedback("Opening an editable reply in Gmail. MailOdi will not send it.");
    window.setTimeout(() => setIsOpening(false), 1200);
  }

  if (!result.shouldDraft) {
    return (
      <div className="replyDraft replyDraftBlocked">
        <button type="button" className="replyDraftToggle replyDraftBlockedToggle" disabled>
          <span className="replyDraftBadge">{result.label}</span>
          <span>No reply needed</span>
        </button>
      </div>
    );
  }

  return (
    <div className="replyDraft">
      <button type="button" className="replyDraftToggle" onClick={() => setIsOpen((value) => !value)} aria-expanded={isOpen} aria-controls={draftPanelId}>
        <span className="replyDraftBadge">{result.label}</span>
        <span>{isOpen ? "Hide draft" : "Generate draft"}</span>
      </button>

      {isOpen ? (
        <div className="replyDraftBox" id={draftPanelId}>
          <div className="replyDraftTopline">
            <span>Reply Draft v0</span>
            <small>{result.tone}</small>
          </div>
          <textarea aria-label="Editable reply draft" value={draft} onChange={(event) => setDraft(event.target.value)} rows={8} />
          <div className="replyDraftActions">
            <button type="button" onClick={copyDraft} disabled={isCopying}>{isCopying ? "Copying..." : "Copy draft"}</button>
            {gmailReplyHref ? (
              <a href={gmailReplyHref} target="_blank" rel="noreferrer" onClick={openReplyInGmail} aria-label="Open this editable reply in Gmail" aria-busy={isOpening}>
                {isOpening ? "Opening Gmail..." : "Open Reply in Gmail"}
              </a>
            ) : (
              <span className="replyDraftError">Recipient unavailable</span>
            )}
          </div>
          <p className="replyDraftFeedback" aria-live="polite">{feedback}</p>
          <p>Review before sending. Direct sending needs a later Gmail send-permission upgrade.</p>
        </div>
      ) : null}
    </div>
  );
}
