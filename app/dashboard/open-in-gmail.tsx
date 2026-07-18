import { buildOpenInGmailUrl } from "@/lib/gmail-handoff";

export function OpenInGmail({
  gmailMessageId,
  gmailThreadId,
}: {
  gmailMessageId: string | null;
  gmailThreadId: string | null;
}) {
  return (
    <a
      className="gmailHandoffLink"
      href={buildOpenInGmailUrl({ gmailMessageId, gmailThreadId })}
      target="_blank"
      rel="noreferrer"
      aria-label="Open this email in Gmail"
    >
      Open in Gmail
    </a>
  );
}
