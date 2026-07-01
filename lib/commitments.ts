import { getSql } from "./db";
import type { GmailMessage, SavedGmailMessage } from "./gmail-messages";

export type CommitmentKind = "user_owes" | "waiting_on_other";
export type CommitmentStatus = "open" | "completed" | "dismissed" | "waiting";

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
  gmailMessageId: number;
  kind: CommitmentKind;
  title: string;
  counterparty: string | null;
  dueDate: Date | null;
  confidence: number;
  sourceSubject: string | null;
  sourceSnippet: string | null;
};

export type CommitmentSummary = {
  myCommitments: Commitment[];
  waitingOnOthers: Commitment[];
  openCount: number;
  dueSoonCount: number;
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

function includesAny(text: string, terms: string[]) {
  return terms.some((term) => text.includes(term));
}

function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function nextWeekday(dayIndex: number) {
  const today = new Date();
  const current = today.getDay();
  const daysUntil = (dayIndex - current + 7) % 7 || 7;
  return addDays(today, daysUntil);
}

function parseDueDate(text: string) {
  if (text.includes("tomorrow")) {
    return addDays(new Date(), 1);
  }

  if (text.includes("today") || text.includes("tonight")) {
    return new Date();
  }

  const weekdayMatches: Array<[RegExp, number]> = [
    [/\bmonday\b/, 1],
    [/\btuesday\b/, 2],
    [/\bwednesday\b/, 3],
    [/\bthursday\b/, 4],
    [/\bfriday\b/, 5],
    [/\bsaturday\b/, 6],
    [/\bsunday\b/, 0],
  ];

  for (const [pattern, dayIndex] of weekdayMatches) {
    if (pattern.test(text)) {
      return nextWeekday(dayIndex);
    }
  }

  const dayMonthMatch = text.match(/\b(\d{1,2})\s+(jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|sept|september|oct|october|nov|november|dec|december)\b/);
  if (dayMonthMatch) {
    const months: Record<string, number> = {
      jan: 0, january: 0, feb: 1, february: 1, mar: 2, march: 2, apr: 3, april: 3, may: 4, jun: 5, june: 5,
      jul: 6, july: 6, aug: 7, august: 7, sep: 8, sept: 8, september: 8, oct: 9, october: 9, nov: 10, november: 10, dec: 11, december: 11,
    };
    const today = new Date();
    const parsed = new Date(today.getFullYear(), months[dayMonthMatch[2]], Number(dayMonthMatch[1]));
    if (parsed.getTime() < today.getTime() - 24 * 60 * 60 * 1000) {
      parsed.setFullYear(parsed.getFullYear() + 1);
    }
    return parsed;
  }

  return null;
}

function inferTitle(text: string, subject: string | null) {
  if (includesAny(text, ["proposal", "quotation", "quote"])) return "Send proposal";
  if (includesAny(text, ["invoice", "bill"])) return "Send invoice";
  if (includesAny(text, ["resume", "cv"])) return "Send updated resume";
  if (includesAny(text, ["pitch deck", "deck"])) return "Send pitch deck";
  if (includesAny(text, ["assignment", "homework"])) return "Submit assignment";
  if (includesAny(text, ["contract", "agreement", "signed copy", "signature"])) return "Send signed contract";
  if (includesAny(text, ["document", "documents", "docs", "file", "files"])) return "Send requested documents";
  if (includesAny(text, ["availability", "available", "schedule", "meeting time"])) return "Share availability";
  if (includesAny(text, ["book", "books", "library"])) return "Return book";
  if (includesAny(text, ["payment", "pay", "receipt"])) return "Check payment request";
  if (includesAny(text, ["reply", "respond", "confirm"])) return "Reply and confirm";

  return subject ? `Review and respond: ${subject}` : "Review and respond";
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

export function detectCommitmentFromMessage(message: GmailMessage | SavedGmailMessage): CommitmentInput | null {
  const text = [message.subject, message.snippet].filter(Boolean).join(" ").toLowerCase();

  if (!text || shouldIgnoreForCommitments(message, text)) {
    return null;
  }

  const requestTerms = [
    "can you",
    "could you",
    "please send",
    "please share",
    "please submit",
    "please provide",
    "send over",
    "share the",
    "submit the",
    "attach",
    "upload",
    "reply with",
    "confirm",
    "need you to",
    "you need to",
    "you have to",
    "have to give",
    "have to return",
    "request you to",
    "give me",
    "give my",
    "give back",
    "return my",
    "return the",
    "bring my",
    "bring the",
  ];
  const waitingTerms = [
    "i will send",
    "i'll send",
    "we will send",
    "we'll send",
    "i will get back",
    "we will get back",
    "will update you",
    "decision by",
    "payment will be",
    "we owe you",
  ];

  const hasDeadline = includesAny(text, [" by ", " due ", "deadline", "tomorrow", "today", "tonight", "monday", "tuesday", "wednesday", "thursday", "friday"]);

  if (includesAny(text, requestTerms)) {
    return {
      userId: message.user_id,
      gmailMessageId: message.id,
      kind: "user_owes",
      title: inferTitle(text, message.subject),
      counterparty: message.from_name ?? message.from_email,
      dueDate: parseDueDate(text),
      confidence: hasDeadline ? 92 : 78,
      sourceSubject: message.subject,
      sourceSnippet: message.snippet,
    };
  }

  if (includesAny(text, waitingTerms)) {
    return {
      userId: message.user_id,
      gmailMessageId: message.id,
      kind: "waiting_on_other",
      title: message.from_name ? `Waiting for ${message.from_name}` : "Waiting for update",
      counterparty: message.from_name ?? message.from_email,
      dueDate: parseDueDate(text),
      confidence: hasDeadline ? 82 : 72,
      sourceSubject: message.subject,
      sourceSnippet: message.snippet,
    };
  }

  return null;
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

export async function getCommitmentSummary(userId: number): Promise<CommitmentSummary> {
  await ensureCommitmentsTable();
  const sql = getSql();

  const rows = (await sql`
    SELECT id, user_id, gmail_message_id, kind, title, counterparty, due_date, status, confidence, source_subject, source_snippet, completed_at, created_at, updated_at
    FROM commitments
    WHERE user_id = ${userId}
      AND status IN ('open', 'waiting')
    ORDER BY due_date NULLS LAST, confidence DESC, created_at DESC
    LIMIT 20
  `) as Commitment[];

  const myCommitments = rows.filter((commitment) => commitment.kind === "user_owes");
  const waitingOnOthers = rows.filter((commitment) => commitment.kind === "waiting_on_other");
  const now = new Date();
  const nextTwoDays = addDays(now, 2).getTime();
  const dueSoonCount = rows.filter((commitment) => {
    if (!commitment.due_date) return false;
    const due = new Date(commitment.due_date).getTime();
    return due <= nextTwoDays;
  }).length;

  return {
    myCommitments,
    waitingOnOthers,
    openCount: rows.length,
    dueSoonCount,
  };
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

  const rows = (await sql`
    SELECT id, user_id, gmail_message_id, kind, title, counterparty, due_date, status, confidence, source_subject, source_snippet, completed_at, created_at, updated_at
    FROM commitments
    WHERE user_id = ${userId}
      AND status IN ('open', 'waiting')
    ORDER BY due_date NULLS LAST, confidence DESC, created_at DESC
    LIMIT 20
  `) as Commitment[];

  const myCommitments = rows.filter((commitment) => commitment.kind === "user_owes");
  const waitingOnOthers = rows.filter((commitment) => commitment.kind === "waiting_on_other");
  const now = new Date();
  const nextTwoDays = addDays(now, 2).getTime();
  const dueSoonCount = rows.filter((commitment) => {
    if (!commitment.due_date) return false;
    const due = new Date(commitment.due_date).getTime();
    return due <= nextTwoDays;
  }).length;

  return {
    myCommitments,
    waitingOnOthers,
    openCount: rows.length,
    dueSoonCount,
  };
}
