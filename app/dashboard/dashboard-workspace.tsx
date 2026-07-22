"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type MouseEvent as ReactMouseEvent, type ReactNode } from "react";
import { MailodiLogo } from "@/components/mailodi-logo";
import { EmailReaderPane, type EmailReaderMessage, isMessageUnread } from "./email-reader-workspace";
import { MessageTimestamp } from "./message-timestamp";

export type DashboardInboxMessage = EmailReaderMessage & {
  actionLabel: string;
};

export type DashboardInboxFilter = "all" | "urgent" | "blocked" | "reviewed";

export function filterDashboardMessages(messages: DashboardInboxMessage[], query: string, filter: DashboardInboxFilter) {
  const normalizedQuery = query.trim().toLowerCase();

  return messages.filter((message) => {
    const matchesFilter = filter === "all"
      || (filter === "urgent" && (message.priorityScore ?? 0) >= 75)
      || (filter === "blocked" && message.replyBlocked)
      || (filter === "reviewed" && message.reviewed);
    if (!matchesFilter) return false;
    if (!normalizedQuery) return true;

    return [message.senderName, message.senderEmail, message.subject, message.snippet]
      .filter(Boolean)
      .some((value) => value?.toLowerCase().includes(normalizedQuery));
  });
}

export function getSelectedDashboardMessage(messages: DashboardInboxMessage[], selectedId: number | null) {
  return messages.find((message) => message.id === selectedId) ?? messages[0] ?? null;
}

export function getDashboardRailTarget(href: string | null) {
  if (href === "#digest") return "digest";
  if (href === "#followups") return "followups";
  return null;
}

export function getDashboardIntelligence(message: DashboardInboxMessage) {
  return [
    message.priorityReason ? { label: "Summary", value: message.priorityReason } : null,
    message.suggestedAction ? { label: "Action", value: message.suggestedAction } : null,
    message.actionLabel && message.actionLabel !== message.suggestedAction ? { label: "Suggested", value: message.actionLabel } : null,
    message.trustReason || message.trustLabel ? { label: "Trust", value: message.trustReason ?? message.trustLabel ?? "" } : null,
  ].filter((item): item is { label: string; value: string } => item !== null);
}

function getScoreTone(score: number | null) {
  if ((score ?? 0) >= 75) return "high";
  if ((score ?? 0) >= 55) return "medium";
  return "low";
}

export function DashboardWorkspace({
  messages,
  actionCount,
  analyzedLabel,
  resolvedCount,
  showResolved,
  gmailStatus,
  gmailAction,
  sidebar,
  topBarEnd,
  notices,
  emptyReader,
  rightRail,
}: {
  messages: DashboardInboxMessage[];
  actionCount: number;
  analyzedLabel: string;
  resolvedCount: number;
  showResolved: boolean;
  gmailStatus: string;
  gmailAction: { href: string; label: string };
  sidebar: ReactNode;
  topBarEnd: ReactNode;
  notices: ReactNode;
  emptyReader: ReactNode;
  rightRail: ReactNode;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<DashboardInboxFilter>("all");
  const [selectedId, setSelectedId] = useState<number | null>(messages[0]?.id ?? null);
  const [mobileReaderOpen, setMobileReaderOpen] = useState(false);
  const [mobileRailTarget, setMobileRailTarget] = useState<"digest" | "followups" | null>(null);
  const [intelligencePreview, setIntelligencePreview] = useState<{ message: DashboardInboxMessage; left: number; top: number } | null>(null);
  const intelligenceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const railCloseRef = useRef<HTMLButtonElement>(null);
  const railTriggerRef = useRef<HTMLAnchorElement | null>(null);
  const visibleMessages = useMemo(() => filterDashboardMessages(messages, query, filter), [filter, messages, query]);
  const selectedMessage = getSelectedDashboardMessage(visibleMessages, selectedId);

  function selectMessage(message: DashboardInboxMessage) {
    setSelectedId(message.id);
    setMobileReaderOpen(true);
  }

  useEffect(() => () => {
    if (intelligenceTimer.current) clearTimeout(intelligenceTimer.current);
  }, []);

  useEffect(() => {
    if (!mobileRailTarget) return;
    railCloseRef.current?.focus();
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      event.preventDefault();
      setMobileRailTarget(null);
      window.requestAnimationFrame(() => railTriggerRef.current?.focus());
    }
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [mobileRailTarget]);

  function handleSidebarNavigation(event: ReactMouseEvent<HTMLElement>) {
    const anchor = (event.target as HTMLElement).closest<HTMLAnchorElement>("a[href]");
    const railTarget = getDashboardRailTarget(anchor?.getAttribute("href") ?? null);
    if (!anchor || !railTarget || !window.matchMedia("(max-width: 1179px)").matches) return;
    event.preventDefault();
    railTriggerRef.current = anchor;
    setMobileReaderOpen(false);
    setMobileRailTarget(railTarget);
    window.history.replaceState(null, "", `#${railTarget}`);
  }

  function closeMobileRail() {
    setMobileRailTarget(null);
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    window.requestAnimationFrame(() => railTriggerRef.current?.focus());
  }

  function clearIntelligenceTimer() {
    if (intelligenceTimer.current) clearTimeout(intelligenceTimer.current);
    intelligenceTimer.current = null;
  }

  function showIntelligence(message: DashboardInboxMessage, row: HTMLElement, delayed: boolean) {
    if (getDashboardIntelligence(message).length === 0 || window.matchMedia("(hover: none), (max-width: 720px)").matches) return;
    clearIntelligenceTimer();
    const open = () => {
      const rect = row.getBoundingClientRect();
      const width = 340;
      const height = 270;
      const preferredLeft = rect.right + 10;
      const left = Math.max(8, Math.min(preferredLeft, window.innerWidth - width - 8));
      const top = Math.max(8, Math.min(rect.top - 8, window.innerHeight - height - 8));
      setIntelligencePreview({ message, left, top });
    };
    if (delayed) intelligenceTimer.current = setTimeout(open, 220);
    else open();
  }

  function scheduleIntelligenceClose() {
    clearIntelligenceTimer();
    intelligenceTimer.current = setTimeout(() => setIntelligencePreview(null), 120);
  }

  return (
    <main className={`mailWorkspace ${mobileReaderOpen ? "readerOpen" : ""} ${mobileRailTarget ? `railOpen rail-${mobileRailTarget}` : ""}`}>
      <header className="mailWorkspaceTopbar">
        <Link href="/" className="mailWorkspaceBrand" aria-label="MailOdi home"><MailodiLogo priority /></Link>
        <label className="mailWorkspaceSearch" aria-label="Filter loaded emails">
          <span aria-hidden="true">⌕</span>
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search loaded emails, contacts, subjects…" type="search" />
        </label>
        <div className="mailWorkspaceTopbarEnd">
          <a className={`mailWorkspaceGmail ${gmailStatus}`} href={gmailAction.href}><span aria-hidden="true">●</span>{gmailAction.label}</a>
          {topBarEnd}
        </div>
      </header>

      <aside className="mailWorkspaceSidebar" onClick={handleSidebarNavigation}>{sidebar}</aside>

      <section id="priorities" className="mailWorkspaceInbox" aria-label="Priority inbox">
        <header className="mailInboxHeader">
          <div><h1>{showResolved ? "Removed" : "Inbox"}</h1><span>{messages.length}</span></div>
          <a href={showResolved ? "/dashboard" : "/dashboard?view=resolved"}>{showResolved ? "Active" : `Removed ${resolvedCount}`}</a>
        </header>
        <div className="mailInboxStats" aria-label="Inbox statistics">
          <div><strong>{actionCount}</strong><span>Urgent</span></div>
          <div><strong>{analyzedLabel}</strong><span>Analyzed</span></div>
          <div><strong>{messages.length > 0 ? "2.5h" : "0h"}</strong><span>Saved</span></div>
        </div>
        <div className="mailInboxFilters" role="toolbar" aria-label="Filter loaded emails">
          {(["all", "urgent", "blocked", "reviewed"] as const).map((value) => (
            <button className={filter === value ? "active" : ""} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)} key={value}>
              {value[0].toUpperCase() + value.slice(1)}
            </button>
          ))}
        </div>
        <div className="mailInboxGroupLabel"><span aria-hidden="true">●</span>{showResolved ? "Removed priorities" : "Action needed"}</div>
        <div className="mailInboxRows">
          {visibleMessages.length > 0 ? visibleMessages.map((message) => (
            <button
              className={`mailInboxRow ${selectedMessage?.id === message.id ? "active" : ""} ${isMessageUnread(message.labels) ? "unread" : ""}`}
              type="button"
              onClick={() => selectMessage(message)}
              onPointerEnter={(event) => showIntelligence(message, event.currentTarget, true)}
              onPointerLeave={scheduleIntelligenceClose}
              onFocus={(event) => showIntelligence(message, event.currentTarget, false)}
              onBlur={scheduleIntelligenceClose}
              aria-current={selectedMessage?.id === message.id ? "true" : undefined}
              aria-describedby={intelligencePreview?.message.id === message.id ? `mail-intelligence-${message.id}` : undefined}
              aria-label={`Read ${message.subject?.trim() || "email without a subject"} from ${message.senderName ?? message.senderEmail ?? "unknown sender"}`}
              key={message.id}
            >
              <span className={`mailInboxPriorityDot ${getScoreTone(message.priorityScore)}`} aria-label={`${message.priorityScore ?? 0} priority score`}></span>
              <span className="mailInboxRowBody">
                <span className="mailInboxRowTop"><strong>{message.senderName ?? message.senderEmail ?? "Unknown sender"}</strong><b>{message.priorityScore !== null ? `AI ${message.priorityScore}` : "AI pending"}</b></span>
                <span className="mailInboxSubject">{message.subject?.trim() || "No subject"}</span>
                <span className="mailInboxPreview">{message.snippet ?? message.actionLabel}</span>
                <small><MessageTimestamp value={message.timestamp} /></small>
              </span>
            </button>
          )) : (
            <div className="mailInboxEmpty"><strong>No matching loaded emails</strong><p>Try another search or inbox filter.</p></div>
          )}
        </div>
      </section>

      {intelligencePreview ? (
        <aside
          className="mailIntelligencePreview"
          id={`mail-intelligence-${intelligencePreview.message.id}`}
          role="tooltip"
          style={{ left: intelligencePreview.left, top: intelligencePreview.top }}
          onPointerEnter={clearIntelligenceTimer}
          onPointerLeave={scheduleIntelligenceClose}
        >
          <h2><span aria-hidden="true">🧠</span> MailOdi Intelligence</h2>
          <dl>
            {getDashboardIntelligence(intelligencePreview.message).map((item) => <div className={item.label === "Action" ? "important" : ""} key={item.label}><dt>{item.label}</dt><dd>{item.value}</dd></div>)}
          </dl>
        </aside>
      ) : null}

      <section className="mailWorkspaceReader" aria-label="Selected email">
        {notices}
        {selectedMessage ? <EmailReaderPane message={selectedMessage} onClose={() => setMobileReaderOpen(false)} /> : emptyReader}
      </section>

      <aside className="mailWorkspaceRail" aria-label="MailOdi intelligence">
        <button ref={railCloseRef} className="mailWorkspaceRailClose" type="button" onClick={closeMobileRail}>Back to dashboard</button>
        {rightRail}
      </aside>
    </main>
  );
}
