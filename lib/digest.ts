import type { GmailMessage } from "./gmail-messages";

type DigestItem = {
  subject: string;
  sender: string;
  action: string;
  score: number;
};

export type DailyDigest = {
  headline: string;
  brief: string;
  urgent: DigestItem[];
  followUps: DigestItem[];
  urgentCount: number;
  followUpCount: number;
  ignoredCount: number;
  nextAction: string;
};

function getSender(message: GmailMessage) {
  return message.from_name ?? message.from_email ?? "Unknown sender";
}

function getSubject(message: GmailMessage) {
  return message.subject ?? "No subject";
}

function getSafeAction(message: GmailMessage) {
  if (message.sender_trust_label === "risky") {
    return "Avoid";
  }

  if (message.sender_trust_label === "verify" && (message.priority_score ?? 0) >= 55) {
    return "Verify sender";
  }

  return message.suggested_action ?? "Review";
}

function toDigestItem(message: GmailMessage): DigestItem {
  return {
    subject: getSubject(message),
    sender: getSender(message),
    action: getSafeAction(message),
    score: message.priority_score ?? 0,
  };
}

function firstSubject(messages: GmailMessage[]) {
  return messages[0] ? getSubject(messages[0]) : null;
}

export function createDailyDigest(messages: GmailMessage[]): DailyDigest {
  if (messages.length === 0) {
    return {
      headline: "Connect Gmail to unlock your first digest.",
      brief: "MailOdi will summarize urgent emails, follow-ups, and low-priority noise after Gmail is connected and scanned.",
      urgent: [],
      followUps: [],
      urgentCount: 0,
      followUpCount: 0,
      ignoredCount: 0,
      nextAction: "Connect Gmail once. MailOdi will scan automatically.",
    };
  }

  const urgentMessages = messages.filter((message) => message.priority_label === "urgent");
  const followUpMessages = messages.filter((message) => message.priority_label === "follow_up");
  const ignoredMessages = messages.filter((message) => (message.priority_score ?? 0) < 35);
  const watchMessages = messages.filter((message) => message.priority_label === "watch");
  const topMessage = messages[0];
  const urgentCount = urgentMessages.length;
  const followUpCount = followUpMessages.length;
  const topSubject = firstSubject(messages);

  const headline = urgentCount > 0
    ? `${urgentCount} urgent ${urgentCount === 1 ? "email" : "emails"} need attention.`
    : followUpCount > 0
      ? `${followUpCount} follow-up ${followUpCount === 1 ? "email" : "emails"} worth handling today.`
      : "No urgent email pressure right now.";

  const brief = topSubject
    ? `Start with "${topSubject}" from ${getSender(topMessage)}. MailOdi ranked it highest from your latest ${messages.length} synced emails.`
    : "Your latest synced emails are ranked and ready to review.";

  const nextAction = urgentMessages[0]
    ? `${getSafeAction(urgentMessages[0])}: "${getSubject(urgentMessages[0])}".`
    : followUpMessages[0]
      ? `${getSafeAction(followUpMessages[0])}: "${getSubject(followUpMessages[0])}".`
      : watchMessages[0]
        ? `Scan "${getSubject(watchMessages[0])}" when you have a quiet minute.`
        : "No action-critical email found in this sync.";

  return {
    headline,
    brief,
    urgent: urgentMessages.slice(0, 3).map(toDigestItem),
    followUps: followUpMessages.slice(0, 3).map(toDigestItem),
    urgentCount,
    followUpCount,
    ignoredCount: ignoredMessages.length,
    nextAction,
  };
}

