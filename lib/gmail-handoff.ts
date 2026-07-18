const GMAIL_BASE_URL = "https://mail.google.com/mail/u/0/";

function normalizeGmailId(value: string | null | undefined) {
  const trimmed = value?.trim() ?? "";
  return /^[a-zA-Z0-9_-]+$/.test(trimmed) ? trimmed : null;
}

function normalizeEmail(value: string | null | undefined) {
  const trimmed = value?.trim() ?? "";
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed) ? trimmed : null;
}

export function normalizeReplySubject(subject: string | null | undefined) {
  const trimmed = subject?.trim() || "your email";
  return /^re\s*:/i.test(trimmed) ? trimmed : `Re: ${trimmed}`;
}

export function buildOpenInGmailUrl({
  gmailMessageId,
  gmailThreadId,
}: {
  gmailMessageId?: string | null;
  gmailThreadId?: string | null;
}) {
  const conversationId = normalizeGmailId(gmailThreadId) ?? normalizeGmailId(gmailMessageId);
  return conversationId ? `${GMAIL_BASE_URL}#all/${encodeURIComponent(conversationId)}` : `${GMAIL_BASE_URL}#inbox`;
}

export function buildGmailReplyUrl({
  body,
  gmailThreadId,
  recipient,
  subject,
}: {
  body: string;
  gmailThreadId?: string | null;
  recipient?: string | null;
  subject?: string | null;
}) {
  const to = normalizeEmail(recipient);
  if (!to) return null;

  const url = new URL(GMAIL_BASE_URL);
  url.searchParams.set("view", "cm");
  url.searchParams.set("fs", "1");
  url.searchParams.set("tf", "1");
  url.searchParams.set("to", to);
  url.searchParams.set("su", normalizeReplySubject(subject));
  url.searchParams.set("body", body);

  const threadId = normalizeGmailId(gmailThreadId);
  if (threadId) {
    url.searchParams.set("th", threadId);
    url.searchParams.set("rm", "1");
  }

  return url.toString();
}
