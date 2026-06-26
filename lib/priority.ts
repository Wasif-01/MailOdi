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

const urgentTerms = [
  "urgent",
  "asap",
  "immediately",
  "important",
  "action required",
  "deadline",
  "overdue",
  "payment",
  "invoice",
  "security alert",
  "verification code",
  "password",
  "sign-in",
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
  "subscription",
];

const lowValueTerms = [
  "newsletter",
  "promotion",
  "sale",
  "discount",
  "terms of service",
  "no-reply",
  "noreply",
  "unsubscribe",
];

function includesAny(text: string, terms: string[]) {
  return terms.some((term) => text.includes(term));
}

export function scoreEmailPriority(message: MessageForPriority): PriorityResult {
  const subject = message.subject ?? "";
  const snippet = message.snippet ?? "";
  const sender = `${message.fromName ?? ""} ${message.fromEmail ?? ""}`;
  const text = `${subject} ${snippet} ${sender}`.toLowerCase();
  let score = 35;
  const reasons: string[] = [];

  if (includesAny(text, urgentTerms)) {
    score += 35;
    reasons.push("contains urgent or account-sensitive language");
  }

  if (includesAny(text, businessTerms)) {
    score += 25;
    reasons.push("looks related to business, clients, deals, or meetings");
  }

  if (message.labelIds.includes("IMPORTANT")) {
    score += 15;
    reasons.push("Gmail marked it important");
  }

  if (message.labelIds.includes("CATEGORY_PROMOTIONS") || includesAny(text, lowValueTerms)) {
    score -= 25;
    reasons.push("looks promotional or informational");
  }

  if (message.labelIds.includes("CATEGORY_SOCIAL") || message.labelIds.includes("CATEGORY_FORUMS")) {
    score -= 20;
    reasons.push("Gmail categorized it as lower-priority inbox activity");
  }

  score = Math.max(0, Math.min(100, score));

  if (score >= 75) {
    return {
      priorityScore: score,
      priorityLabel: "urgent",
      priorityReason: reasons[0] ?? "this email appears to need fast attention",
      suggestedAction: "Review now",
    };
  }

  if (score >= 55) {
    return {
      priorityScore: score,
      priorityLabel: "follow_up",
      priorityReason: reasons[0] ?? "this email may need a reply or follow-up",
      suggestedAction: "Plan reply",
    };
  }

  if (score >= 35) {
    return {
      priorityScore: score,
      priorityLabel: "watch",
      priorityReason: reasons[0] ?? "worth scanning, but not urgent yet",
      suggestedAction: "Scan later",
    };
  }

  return {
    priorityScore: score,
    priorityLabel: "low",
    priorityReason: reasons[0] ?? "likely safe to ignore for now",
    suggestedAction: "Ignore for now",
  };
}
