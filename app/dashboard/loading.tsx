export default function DashboardLoading() {
  return (
    <main className="dashboardPage">
      <aside className="dashboardSidebar dashboardSkeletonSidebar">
        <div className="skeletonBlock logoSkeleton" />
        <div className="skeletonLine" />
        <div className="skeletonLine short" />
        <div className="skeletonLine" />
      </aside>
      <section className="dashboardMain">
        <header className="dashboardHeader">
          <div>
            <p className="dashboardEyebrow">Mailodi command center</p>
            <div className="skeletonTitle" />
            <div className="skeletonLine wide" />
          </div>
          <div className="skeletonAvatar" />
        </header>
        <div className="dashboardGrid dashboardSkeletonGrid">
          {Array.from({ length: 7 }).map((_, index) => (
            <section className={`dashboardPanel skeletonPanel skeletonPanel${index + 1}`} key={index}>
              <div className="skeletonLine short" />
              <div className="skeletonHeading" />
              <div className="skeletonLine wide" />
              <div className="skeletonLine" />
              <div className="skeletonLine short" />
            </section>
          ))}
        </div>
      </section>
    </main>
  );
}
