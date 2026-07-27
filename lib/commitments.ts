import * as chrono from "chrono-node";
import { getSql } from "./db";
import { detectCommitmentRule, inferCommitmentTitle } from "./rules/commitment-score";
import { detectDeadline } from "./rules/deadline-score";
import { getMessageText, includesAny } from "./rules/utils";
import type { GmailMessage, SavedGmailMessage } from "./gmail-messages";

export type CommitmentKind = "user_owes" | "waiting_on_other";
export type CommitmentStatus = "open" | "completed" | "dismissed" | "waiting";
export type CommitmentDueState = "overdue" | "today" | "tomorrow" | "this_week" | "later" | "none";

export type Commitment = {
  id: number;
  user_id: number;
  gmail_message_id: number | null;
  kind: CommitmentKind;
  title: string;
  counterparty: string | null;
  due_date: string | null;
  status: CommitmentStatus;
  confidence: number;
  source_subject: string | null;
  source_snippet: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
};

type CommitmentInput = {
  userId: number;
  gmailMessageId: number | null;
  kind: CommitmentKind;
  title: string;
  counterparty: string | null;
  dueDate: Date | null;
  confidence: number;
  sourceSubject: string | null;
  sourceSnippet: string | null;
};

export type CommitmentCompletionSuggestion = {
  commitment: Commitment;
  message: Pick<GmailMessage, "id" | "subject" | "from_name" | "from_email" | "snippet" | "received_at" | "created_at">;
  reason: string;
};

export type CommitmentSummary = {
  myCommitments: Commitment[];
  waitingOnOthers: Commitment[];
  recentInactive: Commitment[];
  completionSuggestions: CommitmentCompletionSuggestion[];
  openCount: number;
  dueSoonCount: number;
  overdueCount: number;
  dueTodayCount: number;
  dueTomorrowCount: number;
  completedCount: number;
  dismissedCount: number;
};

export const emptyCommitmentSummary: CommitmentSummary = {
  myCommitments: [],
  waitingOnOthers: [],
  recentInactive: [],
  completionSuggestions: [],
  openCount: 0,
  dueSoonCount: 0,
  overdueCount: 0,
  dueTodayCount: 0,
  dueTomorrowCount: 0,
  completedCount: 0,
  dismissedCount: 0,
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object";
}

function toFiniteNumber(value: unknown, fallback = 0) {
  const numberValue = typeof value === "number" ? value : Number(value);
  return Number.isFinite(numberValue) ? numberValue : fallback;
}

function toCommitmentDate(value: unknown) {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.toISOString().slice(0, 10);
  }

  if (typeof value !== "string") return null;
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})/.exec(value.trim());
  if (!dateOnly) return null;

  const date = new Date(Date.UTC(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3])));
  if (
    date.getUTCFullYear() !== Number(dateOnly[1])
    || date.getUTCMonth() !== Number(dateOnly[2]) - 1
    || date.getUTCDate() !== Number(dateOnly[3])
  ) return null;

  return `${dateOnly[1]}-${dateOnly[2]}-${dateOnly[3]}`;
}

function toCommitmentArray(value: unknown): Commitment[] {
  return Array.isArray(value)
    ? value
      .filter((item): item is Record<string, unknown> => isRecord(item))
      .map((item) => ({ ...item, due_date: toCommitmentDate(item.due_date) }) as Commitment)
    : [];
}

function toCompletionSuggestionArray(value: unknown): CommitmentCompletionSuggestion[] {
  if (!Array.isArray(value)) return [];

  return value.filter((item): item is CommitmentCompletionSuggestion => {
    if (!isRecord(item)) return false;
    return isRecord(item.commitment) && isRecord(item.message);
  });
}

export function normalizeCommitmentSummary(value: unknown): CommitmentSummary {
  if (!isRecord(value)) return emptyCommitmentSummary;

  const myCommitments = toCommitmentArray(value.myCommitments);
  const waitingOnOthers = toCommitmentArray(value.waitingOnOthers);
  const recentInactive = toCommitmentArray(value.recentInactive);
  const completionSuggestions = toCompletionSuggestionArray(value.completionSuggestions);
  const derivedOpenCount = myCommitments.length + waitingOnOthers.length;

  return {
    myCommitments,
    waitingOnOthers,
    recentInactive,
    completionSuggestions,
    openCount: toFiniteNumber(value.openCount, derivedOpenCount),
    dueSoonCount: toFiniteNumber(value.dueSoonCount),
    overdueCount: toFiniteNumber(value.overdueCount),
    dueTodayCount: toFiniteNumber(value.dueTodayCount),
    dueTomorrowCount: toFiniteNumber(value.dueTomorrowCount),
    completedCount: toFiniteNumber(value.completedCount, recentInactive.filter((commitment) => commitment.status === "completed").length),
    dismissedCount: toFiniteNumber(value.dismissedCount, recentInactive.filter((commitment) => commitment.status === "dismissed").length),
  };
}

export type ManualCommitmentInput = {
  userId: number;
  kind: CommitmentKind;
  title: string;
  counterparty: string | null;
  dueDate: Date | null;
  sourceSnippet: string | null;
};

let commitmentsTableReady: Promise<void> | null = null;

async function setupCommitmentsTable() {
  const sql = getSql();

  await sql`
    CREATE TABLE IF NOT EXISTS commitments (
      id BIGSERIAL PRIMARY KEY,
      user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      gmail_message_id BIGINT REFERENCES gmail_messages(id) ON DELETE SET NULL,
      kind TEXT NOT NULL DEFAULT 'user_owes',
      title TEXT NOT NULL,
      counterparty TEXT,
      due_date DATE,
      status TEXT NOT NULL DEFAULT 'open',
      confidence INTEGER NOT NULL DEFAULT 70,
      source_subject TEXT,
      source_snippet TEXT,
      completed_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE(user_id, gmail_message_id, title)
    )
  `;

  await sql`ALTER TABLE commitments ADD COLUMN IF NOT EXISTS gmail_message_id BIGINT REFERENCES gmail_messages(id) ON DELETE SET NULL`;
  await sql`ALTER TABLE commitments ADD COLUMN IF NOT EXISTS kind TEXT NOT NULL DEFAULT 'user_owes'`;
  await sql`ALTER TABLE commitments ADD COLUMN IF NOT EXISTS counterparty TEXT`;
  await sql`ALTER TABLE commitments ADD COLUMN IF NOT EXISTS due_date DATE`;
  await sql`ALTER TABLE commitments ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'open'`;
  await sql`ALTER TABLE commitments ADD COLUMN IF NOT EXISTS confidence INTEGER NOT NULL DEFAULT 70`;
  await sql`ALTER TABLE commitments ADD COLUMN IF NOT EXISTS source_subject TEXT`;
  await sql`ALTER TABLE commitments ADD COLUMN IF NOT EXISTS source_snippet TEXT`;
  await sql`ALTER TABLE commitments ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ`;

  await sql`
    CREATE INDEX IF NOT EXISTS commitments_user_status_due_idx
    ON commitments (user_id, status, due_date)
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS commitments_user_kind_idx
    ON commitments (user_id, kind)
  `;
}

export async function ensureCommitmentsTable() {
  commitmentsTableReady ??= setupCommitmentsTable().catch((error) => {
    commitmentsTableReady = null;
    throw error;
  });

  return commitmentsTableReady;
}


function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function nullableText(value: string | null | undefined) {
  const trimmed = value?.trim();
  return trimmed ? trimmed.slice(0, 500) : null;
}

export function parseCommitmentDueDate(value: string | null | undefined, referenceDate = new Date()) {
  const trimmed = value?.trim();
  if (!trimmed) return null;

  const parsed = chrono.parseDate(trimmed, referenceDate, { forwardDate: true });
  return parsed ?? null;
}

export function getCommitmentDueState(value: string | Date | null, referenceDate = new Date()): CommitmentDueState {
  if (!value) return "none";

  const due = startOfDay(value instanceof Date ? value : new Date(value));
  if (Number.isNaN(due.getTime())) return "none";

  const today = startOfDay(referenceDate);
  const diffDays = Math.round((due.getTime() - today.getTime()) / (24 * 60 * 60 * 1000));

  if (diffDays < 0) return "overdue";
  if (diffDays === 0) return "today";
  if (diffDays === 1) return "tomorrow";
  if (diffDays <= 7) return "this_week";
  return "later";
}

function shouldIgnoreForCommitments(message: GmailMessage | SavedGmailMessage, text: string) {
  const email = message.from_email?.toLowerCase() ?? "";

  if (/(^|[._-])(no-?reply|do-?not-?reply|donotreply|noreply|mailer-daemon|postmaster|bounce)(@|[._-])/.test(email)) {
    return true;
  }

  return includesAny(text, [
    "unsubscribe",
    "newsletter",
    "sponsored",
    "advertisement",
    "verification code",
    "otp",
    "one-time code",
    "security alert",
    "new sign-in",
    "password changed",
    "passkey",
    "casino",
    "roulette",
    "jackpot",
    "lottery",
    "betting",
    "gambling",
    "stake.com",
  ]);
}

const completionTerms = [
  "attached",
  "sent",
  "submitted",
  "shared",
  "completed",
  "done",
  "finished",
  "uploaded",
  "delivered",
  "returned",
  "paid",
  "confirmed",
];

function hasCompletionLanguage(message: GmailMessage | SavedGmailMessage) {
  return includesAny(getMessageText({
    subject: message.subject,
    fromEmail: message.from_email,
    fromName: message.from_name,
    snippet: message.snippet,
    labelIds: message.label_ids ?? [],
  }), completionTerms);
}

export function detectCompletionSignalFromMessage(message: GmailMessage | SavedGmailMessage) {
  const text = getMessageText({
    subject: message.subject,
    fromEmail: message.from_email,
    fromName: message.from_name,
    snippet: message.snippet,
    labelIds: message.label_ids ?? [],
  });

  if (!hasCompletionLanguage(message)) {
    return null;
  }

  return {
    title: inferCommitmentTitle(text, message.subject),
    confidence: includesAny(text, ["attached", "submitted", "sent", "done", "completed"]) ? 78 : 65,
    reason: "Later email contains completion language",
  };
}

function commitmentMatchesCompletion(commitment: Commitment, message: GmailMessage) {
  const signal = detectCompletionSignalFromMessage(message);
  if (!signal) return false;

  const counterparty = commitment.counterparty?.toLowerCase() ?? "";
  const sender = `${message.from_name ?? ""} ${message.from_email ?? ""}`.toLowerCase();
  if (counterparty && sender.includes(counterparty)) return true;

  const titleTokens = commitment.title.toLowerCase().split(/\W+/).filter((token) => token.length >= 4);
  const messageText = `${message.subject ?? ""} ${message.snippet ?? ""}`.toLowerCase();
  return titleTokens.some((token) => messageText.includes(token));
}

export function detectCommitmentFromMessage(message: GmailMessage | SavedGmailMessage): CommitmentInput | null {
  const text = [message.subject, message.snippet].filter(Boolean).join(" ").toLowerCase();

  if (!text || shouldIgnoreForCommitments(message, text)) {
    return null;
  }

  const commitment = detectCommitmentRule({
    subject: message.subject,
    fromEmail: message.from_email,
    fromName: message.from_name,
    snippet: message.snippet,
    labelIds: message.label_ids ?? [],
  });

  if (!commitment.hasCommitment || !commitment.kind || !commitment.title) {
    return null;
  }

  const deadline = detectDeadline({
    subject: message.subject,
    fromEmail: message.from_email,
    fromName: message.from_name,
    snippet: message.snippet,
    labelIds: message.label_ids ?? [],
  });

  return {
    userId: message.user_id,
    gmailMessageId: message.id,
    kind: commitment.kind,
    title: commitment.title,
    counterparty: message.from_name ?? message.from_email,
    dueDate: deadline.dueDate,
    confidence: commitment.confidence,
    sourceSubject: message.subject,
    sourceSnippet: message.snippet,
  };
}

export async function upsertCommitmentsFromMessages(messages: SavedGmailMessage[]) {
  await ensureCommitmentsTable();

  const commitments = messages
    .map((message) => detectCommitmentFromMessage(message))
    .filter((commitment): commitment is CommitmentInput => commitment !== null)
    .filter((commitment) => commitment.confidence >= 70);

  if (commitments.length === 0) {
    return [];
  }

  const sql = getSql();
  const savedCommitments: Commitment[] = [];

  for (const commitment of commitments) {
    const [savedCommitment] = (await sql`
      INSERT INTO commitments (
        user_id,
        gmail_message_id,
        kind,
        title,
        counterparty,
        due_date,
        status,
        confidence,
        source_subject,
        source_snippet
      )
      VALUES (
        ${commitment.userId},
        ${commitment.gmailMessageId},
        ${commitment.kind},
        ${commitment.title},
        ${commitment.counterparty},
        ${commitment.dueDate},
        ${commitment.kind === "waiting_on_other" ? "waiting" : "open"},
        ${commitment.confidence},
        ${commitment.sourceSubject},
        ${commitment.sourceSnippet}
      )
      ON CONFLICT (user_id, gmail_message_id, title) DO UPDATE SET
        due_date = COALESCE(EXCLUDED.due_date, commitments.due_date),
        confidence = GREATEST(commitments.confidence, EXCLUDED.confidence),
        counterparty = COALESCE(EXCLUDED.counterparty, commitments.counterparty),
        source_snippet = COALESCE(EXCLUDED.source_snippet, commitments.source_snippet),
        updated_at = NOW()
      RETURNING id, user_id, gmail_message_id, kind, title, counterparty, due_date, status, confidence, source_subject, source_snippet, completed_at, created_at, updated_at
    `) as Commitment[];

    savedCommitments.push(savedCommitment);
  }

  return savedCommitments;
}

function buildCompletionSuggestions(activeRows: Commitment[], messages: GmailMessage[]): CommitmentCompletionSuggestion[] {
  const userOwes = activeRows.filter((commitment) => commitment.kind === "user_owes");
  const suggestions: CommitmentCompletionSuggestion[] = [];
  const seen = new Set<number>();

  for (const commitment of userOwes) {
    const message = messages.find((candidate) => commitmentMatchesCompletion(commitment, candidate));
    if (message && !seen.has(commitment.id)) {
      seen.add(commitment.id);
      suggestions.push({
        commitment,
        message,
        reason: "A later email looks like this task may be done.",
      });
    }
  }

  return suggestions.slice(0, 5);
}

function summarizeCommitments(activeRows: Commitment[], inactiveRows: Commitment[], recentMessages: GmailMessage[]): CommitmentSummary {
  const myCommitments = activeRows.filter((commitment) => commitment.kind === "user_owes");
  const waitingOnOthers = activeRows.filter((commitment) => commitment.kind === "waiting_on_other");
  const dueStates = activeRows.map((commitment) => getCommitmentDueState(commitment.due_date));

  return {
    myCommitments,
    waitingOnOthers,
    recentInactive: inactiveRows,
    completionSuggestions: buildCompletionSuggestions(activeRows, recentMessages),
    openCount: activeRows.length,
    dueSoonCount: dueStates.filter((state) => state === "overdue" || state === "today" || state === "tomorrow").length,
    overdueCount: dueStates.filter((state) => state === "overdue").length,
    dueTodayCount: dueStates.filter((state) => state === "today").length,
    dueTomorrowCount: dueStates.filter((state) => state === "tomorrow").length,
    completedCount: inactiveRows.filter((commitment) => commitment.status === "completed").length,
    dismissedCount: inactiveRows.filter((commitment) => commitment.status === "dismissed").length,
  };
}

export async function getCommitmentSummary(userId: number): Promise<CommitmentSummary> {
  await ensureCommitmentsTable();
  const sql = getSql();

  const activeRows = (await sql`
    SELECT id, user_id, gmail_message_id, kind, title, counterparty, due_date, status, confidence, source_subject, source_snippet, completed_at, created_at, updated_at
    FROM commitments
    WHERE user_id = ${userId}
      AND status IN ('open', 'waiting')
    ORDER BY due_date NULLS LAST, confidence DESC, created_at DESC
    LIMIT 50
  `) as Commitment[];

  const inactiveRows = (await sql`
    SELECT id, user_id, gmail_message_id, kind, title, counterparty, due_date, status, confidence, source_subject, source_snippet, completed_at, created_at, updated_at
    FROM commitments
    WHERE user_id = ${userId}
      AND status IN ('completed', 'dismissed')
    ORDER BY updated_at DESC
    LIMIT 20
  `) as Commitment[];

  const recentMessages = (await sql`
    SELECT id, user_id, inbox_connection_id, gmail_message_id, gmail_thread_id, subject, from_email, from_name, snippet, label_ids, priority_score, priority_label, priority_reason, suggested_action, sender_trust_score, sender_trust_label, sender_trust_reason, feedback_type, feedback_at, viewed_at, reviewed_at, resolved_at, internal_date, received_at, created_at, updated_at
    FROM gmail_messages
    WHERE user_id = ${userId}
    ORDER BY COALESCE(received_at, internal_date, created_at) DESC, id DESC
    LIMIT 30
  `) as GmailMessage[];

  return normalizeCommitmentSummary(summarizeCommitments(activeRows, inactiveRows, recentMessages));
}

export async function createManualCommitment(input: ManualCommitmentInput) {
  await ensureCommitmentsTable();
  const title = nullableText(input.title);
  if (!title) return null;

  const status: CommitmentStatus = input.kind === "waiting_on_other" ? "waiting" : "open";
  const sql = getSql();
  const [commitment] = (await sql`
    INSERT INTO commitments (user_id, gmail_message_id, kind, title, counterparty, due_date, status, confidence, source_subject, source_snippet)
    VALUES (${input.userId}, NULL, ${input.kind}, ${title}, ${nullableText(input.counterparty)}, ${input.dueDate}, ${status}, 100, 'Manual commitment', ${nullableText(input.sourceSnippet)})
    RETURNING id, user_id, gmail_message_id, kind, title, counterparty, due_date, status, confidence, source_subject, source_snippet, completed_at, created_at, updated_at
  `) as Commitment[];

  return commitment ?? null;
}

export async function updateCommitmentDetails({
  userId,
  commitmentId,
  title,
  counterparty,
  dueDate,
  kind,
}: {
  userId: number;
  commitmentId: number;
  title: string;
  counterparty: string | null;
  dueDate: Date | null;
  kind: CommitmentKind;
}) {
  await ensureCommitmentsTable();
  const cleanTitle = nullableText(title);
  if (!cleanTitle) return null;

  const sql = getSql();
  const [commitment] = (await sql`
    UPDATE commitments
    SET title = ${cleanTitle},
        counterparty = ${nullableText(counterparty)},
        due_date = ${dueDate},
        kind = ${kind},
        status = CASE
          WHEN status IN ('completed', 'dismissed') THEN status
          WHEN ${kind} = 'waiting_on_other' THEN 'waiting'
          ELSE 'open'
        END,
        confidence = 100,
        updated_at = NOW()
    WHERE id = ${commitmentId}
      AND user_id = ${userId}
    RETURNING id, user_id, gmail_message_id, kind, title, counterparty, due_date, status, confidence, source_subject, source_snippet, completed_at, created_at, updated_at
  `) as Commitment[];

  return commitment ?? null;
}

export async function updateCommitmentStatus(userId: number, commitmentId: number, status: CommitmentStatus) {
  await ensureCommitmentsTable();
  const sql = getSql();

  const [commitment] = (await sql`
    UPDATE commitments
    SET status = ${status},
        completed_at = CASE WHEN ${status} = 'completed' THEN NOW() ELSE completed_at END,
        updated_at = NOW()
    WHERE id = ${commitmentId}
      AND user_id = ${userId}
    RETURNING id, user_id, gmail_message_id, kind, title, counterparty, due_date, status, confidence, source_subject, source_snippet, completed_at, created_at, updated_at
  `) as Commitment[];

  return commitment ?? null;
}

export async function getCachedCommitmentSummary(userId: number): Promise<CommitmentSummary> {
  const sql = getSql();

  const activeRows = (await sql`
    SELECT id, user_id, gmail_message_id, kind, title, counterparty, due_date, status, confidence, source_subject, source_snippet, completed_at, created_at, updated_at
    FROM commitments
    WHERE user_id = ${userId}
      AND status IN ('open', 'waiting')
    ORDER BY due_date NULLS LAST, confidence DESC, created_at DESC
    LIMIT 50
  `) as Commitment[];

  const inactiveRows = (await sql`
    SELECT id, user_id, gmail_message_id, kind, title, counterparty, due_date, status, confidence, source_subject, source_snippet, completed_at, created_at, updated_at
    FROM commitments
    WHERE user_id = ${userId}
      AND status IN ('completed', 'dismissed')
    ORDER BY updated_at DESC
    LIMIT 20
  `) as Commitment[];

  const recentMessages = (await sql`
    SELECT id, user_id, inbox_connection_id, gmail_message_id, gmail_thread_id, subject, from_email, from_name, snippet, label_ids, priority_score, priority_label, priority_reason, suggested_action, sender_trust_score, sender_trust_label, sender_trust_reason, feedback_type, feedback_at, viewed_at, reviewed_at, resolved_at, internal_date, received_at, created_at, updated_at
    FROM gmail_messages
    WHERE user_id = ${userId}
    ORDER BY COALESCE(received_at, internal_date, created_at) DESC, id DESC
    LIMIT 30
  `) as GmailMessage[];

  return normalizeCommitmentSummary(summarizeCommitments(activeRows, inactiveRows, recentMessages));
}
