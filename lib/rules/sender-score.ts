import type { RuleMessage, SenderScoreResult } from "./types";
import { freeEmailDomains, getDomain, getMessageText, includesAny, isNoReplyAddress, isTrustedProviderDomain } from "./utils";

const distressTerms = ["help me", "please help", "in trouble", "trapped", "stranded", "emergency", "danger", "unsafe"];
const riskyTerms = ["casino", "roulette", "bet", "winner", "claim now", "crypto wallet", "seed phrase", "wire transfer", "gift card", "bank account", "verify your password", "act now", "million dollars", "crore", "guaranteed job", "too good to be true", "send otp", "share otp", "send code"];
const sensitiveBusinessTerms = ["shares", "shareholding", "equity", "stake", "ownership", "investor", "valuation", "partnership", "deal", "contract", "payment", "invoice", "acquisition", "cap table"];
const impersonationNames = ["google", "gmail", "clerk", "github", "vercel", "neon", "bank", "support", "security", "admin"];

export function scoreSender(input: RuleMessage): SenderScoreResult {
  const fromEmail = input.fromEmail?.toLowerCase().trim() ?? null;
  const replyToEmail = input.replyToEmail?.toLowerCase().trim() ?? null;
  const fromDomain = getDomain(fromEmail);
  const replyToDomain = getDomain(replyToEmail);
  const currentUserEmail = input.currentUserEmail?.toLowerCase().trim() ?? "";
  const text = getMessageText(input);
  const isOwnEmail = Boolean(fromEmail && fromEmail === currentUserEmail);
  const isFreeEmail = Boolean(fromDomain && freeEmailDomains.has(fromDomain));
  const isTrustedProvider = isTrustedProviderDomain(fromDomain);
  const isNoReply = isNoReplyAddress(fromEmail);
  const replyToMismatch = Boolean(replyToDomain && fromDomain && fromDomain !== replyToDomain && !isOwnEmail);
  const nameLooksOfficial = includesAny(`${input.fromName ?? ""}`.toLowerCase(), impersonationNames);

  if (!fromEmail || !fromDomain) {
    return { senderTrustScore: 30, senderTrustLabel: "verify", senderTrustReason: "sender identity is incomplete, verify before acting", isFreeEmail, isTrustedProvider, isOwnEmail, isNoReply, replyToMismatch };
  }

  if (replyToMismatch) {
    return { senderTrustScore: 20, senderTrustLabel: "risky", senderTrustReason: "reply-to domain does not match the sender domain", isFreeEmail, isTrustedProvider, isOwnEmail, isNoReply, replyToMismatch };
  }

  if (nameLooksOfficial && !isTrustedProvider && !isOwnEmail) {
    return { senderTrustScore: 20, senderTrustLabel: "risky", senderTrustReason: "sender name looks official but the domain is not verified", isFreeEmail, isTrustedProvider, isOwnEmail, isNoReply, replyToMismatch };
  }

  if (includesAny(text, riskyTerms) && !isTrustedProvider && !isOwnEmail) {
    return { senderTrustScore: 15, senderTrustLabel: "risky", senderTrustReason: "message contains scam-prone language from an unverified sender", isFreeEmail, isTrustedProvider, isOwnEmail, isNoReply, replyToMismatch };
  }

  if (isOwnEmail) {
    return { senderTrustScore: 95, senderTrustLabel: "trusted", senderTrustReason: "sender matches your connected Gmail account", isFreeEmail, isTrustedProvider, isOwnEmail, isNoReply, replyToMismatch };
  }

  if (isTrustedProvider) {
    return { senderTrustScore: 85, senderTrustLabel: "trusted", senderTrustReason: "sender domain matches a known trusted provider", isFreeEmail, isTrustedProvider, isOwnEmail, isNoReply, replyToMismatch };
  }

  if (includesAny(text, distressTerms) && isFreeEmail) {
    return { senderTrustScore: 45, senderTrustLabel: "verify", senderTrustReason: "distress message came from a free email address; verify identity before sending money or sensitive help", isFreeEmail, isTrustedProvider, isOwnEmail, isNoReply, replyToMismatch };
  }

  if (includesAny(text, distressTerms)) {
    return { senderTrustScore: 55, senderTrustLabel: "verify", senderTrustReason: "distress message needs sender verification before acting", isFreeEmail, isTrustedProvider, isOwnEmail, isNoReply, replyToMismatch };
  }

  if (includesAny(text, sensitiveBusinessTerms) && isFreeEmail) {
    return { senderTrustScore: 35, senderTrustLabel: "verify", senderTrustReason: "business-sensitive terms came from a free email address", isFreeEmail, isTrustedProvider, isOwnEmail, isNoReply, replyToMismatch };
  }

  if (includesAny(text, sensitiveBusinessTerms)) {
    return { senderTrustScore: 55, senderTrustLabel: "verify", senderTrustReason: "business-sensitive terms need sender verification", isFreeEmail, isTrustedProvider, isOwnEmail, isNoReply, replyToMismatch };
  }

  if (isFreeEmail) {
    return { senderTrustScore: 60, senderTrustLabel: "verify", senderTrustReason: "free email sender, verify if money or business terms are involved", isFreeEmail, isTrustedProvider, isOwnEmail, isNoReply, replyToMismatch };
  }

  return { senderTrustScore: 70, senderTrustLabel: "trusted", senderTrustReason: "sender uses a dedicated domain with no obvious risk signals", isFreeEmail, isTrustedProvider, isOwnEmail, isNoReply, replyToMismatch };
}