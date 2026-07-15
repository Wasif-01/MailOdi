export type DashboardOnboardingInbox = {
  status: string;
  last_sync_at: string | null;
} | null;

export function shouldShowDashboardOnboarding({
  inboxConnection,
  connectionReadFailed = false,
  onboardingIncomplete = false,
}: {
  inboxConnection: DashboardOnboardingInbox;
  connectionReadFailed?: boolean;
  onboardingIncomplete?: boolean;
}) {
  if (connectionReadFailed) return false;
  if (onboardingIncomplete) return true;
  if (!inboxConnection || inboxConnection.status !== "connected") return true;
  return !inboxConnection.last_sync_at;
}
