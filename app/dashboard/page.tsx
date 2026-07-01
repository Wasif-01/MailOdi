import { UserButton } from "@clerk/nextjs";
import Link from "next/link";
import { DashboardAutoRefresh } from "./auto-refresh";
import { ReplyDraft, ReplyDraftBlockReason } from "./reply-draft";
import { getCachedCommitmentSummary, type CommitmentSummary } from "@/lib/commitments";
import { createDailyDigest } from "@/lib/digest";
import { countCachedResolvedGmailMessages, getCachedLatestGmailMessages, getCachedRecentGmailMessages, type GmailMessage } from "@/lib/gmail-messages";
import { getCachedInboxConnection } from "@/lib/inboxes";
import { getCurrentMailodiUser, getPlanLabel, getSyncAllowance } from "@/lib/users";

const emptyCommitmentSummary: CommitmentSummary = {
  myCommitments: [],
  waitingOnOthers: [],
  openCount: 0,
  dueSoonCount: 0,
};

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
    console.warn(`Mailodi dashboard cached read failed: ${label}`, error);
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
    return `Gmail connected and Mailodi scanned ${detail ?? "your latest"} emails automatically.`;
  }

  if (gmail === "connected-sync-error") {
    return `Gmail connected, but the first automatic sync failed${detail ? `: ${detail}` : "."}`;
  }

  if (gmail === "watch-started") {
    return "Background Gmail watch is active. New incoming mail can now trigger Mailodi through Pub/Sub.";
  }

  if (gmail === "watch-missing-topic") {
    return "Add GOOGLE_PUBSUB_TOPIC before starting background Gmail watch.";
  }

  if (gmail === "watch-not-connected") {
    return "Connect Gmail before starting background watch.";
  }

  if (gmail === "rescored") {
    return `Mailodi rescored ${detail ?? "recent"} saved emails with the latest priority rules.`;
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
    return "Feedback saved. Mailodi will use this signal in future scoring improvements.";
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

function getSenderTrustClass(message: GmailMessage) {
  if (message.sender_trust_label === "trusted") {
    return "trusted";
  }

  if (message.sender_trust_label === "risky") {
    return "risky";
  }

  if ((message.priority_score ?? 0) < 55) {
    return "unknown";
  }

  return "verify";
}

function getSenderTrustBadge(message: GmailMessage) {
  if (message.sender_trust_label === "trusted") {
    return "Trusted";
  }

  if (message.sender_trust_label === "risky") {
    return "Risky";
  }

  if ((message.priority_score ?? 0) < 55) {
    return "Unknown sender";
  }

  return "Verify sender";
}

function getReplyDraftMessage(message: GmailMessage) {
  return {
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
  const [inboxConnectionRead, syncedMessagesRead, latestMessagesRead, resolvedCountRead, commitmentSummaryRead] = user
    ? await Promise.all([
        readDashboardValue("Gmail connection", () => getCachedInboxConnection(user.id), null),
        readDashboardValue("Priority inbox", () => getCachedRecentGmailMessages(user.id, 10, messageVisibility), [] as GmailMessage[]),
        readDashboardValue("Latest arrivals", () => getCachedLatestGmailMessages(user.id, 5, messageVisibility), [] as GmailMessage[]),
        readDashboardValue("Removed email count", () => countCachedResolvedGmailMessages(user.id), 0),
        readDashboardValue("Commitments", () => getCachedCommitmentSummary(user.id), emptyCommitmentSummary),
      ])
    : [
        { value: null, failed: false, label: "Gmail connection" },
        { value: [] as GmailMessage[], failed: false, label: "Priority inbox" },
        { value: [] as GmailMessage[], failed: false, label: "Latest arrivals" },
        { value: 0, failed: false, label: "Removed email count" },
        { value: emptyCommitmentSummary, failed: false, label: "Commitments" },
      ];
  const dashboardReadErrors = [inboxConnectionRead, syncedMessagesRead, latestMessagesRead, resolvedCountRead, commitmentSummaryRead]
    .filter((read) => read.failed)
    .map((read) => read.label);
  const inboxConnection = inboxConnectionRead.value;
  const syncedMessages = syncedMessagesRead.value;
  const latestMessages = latestMessagesRead.value;
  const resolvedCount = resolvedCountRead.value;
  const commitmentSummary = commitmentSummaryRead.value;
  const dailyDigest = createDailyDigest(syncedMessages);
  const dashboardLastUpdated = getDashboardLastUpdated([...syncedMessages, ...latestMessages]);
  const syncAllowance = user ? getSyncAllowance(user) : null;
  const planLabel = syncAllowance ? getPlanLabel(syncAllowance.plan) : "Free";
  const firstName = user?.first_name ?? "Founder";
  const gmailNotice = getGmailNotice(params.gmail, params.count ?? params.reason, params.new);
  const stateNotice = getMessageStateNotice(params.state);
  const feedbackMessageId = params.feedbackId ? Number.parseInt(params.feedbackId, 10) : null;
  const feedbackLabel = getFeedbackLabel(params.feedback);
  const gmailStatus = inboxConnection?.status ?? "not_connected";
  const priorityActionCount = syncedMessages.filter(
    (message) => (message.priority_score ?? 0) >= 55,
  ).length;
  const headlinePriorityCount = priorityActionCount;
  const hasSyncedMessages = syncedMessages.length > 0;
  const hasInboxHistory = hasSyncedMessages || resolvedCount > 0;
  const watchActive = inboxConnection?.gmail_watch_expires_at
    ? new Date(inboxConnection.gmail_watch_expires_at).getTime() > Date.now()
    : false;
  const setupSteps = [
    ["Account", user ? "Synced" : "Ready"],
    ["Gmail connection", gmailStatus === "connected" ? "Connected" : inboxConnection ? "Started" : "Next"],
    ["Inbox sync", hasSyncedMessages ? `${syncedMessages.length} saved` : gmailStatus === "connected" ? "Ready" : "Waiting"],
    ["Background watch", watchActive ? "Active" : gmailStatus === "connected" ? "Ready" : "Queued"],
    ["Daily digest", hasSyncedMessages ? "Ready" : "Waiting"],
    ["Plan", planLabel],
  ];
  const watchText = watchActive
    ? "Background watch is active. Pub/Sub can notify Mailodi when new Gmail arrives."
    : "Start background watch after Pub/Sub is configured, then Gmail can notify Mailodi on new arrivals.";
  const gmailSetupNote = inboxConnection
    ? gmailStatus === "connected"
      ? `Gmail connected for ${inboxConnection.provider_account_email ?? "your account"}. New-arrival usage: ${syncAllowance?.dailySyncUsed ?? 0}/${syncAllowance?.dailySyncLimit ?? 20} today. ${watchText}`
      : `Connection row #${inboxConnection.id} is ready in Neon. Real Google OAuth is next.`
    : "Connect Gmail once. Mailodi will scan the latest inbox automatically after permission is approved.";
  const headlineCopy = hasSyncedMessages
    ? `Your AI email chief of staff has ${headlinePriorityCount} priority actions ready.`
    : hasInboxHistory
      ? "Your active inbox is clear. Removed items are tucked away."
      : gmailStatus === "connected"
        ? "Gmail is connected. Mailodi will show important arrivals as they appear."
        : "Connect Gmail once. Mailodi will scan, rank, and summarize your inbox automatically.";
  const gmailPrimaryAction = gmailStatus === "connected"
    ? { href: "/api/gmail/sync", label: "Check new Gmail" }
    : { href: "/api/gmail/connect", label: "Connect Gmail" };

  return (
    <main className="dashboardPage referenceDashboard">
      <DashboardAutoRefresh enabled={gmailStatus === "connected"} lastUpdated={dashboardLastUpdated} />
      <aside className="dashboardSidebar">
        <Link href="/" className="dashboardLogo" aria-label="Mailodi home">
          <img src="/mailodi-logo.png" alt="Mailodi" />
        </Link>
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
            <p className="dashboardEyebrow">Mailodi Command Center</p>
            <h1>Good evening, {firstName}.</h1>
            <p>{headlineCopy}</p>
            <span className="userSyncPill">{planLabel} plan - User #{user?.id}</span>
            <a className="mobileGmailAction" href={gmailPrimaryAction.href}>{gmailPrimaryAction.label}</a>
            <div className="planSnapshot">
              <strong>{planLabel} plan</strong>
              <span>{syncAllowance ? `${syncAllowance.dailySyncLimit} emails/day - 100 AI credits/month` : "10 emails/day - 100 AI credits/month"}</span>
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

        {!hasInboxHistory ? (
          <section className="onboardingPanel" aria-label="Mailodi onboarding checklist">
            <div className="onboardingIntro">
              <p className="dashboardEyebrow">Onboarding v0</p>
              <h2>Get your first AI inbox brief in minutes.</h2>
              <p>Mailodi connects with read-only Gmail access, scans only what it needs, then turns new arrivals into priorities, sender-risk signals, and editable reply drafts.</p>
              <div className="onboardingActions">
                <a className="connectButton" href={gmailPrimaryAction.href}>{gmailPrimaryAction.label}</a>
                <a className="connectButton subtle" href="/settings">Open settings</a>
              </div>
            </div>
            <div className="onboardingChecklist">
              <div className={user ? "done" : ""}><span>1</span><strong>Sign in</strong><small>{user ? "Account synced to Neon." : "Create your Mailodi account."}</small></div>
              <div className={gmailStatus === "connected" ? "done" : ""}><span>2</span><strong>Connect Gmail</strong><small>Approve read-only Gmail access with the same email.</small></div>
              <div className={hasSyncedMessages ? "done" : ""}><span>3</span><strong>Scan latest mail</strong><small>Mailodi ranks urgent, risky, useful, and noisy emails.</small></div>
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

        <section className="safetyStrip" aria-label="Mailodi safety rules">
          <div><strong>Read-only Gmail</strong><span>Mailodi scans messages but cannot send, delete, or change your inbox.</span></div>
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
              <div><span>New today</span><strong>{syncAllowance ? `${syncAllowance.dailySyncUsed}/${syncAllowance.dailySyncLimit}` : syncedMessages.length}</strong></div>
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
                {syncedMessages.map((message) => (
                  <article id={`message-${message.id}`} className={`priorityCard ${message.reviewed_at ? "isReviewed" : ""} ${message.resolved_at ? "isResolved" : ""} ${getVisibleFeedback(message, feedbackMessageId, params.feedback) ? "hasFeedback" : ""}`} key={message.id}>
                    <div>
                      <span className={`urgencyDot ${getPriorityDotClass(message)}`}></span>
                      <strong>{message.subject ?? "No subject"}</strong>
                      <p>{message.snippet ?? "No snippet available."}</p>
                      <small>{message.from_name ?? message.from_email ?? "Unknown sender"}</small>
                      {message.priority_reason ? (
                        <small className="priorityReason">Mailodi: {message.priority_reason}.</small>
                      ) : null}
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
                      <span>{getPriorityBadge(message)}</span>
                      <span className={`trustBadge ${getSenderTrustClass(message)}`}>{getSenderTrustBadge(message)}</span>
                      <button type="button">{getMessageAction(message)}</button>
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
                      <form className={`messageFeedbackActions ${getVisibleFeedback(message, feedbackMessageId, params.feedback) ? "isSaved" : ""}`} action={`/api/gmail/messages/${message.id}/feedback`} method="post" aria-label="Improve Mailodi priority">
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
                ))}
              </div>
            ) : (
              <div className="dashboardEmptyState">
                <span>01</span>
                <strong>{showResolved ? "No removed emails yet" : hasInboxHistory ? "Active inbox is clear" : "No synced Gmail yet"}</strong>
                <p>{showResolved ? "Remove an email and it will appear here." : hasInboxHistory ? "Everything active has been handled. Use Show removed when you need to bring something back." : "Approve Gmail access once. Mailodi immediately scans your latest inbox, ranks what matters, and keeps watching for important new arrivals."}</p>
                {gmailStatus === "connected" ? (
                  <a href="/api/gmail/sync">Scan latest Gmail</a>
                ) : (
                  <a href="/api/gmail/connect">Connect Gmail</a>
                )}
              </div>
            )}
          </section>

          {latestMessages.length > 0 ? (
            <section className="dashboardPanel latestPanel">
              <div className="panelHeader compact">
                <div>
                  <p className="dashboardEyebrow">Newest</p>
                  <h2>Latest arrivals</h2>
                </div>
                <span className="liveStatus">Auto refresh</span>
              </div>
              <div className="latestList">
                {latestMessages.map((message) => (
                  <article className="latestCard latestDisclosureCard" key={message.id}>
                    <details>
                      <summary>
                        <span className="latestSummaryText">
                          <strong>{message.subject ?? "No subject"}</strong>
                          <small>{message.from_name ?? message.from_email ?? "Unknown sender"}</small>
                        </span>
                        <span className="latestSummaryMeta">
                          <b>{getPriorityBadge(message)}</b>
                          <em>Open</em>
                        </span>
                      </summary>
                      <div className="latestDetails">
                        <p>{message.snippet ?? "No snippet available."}</p>
                        {message.sender_trust_reason ? (
                          <small className="senderTrustLine">Trust: {message.sender_trust_reason}.</small>
                        ) : null}
                        <ReplyDraftBlockReason message={getReplyDraftMessage(message)} />
                        {getVisibleFeedback(message, feedbackMessageId, params.feedback) ? (
                          <small className="messageStatePill feedback">Thanks, saved: {getFeedbackLabel(getVisibleFeedback(message, feedbackMessageId, params.feedback) ?? undefined)}</small>
                        ) : null}
                        <div className="latestMeta">
                          {shouldBlockReply(message) ? null : <ReplyDraft message={getReplyDraftMessage(message)} />}
                        </div>
                      </div>
                    </details>
                  </article>
                ))}
              </div>
            </section>
          ) : null}

          <aside className="dashboardPanel commitmentPanel">
            <div className="commitmentWidget">
              <div className="commitmentWidgetHeader">
                <div>
                  <p className="dashboardEyebrow">Commitments</p>
                  <strong>{commitmentSummary.openCount > 0 ? `${commitmentSummary.openCount} active` : "No open items"}</strong>
                </div>
                <span>{commitmentSummary.dueSoonCount} due soon</span>
              </div>
              {commitmentSummary.openCount > 0 ? (
                <div className="commitmentMiniList">
                  {[...commitmentSummary.myCommitments, ...commitmentSummary.waitingOnOthers].slice(0, 4).map((commitment) => (
                    <Link className="commitmentMiniItem" href="/commitments" key={commitment.id}>
                      <span>{commitment.kind === "waiting_on_other" ? "Waiting" : "You owe"}</span>
                      <strong>{commitment.title}</strong>
                      <small>{commitment.counterparty ?? "Unknown sender"}</small>
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="setupNote">New requests like "send proposal by Friday" will appear here after Gmail sync.</p>
              )}
              <Link className="connectButton subtle" href="/commitments">Open commitments</Link>
            </div>
          </aside>

          <section id="followups" className="dashboardPanel followupPanel">
            <p className="dashboardEyebrow">Follow-up Radar</p>
            <h2>{dailyDigest.followUpCount > 0 ? `${dailyDigest.followUpCount} follow-ups detected` : "No follow-ups due"}</h2>
            <p>{dailyDigest.followUpCount > 0 ? "Mailodi found relationship threads that may need a response or a nudge." : "No relationship follow-up risk was found in the latest sync."}</p>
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

          <section className="dashboardPanel relationshipPanel">
            <p className="dashboardEyebrow">Relationships at Risk</p>
            <h2>{hasSyncedMessages ? "People to check" : "How Mailodi works"}</h2>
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
                      <small>Mailodi did not find relationship risk in the latest sync.</small>
                    </div>
                    <b>Clear</b>
                  </div>
                )}
              </div>
            ) : (
              <div className="howItWorksGrid">
                <div><span>1</span><strong>Connect Gmail</strong><p>Approve read-only access with the same Gmail used to sign in.</p></div>
                <div><span>2</span><strong>Automatic scan</strong><p>Mailodi ranks urgent, risky, useful, and noisy emails immediately.</p></div>
                <div><span>3</span><strong>Watch mode</strong><p>New important arrivals appear automatically in the dashboard.</p></div>
              </div>
            )}
          </section>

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
        </div>
      </section>
    </main>
  );
}
















