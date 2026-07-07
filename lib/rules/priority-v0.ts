import type { PriorityLabel, PriorityV0Result, RuleMessage } from "./types";
import { detectCategory } from "./category-score";
import { detectCommitmentRule } from "./commitment-score";
import { detectDeadline } from "./deadline-score";
import { assessReplyBlocking } from "./reply-blocking";
import { assessScamRisk } from "./scam-risk";
import { scoreSender } from "./sender-score";
import { selectSuggestedAction } from "./suggested-actions";
import { clamp, getMessageText, hasGmailLabel, includesAny } from "./utils";

const distressTerms = ["help me", "please help", "need help", "i need your help", "in trouble", "i am in trouble", "i'm in trouble", "trapped", "stuck in", "stranded", "emergency", "urgent help", "danger", "unsafe", "not safe", "threat", "threatened", "kidnapped", "hospital", "accident", "police", "lost my phone", "lost my wallet", "send money", "need money", "medical emergency"];
const ownershipDealTerms = ["shares", "shareholding", "equity", "stake", "ownership", "investor", "investors", "valuation", "cap table", "cofounder", "co-founder"];
const urgentTerms = ["urgent", "asap", "immediately", "right now", "today itself", "by today", "before tonight", "action required", "deadline", "due today", "overdue", "final reminder", "last date", "payment failed", "invoice overdue", "approval needed", "please confirm", "waiting for your response", "respond soon"];

function labelForScore(score: number): PriorityLabel {
  if (score >= 75) return "urgent";
  if (score >= 55) return "follow_up";
  if (score >= 35) return "watch";
  return "low";
}

export function analyzePriorityV0(message: RuleMessage): PriorityV0Result {
  const text = getMessageText(message);
  const sender = scoreSender(message);
  const category = detectCategory(message);
  const deadline = detectDeadline(message);
  const commitment = detectCommitmentRule(message);
  const scamRisk = assessScamRisk(message, sender);
  const replyBlocking = assessReplyBlocking({ message, sender, scamRisk, category });

  const isDistressMessage = includesAny(text, distressTerms);
  const isOwnershipDeal = includesAny(text, ownershipDealTerms);
  const isUrgent = includesAny(text, urgentTerms);

  let score = 35;
  let reason = "worth scanning, but not urgent yet";

  if (category.scoreBoost !== 0) {
    score += category.scoreBoost;
    reason = category.reason;
  }

  if (deadline.hasDeadline) {
    score += deadline.scoreBoost;
    reason = deadline.urgency === "today" || deadline.urgency === "tomorrow" ? "contains a time-sensitive deadline" : reason;
  }

  if (commitment.hasCommitment) {
    score += commitment.scoreBoost;
    reason = commitment.reason ?? reason;
  }

  if (isDistressMessage) {
    score += 50;
    reason = "contains distress or safety language that needs careful review";
  } else if (isUrgent) {
    score += 25;
    reason = "contains urgent language or a time-sensitive request";
  }

  if (isOwnershipDeal) {
    score += 20;
    reason = "business partnership terms need your review";
  }

  if (hasGmailLabel(message, "IMPORTANT") && category.category !== "promotion/noise" && !replyBlocking.shouldBlockReply) {
    score += 15;
  }

  if (hasGmailLabel(message, "CATEGORY_SOCIAL") || hasGmailLabel(message, "CATEGORY_FORUMS")) {
    score -= 20;
    if (!isDistressMessage) reason = "Gmail categorized it as lower-priority inbox activity";
  }

  if (scamRisk.riskLabel === "high") {
    score -= 20;
  } else if (scamRisk.riskLabel === "medium") {
    score -= 8;
  }

  if (replyBlocking.shouldBlockReply && category.category !== "security" && !isDistressMessage) {
    score -= 25;
    if (replyBlocking.reason?.includes("verification")) {
      reason = "looks like a temporary verification message, not a follow-up";
    } else if (category.category === "promotion/noise") {
      reason = "looks informational or promotional, not action-critical";
    }
  }

  if (category.category === "security" && !replyBlocking.reason?.includes("temporary")) {
    score = Math.max(score, 85);
    reason = "account security needs a quick review";
  }

  score = clamp(score);
  const priorityLabel = labelForScore(score);
  const confidenceScore = clamp(Math.round((category.confidence + deadline.confidence + Math.max(commitment.confidence, 35) + (100 - scamRisk.riskScore)) / 4));

  return {
    priorityScore: score,
    priorityLabel,
    priorityReason: reason,
    suggestedAction: selectSuggestedAction({ label: priorityLabel, category, commitment, scamRisk, replyBlocking, isDistressMessage, isOwnershipDeal }),
    confidenceScore,
    category: category.category,
    deadline,
    commitment,
    scamRisk,
    sender,
    replyBlocking,
  };
}