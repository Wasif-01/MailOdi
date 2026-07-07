import type { CategoryResult, MailodiCategory, RuleMessage } from "./types";
import { hasGmailLabel, matchedTerms, getMessageText } from "./utils";

const categoryTerms: Record<MailodiCategory, string[]> = {
  security: ["security alert", "new sign-in", "new signin", "password was changed", "passkey added", "secure your account", "recover your account", "suspicious", "unauthorized", "unknown device", "login attempt", "account access", "2-step verification"],
  health: ["appointment", "doctor", "patient", "prescription", "medical report", "test report", "diagnosis", "clinic", "hospital", "medicine", "follow-up visit", "lab test"],
  student: ["assignment", "exam", "admit card", "result", "semester", "attendance", "project submission", "lab report", "scholarship", "internship", "placement", "interview schedule", "class schedule", "fee payment", "homework", "school", "college", "university"],
  finance: ["invoice", "payment", "refund", "bank", "transaction", "salary", "tax", "gst", "loan", "emi", "receipt", "payout", "subscription renewal", "kyc", "margin", "securities"],
  business: ["proposal", "contract", "deal", "client", "meeting", "call", "intro", "follow up", "follow-up", "reply", "approval", "document", "due diligence", "acquisition", "partnership", "customer", "terms", "quotation", "estimate", "onboarding", "demo", "renewal", "purchase order", "shares", "equity", "investor", "pitch deck"],
  travel: ["flight", "train", "ticket", "booking", "hotel", "visa", "passport", "boarding", "itinerary", "trip", "reservation"],
  personal: ["can we talk", "call me", "please call", "important to me", "family", "friend", "after long time", "do you remember me", "invitation", "wedding", "birthday"],
  "promotion/noise": ["newsletter", "promotion", "sale", "discount", "terms of service", "privacy policy", "policy update", "product update", "roulette", "bet", "casino", "unsubscribe", "spin now", "limited offer", "win cash", "jackpot", "million dollars", "crore", "guaranteed job"],
};

const categoryBoost: Record<MailodiCategory, number> = {
  security: 35,
  business: 25,
  student: 25,
  finance: 20,
  health: 25,
  personal: 15,
  travel: 12,
  "promotion/noise": -35,
};

const categoryReason: Record<MailodiCategory, string> = {
  security: "account security needs a quick review",
  business: "looks related to business, clients, deals, or meetings",
  student: "looks related to studies, deadlines, exams, or career opportunities",
  finance: "looks related to payments, finance, or important account activity",
  health: "looks related to health, appointments, or medical information",
  personal: "looks personally important and may need a reply",
  travel: "looks related to travel or bookings",
  "promotion/noise": "looks informational or promotional, not action-critical",
};

const priorityOrder: MailodiCategory[] = ["security", "health", "student", "finance", "business", "travel", "personal", "promotion/noise"];

export function detectCategory(message: RuleMessage): CategoryResult {
  const text = getMessageText(message);
  const matches = priorityOrder.map((category) => ({ category, terms: matchedTerms(text, categoryTerms[category]) })).filter((result) => result.terms.length > 0);

  if (hasGmailLabel(message, "CATEGORY_PROMOTIONS")) {
    matches.push({ category: "promotion/noise", terms: ["gmail promotions"] });
  }

  if (matches.length === 0) {
    return { category: "personal", confidence: 35, scoreBoost: 0, reason: "worth scanning, but not urgent yet", matchedTerms: [] };
  }

  const selected = matches.sort((a, b) => priorityOrder.indexOf(a.category) - priorityOrder.indexOf(b.category))[0];
  const confidence = Math.min(95, 45 + selected.terms.length * 15);

  return {
    category: selected.category,
    confidence,
    scoreBoost: categoryBoost[selected.category],
    reason: categoryReason[selected.category],
    matchedTerms: selected.terms,
  };
}