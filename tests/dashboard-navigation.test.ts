import { describe, expect, it } from "vitest";
import { dashboardNavigationDestinations } from "@/app/dashboard/dashboard-navigation";

describe("shared dashboard navigation", () => {
  it("keeps dashboard and commitments destinations in one definition", () => {
    expect(dashboardNavigationDestinations).toEqual({
      priorities: "/dashboard",
      followUps: "/dashboard?view=follow-ups",
      commitments: "/commitments",
      digest: "/dashboard?view=digest",
      latest: "/dashboard?view=latest",
      profile: "/profile",
      settings: "/settings",
    });
  });
});
