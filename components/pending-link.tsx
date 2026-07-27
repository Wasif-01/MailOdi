"use client";

import { useTransition, type MouseEvent, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export function shouldHandlePendingNavigation(event: {
  defaultPrevented: boolean;
  button: number;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
}) {
  return !event.defaultPrevented
    && event.button === 0
    && !event.metaKey
    && !event.ctrlKey
    && !event.shiftKey
    && !event.altKey;
}

export function PendingLink({
  href,
  children,
  className,
  loadingLabel,
}: {
  href: string;
  children: ReactNode;
  className?: string;
  loadingLabel?: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const pending = isPending;
  const label = loadingLabel ?? (typeof children === "string" ? children : "destination");

  function navigate(event: MouseEvent<HTMLAnchorElement>) {
    if (!shouldHandlePendingNavigation(event)) return;

    event.preventDefault();
    if (pending) return;

    startTransition(() => router.push(href));
  }

  return (
    <Link
      className={`${className ?? ""} pendingLink ${pending ? "isPending" : ""}`.trim()}
      href={href}
      onClick={navigate}
      aria-busy={pending}
      aria-disabled={pending || undefined}
    >
      <span className="pendingLinkContent">{children}</span>
      <span className="pendingLinkStatus" aria-live="polite">
        <span className="mailodiSpinner" aria-hidden="true" />
        <span className="srOnly">{pending ? `Loading ${label}` : ""}</span>
      </span>
    </Link>
  );
}
