"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

type LiveSyncResponse = {
  ok: boolean;
  newMessageCount?: number;
  notificationCount?: number;
  limitReached?: boolean;
};

export function DashboardAutoRefresh({ enabled }: { enabled: boolean }) {
  const router = useRouter();
  const isSyncingRef = useRef(false);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    async function checkForNewMail() {
      if (document.visibilityState === "hidden" || isSyncingRef.current) {
        return;
      }

      isSyncingRef.current = true;

      try {
        const response = await fetch("/api/gmail/live", {
          cache: "no-store",
          headers: { Accept: "application/json" },
        });

        if (!response.ok) {
          return;
        }

        const data = (await response.json()) as LiveSyncResponse;

        if (data.ok && ((data.newMessageCount ?? 0) > 0 || (data.notificationCount ?? 0) > 0)) {
          router.refresh();
        }
      } catch (error) {
        console.warn("Mailodi live refresh skipped", error);
      } finally {
        isSyncingRef.current = false;
      }
    }

    const intervalId = window.setInterval(checkForNewMail, 30_000);
    const refreshIntervalId = window.setInterval(() => {
      if (document.visibilityState !== "hidden") {
        router.refresh();
      }
    }, 60_000);

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void checkForNewMail();
        router.refresh();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    const warmupId = window.setTimeout(checkForNewMail, 8_000);

    return () => {
      window.clearInterval(intervalId);
      window.clearInterval(refreshIntervalId);
      window.clearTimeout(warmupId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [enabled, router]);

  return null;
}
