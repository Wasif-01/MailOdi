import { UserButton } from "@clerk/nextjs";
import Link from "next/link";
import { PendingLink } from "@/components/pending-link";
import { DashboardAutoRefresh } from "./auto-refresh";
import { LatestArrivals, type LatestArrivalItem } from "./latest-arrivals";
import { emptyCommitmentSummary, getCachedCommitmentSummary, getCommitmentDueState, normalizeCommitmentSummary } from "@/lib/commitments";
import { createDailyDigest } from "@/lib/digest";
import { countCachedResolvedGmailMessages, getCachedLatestGmailMessages, getCachedRecentGmailMessages, type GmailMessage } from "@/lib/gmail-messages";
import { getCachedInboxConnection } from "@/lib/inboxes";
import { getPlanDisplayLabel, getUserEntitlements } from "@/lib/billing";
import { getCurrentMailodiUser, getSyncAllowanceFromEntitlements } from "@/lib/users";
import { shouldShowDashboardOnboarding } from "@/lib/dashboard-onboarding";
import { getGmailMessageDate } from "@/lib/message-timestamps";
import { hasGmailSendScope } from "@/lib/gmail-send";
import { normalizeViewedAt } from "@/lib/message-viewed";
import { ComposeButton, ComposeWorkspace } from "./compose-workspace";
import { type EmailReaderMessage } from "./email-reader-workspace";
import { DashboardWorkspace, type DashboardInboxMessage } from "./dashboard-workspace";
import { resolveDashboardView } from "./dashboard-view";

type SearchParams = Promise<{
  gmail?: string;
  reason?: string;
  count?: string;
  new?: string;
  view?: string;
  state?: string;
  feedback?: string;
  feedbackId?: string;
}>;

type DashboardRead<T> = {
  value: T;
  failed: boolean;
  label: string;
};

async function readDashboardValue<T>(label: string, load: () => Promise<T>, fallback: T): Promise<DashboardRead<T>> {
  try {
    return { value: await load(), failed: false, label };
  } catch (error) {
    console.warn(`MailOdi dashboard cached read failed: ${label}`, error);
    return { value: fallback, failed: true, label };
  }
}
function getGmailNotice(gmail?: string, detail?: string, newCount?: string) {
  if (gmail === "missing-google-client-id") {
    return "Gmail setup route is ready. Add GOOGLE_CLIENT_ID before real OAuth starts.";
  }

  if (gmail === "connected") {
    return "Gmail connected successfully.";
  }

  if (gmail === "connected-synced") {
    return `Gmail connected and MailOdi scanned ${detail ?? "your latest"} emails automatically.`;
  }

  if (gmail === "connected-sync-error") {
    return `Gmail connected, but the first automatic sync failed${detail ? `: ${detail}` : "."}`;
  }

  if (gmail === "watch-started") {
    return "Background Gmail watch is active. New incoming mail can now trigger MailOdi through Pub/Sub.";
  }

  if (gmail === "watch-missing-topic") {
    return "Add GOOGLE_PUBSUB_TOPIC before starting background Gmail watch.";
  }

  if (gmail === "watch-not-connected") {
    return "Connect Gmail before starting background watch.";
  }

  if (gmail === "rescored") {
    return `MailOdi rescored ${detail ?? "recent"} saved emails with the latest priority rules.`;
  }

  if (gmail === "synced") {
    if (newCount === "0") {
      return "Gmail checked for new arrivals. No new messages found, and your daily limit was not used.";
    }

    return `Gmail checked new arrivals. Saved ${newCount ?? detail ?? "latest"} new messages since your last check.`;
  }

  if (gmail === "sync-not-connected") {
    return "Connect Gmail before running inbox sync.";
  }

  if (gmail === "needs-reconnect") {
    return detail ?? "Reconnect Gmail and approve read-only access so MailOdi can resume syncing.";
  }

  if (gmail === "limit-reached") {
    return "Daily sync limit reached for your current plan. New syncs open again tomorrow.";
  }

  if (gmail === "callback-ready") {
    return "Google returned an OAuth code. Next step is exchanging it for tokens securely.";
  }

  if (gmail === "error") {
    return `Google connection was cancelled or failed${detail ? `: ${detail}` : "."}`;
  }

  if (gmail === "missing-code") {
    return "Google callback opened without an OAuth code. Try connecting again.";
  }

  return null;
}


function getVisibleFeedback(message: GmailMessage, feedbackMessageId: number | null, feedback?: string) {
  if (feedbackMessageId === message.id) {
    return feedback ?? message.feedback_type;
  }

  return message.feedback_type;
}

function getMessageStateNotice(state?: string) {
  if (state === "reviewed") {
    return "Email marked reviewed. It stays visible until you resolve it.";
  }

  if (state === "resolved") {
    return "Email removed from the active dashboard.";
  }

  if (state === "active") {
    return "Email restored to active priorities.";
  }


  if (state === "feedback") {
    return "Feedback saved. MailOdi will use this signal in future scoring improvements.";
  }

  if (state === "invalid-feedback") {
    return "That feedback option was not recognized.";
  }
  if (state === "missing") {
    return "That email was not found for your account.";
  }

  return null;
}

function compactMessageText(message: GmailMessage) {
  return [
    message.subject,
    message.from_email,
    message.from_name,
    message.snippet,
    message.priority_reason,
    message.sender_trust_reason,
    message.suggested_action,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

function messageIncludesAny(text: string, terms: string[]) {
  return terms.some((term) => text.includes(term));
}

function shouldBlockReply(message: GmailMessage) {
  const text = compactMessageText(message);
  const email = message.from_email?.toLowerCase() ?? "";
  const noReplySender = /(^|[._-])(no-?reply|do-?not-?reply|donotreply|noreply|mailer-daemon|postmaster|bounce)(@|[._-])/.test(email) ||
    /(^|[._-])(notifications?|alerts?|updates?|auto|automated)(@|[._-])/.test(email);

  if (noReplySender || messageIncludesAny(text, ["do not reply", "please do not reply", "this mailbox is not monitored", "automated message"])) {
    return true;
  }

  if (messageIncludesAny(text, ["security alert", "new sign-in", "new login", "password changed", "passkey", "verification code", "one-time code", "otp", "login code", "2fa code"])) {
    return true;
  }

  if (message.sender_trust_label === "risky" || messageIncludesAny(text, ["casino", "roulette", "jackpot", "lottery", "you won", "claim prize", "betting", "gambling", "bet on", "stake.com", "seed phrase", "wallet recovery", "urgent transfer", "wire transfer"])) {
    return true;
  }

  if (messageIncludesAny(text, ["unsubscribe", "newsletter", "sponsored", "advertisement", "limited time", "discount", "coupon", "sale ends"]) && !messageIncludesAny(text, ["deal", "partnership", "client", "contract", "meeting", "proposal"])) {
    return true;
  }

  return false;
}

function getDashboardLastUpdated(messages: GmailMessage[]) {
  const timestamps = messages
    .flatMap((message) => [message.updated_at, message.received_at, message.created_at])
    .filter((value): value is string => Boolean(value))
    .map((value) => new Date(value).getTime())
    .filter((value) => Number.isFinite(value));

  if (timestamps.length === 0) {
    return undefined;
  }

  return new Date(Math.max(...timestamps)).toISOString();
}

function getMessageTimestamp(message: GmailMessage) {
  return getGmailMessageDate(message);
}

function getMessageCommitments(message: GmailMessage, commitmentSummary: ReturnType<typeof normalizeCommitmentSummary>) {
  return [
    ...commitmentSummary.myCommitments,
    ...commitmentSummary.waitingOnOthers,
    ...commitmentSummary.recentInactive,
  ].filter((commitment) => commitment.gmail_message_id === message.id);
}

function toEmailReaderMessage(message: GmailMessage, commitmentSummary: ReturnType<typeof normalizeCommitmentSummary>, redirectTo: string): EmailReaderMessage {
  const commitments = getMessageCommitments(message, commitmentSummary);

  return {
    id: message.id,
    gmailMessageId: message.gmail_message_id,
    gmailThreadId: message.gmail_thread_id,
    subject: message.subject,
    senderName: message.from_name,
    senderEmail: message.from_email,
    timestamp: getMessageTimestamp(message),
    snippet: message.snippet,
    labels: message.label_ids ?? [],
    priorityLabel: message.priority_label,
    priorityScore: message.priority_score,
    priorityReason: message.priority_reason,
    suggestedAction: message.suggested_action,
    trustScore: message.sender_trust_score,
    trustLabel: message.sender_trust_label,
    trustReason: message.sender_trust_reason,
    feedbackType: message.feedback_type,
    viewedAt: normalizeViewedAt(message.viewed_at),
    reviewed: Boolean(message.reviewed_at),
    resolved: Boolean(message.resolved_at),
    replyBlocked: shouldBlockReply(message),
    redirectTo,
    commitments: commitments.map((commitment) => ({
      id: commitment.id,
      title: commitment.title,
      owner: commitment.kind === "user_owes" ? "You" : commitment.counterparty,
      dueDate: commitment.due_date,
      kind: commitment.kind,
      status: commitment.status,
      sourceSubject: commitment.source_subject,
    })),
  };
}

function toLatestArrivalItem(message: GmailMessage): LatestArrivalItem {
  return {
    id: message.id,
    gmailMessageId: message.gmail_message_id,
    gmailThreadId: message.gmail_thread_id,
    priorityReason: message.priority_reason,
    gmailInternalDate: getMessageTimestamp(message),
    score: message.priority_score,
    sender: message.from_name ?? message.from_email ?? "Unknown sender",
    snippet: message.snippet ?? "",
    subject: message.subject ?? "No subject",
    suggestedAction: message.suggested_action,
    trustReason: message.sender_trust_reason,
  };
}
function getMessageAction(message: GmailMessage) {
  if (shouldBlockReply(message)) {
    return "No reply needed";
  }

  if (message.sender_trust_label === "risky") {
    return "Avoid";
  }

  if (message.sender_trust_label === "verify" && (message.priority_score ?? 0) >= 55) {
    return "Verify sender";
  }

  return message.suggested_action ?? "Review";
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const user = await getCurrentMailodiUser();
  const showResolved = params.view === "resolved";
  const dashboardView = resolveDashboardView(params.view);
  const messageVisibility = showResolved ? "resolved" : "active";
  const [inboxConnectionRead, syncedMessagesRead, latestMessagesRead, resolvedCountRead, commitmentSummaryRead, entitlementsRead] = user
    ? await Promise.all([
        readDashboardValue("Gmail connection", () => getCachedInboxConnection(user.id), null),
        readDashboardValue("Priority inbox", () => getCachedRecentGmailMessages(user.id, 10, messageVisibility), [] as GmailMessage[]),
        readDashboardValue("Latest arrivals", () => getCachedLatestGmailMessages(user.id, 30, messageVisibility), [] as GmailMessage[]),
        readDashboardValue("Removed email count", () => countCachedResolvedGmailMessages(user.id), 0),
        readDashboardValue("Commitments", () => getCachedCommitmentSummary(user.id), emptyCommitmentSummary),
        readDashboardValue("Entitlements", () => getUserEntitlements(user.id), null),
      ])
    : [
        { value: null, failed: false, label: "Gmail connection" },
        { value: [] as GmailMessage[], failed: false, label: "Priority inbox" },
        { value: [] as GmailMessage[], failed: false, label: "Latest arrivals" },
        { value: 0, failed: false, label: "Removed email count" },
        { value: emptyCommitmentSummary, failed: false, label: "Commitments" },
        { value: null, failed: false, label: "Entitlements" },
      ];
  const dashboardReadErrors = [inboxConnectionRead, syncedMessagesRead, latestMessagesRead, resolvedCountRead, commitmentSummaryRead, entitlementsRead]
    .filter((read) => read.failed)
    .map((read) => read.label);
  const inboxConnection = inboxConnectionRead.value;
  const syncedMessages = syncedMessagesRead.value;
  const latestMessages = latestMessagesRead.value;
  const resolvedCount = resolvedCountRead.value;
  const commitmentSummary = normalizeCommitmentSummary(commitmentSummaryRead.value);
  const dailyDigest = createDailyDigest(syncedMessages);
  const dashboardLastUpdated = getDashboardLastUpdated([...syncedMessages, ...latestMessages]);
  const entitlements = entitlementsRead.value;
  const syncAllowance = entitlements ? getSyncAllowanceFromEntitlements(entitlements) : null;
  const planLabel = getPlanDisplayLabel(entitlements);
  const gmailNotice = getGmailNotice(params.gmail, params.count ?? params.reason, params.new);
  const stateNotice = getMessageStateNotice(params.state);
  const feedbackMessageId = params.feedbackId ? Number.parseInt(params.feedbackId, 10) : null;
  const gmailStatus = inboxConnection?.status ?? "not_connected";
  const priorityActionCount = syncedMessages.filter(
    (message) => (message.priority_score ?? 0) >= 55,
  ).length;
  const headlinePriorityCount = priorityActionCount;
  const hasSyncedMessages = syncedMessages.length > 0;
  const hasInboxHistory = hasSyncedMessages || resolvedCount > 0;
  const showOnboarding = shouldShowDashboardOnboarding({
    inboxConnection,
    connectionReadFailed: inboxConnectionRead.failed,
  });
  const gmailNeedsReconnect = gmailStatus === "needs_reconnect";
  const gmailPrimaryAction = gmailStatus === "connected"
    ? { href: "/api/gmail/sync", label: "Check new Gmail" }
    : { href: "/api/gmail/connect", label: gmailNeedsReconnect ? "Reconnect Gmail" : "Connect Gmail" };
  const composeFromName = user ? [user.first_name, user.last_name].filter(Boolean).join(" ") : null;
  const composeFromEmail = inboxConnection?.provider_account_email ?? user?.email ?? null;
  const gmailCanSend = gmailStatus === "connected" && hasGmailSendScope(inboxConnection?.scopes);
  const viewMessages = dashboardView === "latest"
    ? latestMessages
    : dashboardView === "follow-ups"
      ? syncedMessages.filter((message) => message.priority_label === "follow_up")
      : dashboardView === "digest"
        ? syncedMessages.filter((message) => message.priority_label === "urgent" || message.priority_label === "follow_up")
        : syncedMessages;
  const inboxMessages: DashboardInboxMessage[] = viewMessages.map((message) => ({
    ...toEmailReaderMessage(message, commitmentSummary, showResolved ? "/dashboard?view=resolved#priorities" : "/dashboard#priorities"),
    feedbackType: getVisibleFeedback(message, feedbackMessageId, params.feedback),
    actionLabel: getMessageAction(message),
  }));

  return (
    <ComposeWorkspace fromName={composeFromName} fromEmail={composeFromEmail} canSend={gmailCanSend}>
      <DashboardAutoRefresh enabled={gmailStatus === "connected"} lastUpdated={dashboardLastUpdated} />
      <DashboardWorkspace
        key={dashboardView}
        messages={inboxMessages}
        actionCount={headlinePriorityCount}
        analyzedLabel={syncAllowance ? `${syncAllowance.dailySyncUsed}/${syncAllowance.dailySyncLimit}` : String(syncedMessages.length)}
        resolvedCount={resolvedCount}
        showResolved={showResolved}
        gmailStatus={gmailStatus}
        gmailAction={gmailPrimaryAction}
        view={dashboardView}
        viewLabel={dashboardView === "follow-ups" ? "Follow-ups" : dashboardView === "digest" ? "Daily Digest" : dashboardView === "latest" ? "Latest Arrivals" : "Inbox"}
        viewSummary={dashboardView === "digest" ? (
          <section className="mailInboxDigestSummary" aria-label="Daily Digest summary">
            <div className="mailInboxDigestHeading">
              <span>Daily Digest</span>
              <b>{dailyDigest.urgentCount} urgent</b>
            </div>
            <h2>{dailyDigest.headline}</h2>
            <p>{dailyDigest.brief}</p>
            <div className="mailInboxDigestAction"><span>Next best action</span><strong>{dailyDigest.nextAction}</strong></div>
          </section>
        ) : null}
        viewFooter={dashboardView === "digest" ? (
          <section className="mailInboxDigestFacts" aria-label="Daily Digest totals">
            <div><span>Commitments</span><strong>{commitmentSummary.openCount} open · {commitmentSummary.overdueCount} overdue</strong></div>
            <div><span>Follow-ups</span><strong>{dailyDigest.followUpCount} waiting</strong></div>
            <div><span>Low priority</span><strong>{dailyDigest.ignoredCount} messages</strong></div>
          </section>
        ) : null}
        topBarEnd={<><span className="mailWorkspacePlan">{planLabel}</span><UserButton /></>}
        sidebar={<>
          <ComposeButton className="dashboardComposeButton" />
          <nav className="mailWorkspaceNav" aria-label="Dashboard navigation">
            <PendingLink href="/dashboard" loadingLabel="Priorities" className={dashboardView === "priorities" || dashboardView === "resolved" ? "active" : ""}><span aria-hidden="true">✉</span>Priorities<b>{headlinePriorityCount}</b></PendingLink>
            <PendingLink href="/dashboard?view=follow-ups" loadingLabel="Follow-ups" className={dashboardView === "follow-ups" ? "active" : ""}><span aria-hidden="true">☵</span>Follow-ups<b>{dailyDigest.followUpCount}</b></PendingLink>
            <PendingLink href="/commitments" loadingLabel="Commitments"><span aria-hidden="true">□</span>Commitments<b>{commitmentSummary.openCount}</b></PendingLink>
            <PendingLink href="/dashboard?view=digest" loadingLabel="Daily Digest" className={dashboardView === "digest" ? "active" : ""}><span aria-hidden="true">▣</span>Daily Digest</PendingLink>
            <PendingLink href="/dashboard?view=latest" loadingLabel="Latest Arrivals" className={dashboardView === "latest" ? "active" : ""}><span aria-hidden="true">↧</span>Latest Arrivals</PendingLink>
            <hr />
            <PendingLink href="/profile" loadingLabel="Profile"><span aria-hidden="true">○</span>Profile</PendingLink>
            <PendingLink href="/settings" loadingLabel="Settings"><span aria-hidden="true">⚙</span>Settings</PendingLink>
          </nav>
        </>}
        notices={<>
          {gmailNotice || stateNotice ? <div className="dashboardNotice">{gmailNotice ?? stateNotice}</div> : null}
          {dashboardReadErrors.length > 0 ? <div className="dashboardNotice warning">Some dashboard data could not load: {dashboardReadErrors.join(", ")}.</div> : null}
        </>}
        emptyReader={showOnboarding ? (
          <section className="onboardingPanel mailWorkspaceOnboarding" aria-label="MailOdi onboarding checklist">
            <div className="onboardingIntro"><p className="dashboardEyebrow">Onboarding</p><h2>Get your first AI inbox brief in minutes.</h2><p>Connect Gmail with read-only access, then MailOdi will rank your newest messages.</p><div className="onboardingActions"><a className="connectButton" href={gmailPrimaryAction.href}>{gmailPrimaryAction.label}</a><a className="connectButton subtle" href="/settings">Open settings</a></div></div>
            <div className="onboardingChecklist"><div className={user ? "done" : ""}><span>1</span><strong>Sign in</strong></div><div className={gmailStatus === "connected" ? "done" : ""}><span>2</span><strong>Connect Gmail</strong></div><div className={hasSyncedMessages ? "done" : ""}><span>3</span><strong>Scan latest mail</strong></div></div>
          </section>
        ) : (
          <div className="mailWorkspaceEmptyReader"><strong>{showResolved ? "No removed emails" : hasInboxHistory ? "Active inbox is clear" : "No synced Gmail yet"}</strong><p>Select an email from the inbox when one is available.</p><a href={gmailPrimaryAction.href}>{gmailPrimaryAction.label}</a></div>
        )}
        rightRail={<>
          <section id="digest" className="mailRailSection mailRailDigest">
            <div className="mailRailHeading"><p className="dashboardEyebrow">Daily Digest</p><span className="urgent">{dailyDigest.urgentCount} urgent</span></div>
            <h2>{dailyDigest.headline}</h2>
            <p>{dailyDigest.brief}</p>
            <div className="digestActionBox">
              <span>Next best action</span>
              <strong>{dailyDigest.nextAction}</strong>
            </div>
            {dailyDigest.urgent.length > 0 || dailyDigest.followUps.length > 0 ? (
              <div className="digestItems">
                {[...dailyDigest.urgent, ...dailyDigest.followUps].slice(0, 3).map((item, index) => (
                  <div className="digestItem" key={`${item.subject}-${item.sender}-${item.score}-${index}`}>
                    <span>AI {item.score}</span>
                    <strong>{item.subject}</strong>
                    <small>{item.sender}</small>
                    <b>{item.action}</b>
                  </div>
                ))}
              </div>
            ) : null}
          </section>
          {commitmentSummary.openCount > 0 ? (
            <section className="mailRailSection mailRailCommitments">
              <div className="mailRailHeading"><p className="dashboardEyebrow">Commitments</p><span className={commitmentSummary.overdueCount > 0 ? "overdue" : ""}>{commitmentSummary.overdueCount > 0 ? `${commitmentSummary.overdueCount} overdue` : `${commitmentSummary.openCount} active`}</span></div>
              <div className="mailRailCommitmentList">
                {[...commitmentSummary.myCommitments, ...commitmentSummary.waitingOnOthers].slice(0, 2).map((commitment) => {
                  const overdue = getCommitmentDueState(commitment.due_date) === "overdue";
                  return (
                    <Link className={`mailRailCommitment ${overdue ? "overdue" : "active"}`} href="/commitments" key={commitment.id}>
                      <span>{commitment.kind === "user_owes" ? "You owe" : "Waiting on them"}{overdue ? " — overdue" : ""}</span>
                      <strong>{commitment.title}</strong>
                      <small>{commitment.counterparty || commitment.source_subject || "Open commitment"} · Click to resolve</small>
                    </Link>
                  );
                })}
              </div>
              <PendingLink className="mailRailCommitmentOpen" href="/commitments" loadingLabel="all commitments">Open all commitments</PendingLink>
            </section>
          ) : null}
          <LatestArrivals messages={latestMessages.map(toLatestArrivalItem)} />
          <section id="followups" className="mailRailSection mailRailFollowups">
            <div className="mailRailHeading"><p className="dashboardEyebrow">Follow-up Radar</p><span>{dailyDigest.followUpCount} due</span></div>
            <h2>{dailyDigest.followUpCount > 0 ? `${dailyDigest.followUpCount} follow-ups detected` : "No follow-ups due"}</h2>
            <p>{dailyDigest.followUpCount > 0 ? "Relationship threads may need a response or nudge." : "No relationship follow-up risk was found in the latest sync."}</p>
          </section>
        </>}
      />
    </ComposeWorkspace>
  );
}
