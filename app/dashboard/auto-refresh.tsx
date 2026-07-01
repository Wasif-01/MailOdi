"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

export function DashboardAutoRefresh({ enabled }: { enabled: boolean }) {
  const router = useRouter();

  useEffect(() => {
    if (!enabled) {
      return;
    }

    function refreshCachedDashboard() {
      if (document.visibilityState !== "hidden") {
        router.refresh();
      }
    }

    const refreshIntervalId = window.setInterval(refreshCachedDashboard, 60_000);
    const warmupId = window.setTimeout(refreshCachedDashboard, 10_000);

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        refreshCachedDashboard();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.clearInterval(refreshIntervalId);
      window.clearTimeout(warmupId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [enabled, router]);

  return null;
}
