"use client";

import { useMemo, useState } from "react";

export type WaitlistSubscriber = {
  id: number;
  email: string;
  source: string;
  created_at: string;
};

type WaitlistDashboardProps = {
  subscribers: WaitlistSubscriber[];
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  }).format(new Date(value));
}

function toCsv(subscribers: WaitlistSubscriber[]) {
  const rows = [
    ["email", "source", "joined_at"],
    ...subscribers.map((subscriber) => [
      subscriber.email,
      subscriber.source,
      subscriber.created_at,
    ]),
  ];

  return rows
    .map((row) =>
      row
        .map((cell) => `"${String(cell).replaceAll('"', '""')}"`)
        .join(","),
    )
    .join("\n");
}

export default function WaitlistDashboard({ subscribers }: WaitlistDashboardProps) {
  const [query, setQuery] = useState("");
  const [copied, setCopied] = useState(false);

  const filteredSubscribers = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    if (!normalizedQuery) {
      return subscribers;
    }

    return subscribers.filter((subscriber) => {
      return (
        subscriber.email.toLowerCase().includes(normalizedQuery) ||
        subscriber.source.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [query, subscribers]);

  const sourceCounts = useMemo(() => {
    const counts = new Map<string, number>();

    for (const subscriber of subscribers) {
      counts.set(subscriber.source, (counts.get(subscriber.source) ?? 0) + 1);
    }

    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [subscribers]);

  async function copyEmails() {
    const emails = filteredSubscribers.map((subscriber) => subscriber.email).join("\n");

    if (!emails) return;

    await navigator.clipboard.writeText(emails);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  function downloadCsv() {
    const csv = toCsv(filteredSubscribers);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");

    anchor.href = url;
    anchor.download = "mailodi-waitlist.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <>
      <div className="adminInsightGrid">
        <div className="adminInsightCard">
          <span>Search result</span>
          <strong>{filteredSubscribers.length}</strong>
          <p>matching subscriber{filteredSubscribers.length === 1 ? "" : "s"}</p>
        </div>
        <div className="adminInsightCard adminSourceCard">
          <span>Sources</span>
          <div className="sourceList">
            {sourceCounts.length > 0 ? (
              sourceCounts.map(([source, count]) => (
                <div key={source}>
                  <strong>{source}</strong>
                  <em>{count}</em>
                </div>
              ))
            ) : (
              <p>No source data yet.</p>
            )}
          </div>
        </div>
      </div>

      <div className="adminControls">
        <label className="adminSearch">
          <span>Search subscribers</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by email or source"
          />
        </label>
        <div className="adminActions">
          <button type="button" onClick={copyEmails} disabled={filteredSubscribers.length === 0}>
            {copied ? "Copied" : "Copy Emails"}
          </button>
          <button type="button" onClick={downloadCsv} disabled={filteredSubscribers.length === 0}>
            Export CSV
          </button>
        </div>
      </div>

      <div className="adminTableWrap">
        <table className="adminTable">
          <thead>
            <tr>
              <th>Email</th>
              <th>Source</th>
              <th>Joined</th>
            </tr>
          </thead>
          <tbody>
            {filteredSubscribers.map((subscriber) => (
              <tr key={subscriber.id}>
                <td>
                  <strong>{subscriber.email}</strong>
                </td>
                <td>
                  <span className="sourcePill">{subscriber.source}</span>
                </td>
                <td>{formatDate(subscriber.created_at)}</td>
              </tr>
            ))}
            {filteredSubscribers.length === 0 ? (
              <tr>
                <td colSpan={3}>
                  <div className="adminEmptyState">
                    <strong>{subscribers.length === 0 ? "No subscribers yet." : "No matching subscribers."}</strong>
                    <span>
                      {subscribers.length === 0
                        ? "Once someone joins from the landing page, they will appear here."
                        : "Try a different email or source search."}
                    </span>
                  </div>
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </>
  );
}


