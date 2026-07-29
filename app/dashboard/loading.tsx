const navItems = ["Priorities", "Follow-ups", "Commitments", "Daily Digest", "Profile", "Settings"];

export default function DashboardLoading() {
  return (
    <main className="dashboardPage dashboardSkeletonPage">
      <div className="routeLoadingBar" role="progressbar" aria-label="Loading dashboard" />
      <aside className="dashboardSidebar dashboardSkeletonSidebar">
        <div className="skeletonBlock logoSkeleton" />
        <nav className="skeletonNav" aria-label="Loading dashboard navigation">
          {navItems.map((item, index) => (
            <div className={`skeletonNavItem ${index === 0 ? "active" : ""}`} key={item}>
              <span className="skeletonBlock skeletonNavIcon" />
              <span className="skeletonLine" />
            </div>
          ))}
        </nav>
      </aside>

      <section className="dashboardMain dashboardSkeletonMain">
        <header className="dashboardHeader dashboardSkeletonHeader">
          <div>
            <p className="dashboardEyebrow">MailOdi command center</p>
            <div className="skeletonTitle" />
            <div className="skeletonLine skeletonHeaderSub" />
            <div className="skeletonBadgeRow">
              <span className="skeletonBlock skeletonBadge" />
              <span className="skeletonBlock skeletonBadge wide" />
            </div>
          </div>
          <div className="skeletonAvatar" />
        </header>

        <section className="dashboardSkeletonStats" aria-label="Loading usage summary">
          {["Priority Actions", "New Today", "Ignored Noise", "Time Saved"].map((label) => (
            <div className="dashboardSkeletonStat" key={label}>
              <span>{label}</span>
              <div className="skeletonHeading" />
            </div>
          ))}
        </section>

        <section className="safetyStrip dashboardSkeletonBanners" aria-label="Loading safety notes">
          {["User-controlled sending", "Review every draft", "Verify risky senders"].map((label) => (
            <div key={label}>
              <strong>{label}</strong>
              <span className="skeletonLine wide" />
              <span className="skeletonLine" />
            </div>
          ))}
        </section>

        <div className="dashboardSkeletonShell">
          <section className="dashboardSkeletonInbox">
            <div className="skeletonInboxHeader">
              <span className="skeletonLine short" />
              <div>
                <span className="skeletonBlock skeletonChip" />
                <span className="skeletonBlock skeletonChip live" />
              </div>
            </div>

            <span className="skeletonSectionLabel" />

            {Array.from({ length: 4 }).map((_, index) => (
              <article className="skeletonEmailCard" key={index}>
                <div className="skeletonPriorityDot" />
                <div className="skeletonEmailBody">
                  <span className="skeletonLine skeletonSubject" />
                  <span className="skeletonLine wide" />
                  <span className="skeletonLine" />
                  <span className="skeletonLine short" />
                </div>
                <span className="skeletonBlock skeletonScore" />
              </article>
            ))}
          </section>

          <aside className="dashboardSkeletonRail">
            <section className="dashboardSkeletonDigest">
              <span className="dashboardEyebrow">Daily Digest</span>
              <div className="skeletonHeading digestHeading" />
              <div className="skeletonLine wide" />
              <div className="skeletonLine" />
              <div className="skeletonDigestStats">
                <span className="skeletonBlock" />
                <span className="skeletonBlock" />
                <span className="skeletonBlock" />
              </div>
              <div className="skeletonBlock skeletonDigestAction" />
            </section>

            {["Latest arrivals", "Follow-up Radar", "Commitments"].map((title) => (
              <section className="dashboardSkeletonRailCard" key={title}>
                <p className="dashboardEyebrow">{title}</p>
                <div className="skeletonLine short" />
                <div className="skeletonRailRows">
                  <span className="skeletonLine wide" />
                  <span className="skeletonLine" />
                  <span className="skeletonLine wide" />
                </div>
              </section>
            ))}
          </aside>
        </div>
      </section>
    </main>
  );
}
