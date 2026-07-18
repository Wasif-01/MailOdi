"use client";

import { useSyncExternalStore } from "react";
import { formatGmailTimestamp } from "@/lib/message-timestamps";

const subscribeToBrowser = () => () => undefined;

export function useBrowserHydrated() {
  return useSyncExternalStore(
    subscribeToBrowser,
    () => true,
    () => false,
  );
}

export function MessageTimestamp({ value }: { value: string | null }) {
  const label = useSyncExternalStore(
    subscribeToBrowser,
    () => formatGmailTimestamp(value),
    () => null,
  );

  if (!label) return null;

  return <time dateTime={value ?? undefined}>{label}</time>;
}
