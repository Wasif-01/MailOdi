import { describe, expect, it } from "vitest";
import { getComposeReplySubject, hasComposeDraftContent } from "@/app/dashboard/compose-workspace";

describe("compose workspace helpers", () => {
  it("adds a reply prefix only when necessary", () => {
    expect(getComposeReplySubject("Project update")).toBe("Re: Project update");
    expect(getComposeReplySubject("Re: Project update")).toBe("Re: Project update");
    expect(getComposeReplySubject("re : Project update")).toBe("re : Project update");
  });

  it("handles a missing reply subject safely", () => {
    expect(getComposeReplySubject(null)).toBe("Re:");
    expect(getComposeReplySubject("   ")).toBe("Re:");
  });

  it("requires discard confirmation only for a non-empty draft", () => {
    expect(hasComposeDraftContent({ to: "", cc: "", bcc: "", subject: "", body: "" })).toBe(false);
    expect(hasComposeDraftContent({ to: "", cc: "", bcc: "", subject: "", body: "Draft reply" })).toBe(true);
  });
});
