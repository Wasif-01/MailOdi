export default function CommitmentsLoading() {
  return (
    <main className="commitmentsPage commitmentsLoading" aria-label="Loading commitments">
      <header className="mailWorkspaceTopbar commitmentsTopbar"><div className="mailWorkspaceBrand skeletonHeading commitmentsLoadingLogo" /><div className="commitmentsTopbarStatus"><span className="skeletonLine" /><span className="skeletonLine" /></div></header>
      <div className="commitmentsShell">
        <aside className="dashboardSidebar commitmentsSidebar"><div className="skeletonHeading" />{Array.from({ length: 7 }, (_, index) => <div className="skeletonLine wide" key={index} />)}</aside>
        <section className="commitmentsMain">
          <div className="commitmentsHero dashboardPanel"><div><div className="skeletonLine" /><div className="skeletonHeading" /><div className="skeletonLine wide" /></div></div>
          <div className="commitmentStats">{Array.from({ length: 4 }, (_, index) => <div className="commitmentStat" key={index}><span className="commitmentStatIcon skeletonHeading" /><div><strong className="skeletonHeading" /><span className="skeletonLine" /></div></div>)}</div>
          <div className="commitmentManualCapture dashboardPanel"><div className="skeletonLine wide" /></div>
          <div className="commitmentWorkspaceGrid"><section className="commitmentPrimaryPanel"><div className="skeletonHeading" />{Array.from({ length: 2 }, (_, index) => <div className="commitmentWorkCard" key={index}><div className="skeletonLine" /><div className="skeletonHeading" /><div className="skeletonLine wide" /><div className="skeletonLine wide" /></div>)}</section><aside className="commitmentSecondaryRail"><div className="commitmentRailPanel"><div className="skeletonHeading" /><div className="skeletonLine wide" /></div><div className="commitmentRailPanel"><div className="skeletonHeading" /><div className="skeletonLine wide" /></div></aside></div>
        </section>
      </div>
    </main>
  );
}
