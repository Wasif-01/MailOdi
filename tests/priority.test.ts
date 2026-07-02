import { describe, expect, it } from "vitest";
import { scoreEmailPriority } from "@/lib/priority";

const baseMessage = {
  fromEmail: "sender@example.com",
  fromName: "Sender",
  labelIds: [] as string[],
};

describe("scoreEmailPriority", () => {
  it("prioritizes distress and safety messages", () => {
    const result = scoreEmailPriority({
      ...baseMessage,
      subject: "Help me",
      snippet: "I am in trouble and trapped in Kolkata. Please help me.",
    });

    expect(result.priorityScore).toBeGreaterThanOrEqual(80);
    expect(result.priorityLabel).toBe("urgent");
    expect(result.suggestedAction).toBe("Verify and respond");
    expect(result.priorityReason).toContain("distress");
  });

  it("ranks partnership terms as high priority", () => {
    const result = scoreEmailPriority({
      ...baseMessage,
      subject: "Shared business partnership",
      snippet: "I will have 51% shares and you will get 29% shares. How does that sound?",
    });

    expect(result.priorityScore).toBeGreaterThanOrEqual(75);
    expect(result.priorityLabel).toBe("urgent");
    expect(result.suggestedAction).toBe("Review terms");
  });

  it("downranks temporary verification codes", () => {
    const result = scoreEmailPriority({
      ...baseMessage,
      subject: "001234 is your verification code",
      snippet: "Enter this one-time code to continue.",
    });

    expect(result.priorityScore).toBeLessThanOrEqual(20);
    expect(result.priorityLabel).toBe("low");
  });
});