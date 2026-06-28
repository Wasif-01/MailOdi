import { getSql } from "./db";

export type PrioritySensitivity = "low" | "balanced" | "strict";

export type MailodiPreferences = {
  user_id: number;
  daily_digest_time: string;
  priority_sensitivity: PrioritySensitivity;
  focus_categories: string[];
  trusted_senders: string;
  created_at: string;
  updated_at: string;
};

export const defaultFocusCategories = ["business", "personal", "student", "finance", "health"];

export const focusCategoryLabels: Record<string, string> = {
  business: "Business",
  personal: "Personal",
  student: "Student",
  finance: "Finance",
  health: "Health",
};

export const prioritySensitivityLabels: Record<PrioritySensitivity, string> = {
  low: "Low",
  balanced: "Balanced",
  strict: "Strict",
};

let preferencesTableReady: Promise<void> | null = null;

async function setupPreferencesTable() {
  const sql = getSql();

  await sql`
    CREATE TABLE IF NOT EXISTS user_preferences (
      user_id BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      daily_digest_time TEXT NOT NULL DEFAULT '08:00',
      priority_sensitivity TEXT NOT NULL DEFAULT 'balanced',
      focus_categories TEXT[] NOT NULL DEFAULT ARRAY['business', 'personal', 'student', 'finance', 'health']::TEXT[],
      trusted_senders TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`ALTER TABLE user_preferences ADD COLUMN IF NOT EXISTS daily_digest_time TEXT NOT NULL DEFAULT '08:00'`;
  await sql`ALTER TABLE user_preferences ADD COLUMN IF NOT EXISTS priority_sensitivity TEXT NOT NULL DEFAULT 'balanced'`;
  await sql`ALTER TABLE user_preferences ADD COLUMN IF NOT EXISTS focus_categories TEXT[] NOT NULL DEFAULT ARRAY['business', 'personal', 'student', 'finance', 'health']::TEXT[]`;
  await sql`ALTER TABLE user_preferences ADD COLUMN IF NOT EXISTS trusted_senders TEXT NOT NULL DEFAULT ''`;
}

export async function ensurePreferencesTable() {
  preferencesTableReady ??= setupPreferencesTable().catch((error) => {
    preferencesTableReady = null;
    throw error;
  });

  return preferencesTableReady;
}

export async function getUserPreferences(userId: number) {
  await ensurePreferencesTable();
  const sql = getSql();

  const [preferences] = (await sql`
    INSERT INTO user_preferences (user_id)
    VALUES (${userId})
    ON CONFLICT (user_id) DO UPDATE SET user_id = EXCLUDED.user_id
    RETURNING user_id, daily_digest_time, priority_sensitivity, focus_categories, trusted_senders, created_at, updated_at
  `) as MailodiPreferences[];

  return preferences;
}

export async function updateUserPreferences({
  userId,
  dailyDigestTime,
  prioritySensitivity,
  focusCategories,
  trustedSenders,
}: {
  userId: number;
  dailyDigestTime: string;
  prioritySensitivity: PrioritySensitivity;
  focusCategories: string[];
  trustedSenders: string;
}) {
  await ensurePreferencesTable();
  const sql = getSql();

  const [preferences] = (await sql`
    INSERT INTO user_preferences (user_id, daily_digest_time, priority_sensitivity, focus_categories, trusted_senders)
    VALUES (${userId}, ${dailyDigestTime}, ${prioritySensitivity}, ${focusCategories}, ${trustedSenders})
    ON CONFLICT (user_id) DO UPDATE SET
      daily_digest_time = EXCLUDED.daily_digest_time,
      priority_sensitivity = EXCLUDED.priority_sensitivity,
      focus_categories = EXCLUDED.focus_categories,
      trusted_senders = EXCLUDED.trusted_senders,
      updated_at = NOW()
    RETURNING user_id, daily_digest_time, priority_sensitivity, focus_categories, trusted_senders, created_at, updated_at
  `) as MailodiPreferences[];

  return preferences;
}

export function normalizeDigestTime(value: FormDataEntryValue | null) {
  const raw = typeof value === "string" ? value.trim() : "";
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(raw) ? raw : "08:00";
}

export function normalizePrioritySensitivity(value: FormDataEntryValue | null): PrioritySensitivity {
  return value === "low" || value === "strict" ? value : "balanced";
}

export function normalizeFocusCategories(values: FormDataEntryValue[]) {
  const allowed = new Set(defaultFocusCategories);
  const categories = values.filter((value): value is string => typeof value === "string" && allowed.has(value));
  return categories.length > 0 ? categories : defaultFocusCategories;
}

export function normalizeTrustedSenders(value: FormDataEntryValue | null) {
  if (typeof value !== "string") {
    return "";
  }

  return value
    .split(/[\n,]+/)
    .map((sender) => sender.trim().toLowerCase())
    .filter(Boolean)
    .slice(0, 50)
    .join("\n");
}