"use client";

import { useSyncExternalStore } from "react";

type CommitmentTimingProps = {
  dueDate: string | null;
  kind: string;
  status: string;
};

type CommitmentTimingPresentation = {
  dueState: "overdue" | "today" | "tomorrow" | "soon" | "upcoming" | "none";
  relativeLabel: string;
  statusLabel: string;
  statusTone: "overdue" | "soon" | "upcoming" | "neutral";
};

const subscribe = () => () => undefined;

export function parseCommitmentCalendarDate(value: string | null) {
  if (!value) return null;

  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (dateOnly) {
    const date = new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]));
    if (
      date.getFullYear() === Number(dateOnly[1])
      && date.getMonth() === Number(dateOnly[2]) - 1
      && date.getDate() === Number(dateOnly[3])
    ) return date;
    return null;
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function localDayNumber(value: Date) {
  return Date.UTC(value.getFullYear(), value.getMonth(), value.getDate()) / 86_400_000;
}

export function getCommitmentTimingPresentation(
  dueDate: string | null,
  kind: string,
  status: string,
  now = new Date(),
): CommitmentTimingPresentation {
  const due = parseCommitmentCalendarDate(dueDate);
  const diffDays = due ? localDayNumber(due) - localDayNumber(now) : null;
  const completed = status === "completed";
  const waiting = status === "waiting" || kind === "waiting_on_other";

  let dueState: CommitmentTimingPresentation["dueState"] = "none";
  let relativeLabel = "No due date";

  if (due && diffDays !== null) {
    if (diffDays < 0) {
      dueState = "overdue";
      relativeLabel = `${Math.abs(diffDays)} day${Math.abs(diffDays) === 1 ? "" : "s"} overdue`;
    } else if (diffDays === 0) {
      dueState = "today";
      relativeLabel = "Due today";
    } else if (diffDays === 1) {
      dueState = "tomorrow";
      relativeLabel = "Due tomorrow";
    } else if (diffDays <= 7) {
      dueState = "soon";
      relativeLabel = `Due in ${diffDays} days`;
    } else {
      dueState = "upcoming";
      relativeLabel = new Intl.DateTimeFormat(undefined, {
        day: "numeric",
        month: "short",
        year: due.getFullYear() === now.getFullYear() ? undefined : "numeric",
      }).format(due);
    }
  }

  const statusLabel = completed
    ? "Completed"
    : status === "dismissed"
      ? "Dismissed"
    : waiting
      ? "Waiting on them"
      : dueState === "overdue"
        ? "Overdue"
        : dueState === "today" || dueState === "tomorrow" || dueState === "soon"
          ? "Due soon"
          : "Pending";
  const statusTone = completed || status === "dismissed" || waiting
    ? "neutral"
    : dueState === "overdue"
      ? "overdue"
      : dueState === "today" || dueState === "tomorrow" || dueState === "soon"
        ? "soon"
        : dueState === "upcoming"
          ? "upcoming"
          : "neutral";

  return { dueState, relativeLabel, statusLabel, statusTone };
}

export function getCommitmentNextAction(kind: string, status: string) {
  if (status === "completed" || status === "dismissed") return null;
  if (status === "waiting" || kind === "waiting_on_other") return "Follow up when appropriate";
  return "Review and mark complete";
}

export function CommitmentTiming({ dueDate, kind, status }: CommitmentTimingProps) {
  const hydrated = useSyncExternalStore(subscribe, () => true, () => false);
  const presentation = hydrated
    ? getCommitmentTimingPresentation(dueDate, kind, status)
    : null;
  const fallbackStatus = status === "completed"
    ? "Completed"
    : status === "dismissed"
      ? "Dismissed"
    : status === "waiting" || kind === "waiting_on_other"
      ? "Waiting on them"
      : "Pending";

  return (
    <span className="commitmentTiming">
      <span className={`commitmentStatus ${presentation?.statusTone ?? "neutral"}`}>
        {presentation?.statusLabel ?? fallbackStatus}
      </span>
      {dueDate ? (
        <time dateTime={dueDate}>{presentation?.relativeLabel ?? "Due date"}</time>
      ) : (
        <span className="commitmentNoDueDate">No due date</span>
      )}
    </span>
  );
}
