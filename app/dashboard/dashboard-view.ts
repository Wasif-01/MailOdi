export type DashboardView = "priorities" | "resolved" | "follow-ups" | "digest" | "latest";

export type DashboardMobileReaderState = {
  open: boolean;
  originView: DashboardView;
};

export function resolveDashboardView(view?: string): DashboardView {
  if (view === "priorities" || view === "resolved" || view === "follow-ups" || view === "digest" || view === "latest") return view;
  return "latest";
}

export function openDashboardMobileReader(originView: DashboardView): DashboardMobileReaderState {
  return { open: true, originView };
}

export function closeDashboardMobileReader(state: DashboardMobileReaderState): DashboardMobileReaderState {
  return { ...state, open: false };
}

export function isDashboardMobileReaderOpen(state: DashboardMobileReaderState, currentView: DashboardView) {
  return state.open && state.originView === currentView;
}

export function getDashboardReaderReturnLabel(view: DashboardView) {
  if (view === "latest") return "Latest Arrivals";
  if (view === "follow-ups") return "Follow-ups";
  if (view === "digest") return "Daily Digest";
  if (view === "resolved") return "Removed Priorities";
  return "Priorities";
}
