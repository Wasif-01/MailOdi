"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

type DashboardUpdatesResponse = {
  ok: boolean;
  lastUpdated?: string;
  failedCards?: string[];
};

export function DashboardAutoRefresh({ enabled, lastUpdated }: { enabled: boolean; lastUpdated?: string }) {
  const router = useRouter();
  const lastSeenRef = useRef(lastUpdated ?? "");
  const isPollingRef = useRef(false);
  const [status, setStatus] = useState<"idle" | "checking" | "updated" | "error">("idle");

  useEffect(() => {
    lastSeenRef.current = lastUpdated ?? lastSeenRef.current;
  }, [lastUpdated]);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    async function pollDashboardCache() {
      if (document.visibilityState === "hidden" || isPollingRef.current) {
        return;
      }

      isPollingRef.current = true;
      setStatus("checking");

      try {
        const response = await fetch("/api/dashboard/updates", {
          cache: "no-store",
          headers: { Accept: "application/json" },
        });

        if (!response.ok) {
          setStatus("error");
          return;
        }

        const data = (await response.json()) as DashboardUpdatesResponse;
        const nextUpdated = data.lastUpdated ?? "";

        if (data.ok && nextUpdated && nextUpdated !== lastSeenRef.current) {
          lastSeenRef.current = nextUpdated;
          setStatus("updated");
          router.refresh();
          return;
        }

        setStatus("idle");
      } catch (error) {
        console.warn("MailOdi dashboard DB poll skipped", error);
        setStatus("error");
      } finally {
        isPollingRef.current = false;
      }
    }

    const intervalId = window.setInterval(pollDashboardCache, 25_000);
    const warmupId = window.setTimeout(pollDashboardCache, 12_000);

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void pollDashboardCache();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.clearInterval(intervalId);
      window.clearTimeout(warmupId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [enabled, router]);

  if (!enabled) {
    return null;
  }

  return (
    <span className={`dashboardLiveStatus ${status}`} aria-live="polite">
      {status === "checking" ? "Checking MailOdi DB" : status === "updated" ? "Dashboard updated" : status === "error" ? "Live check delayed" : "Live from Neon"}
    </span>
  );
}
