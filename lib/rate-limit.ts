import { createHash } from "crypto";
import { getSql } from "./db";

export type RateLimitResult = {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: Date;
};

let rateLimitsTableReady: Promise<void> | null = null;

async function setupRateLimitsTable() {
  const sql = getSql();

  await sql`
    CREATE TABLE IF NOT EXISTS rate_limits (
      key TEXT NOT NULL,
      bucket_start TIMESTAMPTZ NOT NULL,
      count INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (key, bucket_start)
    )
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS rate_limits_updated_at_idx ON rate_limits (updated_at)
  `;
}

export async function ensureRateLimitsTable() {
  rateLimitsTableReady ??= setupRateLimitsTable().catch((error) => {
    rateLimitsTableReady = null;
    throw error;
  });

  return rateLimitsTableReady;
}

function hashIdentifier(value: string) {
  const salt = process.env.RATE_LIMIT_SALT ?? process.env.ADMIN_SECRET ?? "mailodi-beta";
  return createHash("sha256").update(`${salt}:${value}`).digest("hex");
}

export function getClientIp(request: Request) {
  const forwardedFor = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const realIp = request.headers.get("x-real-ip")?.trim();
  const vercelIp = request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim();

  return forwardedFor || realIp || vercelIp || "unknown";
}

export function getRateLimitIdentifier({
  scope,
  userId,
  request,
}: {
  scope: string;
  userId?: number | string | null;
  request: Request;
}) {
  const rawIdentifier = userId ? `user:${userId}` : `ip:${getClientIp(request)}`;

  return `${scope}:${hashIdentifier(rawIdentifier)}`;
}

export async function checkRateLimit({
  key,
  limit,
  windowSeconds,
}: {
  key: string;
  limit: number;
  windowSeconds: number;
}): Promise<RateLimitResult> {
  await ensureRateLimitsTable();

  const sql = getSql();
  const bucketMs = windowSeconds * 1000;
  const now = Date.now();
  const bucketStart = new Date(Math.floor(now / bucketMs) * bucketMs);
  const resetAt = new Date(bucketStart.getTime() + bucketMs);

  const [row] = (await sql`
    INSERT INTO rate_limits (key, bucket_start, count)
    VALUES (${key}, ${bucketStart}, 1)
    ON CONFLICT (key, bucket_start) DO UPDATE SET
      count = rate_limits.count + 1,
      updated_at = NOW()
    RETURNING count
  `) as Array<{ count: number }>;

  const count = row?.count ?? limit + 1;

  return {
    allowed: count <= limit,
    limit,
    remaining: Math.max(0, limit - count),
    resetAt,
  };
}

export function getRateLimitHeaders(result: RateLimitResult) {
  return {
    "X-RateLimit-Limit": String(result.limit),
    "X-RateLimit-Remaining": String(result.remaining),
    "X-RateLimit-Reset": result.resetAt.toISOString(),
  };
}

export function rateLimitResponse(result: RateLimitResult, message = "Too many requests. Please wait and try again.") {
  return Response.json(
    { ok: false, reason: "rate-limited", message, resetAt: result.resetAt.toISOString() },
    {
      status: 429,
      headers: {
        ...getRateLimitHeaders(result),
        "Retry-After": String(Math.max(1, Math.ceil((result.resetAt.getTime() - Date.now()) / 1000))),
      },
    },
  );
}

export async function enforceRateLimit({
  request,
  scope,
  userId,
  limit,
  windowSeconds,
}: {
  request: Request;
  scope: string;
  userId?: number | string | null;
  limit: number;
  windowSeconds: number;
}) {
  return checkRateLimit({
    key: getRateLimitIdentifier({ scope, userId, request }),
    limit,
    windowSeconds,
  });
}

export async function pruneOldRateLimits(retentionHours = 24) {
  await ensureRateLimitsTable();
  const sql = getSql();

  await sql`
    DELETE FROM rate_limits
    WHERE updated_at < NOW() - (${retentionHours} || ' hours')::INTERVAL
  `;
}
