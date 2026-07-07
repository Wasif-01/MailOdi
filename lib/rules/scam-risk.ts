import type { RuleMessage, ScamRiskResult, SenderScoreResult } from "./types";
import { getMessageText, includesAny } from "./utils";

const moneyTerms = ["money", "payment", "pay", "bank", "wire transfer", "gift card", "upi", "crypto", "wallet", "seed phrase", "invoice", "refund", "million", "crore", "lakh", "dollars", "rupees"];
const pressureTerms = ["urgent", "immediately", "right now", "act now", "last chance", "limited time", "within 5", "before it is too late", "final warning"];
const linkTerms = ["bit.ly", "tinyurl", "shorturl", "click here", "verify here", "login here", "http://", "https://"];
const prizeTerms = ["winner", "prize", "jackpot", "lottery", "casino", "roulette", "bet", "gambling", "stake.com", "guaranteed job", "work for them"];
const attachmentTerms = ["attached", "attachment", "download", "open the file", "macro", "zip file", ".exe", ".scr"];

export function assessScamRisk(message: RuleMessage, sender: SenderScoreResult): ScamRiskResult {
  const text = getMessageText(message);
  const reasons: string[] = [];
  let riskScore = 0;

  if (sender.senderTrustLabel === "risky") {
    riskScore += 35;
    reasons.push(sender.senderTrustReason);
  }

  if (includesAny(text, moneyTerms) && (sender.isFreeEmail || sender.senderTrustLabel !== "trusted")) {
    riskScore += 30;
    reasons.push("money or payment language from an unverified sender");
  }

  if (includesAny(text, pressureTerms)) {
    riskScore += 18;
    reasons.push("urgent pressure language");
  }

  if (includesAny(text, linkTerms) && sender.senderTrustLabel !== "trusted") {
    riskScore += 18;
    reasons.push("link should be verified before clicking");
  }

  if (includesAny(text, prizeTerms)) {
    riskScore += 35;
    reasons.push("scam-prone prize, gambling, or unrealistic offer language");
  }

  if (message.hasAttachment || includesAny(text, attachmentTerms)) {
    riskScore += sender.senderTrustLabel === "trusted" ? 8 : 18;
    reasons.push("attachment needs caution");
  }

  if (sender.replyToMismatch) {
    riskScore += 35;
    reasons.push("reply-to mismatch");
  }

  const riskLabel = riskScore >= 55 ? "high" : riskScore >= 25 ? "medium" : "low";
  return { riskScore: Math.min(100, riskScore), riskLabel, reasons, shouldVerifySender: riskScore >= 25 || sender.senderTrustLabel !== "trusted" };
}