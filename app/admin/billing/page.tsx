import Link from "next/link";
import { getAdminAccess, getAdminLink } from "@/lib/admin-auth";
import { getSql } from "@/lib/db";

type SearchParams = Promise<{ key?: string }>;

type BillingRow = {
  user_id: string;
  email: string;
  user_plan: string;
  override_plan: string | null;
  subscription_plan: string | null;
  provider_subscription_id: string | null;
  subscription_status: string | null;
  current_period_end: string | null;
  grace_period_until: string | null;
  cancel_at_period_end: boolean | null;
  latest_event_type: string | null;
  latest_event_at: string | null;
  emails_processed_today: number;
};

export const dynamic = "force-dynamic";

function formatDate(value: string | null) {
  if (!value) return "Not set";
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  }).format(new Date(value));
}

function getSource(row: BillingRow) {
  if (row.override_plan) return "admin override";
  if (row.subscription_status && ["active", "trialing", "grace_period"].includes(row.subscription_status)) return "subscription";
  return "free fallback";
}

function getPlan(row: BillingRow) {
  return row.override_plan ?? row.subscription_plan ?? row.user_plan ?? "free";
}

async function getBillingRows() {
  const sql = getSql();
  return (await sql`
    WITH latest_subscription AS (
      SELECT DISTINCT ON (user_id)
        user_id,
        plan_code,
        provider_subscription_id,
        status,
        current_period_end,
        grace_period_until,
        cancel_at_period_end
      FROM subscriptions
      ORDER BY user_id, updated_at DESC, id DESC
    ),
    latest_override AS (
      SELECT DISTINCT ON (user_id)
        user_id,
        plan_code
      FROM admin_entitlements
      WHERE is_active = TRUE
        AND starts_at <= NOW()
        AND (ends_at IS NULL OR ends_at > NOW())
      ORDER BY user_id, starts_at DESC, id DESC
    ),
    latest_event AS (
      SELECT DISTINCT ON (user_id)
        user_id,
        event_type,
        processed_at
      FROM billing_events
      WHERE provider = 'razorpay'
      ORDER BY user_id, processed_at DESC, id DESC
    ),
    today_usage AS (
      SELECT
        user_id,
        COALESCE(SUM(amount), 0)::int AS emails_processed_today
      FROM usage_ledger
      WHERE usage_type = 'emails_processed'
        AND created_at >= ((NOW() AT TIME ZONE 'Asia/Kolkata')::date AT TIME ZONE 'Asia/Kolkata')
        AND created_at < (((NOW() AT TIME ZONE 'Asia/Kolkata')::date + INTERVAL '1 day') AT TIME ZONE 'Asia/Kolkata')
      GROUP BY user_id
    )
    SELECT
      users.id AS user_id,
      users.email,
      users.plan AS user_plan,
      latest_override.plan_code AS override_plan,
      latest_subscription.plan_code AS subscription_plan,
      latest_subscription.provider_subscription_id,
      latest_subscription.status AS subscription_status,
      latest_subscription.current_period_end,
      latest_subscription.grace_period_until,
      latest_subscription.cancel_at_period_end,
      latest_event.event_type AS latest_event_type,
      latest_event.processed_at AS latest_event_at,
      COALESCE(today_usage.emails_processed_today, 0)::int AS emails_processed_today
    FROM users
    LEFT JOIN latest_override ON latest_override.user_id = users.id
    LEFT JOIN latest_subscription ON latest_subscription.user_id = users.id
    LEFT JOIN latest_event ON latest_event.user_id = users.id
    LEFT JOIN today_usage ON today_usage.user_id = users.id
    ORDER BY users.updated_at DESC
    LIMIT 200
  `) as BillingRow[];
}

export default async function BillingAdminPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const adminAccess = await getAdminAccess(params.key);
  const adminConfigured = Boolean(process.env.ADMIN_SECRET || process.env.ADMIN_EMAILS);

  if (!adminConfigured) {
    return (
      <main className="adminPage">
        <section className="adminPanel">
          <p className="adminEyebrow">Setup needed</p>
          <h1>Admin access is not configured.</h1>
          <p>Add ADMIN_EMAILS or ADMIN_SECRET to .env.local, then restart the dev server.</p>
        </section>
      </main>
    );
  }

  if (!adminAccess.allowed) {
    return (
      <main className="adminPage">
        <section className="adminPanel">
          <p className="adminEyebrow">Private</p>
          <h1>Billing admin is locked.</h1>
          <p>Sign in with an admin email or open this page with your private admin key.</p>
          <Link href="/">Back to MailOdi</Link>
        </section>
      </main>
    );
  }

  const rows = await getBillingRows();
  const activeSubscriptions = rows.filter((row) => ["active", "trialing", "grace_period"].includes(row.subscription_status ?? "")).length;
  const adminOverrides = rows.filter((row) => row.override_plan).length;
  const gracePeriods = rows.filter((row) => row.subscription_status === "grace_period").length;

  return (
    <main className="adminPage">
      <section className="adminShell">
        <div className="adminHeader">
          <div>
            <p className="adminEyebrow">MailOdi Admin</p>
            <h1>Billing</h1>
            <p>View Razorpay Test Mode subscriptions, founder overrides, grace periods, and latest billing events.</p>
          </div>
          <div className="adminHeaderActions">
            <Link className="adminLightLink" href={getAdminLink("/admin/jobs", adminAccess, params.key)}>Jobs</Link>
            <Link className="adminLightLink" href={getAdminLink("/admin/users", adminAccess, params.key)}>Users</Link>
            <Link className="adminHomeLink" href="/dashboard">View dashboard</Link>
          </div>
        </div>

        <div className="adminStatsGrid adminStatsGridFour">
          <div className="adminMetric"><span>Users shown</span><strong>{rows.length}</strong></div>
          <div className="adminMetric"><span>Active subscriptions</span><strong>{activeSubscriptions}</strong></div>
          <div className="adminMetric"><span>Admin overrides</span><strong>{adminOverrides}</strong></div>
          <div className="adminMetric"><span>Grace periods</span><strong>{gracePeriods}</strong></div>
        </div>

        <div className="adminToolbar">
          <div>
            <h2>Billing state</h2>
            <p>Provider secrets and raw payloads are not exposed here. Billing events are stored redacted.</p>
          </div>
          <span className="adminLivePill">Test Mode</span>
        </div>

        <div className="adminTableWrap">
          <table className="adminTable">
            <thead>
              <tr>
                <th>User</th>
                <th>Plan</th>
                <th>Source</th>
                <th>Provider subscription</th>
                <th>Status</th>
                <th>Period end</th>
                <th>Grace</th>
                <th>Usage</th>
                <th>Latest event</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.user_id}>
                  <td><strong>{row.email}</strong><small>User #{row.user_id}</small></td>
                  <td>{getPlan(row)}</td>
                  <td>{getSource(row)}</td>
                  <td>{row.provider_subscription_id ?? "None"}</td>
                  <td>{row.cancel_at_period_end ? `${row.subscription_status ?? "none"} - cancelling` : row.subscription_status ?? "none"}</td>
                  <td>{formatDate(row.current_period_end)}</td>
                  <td>{formatDate(row.grace_period_until)}</td>
                  <td>{row.emails_processed_today}/day</td>
                  <td>{row.latest_event_type ? `${row.latest_event_type} - ${formatDate(row.latest_event_at)}` : "No event"}</td>
                </tr>
              ))}
              {rows.length === 0 ? (
                <tr><td colSpan={9}><div className="adminEmptyState"><strong>No billing users yet.</strong><span>Users and billing events appear here after sign-in or checkout.</span></div></td></tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
