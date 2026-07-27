import { GmailSendError, MAX_GMAIL_ATTACHMENT_BYTES, sendGmailMessage, type GmailSendAttachment } from "@/lib/gmail-send";
import { getInboxConnection, markInboxNeedsReconnect } from "@/lib/inboxes";
import { enforceRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { getCurrentMailodiUser } from "@/lib/users";

const MAX_RECIPIENT_FIELD_LENGTH = 4_000;
const MAX_SUBJECT_LENGTH = 998;

function splitRecipients(value: FormDataEntryValue | null) {
  return String(value ?? "")
    .split(/[;,]/)
    .map((recipient) => recipient.trim())
    .filter(Boolean);
}

function hasInvalidRecipient(recipients: string[]) {
  return recipients.some((recipient) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient));
}

function errorResponse(message: string, code: string, status: number) {
  return Response.json({ ok: false, code, message }, { status });
}

async function readAttachments(formData: FormData) {
  const attachments: GmailSendAttachment[] = [];
  let totalBytes = 0;

  for (const entry of formData.getAll("attachments")) {
    if (!(entry instanceof File) || entry.size === 0) continue;
    totalBytes += entry.size;

    if (totalBytes > MAX_GMAIL_ATTACHMENT_BYTES) {
      throw new GmailSendError("The attachments exceed MailOdi's 3 MB sending limit.", "attachment_too_large", 413);
    }

    attachments.push({
      name: entry.name,
      type: entry.type || "application/octet-stream",
      bytes: new Uint8Array(await entry.arrayBuffer()),
    });
  }

  return attachments;
}

export async function POST(request: Request) {
  const user = await getCurrentMailodiUser();

  if (!user) {
    return errorResponse("Sign in to send email.", "unauthenticated", 401);
  }

  const rateLimit = await enforceRateLimit({
    request,
    scope: "gmail-send",
    userId: user.id,
    limit: 20,
    windowSeconds: 60,
  });

  if (!rateLimit.allowed) {
    return rateLimitResponse(rateLimit, "Too many send attempts. Please wait and try again.");
  }

  try {
    const formData = await request.formData();
    const to = splitRecipients(formData.get("to"));
    const cc = splitRecipients(formData.get("cc"));
    const bcc = splitRecipients(formData.get("bcc"));
    const subject = String(formData.get("subject") ?? "").trim();
    const textBody = String(formData.get("textBody") ?? "");
    const htmlBody = String(formData.get("htmlBody") ?? "");
    const recipientFields = [String(formData.get("to") ?? ""), String(formData.get("cc") ?? ""), String(formData.get("bcc") ?? "")];

    if (to.length === 0) {
      return errorResponse("Add at least one recipient.", "invalid_recipient", 400);
    }

    if (recipientFields.some((value) => value.length > MAX_RECIPIENT_FIELD_LENGTH) || hasInvalidRecipient([...to, ...cc, ...bcc])) {
      return errorResponse("Check the recipient email addresses.", "invalid_recipient", 400);
    }

    if (subject.length > MAX_SUBJECT_LENGTH) {
      return errorResponse("The subject is too long.", "invalid_subject", 400);
    }

    const connection = await getInboxConnection(user.id);

    if (!connection || connection.status !== "connected") {
      return errorResponse("Reconnect Gmail to enable sending.", "reconnect_required", 403);
    }

    const attachments = await readAttachments(formData);
    const result = await sendGmailMessage({
      connection,
      input: {
        to,
        cc,
        bcc,
        subject,
        textBody,
        htmlBody: htmlBody || `<div>${textBody.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n/g, "<br>")}</div>`,
        attachments,
      },
    });

    return Response.json({ ok: true, messageId: result.id, threadId: result.threadId });
  } catch (error) {
    if (error instanceof GmailSendError) {
      if (error.code === "reconnect_required") {
        const connection = await getInboxConnection(user.id);
        if (connection) await markInboxNeedsReconnect(connection.id);
      }
      return errorResponse(error.message, error.code, error.status);
    }

    console.error("Gmail send failed", error);
    return errorResponse("Gmail could not send this email. Please try again.", "gmail_api_failure", 502);
  }
}
