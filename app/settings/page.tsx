import type { Metadata } from "next";
import { UserButton } from "@clerk/nextjs";
import Link from "next/link";
import { getInboxConnection } from "@/lib/inboxes";
import { getCurrentMailodiUser, getPlanLabel, getSyncAllowance } from "@/lib/users";

export const metadata: Metadata = {
  title: "Settings",
  description: "Manage your Mailodi profile, plan, Gmail connection, privacy controls, and support links.",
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

function statusLabel(status: string | undefined) {
  if (!status) {
    return "Not connected";
  }

  return status.replace("_", " ");
}

export default async function SettingsPage() {
  const user = await getCurrentMailodiUser();
  const inboxConnection = user ? await getInboxConnection(user.id) : null;
  const syncAllowance = user ? getSyncAllowance(user) : null;
  const planLabel = syncAllowance ? getPlanLabel(syncAllowance.plan) : "Free";
  const fullName = [user?.first_name, user?.last_name].filter(Boolean).join(" ") || "No name yet";
  const watchActive = inboxConnection?.gmail_watch_expires_at
    ? new Date(inboxConnection.gmail_watch_expires_at).getTime() > Date.now()
    : false;

  return (
    <main className="dashboardPage settingsPage">
      <aside className="dashboardSidebar">
        <Link href="/" className="dashboardLogo" aria-label="Mailodi home">
          <img src="/mailodi-logo.png" alt="Mailodi" />
        </Link>
        <nav className="dashboardNav" aria-label="Settings navigation">
          <Link href="/dashboard">Dashboard</Link>
          <a href="#profile" className="active">Profile</a>
          <a href="#plan">Plan</a>
          <a href="#gmail">Gmail</a>
          <a href="#privacy">Privacy</a>
          <a href="#support">Support</a>
        </nav>
        <details className="dashboardMobileMenu">
          <summary aria-label="Open settings menu">
            <span className="menuIcon" aria-hidden="true">
              <span></span>
              <span></span>
              <span></span>
            </span>
            <span className="srOnly">Open menu</span>
          </summary>
          <nav aria-label="Mobile settings navigation">
            <Link href="/dashboard">Dashboard</Link>
            <a href="#profile">Profile</a>
            <a href="#plan">Plan</a>
            <a href="#gmail">Gmail</a>
            <a href="#privacy">Privacy</a>
            <a href="#support">Support</a>
          </nav>
        </details>
      </aside>

      <section className="dashboardMain settingsMain">
        <header className="dashboardHeader settingsHeader">
          <div>
            <p className="dashboardEyebrow">Account Settings</p>
            <h1>Your Mailodi profile.</h1>
            <p>Manage your account, Free plan limits, Gmail connection, privacy controls, and support links.</p>
            <span className="userSyncPill">{planLabel} plan · {syncAllowance?.dailySyncUsed ?? 0}/{syncAllowance?.dailySyncLimit ?? 10} emails today</span>
          </div>
          <UserButton />
        </header>

        <div className="settingsGrid">
          <section id="profile" className="dashboardPanel settingsCard profileSettingsCard">
            <div className="panelHeader compact">
              <div>
                <p className="dashboardEyebrow">Profile</p>
                <h2>Account</h2>
              </div>
              <span className="settingsStatusPill">Clerk</span>
            </div>
            <div className="profileSummary">
              {user?.image_url ? <img src={user.image_url} alt="Profile" /> : <span>{fullName.slice(0, 1).toUpperCase()}</span>}
              <div>
                <strong>{fullName}</strong>
                <small>{user?.email}</small>
              </div>
            </div>
            <div className="settingsRows">
              <div><span>User ID</span><strong>#{user?.id}</strong></div>
              <div><span>Joined</span><strong>{formatIndiaDate(user?.created_at)}</strong></div>
              <div><span>Updated</span><strong>{formatIndiaDate(user?.updated_at)}</strong></div>
            </div>
          </section>

          <section id="plan" className="dashboardPanel settingsCard">
            <div className="panelHeader compact">
              <div>
                <p className="dashboardEyebrow">Plan</p>
                <h2>{planLabel}</h2>
              </div>
              <span className="settingsStatusPill active">Active</span>
            </div>
            <div className="usageMeter" aria-label="Daily sync usage">
              <div><span>Daily usage</span><strong>{syncAllowance?.dailySyncUsed ?? 0}/{syncAllowance?.dailySyncLimit ?? 10}</strong></div>
              <progress value={syncAllowance?.dailySyncUsed ?? 0} max={syncAllowance?.dailySyncLimit ?? 10} />
              <small>{syncAllowance?.remainingSyncs ?? 10} analyzed emails remaining today. Free includes 100 AI credits/month.</small>
            </div>
            <div className="settingsActions">
              <Link href="/pricing" className="connectButton">View plans</Link>
              <span className="connectButton subtle disabledSettingsAction">Paid plans coming soon</span>
            </div>
          </section>

          <section id="gmail" className="dashboardPanel settingsCard">
            <div className="panelHeader compact">
              <div>
                <p className="dashboardEyebrow">Connected Gmail</p>
                <h2>{inboxConnection?.provider_account_email ?? "No Gmail connected"}</h2>
              </div>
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
                  <Link href="/api/gmail/sync" className="connectButton">Check new Gmail</Link>
                  <Link href="/api/gmail/watch" className="connectButton secondary">{watchActive ? "Renew watch" : "Start watch"}</Link>
                </>
              ) : (
                <Link href="/api/gmail/connect" className="connectButton">Connect Gmail</Link>
              )}
              <a className="connectButton subtle" href="https://myaccount.google.com/permissions" target="_blank" rel="noreferrer">Manage Google access</a>
            </div>
          </section>

          <section id="privacy" className="dashboardPanel settingsCard">
            <div className="panelHeader compact">
              <div>
                <p className="dashboardEyebrow">Privacy</p>
                <h2>Data controls</h2>
              </div>
              <span className="settingsStatusPill">Read-only</span>
            </div>
            <p className="settingsBodyText">Mailodi currently uses read-only Gmail access. It cannot send, delete, forward, or modify your emails. Reply drafts must be reviewed and sent by you.</p>
            <div className="settingsActions twoColumnActions">
              <Link href="/privacy" className="connectButton subtle">Privacy policy</Link>
              <Link href="/terms" className="connectButton subtle">Terms</Link>
              <a className="connectButton subtle" href="mailto:iamwasifali9734@gmail.com?subject=Mailodi%20data%20deletion%20request">Request data deletion</a>
              <a className="connectButton subtle" href="mailto:iamwasifali9734@gmail.com?subject=Mailodi%20Gmail%20disconnect%20request">Request Gmail disconnect</a>
            </div>
          </section>

          <section id="support" className="dashboardPanel settingsCard supportSettingsCard">
            <div>
              <p className="dashboardEyebrow">Support</p>
              <h2>Need help?</h2>
              <p className="settingsBodyText">For beta issues, billing questions, account help, or privacy requests, email Mailodi support. Important safety, legal, medical, or finance issues should be handled with the right professional directly.</p>
            </div>
            <div className="settingsActions twoColumnActions">
              <a className="connectButton" href="mailto:iamwasifali9734@gmail.com">Email support</a>
              <Link href="/dashboard" className="connectButton secondary">Back to dashboard</Link>
              <Link href="/pricing" className="connectButton subtle">Pricing</Link>
              <Link href="/contact" className="connectButton subtle">Contact page</Link>
            </div>
          </section>
        </div>
      </section>
    </main>
  );
}