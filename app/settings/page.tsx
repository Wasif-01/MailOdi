import type { Metadata } from "next";
import { SignOutButton, UserButton } from "@clerk/nextjs";
import Link from "next/link";
import { MailodiLogo } from "@/components/mailodi-logo";
import { PendingLink } from "@/components/pending-link";
import { PendingSubmitButton } from "@/components/pending-submit-button";
import { getInboxConnection } from "@/lib/inboxes";
import { getPlanDisplayLabel, getUserEntitlements } from "@/lib/billing";
import { getCurrentMailodiUser, getSyncAllowanceFromEntitlements } from "@/lib/users";
import { defaultFocusCategories, focusCategoryLabels, getUserPreferences, prioritySensitivityLabels } from "@/lib/preferences";
import { ConfirmSubmitButton } from "./confirm-submit-button";
import { RazorpayStandardCheckoutButton } from "./razorpay-checkout-button";

export const metadata: Metadata = {
  title: "Settings",
  description: "Configure MailOdi login, Gmail sync, plan, privacy, and support settings.",
};

function formatIndiaDate(value: string | null | undefined) {
  if (!value) {
    return "Not yet";
  }

  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}


function getPreferencesNotice(state: string | undefined) {
  if (state === "rate-limited") {
    return "Preferences were updated too many times. Please wait a bit before saving again.";
  }

  if (state === "saved") {
    return "Preferences saved. MailOdi will use these controls in future scoring upgrades.";
  }

  return null;
}

function getBillingNotice(state: string | undefined) {
  if (state === "processing") {
    return "Payment received in Razorpay Test Mode. MailOdi will show Standard after the verified webhook confirms the subscription.";
  }

  if (state === "cancel-scheduled") {
    return "Cancellation scheduled. Standard stays active until the current billing period ends.";
  }

  if (state === "no-subscription") {
    return "No active Razorpay subscription was found for this account.";
  }

  return null;
}

function getGmailNotice(state: string | undefined) {
  if (state === "disconnected") {
    return "Gmail disconnected. MailOdi removed stored Gmail tokens and paused background watch for this account.";
  }

  if (state === "not-connected") {
    return "No connected Gmail was found for this MailOdi account.";
  }

  return null;
}

function statusLabel(status: string | undefined) {
  if (status === "needs_reconnect") return "Reconnect Gmail";
  return status ? status.replace("_", " ") : "Not connected";
}

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ preferences?: string; gmail?: string; billing?: string }>;
}) {
  const params = await searchParams;
  const user = await getCurrentMailodiUser();
  const [inboxConnection, preferences, entitlements] = user
    ? await Promise.all([getInboxConnection(user.id), getUserPreferences(user.id), getUserEntitlements(user.id)])
    : [null, null, null];
  const syncAllowance = entitlements ? getSyncAllowanceFromEntitlements(entitlements) : null;
  const planLabel = getPlanDisplayLabel(entitlements);
  const gmailNotice = getGmailNotice(params.gmail);
  const preferencesNotice = getPreferencesNotice(params.preferences);
  const billingNotice = getBillingNotice(params.billing);
  const watchActive = inboxConnection?.gmail_watch_expires_at ? new Date(inboxConnection.gmail_watch_expires_at).getTime() > new Date().getTime() : false;

  return (
    <main className="dashboardPage settingsPage">
      <aside className="dashboardSidebar">
        <Link href="/" className="dashboardLogo" aria-label="MailOdi home">
          <MailodiLogo priority />
        </Link>
        <nav className="dashboardNav" aria-label="Settings navigation">
          <PendingLink href="/dashboard">Dashboard</PendingLink>
          <PendingLink href="/profile">Profile</PendingLink>
          <PendingLink href="/settings" className="active">Settings</PendingLink>
          <a href="#account">Account</a>
          <a href="#gmail">Gmail</a>
          <a href="#plan">Plan</a>
          <a href="#preferences">Preferences</a>
          <a href="#privacy">Privacy</a>
          <a href="#support">Support</a>
        </nav>
        <details className="dashboardMobileMenu">
          <summary aria-label="Open settings menu">
            <span className="menuIcon" aria-hidden="true"><span></span><span></span><span></span></span>
            <span className="srOnly">Open menu</span>
          </summary>
          <nav aria-label="Mobile settings navigation">
            <PendingLink href="/dashboard">Dashboard</PendingLink>
            <PendingLink href="/profile">Profile</PendingLink>
            <PendingLink href="/settings">Settings</PendingLink>
            <a href="#account">Account</a>
            <a href="#gmail">Gmail</a>
            <a href="#plan">Plan</a>
            <a href="#preferences">Preferences</a>
            <a href="#privacy">Privacy</a>
            <a href="#support">Support</a>
          </nav>
        </details>
      </aside>

      <section className="dashboardMain settingsMain">
        <header className="dashboardHeader settingsHeader">
          <div>
            <p className="dashboardEyebrow">Settings</p>
            <h1>Configure MailOdi.</h1>
            <p>Control account access, synced Gmail, plan limits, privacy requests, and support from one place.</p>
            <span className="userSyncPill">{planLabel} plan - {syncAllowance?.dailySyncUsed ?? 0}/{syncAllowance?.dailySyncLimit ?? 20} emails today</span>
          </div>
          <UserButton />
        </header>

        {gmailNotice ? <div className="dashboardNotice">{gmailNotice}</div> : null}
        {billingNotice ? <div className="dashboardNotice">{billingNotice}</div> : null}

        <div className="settingsGrid">
          <section id="account" className="dashboardPanel settingsCard profileSettingsCard">
            <div className="panelHeader compact">
              <div><p className="dashboardEyebrow">Login and account</p><h2>Account controls</h2></div>
              <span className="settingsStatusPill">Clerk</span>
            </div>
            <p className="settingsBodyText">MailOdi uses Clerk for login, logout, profile details, password/passkey options, and connected sign-in methods. For Google login changes, open Google Security and review sign-in methods or linked apps.</p>
            <div className="settingsActions twoColumnActions">
              <Link href="/profile" className="connectButton">View profile</Link>
              <a className="connectButton secondary" href="https://myaccount.google.com/security" target="_blank" rel="noreferrer">Open Google security</a>
              <Link href="/contact" className="connectButton subtle">Request account change</Link>
              <SignOutButton><button type="button" className="connectButton subtle settingsButtonReset">Log out</button></SignOutButton>
            </div>
          </section>

          <section id="gmail" className="dashboardPanel settingsCard">
            <div className="panelHeader compact">
              <div><p className="dashboardEyebrow">Synced Gmail</p><h2>{inboxConnection?.provider_account_email ?? "No Gmail connected"}</h2></div>
              <span className={`gmailStatus ${inboxConnection?.status ?? "not_connected"}`}>{statusLabel(inboxConnection?.status)}</span>
            </div>
            <div className="settingsRows">
              <div><span>Provider</span><strong>{inboxConnection?.provider ?? "Gmail"}</strong></div>
              <div><span>Last sync</span><strong>{formatIndiaDate(inboxConnection?.last_sync_at)}</strong></div>
              <div><span>Background watch</span><strong>{watchActive ? "Active" : "Not active"}</strong></div>
              <div><span>Watch expires</span><strong>{formatIndiaDate(inboxConnection?.gmail_watch_expires_at)}</strong></div>
            </div>
            <div className="settingsActions">
              {inboxConnection?.status === "connected" ? (
                <>
                  <PendingLink href="/api/gmail/sync" className="connectButton" loadingLabel="new Gmail">Check new Gmail</PendingLink>
                  <Link href="/api/gmail/connect" className="connectButton secondary">Change synced Gmail</Link>
                  <Link href="/api/gmail/watch" className="connectButton subtle">{watchActive ? "Renew background watch" : "Start background watch"}</Link>
                  <form action="/api/gmail/disconnect" method="post" className="settingsInlineForm">
                    <ConfirmSubmitButton className="connectButton subtle settingsButtonReset" confirmMessage="Disconnect Gmail from MailOdi? New Gmail messages will stop syncing until you reconnect.">Disconnect Gmail</ConfirmSubmitButton>
                  </form>
                </>
              ) : (
                <Link href="/api/gmail/connect" className="connectButton">{inboxConnection?.status === "needs_reconnect" ? "Reconnect Gmail" : "Connect Gmail"}</Link>
              )}            </div>
          </section>

          <section id="plan" className="dashboardPanel settingsCard">
            <div className="panelHeader compact">
              <div><p className="dashboardEyebrow">Plan</p><h2>{planLabel}</h2></div>
              <span className="settingsStatusPill active">{entitlements?.source === "admin_override" ? "Admin override" : entitlements?.subscriptionStatus ?? "Free"}</span>
            </div>
            <div className="usageMeter" aria-label="Daily sync usage">
              <div><span>Daily usage</span><strong>{syncAllowance?.dailySyncUsed ?? 0}/{syncAllowance?.dailySyncLimit ?? 20}</strong></div>
              <progress value={syncAllowance?.dailySyncUsed ?? 0} max={syncAllowance?.dailySyncLimit ?? 20} />
              <small>{syncAllowance?.remainingSyncs ?? 20} processed emails remaining today. AI model credits are not active yet.</small>
            </div>
            <div className="settingsRows billingRows">
              <div><span>Entitlement source</span><strong>{entitlements?.source === "admin_override" ? "Founder/admin entitlement" : entitlements?.source === "subscription" ? "Razorpay subscription" : "Free fallback"}</strong></div>
              <div><span>Subscription status</span><strong>{entitlements?.subscriptionStatus ?? "none"}</strong></div>
              <div><span>Current period ends</span><strong>{formatIndiaDate(entitlements?.currentPeriodEnd)}</strong></div>
              <div><span>Grace period until</span><strong>{formatIndiaDate(entitlements?.gracePeriodUntil)}</strong></div>
              <div><span>Cancel at period end</span><strong>{entitlements?.cancelAtPeriodEnd ? "Yes" : "No"}</strong></div>
            </div>
            {entitlements?.subscriptionStatus === "grace_period" ? (
              <p className="settingsWarning">Payment needs attention. Standard remains active during the grace period until {formatIndiaDate(entitlements.gracePeriodUntil)}.</p>
            ) : entitlements?.subscriptionStatus === "past_due" ? (
              <p className="settingsWarning">Payment is past due. Please update billing to keep Standard active.</p>
            ) : null}
            {entitlements?.source === "admin_override" ? (
              <p className="settingsSuccess">Founder access is active. Razorpay checkout is disabled for this account.</p>
            ) : entitlements?.upgradeCta ? (
              <RazorpayStandardCheckoutButton />
            ) : entitlements?.source === "subscription" ? (
              <div className="settingsActions twoColumnActions">
                <Link href="/pricing" className="connectButton subtle">View plans</Link>
                <form action="/api/billing/cancel" method="post" className="settingsInlineForm">
                  <ConfirmSubmitButton className="connectButton subtle settingsButtonReset dangerSettingsButton" confirmMessage="Cancel Standard at the end of the current billing period? You will keep access until the period ends.">Cancel at period end</ConfirmSubmitButton>
                </form>
              </div>
            ) : (
              <Link href="/pricing" className="connectButton">View plans</Link>
            )}
            <p className="settingsBodyText">Test Mode only. Frontend checkout success does not activate Standard; MailOdi waits for a verified Razorpay webhook.</p>
          </section>

          <section id="preferences" className="dashboardPanel settingsCard supportSettingsCard preferencesCard">
            <div className="panelHeader compact">
              <div><p className="dashboardEyebrow">Preferences v0</p><h2>MailOdi behavior</h2></div>
              <span className="settingsStatusPill">Saved in Neon</span>
            </div>
            {preferencesNotice ? <p className={params.preferences === "rate-limited" ? "settingsWarning" : "settingsSuccess"}>{preferencesNotice}</p> : null}
            <form className="preferencesForm" action="/api/preferences" method="post">
              <label>
                <span>Daily digest time</span>
                <input type="time" name="dailyDigestTime" defaultValue={preferences?.daily_digest_time ?? "08:00"} />
              </label>

              <fieldset>
                <legend>Priority sensitivity</legend>
                <div className="segmentedOptions">
                  {Object.entries(prioritySensitivityLabels).map(([value, label]) => (
                    <label key={value}>
                      <input type="radio" name="prioritySensitivity" value={value} defaultChecked={(preferences?.priority_sensitivity ?? "balanced") === value} />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <fieldset>
                <legend>Focus categories</legend>
                <div className="categoryOptions">
                  {defaultFocusCategories.map((category) => (
                    <label key={category}>
                      <input type="checkbox" name="focusCategories" value={category} defaultChecked={(preferences?.focus_categories ?? defaultFocusCategories).includes(category)} />
                      <span>{focusCategoryLabels[category]}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <label>
                <span>Trusted senders</span>
                <textarea name="trustedSenders" rows={4} placeholder={"founder@company.com\nclient.com"} defaultValue={preferences?.trusted_senders ?? ""} />
                <small>Add email addresses or domains, one per line. v0 stores them now; future AI scoring can trust them more.</small>
              </label>

              <div className="settingsActions twoColumnActions">
                <PendingSubmitButton type="submit" className="connectButton settingsButtonReset primarySettingsButton" pendingText="Saving…">Save preferences</PendingSubmitButton>
                <PendingLink href="/dashboard" className="connectButton subtle" loadingLabel="dashboard">Back to dashboard</PendingLink>
              </div>
            </form>
          </section>
          <section id="privacy" className="dashboardPanel settingsCard">
            <div className="panelHeader compact"><div><p className="dashboardEyebrow">Privacy and data</p><h2>Data controls</h2></div><span className="settingsStatusPill">User controlled</span></div>
            <p className="settingsBodyText">MailOdi reads Gmail messages for priority, commitments, follow-ups, sender-risk checks, and editable drafts. It can send through your connected Gmail account only when you explicitly choose Send. MailOdi does not delete, archive, label, or otherwise modify your Gmail mailbox.</p>
            <div className="settingsActions twoColumnActions">
              <Link href="/privacy" className="connectButton subtle">Privacy policy</Link>
              <Link href="/data-deletion" className="connectButton subtle">Data deletion</Link>
              <Link href="/terms" className="connectButton subtle">Terms</Link>
              <a className="connectButton subtle" href="/api/privacy/export">Export my data</a>
              <form action="/api/privacy/delete" method="post" className="settingsInlineForm" aria-describedby="delete-account-warning">
                <input type="hidden" name="confirmation" value="DELETE" />
                <ConfirmSubmitButton className="connectButton subtle settingsButtonReset dangerSettingsButton" confirmMessage="Delete MailOdi-held messages, commitments, preferences, Gmail tokens, and your MailOdi user row? This cannot be undone.">Delete MailOdi data</ConfirmSubmitButton>
              </form>
            </div>
            <p id="delete-account-warning" className="settingsDangerText">Deletes MailOdi-held messages, commitments, preferences, Gmail tokens, and your local MailOdi user row. This does not delete your Google account or Gmail mailbox.</p>
          </section>

          <section id="support" className="dashboardPanel settingsCard supportSettingsCard">
            <div><p className="dashboardEyebrow">Support</p><h2>Help and policies</h2><p className="settingsBodyText">Use these links for support, product questions, billing readiness, and policy review.</p></div>
            <div className="settingsActions twoColumnActions">
              <a className="connectButton" href="mailto:support@mailodi.com">Email support</a>
              <PendingLink href="/dashboard" className="connectButton secondary" loadingLabel="dashboard">Back to dashboard</PendingLink>
              <Link href="/pricing" className="connectButton subtle">Pricing</Link>
              <Link href="/contact" className="connectButton subtle">Contact page</Link>
              <Link href="/refund" className="connectButton subtle">Refund policy</Link>
              <Link href="/data-deletion" className="connectButton subtle">Data deletion</Link>
              <Link href="/privacy" className="connectButton subtle">Privacy</Link>
            </div>
          </section>
        </div>
      </section>
    </main>
  );
}
