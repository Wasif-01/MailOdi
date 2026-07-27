import { randomUUID } from "crypto";
import { getUsableAccessToken, isGmailReconnectRequiredError } from "./gmail-sync";
import type { InboxConnection } from "./inboxes";

export const GMAIL_SEND_SCOPE = "https://www.googleapis.com/auth/gmail.send";
export const MAX_GMAIL_ATTACHMENT_BYTES = 3 * 1024 * 1024;

export type GmailSendAttachment = {
  name: string;
  type: string;
  bytes: Uint8Array;
};

export type GmailSendInput = {
  to: string[];
  cc: string[];
  bcc: string[];
  subject: string;
  textBody: string;
  htmlBody: string;
  attachments: GmailSendAttachment[];
};

export type GmailSendResult = {
  id: string;
  threadId: string | null;
};

type GmailErrorPayload = {
  error?: {
    code?: number;
    message?: string;
    status?: string;
  };
};

export class GmailSendError extends Error {
  constructor(
    message: string,
    public readonly code: "reconnect_required" | "attachment_too_large" | "network_failure" | "gmail_api_failure",
    public readonly status: number,
  ) {
    super(message);
    this.name = "GmailSendError";
  }
}

export function hasGmailSendScope(scopes: string[] | null | undefined) {
  return Boolean(scopes?.some((scope) => scope === GMAIL_SEND_SCOPE || scope === "gmail.send"));
}

function sanitizeHeader(value: string) {
  return value.replace(/[\r\n]+/g, " ").trim();
}

function encodeHeader(value: string) {
  const sanitized = sanitizeHeader(value);
  return /[^\x20-\x7E]/.test(sanitized)
    ? `=?UTF-8?B?${Buffer.from(sanitized, "utf8").toString("base64")}?=`
    : sanitized;
}

function encodeBase64Lines(bytes: Uint8Array) {
  return Buffer.from(bytes).toString("base64").replace(/.{1,76}/g, "$&\r\n").trimEnd();
}

function encodeTextLines(value: string) {
  return encodeBase64Lines(new TextEncoder().encode(value));
}

function escapeFilename(value: string) {
  return sanitizeHeader(value).replace(/\\/g, "\\\\").replace(/"/g, '\\"') || "attachment";
}

export function buildGmailMimeMessage(input: GmailSendInput) {
  const alternativeBoundary = `mailodi-alt-${randomUUID()}`;
  const mixedBoundary = `mailodi-mixed-${randomUUID()}`;
  const headers = [
    `To: ${input.to.map(encodeHeader).join(", ")}`,
    input.cc.length ? `Cc: ${input.cc.map(encodeHeader).join(", ")}` : null,
    input.bcc.length ? `Bcc: ${input.bcc.map(encodeHeader).join(", ")}` : null,
    `Subject: ${encodeHeader(input.subject)}`,
    "MIME-Version: 1.0",
  ].filter((header): header is string => Boolean(header));
  const alternative = [
    `--${alternativeBoundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    "",
    encodeTextLines(input.textBody),
    `--${alternativeBoundary}`,
    'Content-Type: text/html; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    "",
    encodeTextLines(input.htmlBody),
    `--${alternativeBoundary}--`,
  ].join("\r\n");

  if (input.attachments.length === 0) {
    return [
      ...headers,
      `Content-Type: multipart/alternative; boundary="${alternativeBoundary}"`,
      "",
      alternative,
    ].join("\r\n");
  }

  const attachmentParts = input.attachments.map((attachment) => [
    `--${mixedBoundary}`,
    `Content-Type: ${sanitizeHeader(attachment.type) || "application/octet-stream"}; name="${escapeFilename(attachment.name)}"`,
    "Content-Transfer-Encoding: base64",
    `Content-Disposition: attachment; filename="${escapeFilename(attachment.name)}"`,
    "",
    encodeBase64Lines(attachment.bytes),
  ].join("\r\n"));

  return [
    ...headers,
    `Content-Type: multipart/mixed; boundary="${mixedBoundary}"`,
    "",
    `--${mixedBoundary}`,
    `Content-Type: multipart/alternative; boundary="${alternativeBoundary}"`,
    "",
    alternative,
    ...attachmentParts,
    `--${mixedBoundary}--`,
  ].join("\r\n");
}

export function encodeGmailRawMessage(mimeMessage: string) {
  return Buffer.from(mimeMessage, "utf8")
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function getGmailErrorMessage(payload: GmailErrorPayload, status: number) {
  const apiMessage = payload.error?.message?.trim();

  if (status === 401) {
    return "Your Gmail session has expired. Reconnect Gmail to enable sending.";
  }

  if (status === 403) {
    return apiMessage || "Gmail denied permission to send this email.";
  }

  if (status === 413) {
    return "The attachments are too large for Gmail.";
  }

  return apiMessage ? `Gmail could not send this email: ${apiMessage}` : `Gmail could not send this email (${status}).`;
}

export async function sendGmailMessage({
  connection,
  input,
  fetchImpl = fetch,
}: {
  connection: InboxConnection;
  input: GmailSendInput;
  fetchImpl?: typeof fetch;
}): Promise<GmailSendResult> {
  if (!hasGmailSendScope(connection.scopes)) {
    throw new GmailSendError("Reconnect Gmail to enable sending.", "reconnect_required", 403);
  }

  const totalAttachmentBytes = input.attachments.reduce((total, attachment) => total + attachment.bytes.byteLength, 0);

  if (totalAttachmentBytes > MAX_GMAIL_ATTACHMENT_BYTES) {
    throw new GmailSendError("The attachments exceed MailOdi's 3 MB sending limit.", "attachment_too_large", 413);
  }

  let accessToken: string;

  try {
    accessToken = await getUsableAccessToken(connection);
  } catch (error) {
    if (isGmailReconnectRequiredError(error)) {
      throw new GmailSendError("Reconnect Gmail to enable sending.", "reconnect_required", 401);
    }
    throw error;
  }

  const raw = encodeGmailRawMessage(buildGmailMimeMessage(input));
  let response: Response;

  try {
    response = await fetchImpl("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ raw }),
    });
  } catch {
    throw new GmailSendError("Could not reach Gmail. Check your connection and try again.", "network_failure", 503);
  }

  const payload = await response.json().catch(() => ({})) as GmailErrorPayload & { id?: string; threadId?: string };

  if (!response.ok || !payload.id) {
    const reconnectRequired = response.status === 401
      || payload.error?.status === "UNAUTHENTICATED"
      || payload.error?.message?.toLowerCase().includes("insufficient authentication scopes");
    throw new GmailSendError(
      reconnectRequired ? "Reconnect Gmail to enable sending." : getGmailErrorMessage(payload, response.status),
      reconnectRequired ? "reconnect_required" : response.status === 413 ? "attachment_too_large" : "gmail_api_failure",
      reconnectRequired ? 401 : response.status || 502,
    );
  }

  return { id: payload.id, threadId: payload.threadId ?? null };
}
