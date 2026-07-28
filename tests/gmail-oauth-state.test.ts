import { describe, expect, it } from "vitest";
import { createGmailOAuthState, isValidGmailOAuthState } from "@/lib/gmail-oauth-state";

describe("Gmail OAuth state", () => {
  it("creates a unique state and validates only the matching cookie value", () => {
    const first = createGmailOAuthState();
    const second = createGmailOAuthState();

    expect(first).not.toBe(second);
    expect(isValidGmailOAuthState(first, first)).toBe(true);
    expect(isValidGmailOAuthState(first, second)).toBe(false);
    expect(isValidGmailOAuthState(null, first)).toBe(false);
    expect(isValidGmailOAuthState(first, undefined)).toBe(false);
  });
});
