import { describe, expect, it } from "vitest";
import { dashboardNavigationDestinations } from "@/app/dashboard/dashboard-navigation";

describe("shared dashboard navigation", () => {
  it("keeps dashboard and commitments destinations in one definition", () => {
    expect(dashboardNavigationDestinations).toEqual({
      latest: "/dashboard",
      priorities: "/dashboard?view=priorities",
      followUps: "/dashboard?view=follow-ups",
      commitments: "/commitments",
      digest: "/dashboard?view=digest",
      profile: "/profile",
      settings: "/settings",
    });
  });

  it("keeps the inbox-first navigation order without changing existing counts", () => {
    expect(Object.keys(dashboardNavigationDestinations)).toEqual([
      "latest",
      "priorities",
      "followUps",
      "commitments",
      "digest",
      "profile",
      "settings",
    ]);
  });
});
