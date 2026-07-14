import { createDailyDigest } from "@/lib/digest";
import { emptyCommitmentSummary, getCachedCommitmentSummary, normalizeCommitmentSummary } from "@/lib/commitments";
import { countCachedResolvedGmailMessages, getCachedLatestGmailMessages, getCachedRecentGmailMessages, type GmailMessage } from "@/lib/gmail-messages";
import { getCachedInboxConnection } from "@/lib/inboxes";
import { enforceRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { getUserEntitlements } from "@/lib/billing";
import { getCurrentMailodiUser, getSyncAllowanceFromEntitlements } from "@/lib/users";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type DashboardRead<T> = {
  value: T;
  failed: boolean;
  label: string;
};

async function readDashboardValue<T>(label: string, load: () => Promise<T>, fallback: T): Promise<DashboardRead<T>> {
  try {
    return { value: await load(), failed: false, label };
  } catch (error) {
    console.warn(`MailOdi dashboard update read failed: ${label}`, error);
    return { value: fallback, failed: true, label };
  }
}

function getLastUpdated(messages: Array<{ updated_at?: string | null; received_at?: string | null; created_at?: string | null }>) {
  const timestamps = messages
    .flatMap((message) => [message.updated_at, message.received_at, message.created_at])
    .filter((value): value is string => Boolean(value))
    .map((value) => new Date(value).getTime())
    .filter((value) => Number.isFinite(value));

  if (timestamps.length === 0) {
    return new Date().toISOString();
  }

  return new Date(Math.max(...timestamps)).toISOString();
}

export async function GET(request: Request) {
  const user = await getCurrentMailodiUser();

  if (!user) {
    return Response.json({ ok: false, reason: "not-authenticated" }, { status: 401 });
  }

  const rateLimit = await enforceRateLimit({
    request,
    scope: "dashboard-updates",
    userId: user.id,
    limit: 180,
    windowSeconds: 60 * 60,
  });

  if (!rateLimit.allowed) {
    return rateLimitResponse(rateLimit, "Dashboard updates are being requested too often. Please wait before polling again.");
  }

  const [connectionRead, priorityRead, latestRead, resolvedRead, commitmentRead] = await Promise.all([
    readDashboardValue("Gmail connection", () => getCachedInboxConnection(user.id), null),
    readDashboardValue("Priority inbox", () => getCachedRecentGmailMessages(user.id, 10, "active"), [] as GmailMessage[]),
    readDashboardValue("Latest arrivals", () => getCachedLatestGmailMessages(user.id, 5, "active"), [] as GmailMessage[]),
    readDashboardValue("Removed email count", () => countCachedResolvedGmailMessages(user.id), 0),
    readDashboardValue("Commitments", () => getCachedCommitmentSummary(user.id), emptyCommitmentSummary),
  ]);

  const priorityInbox = priorityRead.value;
  const latestArrivals = latestRead.value;
  const digest = createDailyDigest(priorityInbox);
  const entitlements = await getUserEntitlements(user.id);
  const syncAllowance = getSyncAllowanceFromEntitlements(entitlements);
  const connection = connectionRead.value;
  const failedCards = [connectionRead, priorityRead, latestRead, resolvedRead, commitmentRead]
    .filter((read) => read.failed)
    .map((read) => read.label);
  const lastUpdated = getLastUpdated([...priorityInbox, ...latestArrivals]);

  return Response.json({
    ok: true,
    lastUpdated,
    failedCards,
    usage: {
      plan: syncAllowance.plan,
      planLabel: entitlements.planName,
      entitlementSource: entitlements.source,
      upgradeCta: entitlements.upgradeCta,
      dailySyncLimit: syncAllowance.dailySyncLimit,
      dailySyncUsed: syncAllowance.dailySyncUsed,
      priorityActions: priorityInbox.filter((message) => (message.priority_score ?? 0) >= 55).length,
      ignoredNoise: digest.ignoredCount,
      resolvedCount: resolvedRead.value,
      gmailStatus: connection?.status ?? "not_connected",
      gmailAccount: connection?.provider_account_email ?? null,
      watchActive: connection?.gmail_watch_expires_at
        ? new Date(connection.gmail_watch_expires_at).getTime() > Date.now()
        : false,
    },
    priorityInbox,
    latestArrivals,
    commitments: normalizeCommitmentSummary(commitmentRead.value),
    digest,
  });
}
