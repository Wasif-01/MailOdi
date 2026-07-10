import { describe, expect, it } from "vitest";
import { collectGmailHistoryMessageRefs, isGmailReconnectRequiredError } from "@/lib/gmail-sync";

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

describe("collectGmailHistoryMessageRefs", () => {
  it("collects messages that only appear in broad Gmail history entries", () => {
    const refs = collectGmailHistoryMessageRefs(
      {
        history: [
          {
            id: "923610",
            messages: [
              {
                id: "19f4ac5e36e5e7bc",
                threadId: "thread-1",
                labelIds: ["IMPORTANT", "CATEGORY_PERSONAL", "INBOX"],
              },
            ],
          },
        ],
        historyId: "924289",
      },
      10,
    );

    expect(refs).toEqual([{ id: "19f4ac5e36e5e7bc", threadId: "thread-1" }]);
  });

  it("dedupes candidates across messagesAdded, messages, and labelsAdded", () => {
    const refs = collectGmailHistoryMessageRefs(
      {
        history: [
          {
            messagesAdded: [{ message: { id: "gmail-1", threadId: "thread-1" } }],
            messages: [{ id: "gmail-1", threadId: "thread-1" }],
            labelsAdded: [{ message: { id: "gmail-1", threadId: "thread-1" }, labelIds: ["INBOX"] }],
          },
        ],
      },
      10,
    );

    expect(refs).toEqual([{ id: "gmail-1", threadId: "thread-1" }]);
  });
});
