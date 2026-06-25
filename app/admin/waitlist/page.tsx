import { neon } from "@neondatabase/serverless";
import Link from "next/link";

type SearchParams = Promise<{
  key?: string;
}>;

type Subscriber = {
  id: number;
  email: string;
  source: string;
  created_at: string;
};

type CountRow = {
  total: string;
  today: string;
};

export const dynamic = "force-dynamic";

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export default async function WaitlistAdminPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const adminSecret = process.env.ADMIN_SECRET;
  const databaseUrl = process.env.DATABASE_URL;

  if (!adminSecret) {
    return (
      <main className="adminPage">
        <section className="adminPanel">
          <p className="adminEyebrow">Setup needed</p>
          <h1>Admin access is not configured.</h1>
          <p>Add ADMIN_SECRET to .env.local, then restart the dev server.</p>
        </section>
      </main>
    );
  }

  if (params.key !== adminSecret) {
    return (
      <main className="adminPage">
        <section className="adminPanel">
          <p className="adminEyebrow">Private</p>
          <h1>Waitlist admin is locked.</h1>
          <p>Open this page with your private admin key.</p>
          <Link href="/">Back to Mailodi</Link>
        </section>
      </main>
    );
  }

  if (!databaseUrl) {
    return (
      <main className="adminPage">
        <section className="adminPanel">
          <p className="adminEyebrow">Setup needed</p>
          <h1>Database is not configured.</h1>
          <p>Add DATABASE_URL to .env.local, then restart the dev server.</p>
        </section>
      </main>
    );
  }

  const sql = neon(databaseUrl);
  const subscribers = (await sql`
    SELECT id, email, source, created_at
    FROM waitlist_subscribers
    ORDER BY created_at DESC
    LIMIT 200
  `) as Subscriber[];

  const [counts] = (await sql`
    SELECT
      COUNT(*)::text AS total,
      COUNT(*) FILTER (WHERE created_at >= date_trunc('day', NOW()))::text AS today
    FROM waitlist_subscribers
  `) as CountRow[];

  const latestSubscriber = subscribers[0];

  return (
    <main className="adminPage">
      <section className="adminShell">
        <div className="adminHeader">
          <div>
            <p className="adminEyebrow">Mailodi Admin</p>
            <h1>Waitlist subscribers</h1>
            <p>Track beta signups from your live landing page.</p>
          </div>
          <Link className="adminHomeLink" href="/">View site</Link>
        </div>

        <div className="adminStatsGrid">
          <div className="adminMetric">
            <span>Total subscribers</span>
            <strong>{counts?.total ?? subscribers.length}</strong>
          </div>
          <div className="adminMetric">
            <span>Joined today</span>
            <strong>{counts?.today ?? "0"}</strong>
          </div>
          <div className="adminMetric adminMetricWide">
            <span>Latest signup</span>
            <strong>{latestSubscriber ? latestSubscriber.email : "No signups yet"}</strong>
          </div>
        </div>

        <div className="adminToolbar">
          <div>
            <h2>Recent signups</h2>
            <p>Showing the latest {subscribers.length} records from Neon.</p>
          </div>
          <span className="adminLivePill">Live database</span>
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
              {subscribers.map((subscriber) => (
                <tr key={subscriber.id}>
                  <td>
                    <strong>{subscriber.email}</strong>
                  </td>
                  <td><span className="sourcePill">{subscriber.source}</span></td>
                  <td>{formatDate(subscriber.created_at)}</td>
                </tr>
              ))}
              {subscribers.length === 0 ? (
                <tr>
                  <td colSpan={3}>
                    <div className="adminEmptyState">
                      <strong>No subscribers yet.</strong>
                      <span>Once someone joins from the landing page, they will appear here.</span>
                    </div>
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
