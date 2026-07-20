import { UserButton } from "@clerk/nextjs";
import Link from "next/link";
import { MailodiLogo } from "@/components/mailodi-logo";
import { DashboardAutoRefresh } from "./auto-refresh";
import { LatestArrivals, type LatestArrivalItem } from "./latest-arrivals";
import { ReplyDraft, ReplyDraftBlockReason } from "./reply-draft";
import { emptyCommitmentSummary, getCachedCommitmentSummary, normalizeCommitmentSummary } from "@/lib/commitments";
import { getCommitmentNextAction } from "@/app/commitments/commitment-presentation";
import { CommitmentTiming } from "@/app/commitments/commitment-timing";
import { createDailyDigest } from "@/lib/digest";
import { countCachedResolvedGmailMessages, getCachedLatestGmailMessages, getCachedRecentGmailMessages, type GmailMessage } from "@/lib/gmail-messages";
import { getCachedInboxConnection } from "@/lib/inboxes";
import { getPlanDisplayLabel, getUserEntitlements } from "@/lib/billing";
import { getCurrentMailodiUser, getSyncAllowanceFromEntitlements } from "@/lib/users";
import { shouldShowDashboardOnboarding } from "@/lib/dashboard-onboarding";
import { getGmailMessageDate } from "@/lib/message-timestamps";
import { MessageTimestamp } from "./message-timestamp";
import { OpenInGmail } from "./open-in-gmail";
import { ComposeButton, ComposeWorkspace, ReplyComposeButton } from "./compose-workspace";
import { EmailReaderButton, EmailReaderWorkspace, type EmailReaderMessage } from "./email-reader-workspace";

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


function getFeedbackLabel(feedback?: string) {
  if (feedback === "correct") {
    return "Correct";
  }

  if (feedback === "too_high") {
    return "Too high";
  }

  if (feedback === "too_low") {
    return "Too low";
  }

  if (feedback === "not_important") {
    return "Ignore";
  }

  if (feedback === "risky_sender") {
    return "Risky sender";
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

function getPriorityDotClass(message: GmailMessage) {
  if (message.priority_label === "urgent") {
    return "high";
  }

  if (message.priority_label === "follow_up") {
    return "medium";
  }

  if (message.priority_label === "low") {
    return "low";
  }

  return "ready";
}

function getPriorityBadge(message: GmailMessage) {
  if (typeof message.priority_score !== "number") {
    return "AI pending";
  }

  return `AI ${message.priority_score}`;
}


function getReplyDraftMessage(message: GmailMessage) {
  return {
    gmailMessageId: message.gmail_message_id,
    gmailThreadId: message.gmail_thread_id,
    subject: message.subject,
    fromEmail: message.from_email,
    fromName: message.from_name,
    snippet: message.snippet,
    priorityScore: message.priority_score,
    priorityReason: message.priority_reason,
    senderTrustLabel: message.sender_trust_label,
    senderTrustReason: message.sender_trust_reason,
    suggestedAction: message.suggested_action,
  };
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

function getPriorityUrgency(message: GmailMessage) {
  if (message.priority_label === "urgent") return "High";
  if (message.priority_label === "follow_up" || message.priority_label === "watch") return "Medium";
  if (message.priority_label === "low") return "Low";
  return null;
}

function getPriorityStatusChips(message: GmailMessage, commitments: ReturnType<typeof getMessageCommitments>) {
  const chips: string[] = [];
  const suggestedAction = message.suggested_action?.toLowerCase() ?? "";
  const labels = new Set((message.label_ids ?? []).map((label) => label.toUpperCase()));

  if (!shouldBlockReply(message) && (suggestedAction.includes("reply") || suggestedAction.includes("respond"))) chips.push("Requires Reply");
  if (commitments.some((commitment) => commitment.kind === "user_owes" && commitment.status === "open")) chips.push("Waiting On You");
  if (commitments.some((commitment) => commitment.kind === "waiting_on_other" && commitment.status === "waiting")) chips.push("Waiting On Them");
  if (labels.has("CATEGORY_PERSONAL")) chips.push("Personal");

  return chips;
}

function getPriorityDeadline(commitments: ReturnType<typeof getMessageCommitments>) {
  return commitments
    .map((commitment) => commitment.due_date)
    .filter((dueDate): dueDate is string => Boolean(dueDate))
    .sort()[0] ?? null;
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
  const watchActive = inboxConnection?.gmail_watch_expires_at ? new Date(inboxConnection.gmail_watch_expires_at).getTime() > new Date().getTime() : false;
  const gmailNeedsReconnect = gmailStatus === "needs_reconnect";
  const watchText = watchActive
    ? "Background watch is active. Pub/Sub can notify MailOdi when new Gmail arrives."
    : "Start background watch after Pub/Sub is configured, then Gmail can notify MailOdi on new arrivals.";
  const gmailSetupNote = inboxConnection
    ? gmailStatus === "connected"
      ? `Gmail connected for ${inboxConnection.provider_account_email ?? "your account"}. Analyzed usage: ${syncAllowance?.dailySyncUsed ?? 0}/${syncAllowance?.dailySyncLimit ?? 20} today. ${watchText}`
      : gmailNeedsReconnect
        ? `Gmail needs reconnect for ${inboxConnection.provider_account_email ?? "your account"}. Google expired or revoked the token, so MailOdi paused automatic sync.`
        : `Connection row #${inboxConnection.id} is ready in Neon. Real Google OAuth is next.`
    : "Connect Gmail once. MailOdi will scan the latest inbox automatically after permission is approved.";
  const gmailPrimaryAction = gmailStatus === "connected"
    ? { href: "/api/gmail/sync", label: "Check new Gmail" }
    : { href: "/api/gmail/connect", label: gmailNeedsReconnect ? "Reconnect Gmail" : "Connect Gmail" };

  return (
    <ComposeWorkspace>
      <EmailReaderWorkspace>
      <main className="dashboardPage referenceDashboard">
        <DashboardAutoRefresh enabled={gmailStatus === "connected"} lastUpdated={dashboardLastUpdated} />
        <aside className="dashboardSidebar">
        <Link href="/" className="dashboardLogo" aria-label="MailOdi home">
          <MailodiLogo priority />
        </Link>
        <ComposeButton className="dashboardComposeButton" />
        <nav className="dashboardNav" aria-label="Dashboard navigation">
          <a href="#priorities" className="active">Priorities</a>
          <a href="#followups">Follow-ups</a>
          <Link href="/commitments">Commitments</Link>
          <a href="#digest">Daily Digest</a>
          <Link href="/profile">Profile</Link>
          <Link href="/settings">Settings</Link>
        </nav>
        <details className="dashboardMobileMenu">
          <summary aria-label="Open dashboard menu">
            <span className="menuIcon" aria-hidden="true">
              <span></span>
              <span></span>
              <span></span>
            </span>
            <span className="srOnly">Open menu</span>
          </summary>
          <nav aria-label="Mobile dashboard navigation">
            <ComposeButton className="dashboardMobileComposeButton" />
            <a href="#priorities">Priorities</a>
            <a href="#followups">Follow-ups</a>
            <Link href="/commitments">Commitments</Link>
            <a href="#digest">Daily Digest</a>
            <Link href="/profile">Profile</Link>
            <Link href="/settings">Settings</Link>
          </nav>
        </details>
      </aside>

      <section className="dashboardMain">
        <header className="dashboardHeader">
          <div>
            <p className="dashboardEyebrow">MailOdi Command Center</p>
            <span className="userSyncPill">{planLabel} plan - {entitlements?.source === "admin_override" ? "Admin override" : `User #${user?.id}`}</span>
            <a className="mobileGmailAction" href={gmailPrimaryAction.href}>{gmailPrimaryAction.label}</a>
            <div className="planSnapshot">
              <strong>{planLabel} plan</strong>
              <span>{syncAllowance ? `${syncAllowance.dailySyncLimit} emails/day - deterministic v0 included` : "20 emails/day - deterministic v0 included"}</span>
            </div>
          </div>
          <UserButton />
        </header>

        {gmailNotice || stateNotice ? <div className="dashboardNotice">{gmailNotice ?? stateNotice}</div> : null}
        {dashboardReadErrors.length > 0 ? (
          <div className="dashboardNotice warning">
            Some dashboard cards could not load cached data yet: {dashboardReadErrors.join(", ")}. Other cards are still available.
          </div>
        ) : null}

        {showOnboarding ? (
          <section className="onboardingPanel" aria-label="MailOdi onboarding checklist">
            <div className="onboardingIntro">
              <p className="dashboardEyebrow">Onboarding v0</p>
              <h2>Get your first AI inbox brief in minutes.</h2>
              <p>MailOdi connects with read-only Gmail access, scans only what it needs, then turns new arrivals into priorities, sender-risk signals, and editable reply drafts.</p>
              <div className="onboardingActions">
                <a className="connectButton" href={gmailPrimaryAction.href}>{gmailPrimaryAction.label}</a>
                <a className="connectButton subtle" href="/settings">Open settings</a>
              </div>
            </div>
            <div className="onboardingChecklist">
              <div className={user ? "done" : ""}><span>1</span><strong>Sign in</strong><small>{user ? "Account synced to Neon." : "Create your MailOdi account."}</small></div>
              <div className={gmailStatus === "connected" ? "done" : ""}><span>2</span><strong>Connect Gmail</strong><small>Approve read-only Gmail access with the same email.</small></div>
              <div className={hasSyncedMessages ? "done" : ""}><span>3</span><strong>Scan latest mail</strong><small>MailOdi ranks urgent, risky, useful, and noisy emails.</small></div>
              <div className={watchActive ? "done" : ""}><span>4</span><strong>Keep watch active</strong><small>New arrivals can refresh the dashboard automatically.</small></div>
            </div>
            <div className="onboardingNext">
              <strong>What happens next</strong>
              <ul>
                <li>Urgent emails move to AI Priority Inbox.</li>
                <li>Risky senders get verification warnings.</li>
                <li>Safe messages can get editable reply drafts.</li>
              </ul>
            </div>
          </section>
        ) : null}

        <section className="safetyStrip" aria-label="MailOdi safety rules">
          <div><strong>Read-only Gmail</strong><span>MailOdi scans messages but cannot send, delete, or change your inbox.</span></div>
          <div><strong>Approve every draft</strong><span>Reply drafts open in compose. You review and send manually.</span></div>
          <div><strong>Verify risky senders</strong><span>Free-email deals, distress messages, and money requests get extra caution.</span></div>
        </section>

        <div className="dashboardGrid">
          <section className="dashboardPanel usagePanel">
            <div className="panelHeader compact">
              <div>
                <p className="dashboardEyebrow">Usage</p>
                <h2>Today</h2>
              </div>
              <span className={`gmailStatus ${gmailStatus}`}>{gmailStatus.replace("_", " ")}</span>
            </div>
            <div className="dashboardMetrics">
              <div><span>Priority actions</span><strong>{headlinePriorityCount}</strong></div>
              <div><span>Analyzed today</span><strong>{syncAllowance ? `${syncAllowance.dailySyncUsed}/${syncAllowance.dailySyncLimit}` : syncedMessages.length}</strong></div>
              <div><span>Ignored noise</span><strong>{dailyDigest.ignoredCount}</strong></div>
              <div><span>Time saved</span><strong>{hasSyncedMessages ? "2.5h" : "0h"}</strong></div>
            </div>
            <div className="usageActions">
              {gmailStatus === "connected" ? (
                <>
                  <a className="connectButton" href="/api/gmail/sync">Check new Gmail</a>
                  <a className="connectButton secondary" href="/api/gmail/watch">
                    {watchActive ? "Renew background watch" : "Start background watch"}
                  </a>
                </>
              ) : (
                <a className="connectButton" href="/api/gmail/connect">Connect Gmail</a>
              )}
            </div>
            <p className="setupNote">{gmailSetupNote}</p>
          </section>

          <section id="priorities" className={`dashboardPanel priorityPanel ${hasSyncedMessages ? "" : "isEmpty"}`}>
            <div className="panelHeader">
              <div>
                <p className="dashboardEyebrow">Today</p>
                <h2>AI priority inbox</h2>
              </div>
              <div className="panelHeaderActions">
                <a className="resolvedToggle" href={showResolved ? "/dashboard#priorities" : "/dashboard?view=resolved#priorities"}>
                  {showResolved ? "Hide removed" : `Show removed (${resolvedCount})`}
                </a>
                <span className="liveStatus">{showResolved ? "Removed" : hasSyncedMessages ? "Live Gmail" : gmailStatus === "connected" ? "Ready" : "Connect Gmail"}</span>
              </div>
            </div>

            {hasSyncedMessages ? (
              <div className="priorityList">
                {syncedMessages.map((message) => {
                  const messageCommitments = getMessageCommitments(message, commitmentSummary);
                  const statusChips = getPriorityStatusChips(message, messageCommitments);
                  const urgency = getPriorityUrgency(message);
                  const deadline = getPriorityDeadline(messageCommitments);

                  return (
                    <article id={`message-${message.id}`} className={`priorityCard ${message.reviewed_at ? "isReviewed" : ""} ${message.resolved_at ? "isResolved" : ""} ${getVisibleFeedback(message, feedbackMessageId, params.feedback) ? "hasFeedback" : ""}`} key={message.id}>
                    <div className="priorityCardContent">
                      <span className={`urgencyDot ${getPriorityDotClass(message)}`}></span>
                      <span className="priorityScorePill">{getPriorityBadge(message)}</span>
                      <div className="prioritySenderLine">
                        <strong>{message.from_name ?? message.from_email ?? "Unknown sender"}</strong>
                        <small className="messageTimestamp"><MessageTimestamp value={getMessageTimestamp(message)} /></small>
                      </div>
                      <h3>{message.subject ?? "No subject"}</h3>
                      <p className="priorityPreview">{message.snippet ?? "No snippet available."}</p>
                      <div className="priorityReasonBlock">
                        <span>Why it matters</span>
                        <p>{message.priority_reason ?? "No additional AI insight available."}</p>
                      </div>
                      <div className="priorityCardSignals" aria-label="Priority details">
                        {statusChips.map((chip) => <span className="priorityStatusChip" key={chip}>{chip}</span>)}
                        {urgency ? <span className={`prioritySignal urgency-${urgency.toLowerCase()}`}><small>Urgency</small><strong>{urgency}</strong></span> : null}
                        {deadline ? (
                          <span className="prioritySignal"><small>Deadline</small><strong><time dateTime={deadline}>{deadline}</time></strong></span>
                        ) : (
                          <span className="prioritySignal isMuted"><small>Deadline</small><strong>Not available</strong></span>
                        )}
                      </div>
                      <div className="priorityNextAction">
                        <span>Next action</span>
                        <strong>{getMessageAction(message)}</strong>
                      </div>
                      {message.sender_trust_reason ? (
                        <small className="senderTrustLine">Trust: {message.sender_trust_reason}.</small>
                      ) : null}
                      <ReplyDraftBlockReason message={getReplyDraftMessage(message)} />
                      {getVisibleFeedback(message, feedbackMessageId, params.feedback) ? (
                        <small className="messageStatePill feedback">Thanks, saved: {getFeedbackLabel(getVisibleFeedback(message, feedbackMessageId, params.feedback) ?? undefined)}</small>
                      ) : null}
                      {message.resolved_at ? (
                        <small className="messageStatePill resolved">Removed</small>
                      ) : message.reviewed_at ? (
                        <small className="messageStatePill reviewed">Reviewed</small>
                      ) : null}
                    </div>
                    <div className="priorityActions">
                      <EmailReaderButton message={toEmailReaderMessage(message, commitmentSummary, showResolved ? "/dashboard?view=resolved#priorities" : "/dashboard#priorities")} />
                      {shouldBlockReply(message) ? null : <ReplyComposeButton recipient={message.from_email} subject={message.subject} />}
                      <OpenInGmail gmailMessageId={message.gmail_message_id} gmailThreadId={message.gmail_thread_id} />
                      <form className="messageStateActions" action={`/api/gmail/messages/${message.id}/state`} method="post">
                        <input type="hidden" name="redirectTo" value={showResolved ? "/dashboard?view=resolved#priorities" : "/dashboard#priorities"} />
                        {message.resolved_at ? (
                          <button type="submit" name="action" value="active">Restore</button>
                        ) : (
                          <>
                            <button type="submit" name="action" value="reviewed">{message.reviewed_at ? "Reviewed" : "Mark reviewed"}</button>
                            <button type="submit" name="action" value="resolved">Remove</button>
                          </>
                        )}
                      </form>
                      <form className={`messageFeedbackActions ${getVisibleFeedback(message, feedbackMessageId, params.feedback) ? "isSaved" : ""}`} action={`/api/gmail/messages/${message.id}/feedback`} method="post" aria-label="Improve MailOdi priority">
                        <input type="hidden" name="redirectTo" value={showResolved ? "/dashboard?view=resolved#priorities" : "/dashboard#priorities"} />
                        <span>{getVisibleFeedback(message, feedbackMessageId, params.feedback) ? `Thanks, saved: ${getFeedbackLabel(getVisibleFeedback(message, feedbackMessageId, params.feedback) ?? undefined)}` : "Correct priority?"}</span>
                        <button className={getVisibleFeedback(message, feedbackMessageId, params.feedback) === "correct" ? "saved" : ""} type="submit" name="feedback" value="correct">Correct</button>
                        <button className={getVisibleFeedback(message, feedbackMessageId, params.feedback) === "too_high" ? "saved" : ""} type="submit" name="feedback" value="too_high">Too high</button>
                        <button className={getVisibleFeedback(message, feedbackMessageId, params.feedback) === "too_low" ? "saved" : ""} type="submit" name="feedback" value="too_low">Too low</button>
                        <button className={getVisibleFeedback(message, feedbackMessageId, params.feedback) === "not_important" ? "saved" : ""} type="submit" name="feedback" value="not_important">Ignore</button>
                        <button className={getVisibleFeedback(message, feedbackMessageId, params.feedback) === "risky_sender" ? "saved" : ""} type="submit" name="feedback" value="risky_sender">Risky sender</button>
                      </form>
                      {shouldBlockReply(message) ? null : <ReplyDraft message={getReplyDraftMessage(message)} />}
                    </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="dashboardEmptyState">
                <span>01</span>
                <strong>{showResolved ? "No removed emails yet" : hasInboxHistory ? "Active inbox is clear" : "No synced Gmail yet"}</strong>
                <p>{showResolved ? "Remove an email and it will appear here." : hasInboxHistory ? "Everything active has been handled. Use Show removed when you need to bring something back." : "Approve Gmail access once. MailOdi immediately scans your latest inbox, ranks what matters, and keeps watching for important new arrivals."}</p>
                {gmailStatus === "connected" ? (
                  <a href="/api/gmail/sync">Scan latest Gmail</a>
                ) : (
                  <a href="/api/gmail/connect">Connect Gmail</a>
                )}
              </div>
            )}
          </section>

          <aside className="dashboardRightRail">
          <section id="digest" className="dashboardPanel digestPanel">
            <p className="dashboardEyebrow">Daily Digest</p>
            <h2>{dailyDigest.headline}</h2>
            <p>{dailyDigest.brief}</p>

            <div className="digestSummaryGrid">
              <div>
                <span>Urgent</span>
                <strong>{dailyDigest.urgentCount}</strong>
              </div>
              <div>
                <span>Follow-ups</span>
                <strong>{dailyDigest.followUpCount}</strong>
              </div>
              <div>
                <span>Ignored</span>
                <strong>{dailyDigest.ignoredCount}</strong>
              </div>
            </div>

            <div className="digestActionBox">
              <span>Next best action</span>
              <strong>{dailyDigest.nextAction}</strong>
            </div>

            {dailyDigest.urgent.length > 0 || dailyDigest.followUps.length > 0 ? (
              <div className="digestItems">
                {[...dailyDigest.urgent, ...dailyDigest.followUps].slice(0, 4).map((item, index) => (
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

            <LatestArrivals messages={latestMessages.map(toLatestArrivalItem)} />

          <section id="followups" className="dashboardPanel followupPanel">
            <p className="dashboardEyebrow">Follow-up Radar</p>
            <h2>{dailyDigest.followUpCount > 0 ? `${dailyDigest.followUpCount} follow-ups detected` : "No follow-ups due"}</h2>
            <p>{dailyDigest.followUpCount > 0 ? "MailOdi found relationship threads that may need a response or a nudge." : "No relationship follow-up risk was found in the latest sync."}</p>
            <div className="digestSummaryGrid">
              <div><span>Follow-ups</span><strong>{dailyDigest.followUpCount}</strong></div>
              <div><span>Urgent</span><strong>{dailyDigest.urgentCount}</strong></div>
              <div><span>Ignored</span><strong>{dailyDigest.ignoredCount}</strong></div>
            </div>
            <div className="digestActionBox">
              <span>Next best action</span>
              <strong>{dailyDigest.nextAction}</strong>
            </div>
          </section>

          <section className="dashboardPanel commitmentPanel">
            <div className="commitmentWidget">
              <div className="commitmentWidgetHeader">
                <div>
                  <p className="dashboardEyebrow">Commitments</p>
                  <strong>{commitmentSummary.openCount > 0 ? `${commitmentSummary.openCount} active` : "No open items"}</strong>
                </div>
                <span>{commitmentSummary.overdueCount > 0 ? `${commitmentSummary.overdueCount} overdue` : `${commitmentSummary.dueSoonCount} due soon`}</span>
              </div>
              {commitmentSummary.openCount > 0 ? (
                <>
                  <div className="commitmentMiniList">
                    {[...commitmentSummary.myCommitments, ...commitmentSummary.waitingOnOthers].slice(0, 4).map((commitment) => (
                      <Link className="commitmentMiniItem" href="/commitments" key={commitment.id}>
                        <CommitmentTiming dueDate={commitment.due_date} kind={commitment.kind} status={commitment.status} />
                        <strong>{commitment.title}</strong>
                        {commitment.counterparty || commitment.source_subject ? (
                          <small>{[commitment.counterparty, commitment.source_subject].filter(Boolean).join(" · ")}</small>
                        ) : null}
                        <small className="commitmentMiniAction">{getCommitmentNextAction(commitment.kind, commitment.status)}</small>
                      </Link>
                    ))}
                  </div>
                  <Link className="connectButton subtle" href="/commitments">Open commitments</Link>
                </>
              ) : (
                <div className="commitmentEmptyPanel" aria-label="No commitments yet">
                  <span aria-hidden="true">PIN</span>
                  <p>MailOdi has not found any commitments in your synced emails yet.</p>
                </div>
              )}
            </div>
          </section>

          <section className="dashboardPanel relationshipPanel">
            <p className="dashboardEyebrow">Relationships at Risk</p>
            <h2>{hasSyncedMessages ? "People to check" : "How MailOdi works"}</h2>
            {hasSyncedMessages ? (
              <div className="followupRows">
                {dailyDigest.followUps.length > 0 ? dailyDigest.followUps.map((item, index) => (
                  <div className="followupRow" key={`${item.subject}-${item.sender}`}>
                    <span className="followupIndex">{String(index + 1).padStart(2, "0")}</span>
                    <div>
                      <strong>{item.subject}</strong>
                      <small>{item.sender}</small>
                    </div>
                    <b>{item.action}</b>
                  </div>
                )) : (
                  <div className="followupRow emptyFollowupRow">
                    <span className="followupIndex">OK</span>
                    <div>
                      <strong>No relationships at risk</strong>
                      <small>MailOdi did not find relationship risk in the latest sync.</small>
                    </div>
                    <b>Clear</b>
                  </div>
                )}
              </div>
            ) : (
              <div className="howItWorksGrid">
                <div><span>1</span><strong>Connect Gmail</strong><p>Approve read-only access with the same Gmail used to sign in.</p></div>
                <div><span>2</span><strong>Automatic scan</strong><p>MailOdi ranks urgent, risky, useful, and noisy emails immediately.</p></div>
                <div><span>3</span><strong>Watch mode</strong><p>New important arrivals appear automatically in the dashboard.</p></div>
              </div>
            )}
          </section>

          </aside>
        </div>
      </section>
      </main>
      </EmailReaderWorkspace>
    </ComposeWorkspace>
  );
}




