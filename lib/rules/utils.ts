import type { RuleMessage } from "./types";

export const freeEmailDomains = new Set([
  "gmail.com",
  "yahoo.com",
  "outlook.com",
  "hotmail.com",
  "proton.me",
  "protonmail.com",
  "icloud.com",
  "aol.com",
  "rediffmail.com",
]);

export const trustedProviderDomains = [
  "google.com",
  "clerk.dev",
  "clerk.com",
  "github.com",
  "vercel.com",
  "neon.tech",
  "openai.com",
  "microsoft.com",
  "apple.com",
];

export function clamp(value: number, min = 0, max = 100) {
  return Math.max(min, Math.min(max, value));
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function matchesTerm(text: string, term: string) {
  const escaped = escapeRegExp(term.trim());
  const pattern = term.includes(" ") || /^[a-z0-9-]+$/i.test(term)
    ? new RegExp(`(^|\\b)${escaped}(\\b|$)`, "i")
    : new RegExp(escaped, "i");

  return pattern.test(text);
}

export function includesAny(text: string, terms: string[]) {
  return terms.some((term) => matchesTerm(text, term));
}

export function matchedTerms(text: string, terms: string[]) {
  return terms.filter((term) => matchesTerm(text, term));
}

export function getMessageText(message: RuleMessage) {
  return `${message.subject ?? ""} ${message.snippet ?? ""} ${message.fromName ?? ""} ${message.fromEmail ?? ""}`.toLowerCase();
}

export function getDomain(email: string | null | undefined) {
  const domain = email?.split("@")[1]?.toLowerCase().trim();
  return domain || null;
}

export function isTrustedProviderDomain(domain: string | null) {
  return Boolean(domain && trustedProviderDomains.some((trustedDomain) => domain === trustedDomain || domain.endsWith(`.${trustedDomain}`)));
}

export function isNoReplyAddress(email: string | null | undefined) {
  return /(^|[._-])(no-?reply|do-?not-?reply|donotreply|noreply|mailer-daemon|postmaster|bounce)(@|[._-])/.test(
    email?.toLowerCase() ?? "",
  );
}

export function hasGmailLabel(message: RuleMessage, label: string) {
  return message.labelIds.includes(label);
}