import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { RouteLoading } from "@/components/route-loading";
import { shouldHandlePendingNavigation } from "@/components/pending-link";

describe("navigation pending feedback", () => {
  it("handles ordinary pointer and keyboard-generated link activation", () => {
    expect(shouldHandlePendingNavigation({
      defaultPrevented: false,
      button: 0,
      metaKey: false,
      ctrlKey: false,
      shiftKey: false,
      altKey: false,
    })).toBe(true);
  });

  it("preserves modified-click browser behavior", () => {
    expect(shouldHandlePendingNavigation({
      defaultPrevented: false,
      button: 0,
      metaKey: true,
      ctrlKey: false,
      shiftKey: false,
      altKey: false,
    })).toBe(false);
    expect(shouldHandlePendingNavigation({
      defaultPrevented: false,
      button: 1,
      metaKey: false,
      ctrlKey: false,
      shiftKey: false,
      altKey: false,
    })).toBe(false);
  });

  it("renders a restrained accessible route loading skeleton", () => {
    const html = renderToStaticMarkup(createElement(RouteLoading, { label: "settings" }));

    expect(html).toContain('aria-busy="true"');
    expect(html).toContain('role="progressbar"');
    expect(html).toContain("Loading settings");
    expect(html).not.toContain("position:fixed");
  });
});
