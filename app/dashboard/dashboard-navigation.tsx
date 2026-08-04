"use client";

import { useState } from "react";
import Link from "next/link";
import { MailodiLogo } from "@/components/mailodi-logo";
import { PendingLink } from "@/components/pending-link";
import { ComposeButton } from "./compose-workspace";
import type { DashboardView } from "./dashboard-view";

export const dashboardNavigationDestinations = {
  latest: "/dashboard",
  priorities: "/dashboard?view=priorities",
  followUps: "/dashboard?view=follow-ups",
  commitments: "/commitments",
  digest: "/dashboard?view=digest",
  profile: "/profile",
  settings: "/settings",
} as const;

export function DashboardNavigation({
  activeView,
  priorityCount,
  followUpCount,
  commitmentCount,
  collapsible = false,
}: {
  activeView: DashboardView | "commitments";
  priorityCount?: number;
  followUpCount?: number;
  commitmentCount?: number;
  collapsible?: boolean;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className={`sharedDashboardNavigation ${collapsible ? "isCollapsible" : ""} ${mobileOpen ? "isOpen" : ""}`}>
      {collapsible ? (
        <div className="sharedDashboardNavigationTopbar">
          <Link href="/" className="sharedDashboardNavigationBrand" aria-label="MailOdi home"><MailodiLogo priority /></Link>
          <button
            className="sharedDashboardNavigationToggle"
            type="button"
            aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((open) => !open)}
          >
            <span aria-hidden="true">{mobileOpen ? "×" : "☰"}</span><span>Menu</span>
          </button>
        </div>
      ) : null}
      <div className="sharedDashboardNavigationContent" onClick={() => setMobileOpen(false)}>
        <ComposeButton className="dashboardComposeButton" />
        <nav className="mailWorkspaceNav" aria-label="Dashboard navigation">
          <PendingLink href={dashboardNavigationDestinations.latest} loadingLabel="Latest Arrivals" className={activeView === "latest" ? "active" : ""}><span aria-hidden="true">↧</span>Latest Arrivals</PendingLink>
          <PendingLink href={dashboardNavigationDestinations.priorities} loadingLabel="Priorities" className={activeView === "priorities" || activeView === "resolved" ? "active" : ""}><span aria-hidden="true">✉</span>Priorities{priorityCount !== undefined ? <b>{priorityCount}</b> : null}</PendingLink>
          <PendingLink href={dashboardNavigationDestinations.followUps} loadingLabel="Follow-ups" className={activeView === "follow-ups" ? "active" : ""}><span aria-hidden="true">☵</span>Follow-ups{followUpCount !== undefined ? <b>{followUpCount}</b> : null}</PendingLink>
          <PendingLink href={dashboardNavigationDestinations.commitments} loadingLabel="Commitments" className={activeView === "commitments" ? "active" : ""}><span aria-hidden="true">□</span>Commitments{commitmentCount !== undefined ? <b>{commitmentCount}</b> : null}</PendingLink>
          <PendingLink href={dashboardNavigationDestinations.digest} loadingLabel="Daily Digest" className={activeView === "digest" ? "active" : ""}><span aria-hidden="true">▣</span>Daily Digest</PendingLink>
          <hr />
          <PendingLink href={dashboardNavigationDestinations.profile} loadingLabel="Profile"><span aria-hidden="true">○</span>Profile</PendingLink>
          <PendingLink href={dashboardNavigationDestinations.settings} loadingLabel="Settings"><span aria-hidden="true">⚙</span>Settings</PendingLink>
        </nav>
      </div>
    </div>
  );
}
