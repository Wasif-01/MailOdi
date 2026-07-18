export type MessageTimestampRecord = {
  gmail_internal_date?: string | null;
  internal_date?: string | null;
  received_at?: string | null;
};

export function getGmailMessageDate(message: MessageTimestampRecord) {
  return message.gmail_internal_date ?? message.internal_date ?? message.received_at ?? null;
}

function getDateParts(value: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    day: "numeric",
    month: "numeric",
    timeZone,
    year: "numeric",
  }).formatToParts(value);

  return Object.fromEntries(parts.map((part) => [part.type, part.value]));
}

function getCalendarDayNumber(value: Date, timeZone: string) {
  const parts = getDateParts(value, timeZone);
  return Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day)) / 86_400_000;
}

export function formatGmailTimestamp(
  value: string | Date | null | undefined,
  options: { now?: Date; timeZone?: string } = {},
) {
  if (!value) return null;

  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  const now = options.now ?? new Date();
  const timeZone = options.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
  const dayDifference = getCalendarDayNumber(now, timeZone) - getCalendarDayNumber(date, timeZone);
  const time = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone,
  }).format(date);

  if (dayDifference === 0) return `Today, ${time}`;
  if (dayDifference === 1) return `Yesterday, ${time}`;

  const dateParts = getDateParts(date, timeZone);
  const nowParts = getDateParts(now, timeZone);

  if (dateParts.year === nowParts.year) {
    const monthDay = new Intl.DateTimeFormat("en-US", {
      day: "numeric",
      month: "short",
      timeZone,
    }).format(date);
    return `${monthDay}, ${time}`;
  }

  return new Intl.DateTimeFormat("en-US", {
    day: "numeric",
    month: "short",
    timeZone,
    year: "numeric",
  }).format(date);
}

export function isGmailTimestampToday(
  value: string | Date | null | undefined,
  options: { now?: Date; timeZone?: string } = {},
) {
  if (!value) return false;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return false;
  const now = options.now ?? new Date();
  const timeZone = options.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
  return getCalendarDayNumber(now, timeZone) === getCalendarDayNumber(date, timeZone);
}

export function sortByGmailInternalDate<T extends MessageTimestampRecord>(messages: T[]) {
  return [...messages].sort((left, right) => {
    const leftDate = getGmailMessageDate(left);
    const rightDate = getGmailMessageDate(right);
    const leftTime = leftDate ? new Date(leftDate).getTime() : Number.NEGATIVE_INFINITY;
    const rightTime = rightDate ? new Date(rightDate).getTime() : Number.NEGATIVE_INFINITY;
    return rightTime - leftTime;
  });
}
