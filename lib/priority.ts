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
];

const distressTerms = [
  "help me",
  "please help",
  "in trouble",
  "trapped",
  "stuck in",
  "stranded",
  "emergency",
  "danger",
  "unsafe",
  "threat",
  "threatened",
  "kidnapped",
  "hospital",
  "accident",
  "police",
];

const urgentTerms = [
  "urgent",
  "asap",
  "immediately",
  "action required",
  "deadline",
  "overdue",
  "payment failed",
  "invoice overdue",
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
];

const temporaryCodeTerms = [
  "verification code",
  "verify your email",
  "one-time code",
  "otp",
  "passcode",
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

function actionForLabel(
  label: PriorityResult["priorityLabel"],
  isOwnershipDeal: boolean,
  isDistressMessage: boolean,
) {
  if (isDistressMessage) {
    return "Verify and respond";
  }

  if (isOwnershipDeal) {
    return "Review terms";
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

  if (isAccountSecurity && !isTemporaryCode) {
    return {
      priorityScore: 85,
      priorityLabel: "urgent",
      priorityReason: "account security needs a quick review",
      suggestedAction: "Check security",
    };
  }

  if (isDistressMessage) {
    score += 45;
    reason = "contains distress or safety language that needs careful review";
  } else if (isUrgent) {
    score += 35;
    reason = "contains urgent language";
  }

  if (isBusiness) {
    score += 25;
    reason = "looks related to business, clients, deals, or meetings";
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
    reason = "looks like a temporary verification message, not a business follow-up";
  }

  if (isLowValue) {
    score -= 35;
    reason = "looks informational or promotional, not action-critical";
  }

  if (isSocialOrForum) {
    score -= 20;
    reason = "Gmail categorized it as lower-priority inbox activity";
  }

  score = Math.max(0, Math.min(100, score));
  const priorityLabel = labelForScore(score);

  return {
    priorityScore: score,
    priorityLabel,
    priorityReason: reason,
    suggestedAction: actionForLabel(priorityLabel, isOwnershipDeal, isDistressMessage),
  };
}

