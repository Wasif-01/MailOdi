import { randomBytes, timingSafeEqual } from "node:crypto";

export const GMAIL_OAUTH_STATE_COOKIE = "mailodi_gmail_oauth_state";

export function createGmailOAuthState() {
  return randomBytes(32).toString("base64url");
}

export function isValidGmailOAuthState(received: string | null, expected: string | undefined) {
  if (!received || !expected) return false;
  const receivedBytes = Buffer.from(received);
  const expectedBytes = Buffer.from(expected);
  return receivedBytes.length === expectedBytes.length && timingSafeEqual(receivedBytes, expectedBytes);
}
