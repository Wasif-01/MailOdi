"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { MailodiLogo } from "@/components/mailodi-logo";
import { PendingLink } from "@/components/pending-link";
import { EmailReaderPane, type EmailReaderMessage, isMessageUnread } from "./email-reader-workspace";
import { MessageTimestamp } from "./message-timestamp";
import {
  closeDashboardMobileReader,
  getDashboardReaderReturnLabel,
  isDashboardMobileReaderOpen,
  openDashboardMobileReader,
  resolveDashboardView,
  type DashboardMobileReaderState,
  type DashboardView,
} from "./dashboard-view";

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

export function isDashboardMessageVisuallyUnread(message: DashboardInboxMessage, viewedMessageIds: ReadonlySet<number>) {
  return isMessageUnread(message.labels) && message.viewedAt === null && !viewedMessageIds.has(message.id);
}

export function addOptimisticViewedMessageId(current: Set<number>, messageId: number) {
  if (current.has(messageId)) return current;
  const next = new Set(current);
  next.add(messageId);
  return next;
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
  viewLabel = "Inbox",
  view = "priorities",
  viewSummary = null,
  viewFooter = null,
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
  viewLabel?: string;
  view?: DashboardView;
  viewSummary?: ReactNode;
  viewFooter?: ReactNode;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<DashboardInboxFilter>("all");
  const [selectedId, setSelectedId] = useState<number | null>(messages[0]?.id ?? null);
  const [mobileReader, setMobileReader] = useState<DashboardMobileReaderState>(() => ({
    open: false,
    originView: resolveDashboardView(view),
  }));
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [viewedMessageIds, setViewedMessageIds] = useState<Set<number>>(() => new Set());
  const [showNotices, setShowNotices] = useState(Boolean(notices));
  const [intelligencePreview, setIntelligencePreview] = useState<{ message: DashboardInboxMessage; left: number; top: number } | null>(null);
  const intelligenceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const selectedRowRef = useRef<HTMLButtonElement | null>(null);
  const visibleMessages = useMemo(() => filterDashboardMessages(messages, query, filter), [filter, messages, query]);
  const resolvedView = resolveDashboardView(view);
  const mobileReaderOpen = isDashboardMobileReaderOpen(mobileReader, resolvedView);
  const selectedMessage = getSelectedDashboardMessage(visibleMessages, selectedId);
  const readerMessage = selectedMessage && viewedMessageIds.has(selectedMessage.id)
    ? { ...selectedMessage, labels: selectedMessage.labels.filter((label) => label.toUpperCase() !== "UNREAD") }
    : selectedMessage;

  function selectMessage(message: DashboardInboxMessage, row: HTMLButtonElement) {
    selectedRowRef.current = row;
    setSelectedId(message.id);
    setViewedMessageIds((current) => addOptimisticViewedMessageId(current, message.id));
    if (message.viewedAt === null && !viewedMessageIds.has(message.id)) {
      void fetch(`/api/gmail/messages/${message.id}/viewed`, {
        method: "POST",
        headers: { "content-type": "application/json" },
      }).then((response) => {
        if (!response.ok) throw new Error(`Viewed update failed with status ${response.status}`);
      }).catch((error) => {
        console.error("MailOdi could not persist the viewed state.", error);
      });
    }
    setMobileReader(openDashboardMobileReader(resolvedView));
  }

  function closeMobileReader() {
    setMobileReader(closeDashboardMobileReader);
    window.requestAnimationFrame(() => selectedRowRef.current?.focus());
  }

  useEffect(() => () => {
    if (intelligenceTimer.current) clearTimeout(intelligenceTimer.current);
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      event.preventDefault();
      setMobileMenuOpen(false);
      window.requestAnimationFrame(() => menuButtonRef.current?.focus());
    }
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [mobileMenuOpen]);

  useEffect(() => {
    if (!showNotices) return;
    const timer = window.setTimeout(() => setShowNotices(false), 4000);
    return () => window.clearTimeout(timer);
  }, [showNotices]);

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
    <main className={`mailWorkspace view-${resolvedView} ${mobileReaderOpen ? "readerOpen" : ""} ${mobileMenuOpen ? "menuOpen" : ""}`}>
      <header className="mailWorkspaceTopbar">
        <button
          ref={menuButtonRef}
          className="mailWorkspaceMenuButton"
          type="button"
          aria-label="Open navigation menu"
          aria-expanded={mobileMenuOpen}
          onClick={() => setMobileMenuOpen(true)}
        ><span></span><span></span><span></span></button>
        <Link href="/" className="mailWorkspaceBrand" aria-label="MailOdi home"><MailodiLogo priority /></Link>
        <label className="mailWorkspaceSearch" aria-label="Filter loaded emails">
          <span aria-hidden="true">⌕</span>
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search loaded emails, contacts, subjects…" type="search" />
        </label>
        <div className="mailWorkspaceTopbarEnd">
          <PendingLink className={`mailWorkspaceGmail ${gmailStatus}`} href={gmailAction.href} loadingLabel="new Gmail"><span aria-hidden="true">●</span>{gmailAction.label}</PendingLink>
          {topBarEnd}
        </div>
      </header>

      <button className="mailWorkspaceMenuBackdrop" type="button" aria-label="Close navigation menu" onClick={() => setMobileMenuOpen(false)} />
      <aside
        className="mailWorkspaceSidebar"
        aria-label="MailOdi menu"
        onClick={(event) => {
          if (!(event.target as Element).closest(".pendingLink")) setMobileMenuOpen(false);
        }}
      >
        <div className="mailWorkspaceMenuHeading"><strong>Menu</strong><button type="button" aria-label="Close navigation menu" onClick={() => setMobileMenuOpen(false)}>×</button></div>
        <PendingLink className={`mailWorkspaceMenuGmail ${gmailStatus}`} href={gmailAction.href} loadingLabel="new Gmail">{gmailAction.label}</PendingLink>
        {sidebar}
      </aside>

      <section id="priorities" className="mailWorkspaceInbox" aria-label="Priority inbox">
        <header className="mailInboxHeader">
          <div><h1>{showResolved ? "Removed" : viewLabel}</h1><span>{resolvedView === "digest" ? `${actionCount} urgent` : messages.length}</span></div>
          {resolvedView === "priorities" || resolvedView === "resolved" ? (
            <PendingLink href={showResolved ? "/dashboard" : "/dashboard?view=resolved"} loadingLabel={showResolved ? "active messages" : "removed messages"}>{showResolved ? "Active" : `Removed ${resolvedCount}`}</PendingLink>
          ) : null}
        </header>
        <div className="mailInboxStats" aria-label="Inbox statistics">
          <div><strong>{actionCount}</strong><span>Urgent</span></div>
          <div><strong>{analyzedLabel}</strong><span>Analyzed</span></div>
          <div><strong>{messages.length > 0 ? "2.5h" : "0h"}</strong><span>Saved</span></div>
        </div>
        {viewSummary}
        <div className="mailInboxFilters" role="toolbar" aria-label="Filter loaded emails">
          {(["all", "urgent", "blocked", "reviewed"] as const).map((value) => (
            <button className={filter === value ? "active" : ""} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)} key={value}>
              {value[0].toUpperCase() + value.slice(1)}
            </button>
          ))}
        </div>
        <div className="mailInboxGroupLabel">
          <span aria-hidden="true">●</span>
          {showResolved ? "Removed priorities" : resolvedView === "digest" ? "Top priorities" : resolvedView === "latest" ? "Newest messages" : resolvedView === "follow-ups" ? "Follow-ups" : "Action needed"}
        </div>
        <div className="mailInboxRows">
          {visibleMessages.length > 0 ? visibleMessages.map((message) => (
            <button
              className={`mailInboxRow ${selectedMessage?.id === message.id ? "active" : ""} ${isDashboardMessageVisuallyUnread(message, viewedMessageIds) ? "unread" : "viewed"}`}
              type="button"
              onClick={(event) => selectMessage(message, event.currentTarget)}
              onPointerEnter={(event) => showIntelligence(message, event.currentTarget, true)}
              onPointerLeave={scheduleIntelligenceClose}
              onFocus={(event) => showIntelligence(message, event.currentTarget, false)}
              onBlur={scheduleIntelligenceClose}
              aria-current={selectedMessage?.id === message.id ? "true" : undefined}
              aria-describedby={intelligencePreview?.message.id === message.id ? `mail-intelligence-${message.id}` : undefined}
              aria-label={`${isDashboardMessageVisuallyUnread(message, viewedMessageIds) ? "Unread in MailOdi. " : "Viewed in MailOdi. "}Read ${message.subject?.trim() || "email without a subject"} from ${message.senderName ?? message.senderEmail ?? "unknown sender"}`}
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
            <div className="mailInboxEmpty">
              <strong>{resolvedView === "follow-ups" ? "No follow-ups found" : resolvedView === "latest" ? "No synced arrivals found" : resolvedView === "digest" ? "No digest messages found" : "No matching loaded emails"}</strong>
              <p>{query || filter !== "all" ? "Try another search or inbox filter." : resolvedView === "follow-ups" ? "No stored messages currently carry a follow-up priority." : "Check Gmail when you want to look for newly stored messages."}</p>
            </div>
          )}
        </div>
        {viewFooter}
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
        {showNotices ? <div className="mailWorkspaceToast" role="status">{notices}</div> : null}
        {readerMessage ? <EmailReaderPane message={readerMessage} onClose={closeMobileReader} backLabel={getDashboardReaderReturnLabel(resolvedView)} /> : emptyReader}
      </section>

      <aside className="mailWorkspaceRail" aria-label="MailOdi intelligence">
        {rightRail}
      </aside>
    </main>
  );
}
