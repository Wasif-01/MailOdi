import type { Metadata } from "next";
import { UserButton } from "@clerk/nextjs";
import Link from "next/link";
import { AvatarImage } from "@/components/avatar-image";
import { MailodiLogo } from "@/components/mailodi-logo";
import { PendingLink } from "@/components/pending-link";
import { getInboxConnection } from "@/lib/inboxes";
import { getPlanDisplayLabel, getUserEntitlements } from "@/lib/billing";
import { getCurrentMailodiUser, getSyncAllowanceFromEntitlements } from "@/lib/users";

export const metadata: Metadata = {
  title: "Profile",
  description: "View your MailOdi profile, account identity, plan, and connected Gmail summary.",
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

export default async function ProfilePage() {
  const user = await getCurrentMailodiUser();
  const [inboxConnection, entitlements] = user
    ? await Promise.all([getInboxConnection(user.id), getUserEntitlements(user.id)])
    : [null, null];
  const syncAllowance = entitlements ? getSyncAllowanceFromEntitlements(entitlements) : null;
  const planLabel = getPlanDisplayLabel(entitlements);
  const fullName = [user?.first_name, user?.last_name].filter(Boolean).join(" ") || "No name yet";

  return (
    <main className="dashboardPage settingsPage">
      <aside className="dashboardSidebar">
        <Link href="/" className="dashboardLogo" aria-label="MailOdi home">
          <MailodiLogo priority />
        </Link>
        <nav className="dashboardNav" aria-label="Profile navigation">
          <PendingLink href="/dashboard">Dashboard</PendingLink>
          <PendingLink href="/profile" className="active">Profile</PendingLink>
          <PendingLink href="/settings">Settings</PendingLink>
          <PendingLink href="/pricing">Pricing</PendingLink>
        </nav>
        <details className="dashboardMobileMenu">
          <summary aria-label="Open profile menu">
            <span className="menuIcon" aria-hidden="true"><span></span><span></span><span></span></span>
            <span className="srOnly">Open menu</span>
          </summary>
          <nav aria-label="Mobile profile navigation">
            <PendingLink href="/dashboard">Dashboard</PendingLink>
            <PendingLink href="/profile">Profile</PendingLink>
            <PendingLink href="/settings">Settings</PendingLink>
            <PendingLink href="/pricing">Pricing</PendingLink>
          </nav>
        </details>
      </aside>

      <section className="dashboardMain settingsMain">
        <header className="dashboardHeader settingsHeader">
          <div>
            <p className="dashboardEyebrow">Profile</p>
            <h1>Your MailOdi identity.</h1>
            <p>View your account identity, plan, Gmail connection, and beta usage summary.</p>
            <span className="userSyncPill">{planLabel} plan - {entitlements?.source === "admin_override" ? "Admin override" : `User #${user?.id}`}</span>
          </div>
          <UserButton />
        </header>

        <div className="settingsGrid">
          <section className="dashboardPanel settingsCard profileSettingsCard">
            <div className="panelHeader compact">
              <div>
                <p className="dashboardEyebrow">Account</p>
                <h2>{fullName}</h2>
              </div>
              <span className="settingsStatusPill">Clerk</span>
            </div>
            <div className="profileSummary largeProfileSummary">
              {user?.image_url ? <AvatarImage src={user.image_url} alt="Profile" size={56} /> : <span>{fullName.slice(0, 1).toUpperCase()}</span>}
              <div>
                <strong>{fullName}</strong>
                <small>{user?.email}</small>
              </div>
            </div>
            <div className="settingsRows">
              <div><span>User ID</span><strong>#{user?.id}</strong></div>
              <div><span>Clerk ID</span><strong>{user?.clerk_user_id}</strong></div>
              <div><span>Joined</span><strong>{formatIndiaDate(user?.created_at)}</strong></div>
              <div><span>Last updated</span><strong>{formatIndiaDate(user?.updated_at)}</strong></div>
            </div>
          </section>

          <section className="dashboardPanel settingsCard">
            <div className="panelHeader compact"><div><p className="dashboardEyebrow">Plan</p><h2>{planLabel}</h2></div><span className="settingsStatusPill active">Active</span></div>
            <div className="usageMeter" aria-label="Daily sync usage">
              <div><span>Today</span><strong>{syncAllowance?.dailySyncUsed ?? 0}/{syncAllowance?.dailySyncLimit ?? 20}</strong></div>
              <progress value={syncAllowance?.dailySyncUsed ?? 0} max={syncAllowance?.dailySyncLimit ?? 20} />
              <small>{syncAllowance?.remainingSyncs ?? 20} analyzed emails remaining today.</small>
            </div>
            <div className="settingsActions"><Link href="/pricing" className="connectButton">View pricing</Link></div>
          </section>

          <section className="dashboardPanel settingsCard">
            <div className="panelHeader compact"><div><p className="dashboardEyebrow">Gmail</p><h2>{inboxConnection?.provider_account_email ?? "Not connected"}</h2></div><span className={`gmailStatus ${inboxConnection?.status ?? "not_connected"}`}>{inboxConnection?.status === "needs_reconnect" ? "reconnect gmail" : inboxConnection?.status?.replace("_", " ") ?? "not connected"}</span></div>
            <div className="settingsRows">
              <div><span>Provider</span><strong>{inboxConnection?.provider ?? "Gmail"}</strong></div>
              <div><span>Last sync</span><strong>{formatIndiaDate(inboxConnection?.last_sync_at)}</strong></div>
            </div>
            <div className="settingsActions"><Link href="/settings#gmail" className="connectButton secondary">Manage Gmail</Link></div>
          </section>
        </div>
      </section>
    </main>
  );
}
