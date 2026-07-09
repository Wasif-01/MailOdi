import Link from "next/link";
import { AvatarImage } from "@/components/avatar-image";
import { getAdminAccess, getAdminLink } from "@/lib/admin-auth";
import { ensureUsersTable, type MailodiUser } from "@/lib/users";
import { getSql } from "@/lib/db";

type SearchParams = Promise<{
  key?: string;
}>;

type CountRow = {
  total: string;
  joined_today: string;
  updated_today: string;
};

export const dynamic = "force-dynamic";

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  }).format(new Date(value));
}

function getDisplayName(user: MailodiUser) {
  const name = [user.first_name, user.last_name].filter(Boolean).join(" ");
  return name || "No name yet";
}

export default async function UsersAdminPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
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
          <h1>Users admin is locked.</h1>
          <p>Sign in with an admin email or open this page with your private admin key.</p>
          <Link href="/">Back to MailOdi</Link>
        </section>
      </main>
    );
  }

  await ensureUsersTable();
  const sql = getSql();

  const users = (await sql`
    SELECT id, clerk_user_id, email, first_name, last_name, image_url, created_at, updated_at
    FROM users
    ORDER BY created_at DESC
    LIMIT 200
  `) as MailodiUser[];

  const [counts] = (await sql`
    SELECT
      COUNT(*)::text AS total,
      COUNT(*) FILTER (WHERE created_at >= date_trunc('day', NOW()))::text AS joined_today,
      COUNT(*) FILTER (WHERE updated_at >= date_trunc('day', NOW()))::text AS updated_today
    FROM users
  `) as CountRow[];

  const latestUser = users[0];

  return (
    <main className="adminPage">
      <section className="adminShell">
        <div className="adminHeader">
          <div>
            <p className="adminEyebrow">MailOdi Admin</p>
            <h1>App users</h1>
            <p>Track signed-in Clerk users synced into Neon.</p>
          </div>
          <div className="adminHeaderActions">
            <Link className="adminLightLink" href={getAdminLink("/admin/jobs", adminAccess, params.key)}>Jobs</Link>
            <Link className="adminLightLink" href={getAdminLink("/admin/waitlist", adminAccess, params.key)}>Waitlist</Link>
            <Link className="adminHomeLink" href="/dashboard">View dashboard</Link>
          </div>
        </div>

        <div className="adminStatsGrid adminStatsGridFour">
          <div className="adminMetric">
            <span>Total users</span>
            <strong>{counts?.total ?? users.length}</strong>
          </div>
          <div className="adminMetric">
            <span>Joined today</span>
            <strong>{counts?.joined_today ?? "0"}</strong>
          </div>
          <div className="adminMetric">
            <span>Updated today</span>
            <strong>{counts?.updated_today ?? "0"}</strong>
          </div>
          <div className="adminMetric adminMetricWide">
            <span>Latest user</span>
            <strong>{latestUser ? latestUser.email : "No users yet"}</strong>
          </div>
        </div>

        <div className="adminToolbar">
          <div>
            <h2>Recent users</h2>
            <p>Showing the latest {users.length} app users from Neon.</p>
          </div>
          <span className="adminLivePill">Live database</span>
        </div>

        <div className="adminTableWrap">
          <table className="adminTable adminUsersTable">
            <thead>
              <tr>
                <th>User</th>
                <th>Clerk ID</th>
                <th>Created</th>
                <th>Updated</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.id}>
                  <td>
                    <div className="adminUserCell">
                      {user.image_url ? <AvatarImage src={user.image_url} /> : <span>{getDisplayName(user).slice(0, 1)}</span>}
                      <div>
                        <strong>{getDisplayName(user)}</strong>
                        <small>{user.email}</small>
                      </div>
                    </div>
                  </td>
                  <td><code>{user.clerk_user_id}</code></td>
                  <td>{formatDate(user.created_at)}</td>
                  <td>{formatDate(user.updated_at)}</td>
                </tr>
              ))}
              {users.length === 0 ? (
                <tr>
                  <td colSpan={4}>
                    <div className="adminEmptyState">
                      <strong>No app users yet.</strong>
                      <span>After someone signs in and opens /dashboard, they will appear here.</span>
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
