export type DashboardView = "priorities" | "resolved" | "follow-ups" | "digest" | "latest";

export function resolveDashboardView(view?: string): DashboardView {
  if (view === "resolved" || view === "follow-ups" || view === "digest" || view === "latest") return view;
  return "priorities";
}
