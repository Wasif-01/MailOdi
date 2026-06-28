export type PriorityResult = {
  priorityScore: number;
  priorityLabel: "urgent" | "follow_up" | "watch" | "low";
  priorityReason: string;
  suggestedAction: string;
};

type MessageForPriority = {
  subject: string | null;
  fromEmail: string | null;
  fromName: string | null;
  snippet: string | null;
  labelIds: string[];
};

const accountSecurityTerms = [
  "security alert",
  "new sign-in",
  "new signin",
  "password was changed",
  "passkey added",
  "secure your account",
  "recover your account",
  "suspicious",
  "unauthorized",
  "unknown device",
  "login attempt",
  "account access",
  "2-step verification",
];

const distressTerms = [
  "help me",
  "please help",
  "need help",
  "i need your help",
  "in trouble",
  "i am in trouble",
  "i'm in trouble",
  "trapped",
  "stuck in",
  "stranded",
  "emergency",
  "urgent help",
  "danger",
  "unsafe",
  "not safe",
  "threat",
  "threatened",
  "kidnapped",
  "hospital",
  "accident",
  "police",
  "lost my phone",
  "lost my wallet",
  "send money",
  "need money",
  "medical emergency",
];

const urgentTerms = [
  "urgent",
  "asap",
  "immediately",
  "right now",
  "today itself",
  "by today",
  "before tonight",
  "action required",
  "deadline",
  "due today",
  "overdue",
  "final reminder",
  "last date",
  "payment failed",
  "invoice overdue",
  "approval needed",
  "please confirm",
  "waiting for your response",
  "respond soon",
];

const academicTerms = [
  "assignment",
  "exam",
  "admit card",
  "result",
  "semester",
  "attendance",
  "project submission",
  "lab report",
  "scholarship",
  "internship",
  "placement",
  "interview schedule",
  "class schedule",
  "fee payment",
];

const healthcareTerms = [
  "appointment",
  "doctor",
  "patient",
  "prescription",
  "medical report",
  "test report",
  "diagnosis",
  "clinic",
  "hospital",
  "medicine",
  "follow-up visit",
  "lab test",
];

const financeTerms = [
  "invoice",
  "payment",
  "refund",
  "bank",
  "transaction",
  "salary",
  "tax",
  "gst",
  "loan",
  "emi",
  "receipt",
  "payout",
  "subscription renewal",
];

const ownershipDealTerms = [
  "shares",
  "shareholding",
  "equity",
  "stake",
  "ownership",
  "investor",
  "investors",
  "valuation",
  "cap table",
  "cofounder",
  "co-founder",
];

const businessTerms = [
  "proposal",
  "contract",
  "deal",
  "client",
  "meeting",
  "call",
  "intro",
  "follow up",
  "follow-up",
  "reply",
  "approval",
  "document",
  "due diligence",
  "acquisition",
  "partnership",
  "customer",
  "terms",
  "quotation",
  "estimate",
  "onboarding",
  "demo",
  "renewal",
  "purchase order",
];

const personalImportantTerms = [
  "can we talk",
  "call me",
  "please call",
  "important to me",
  "family",
  "friend",
  "after long time",
  "do you remember me",
  "invitation",
  "wedding",
  "travel booking",
  "ticket confirmed",
  "visa",
  "passport",
];

const lowValueTerms = [
  "newsletter",
  "promotion",
  "sale",
  "discount",
  "terms of service",
  "privacy policy",
  "policy update",
  "product update",
  "roulette",
  "bet",
  "casino",
  "unsubscribe",
  "spin now",
  "limited offer",
  "win cash",
  "jackpot",
  "million dollars",
  "crore",
  "guaranteed job",
  "too good to be true",
  "send otp",
  "share otp",
];

const temporaryCodeTerms = [
  "verification code",
  "verify your email",
  "one-time code",
  "otp",
  "passcode",
  "login code",
  "authentication code",
];

function includesAny(text: string, terms: string[]) {
  return terms.some((term) => text.includes(term));
}

function labelForScore(score: number): PriorityResult["priorityLabel"] {
  if (score >= 75) {
    return "urgent";
  }

  if (score >= 55) {
    return "follow_up";
  }

  if (score >= 35) {
    return "watch";
  }

  return "low";
}

function actionForLabel({
  label,
  isOwnershipDeal,
  isDistressMessage,
  isAcademic,
  isHealthcare,
  isFinance,
}: {
  label: PriorityResult["priorityLabel"];
  isOwnershipDeal: boolean;
  isDistressMessage: boolean;
  isAcademic: boolean;
  isHealthcare: boolean;
  isFinance: boolean;
}) {
  if (isDistressMessage) {
    return "Verify and respond";
  }

  if (isOwnershipDeal) {
    return "Review terms";
  }

  if (isHealthcare) {
    return "Review health details";
  }

  if (isAcademic) {
    return "Check deadline";
  }

  if (isFinance) {
    return "Review payment";
  }

  if (label === "urgent") {
    return "Review now";
  }

  if (label === "follow_up") {
    return "Plan reply";
  }

  if (label === "watch") {
    return "Scan later";
  }

  return "Ignore for now";
}

export function scoreEmailPriority(message: MessageForPriority): PriorityResult {
  const subject = message.subject ?? "";
  const snippet = message.snippet ?? "";
  const sender = `${message.fromName ?? ""} ${message.fromEmail ?? ""}`;
  const text = `${subject} ${snippet} ${sender}`.toLowerCase();
  let score = 35;
  let reason = "worth scanning, but not urgent yet";

  const isAccountSecurity = includesAny(text, accountSecurityTerms);
  const isDistressMessage = includesAny(text, distressTerms);
  const isOwnershipDeal = includesAny(text, ownershipDealTerms);
  const isTemporaryCode = includesAny(text, temporaryCodeTerms);
  const isLowValue = message.labelIds.includes("CATEGORY_PROMOTIONS") || includesAny(text, lowValueTerms);
  const isSocialOrForum =
    message.labelIds.includes("CATEGORY_SOCIAL") || message.labelIds.includes("CATEGORY_FORUMS");
  const isBusiness = includesAny(text, businessTerms);
  const isUrgent = includesAny(text, urgentTerms);
  const isAcademic = includesAny(text, academicTerms);
  const isHealthcare = includesAny(text, healthcareTerms);
  const isFinance = includesAny(text, financeTerms);
  const isPersonalImportant = includesAny(text, personalImportantTerms);

  if (isAccountSecurity && !isTemporaryCode) {
    return {
      priorityScore: 85,
      priorityLabel: "urgent",
      priorityReason: "account security needs a quick review",
      suggestedAction: "Check security",
    };
  }

  if (isDistressMessage) {
    score += 50;
    reason = "contains distress or safety language that needs careful review";
  } else if (isUrgent) {
    score += 35;
    reason = "contains urgent language or a time-sensitive request";
  }

  if (isBusiness) {
    score += 25;
    reason = "looks related to business, clients, deals, or meetings";
  }

  if (isAcademic) {
    score += 25;
    reason = "looks related to studies, deadlines, exams, or career opportunities";
  }

  if (isHealthcare) {
    score += 25;
    reason = "looks related to health, appointments, or medical information";
  }

  if (isFinance) {
    score += 20;
    reason = "looks related to payments, finance, or important account activity";
  }

  if (isPersonalImportant) {
    score += 15;
    reason = "looks personally important and may need a reply";
  }

  if (isOwnershipDeal) {
    score += 20;
    reason = "business partnership terms need your review";
  }

  if (message.labelIds.includes("IMPORTANT") && !isLowValue && !isTemporaryCode) {
    score += 15;
  }

  if (isTemporaryCode) {
    score -= 25;
    reason = "looks like a temporary verification message, not a follow-up";
  }

  if (isLowValue && !isDistressMessage && !isUrgent && !isBusiness && !isAcademic && !isHealthcare && !isFinance) {
    score -= 35;
    reason = "looks informational or promotional, not action-critical";
  }

  if (isSocialOrForum && !isDistressMessage && !isPersonalImportant) {
    score -= 20;
    reason = "Gmail categorized it as lower-priority inbox activity";
  }

  score = Math.max(0, Math.min(100, score));
  const priorityLabel = labelForScore(score);

  return {
    priorityScore: score,
    priorityLabel,
    priorityReason: reason,
    suggestedAction: actionForLabel({
      label: priorityLabel,
      isOwnershipDeal,
      isDistressMessage,
      isAcademic,
      isHealthcare,
      isFinance,
    }),
  };
}
