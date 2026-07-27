export function RouteLoading({ label }: { label: string }) {
  return (
    <main className="routeLoadingPage" aria-busy="true" aria-label={`Loading ${label}`}>
      <div className="routeLoadingBar" role="progressbar" aria-label={`Loading ${label}`} />
      <header className="routeLoadingHeader">
        <span className="routeLoadingLine eyebrow" />
        <span className="routeLoadingLine title" />
        <span className="routeLoadingLine subtitle" />
      </header>
      <section className="routeLoadingGrid">
        {Array.from({ length: 4 }).map((_, index) => (
          <div className="routeLoadingCard" key={index}>
            <span className="routeLoadingLine short" />
            <span className="routeLoadingLine wide" />
            <span className="routeLoadingLine medium" />
          </div>
        ))}
      </section>
      <span className="srOnly" aria-live="polite">Loading {label}</span>
    </main>
  );
}
