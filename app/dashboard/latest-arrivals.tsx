"use client";

import { useState } from "react";
import { isGmailTimestampToday, sortByGmailInternalDate } from "@/lib/message-timestamps";
import { MessageTimestamp, useBrowserHydrated } from "./message-timestamp";
import { OpenInGmail } from "./open-in-gmail";

export type LatestArrivalItem = {
  id: number;
  gmailMessageId: string | null;
  gmailThreadId: string | null;
  subject: string;
  sender: string;
  snippet: string;
  score: number | null;
  priorityReason: string | null;
  trustReason: string | null;
  suggestedAction: string | null;
  gmailInternalDate: string | null;
};

type LatestArrivalsProps = {
  messages: LatestArrivalItem[];
};

function getScoreLabel(score: number | null) {
  return typeof score === "number" ? `AI ${score}` : "AI pending";
}

function getShortReason(message: LatestArrivalItem) {
  return message.priorityReason ?? message.trustReason ?? message.suggestedAction ?? "New Gmail arrival.";
}

export function LatestArrivals({ messages }: LatestArrivalsProps) {
  const [visibleCount, setVisibleCount] = useState(5);
  const [selected, setSelected] = useState<LatestArrivalItem | null>(null);
  const hydrated = useBrowserHydrated();
  const todayMessages = hydrated
    ? sortByGmailInternalDate(messages
        .filter((message) => isGmailTimestampToday(message.gmailInternalDate))
        .map((message) => ({ ...message, gmail_internal_date: message.gmailInternalDate })))
    : [];
  const visibleMessages = todayMessages.slice(0, visibleCount);
  const remainingCount = Math.max(todayMessages.length - visibleCount, 0);
  const hasMore = remainingCount > 0;

  return (
    <section className="dashboardPanel latestPanel">
      <div className="panelHeader compact">
        <div>
          <p className="dashboardEyebrow">Newest</p>
          <h2>Latest arrivals</h2>
        </div>
        <span className="liveStatus">Auto refresh</span>
      </div>

      {!hydrated ? (
        <div className="latestArrivalEmpty" aria-live="polite">
          <strong>Loading local message times</strong>
        </div>
      ) : visibleMessages.length > 0 ? (
        <>
          <div className="latestArrivalRows">
            {visibleMessages.map((message, index) => (
              <button className="latestArrivalRow" type="button" onClick={() => setSelected(message)} key={message.id}>
                <span className="latestArrivalIndex">{String(index + 1).padStart(2, "0")}</span>
                <span className="latestArrivalMain">
                  <strong>{message.subject}</strong>
                  <small>{message.sender}</small>
                  <em>{getShortReason(message)}</em>
                </span>
                <span className="latestArrivalMeta">
                  <b>{getScoreLabel(message.score)}</b>
                  <small><MessageTimestamp value={message.gmailInternalDate} /></small>
                </span>
              </button>
            ))}
          </div>

          {hasMore ? (
            <button className="latestMoreButton" type="button" onClick={() => setVisibleCount((count) => count + 5)}>
              More ({remainingCount})
            </button>
          ) : null}
        </>
      ) : (
        <div className="latestArrivalEmpty">
          <strong>No new arrivals today</strong>
          <p>MailOdi will show today&apos;s new Gmail arrivals here as they are saved to Neon.</p>
        </div>
      )}

      {selected ? (
        <div className="latestDrawerOverlay" role="presentation" onClick={() => setSelected(null)}>
          <section className="latestDrawer" role="dialog" aria-modal="true" aria-label="Latest arrival details" onClick={(event) => event.stopPropagation()}>
            <div className="latestDrawerHeader">
              <div>
                <p className="dashboardEyebrow">Email detail</p>
                <h3>{selected.subject}</h3>
                <span>{selected.sender}</span>
                <MessageTimestamp value={selected.gmailInternalDate} />
              </div>
              <button type="button" onClick={() => setSelected(null)} aria-label="Close email detail">Close</button>
            </div>
            <p className="latestDrawerSnippet">{selected.snippet || "No preview available."}</p>
            <div className="latestDrawerMeta">
              <span>{getScoreLabel(selected.score)}</span>
              {selected.suggestedAction ? <span>{selected.suggestedAction}</span> : null}
              <OpenInGmail gmailMessageId={selected.gmailMessageId} gmailThreadId={selected.gmailThreadId} />
            </div>
            {selected.priorityReason ? <p><strong>MailOdi:</strong> {selected.priorityReason}.</p> : null}
            {selected.trustReason ? <p><strong>Trust:</strong> {selected.trustReason}.</p> : null}
          </section>
        </div>
      ) : null}
    </section>
  );
}
