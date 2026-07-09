import type { CategoryResult, ReplyBlockingResult, RuleMessage, ScamRiskResult, SenderScoreResult } from "./types";
import { getMessageText, includesAny } from "./utils";

const temporaryCodeTerms = ["verification code", "verify your email", "one-time code", "otp", "passcode", "login code", "authentication code"];
const automatedTerms = ["do not reply", "no reply", "automated message", "this mailbox is not monitored", "notification only"];

export function assessReplyBlocking({
  message,
  sender,
  scamRisk,
  category,
}: {
  message: RuleMessage;
  sender: SenderScoreResult;
  scamRisk: ScamRiskResult;
  category: CategoryResult;
}): ReplyBlockingResult {
  const text = getMessageText(message);

  if (sender.isNoReply || includesAny(text, automatedTerms)) {
    return { shouldBlockReply: true, reason: "This looks like an automated or no-reply email. MailOdi will not draft a reply to it." };
  }

  if (includesAny(text, temporaryCodeTerms)) {
    return { shouldBlockReply: true, reason: "This looks like a temporary verification message. MailOdi will not draft a reply to it." };
  }

  if (scamRisk.riskLabel === "high") {
    return { shouldBlockReply: true, reason: "This has scam, gambling, or risky sender signals. Avoid replying or clicking links." };
  }

  if (category.category === "security") {
    return { shouldBlockReply: true, reason: "Security alerts should be reviewed in the official app or website, not replied to." };
  }

  if (category.category === "promotion/noise") {
    return { shouldBlockReply: true, reason: "This looks promotional or low-priority. MailOdi will not draft a reply unless you choose to review it." };
  }

  return { shouldBlockReply: false, reason: null };
}
