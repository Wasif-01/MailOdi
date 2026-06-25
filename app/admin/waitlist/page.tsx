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

export const dynamic = "force-dynamic";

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

  return (
    <main className="adminPage">
      <section className="adminShell">
        <div className="adminHeader">
          <div>
            <p className="adminEyebrow">Mailodi Admin</p>
            <h1>Waitlist subscribers</h1>
          </div>
          <div className="adminCount">
            <strong>{subscribers.length}</strong>
            <span>shown</span>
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
              {subscribers.map((subscriber) => (
                <tr key={subscriber.id}>
                  <td>{subscriber.email}</td>
                  <td>{subscriber.source}</td>
                  <td>
                    {new Intl.DateTimeFormat("en-IN", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    }).format(new Date(subscriber.created_at))}
                  </td>
                </tr>
              ))}
              {subscribers.length === 0 ? (
                <tr>
                  <td colSpan={3}>No subscribers yet.</td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
