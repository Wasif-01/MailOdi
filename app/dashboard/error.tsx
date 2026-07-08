"use client";

import * as Sentry from "@sentry/nextjs";
import Link from "next/link";
import { useEffect } from "react";

export default function DashboardError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("Mailodi dashboard crashed", error);
    Sentry.captureException(error);
  }, [error]);

  return (
    <main className="dashboardErrorPage">
      <section className="dashboardPanel dashboardErrorPanel">
        <p className="dashboardEyebrow">Dashboard fallback</p>
        <h1>Mailodi could not load the dashboard.</h1>
        <p>Gmail sync and saved data are safe. Try reloading the dashboard, or go back home while this card recovers.</p>
        <div className="dashboardErrorActions">
          <button type="button" onClick={reset}>Try again</button>
          <Link href="/">Go home</Link>
        </div>
      </section>
    </main>
  );
}
