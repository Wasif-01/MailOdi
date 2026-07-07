import { getSql } from "./db";
import { detectCommitmentRule } from "./rules/commitment-score";
import { detectDeadline } from "./rules/deadline-score";
import { includesAny } from "./rules/utils";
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

function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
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
