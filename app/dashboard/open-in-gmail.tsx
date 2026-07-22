import { buildOpenInGmailUrl } from "@/lib/gmail-handoff";

export function OpenInGmail({
  gmailMessageId,
  gmailThreadId,
  label = "Open in Gmail",
  primary = false,
}: {
  gmailMessageId: string | null;
  gmailThreadId: string | null;
  label?: string;
  primary?: boolean;
}) {
  return (
    <a
      className={`gmailHandoffLink ${primary ? "emailReaderPrimaryAction" : ""}`}
      href={buildOpenInGmailUrl({ gmailMessageId, gmailThreadId })}
      target="_blank"
      rel="noreferrer"
      aria-label={label === "Open in Gmail" ? "Open this email in Gmail" : `${label} in Gmail`}
    >
      {label}
    </a>
  );
}
