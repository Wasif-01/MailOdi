"use client";

import { useSyncExternalStore } from "react";
import { formatGmailTimestamp } from "@/lib/message-timestamps";

export function MessageTimestamp({ value }: { value: string | null }) {
  const label = useSyncExternalStore(
    () => () => undefined,
    () => formatGmailTimestamp(value),
    () => null,
  );

  if (!label) return null;

  return <time dateTime={value ?? undefined}>{label}</time>;
}
