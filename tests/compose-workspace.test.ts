import { describe, expect, it } from "vitest";
import {
  formatAttachmentSize,
  getComposeInitialFocusTarget,
  getComposeRecipientError,
  getComposeReplySubject,
  getComposeSendButtonPresentation,
  hasComposeDraftContent,
  isSafeComposeLink,
  shouldApplyComposeInitialFocus,
} from "@/app/dashboard/compose-workspace";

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
    expect(hasComposeDraftContent({ to: "", cc: "", bcc: "", subject: "", body: "" }, 1)).toBe(true);
  });

  it("accepts only explicit safe link protocols", () => {
    expect(isSafeComposeLink("https://mailodi.com/help")).toBe(true);
    expect(isSafeComposeLink("mailto:support@mailodi.com")).toBe(true);
    expect(isSafeComposeLink("javascript:alert(1)")).toBe(false);
    expect(isSafeComposeLink("mailodi.com")).toBe(false);
  });

  it("validates comma or semicolon separated recipients", () => {
    expect(getComposeRecipientError("one@example.com; two@example.com")).toBeNull();
    expect(getComposeRecipientError("one@example.com, invalid-address")).toBe("Check the email address: invalid-address");
  });

  it("formats local attachment sizes for the attachment tray", () => {
    expect(formatAttachmentSize(640)).toBe("640 B");
    expect(formatAttachmentSize(2048)).toBe("2 KB");
    expect(formatAttachmentSize(1572864)).toBe("1.5 MB");
  });

  it("disables the Send button and exposes its pending label while sending", () => {
    expect(getComposeSendButtonPresentation(false)).toEqual({ disabled: false, label: "Send" });
    expect(getComposeSendButtonPresentation(true)).toEqual({ disabled: true, label: "Sending…" });
  });

  it("applies initial focus once without refocusing after body state updates", () => {
    expect(getComposeInitialFocusTarget("compose")).toBe("recipient");
    expect(getComposeInitialFocusTarget("reply")).toBe("body");
    expect(shouldApplyComposeInitialFocus(true, false)).toBe(true);
    expect(shouldApplyComposeInitialFocus(true, true)).toBe(false);
  });
});
