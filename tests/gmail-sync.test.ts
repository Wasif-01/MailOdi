import { describe, expect, it } from "vitest";
import { isGmailReconnectRequiredError } from "@/lib/gmail-sync";

describe("isGmailReconnectRequiredError", () => {
  it("detects revoked or invalid Gmail tokens", () => {
    expect(isGmailReconnectRequiredError(new Error("Token has been expired or revoked."))).toBe(true);
    expect(isGmailReconnectRequiredError({ error: "invalid_grant" })).toBe(true);
    expect(isGmailReconnectRequiredError(new Error("Gmail refresh token is missing. Reconnect Gmail."))).toBe(true);
    expect(isGmailReconnectRequiredError(new Error("Could not list Gmail messages (403): ACCESS_TOKEN_SCOPE_INSUFFICIENT"))).toBe(true);
  });

  it("does not treat transient Gmail API errors as reconnect required", () => {
    expect(isGmailReconnectRequiredError(new Error("Could not list Gmail messages (503): backendError"))).toBe(false);
  });
});