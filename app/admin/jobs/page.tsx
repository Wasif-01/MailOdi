import Link from "next/link";
import { getAdminAccess, getAdminLink } from "@/lib/admin-auth";
import { getInboxConnectionHealth } from "@/lib/inboxes";
import { getBackgroundJobStats, listBackgroundJobs, type BackgroundJob } from "@/lib/jobs";

type SearchParams = Promise<{
  key?: string;
}>;

export const dynamic = "force-dynamic";

function formatDate(value: string | null) {
  if (!value) {
    return "Not set";
  }

  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  }).format(new Date(value));
}

function formatPayload(payload: unknown) {
  if (!payload || typeof payload !== "object") {
    return "{}";
  }

  return JSON.stringify(payload);
}

function getStatusLabel(job: BackgroundJob) {
  if (job.status === "queued" && job.lastError) {
    return "retrying";
  }

  return job.status;
}

function getHealthLabel({ dueQueued, failed, staleRunning }: { dueQueued: number; failed: number; staleRunning: number }) {
  if (failed > 0 || staleRunning > 0 || dueQueued > 25) {
    return "Needs attention";
  }

  return "Healthy";
}

function formatAge(minutes: number | null) {
  if (minutes === null) {
    return "None due";
  }

  if (minutes < 60) {
    return `${minutes}m`;
  }

  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;

  if (hours < 24) {
    return remainingMinutes > 0 ? `${hours}h ${remainingMinutes}m` : `${hours}h`;
  }

  const days = Math.floor(hours / 24);
  const remainingHours = hours % 24;
  return remainingHours > 0 ? `${days}d ${remainingHours}h` : `${days}d`;
}

export default async function JobsAdminPage({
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
          <h1>Jobs admin is locked.</h1>
          <p>Sign in with an admin email or open this page with your private admin key.</p>
          <Link href="/">Back to MailOdi</Link>
        </section>
      </main>
    );
  }

  const [stats, jobs, inboxHealth] = await Promise.all([
    getBackgroundJobStats(),
    listBackgroundJobs(120),
    getInboxConnectionHealth(),
  ]);
  const latestJob = jobs[0];
  const healthLabel = getHealthLabel(stats);
  const gmailHealthLabel = inboxHealth.needsReconnect > 0 || inboxHealth.watchExpired > 0 ? "Needs attention" : "Healthy";

  return (
    <main className="adminPage">
      <section className="adminShell">
        <div className="adminHeader">
          <div>
            <p className="adminEyebrow">MailOdi Admin</p>
            <h1>Background jobs</h1>
            <p>Monitor Gmail sync, Pub/Sub recovery, retries, and Gmail watch renewal.</p>
          </div>
          <div className="adminHeaderActions">
            <Link className="adminLightLink" href={getAdminLink("/admin/users", adminAccess, params.key)}>Users</Link>
            <Link className="adminLightLink" href={getAdminLink("/admin/waitlist", adminAccess, params.key)}>Waitlist</Link>
            <Link className="adminHomeLink" href="/dashboard">View dashboard</Link>
          </div>
        </div>

        <div className="adminStatsGrid adminStatsGridFour">
          <div className="adminMetric">
            <span>Queue health</span>
            <strong>{healthLabel}</strong>
          </div>
          <div className="adminMetric">
            <span>Queued</span>
            <strong>{stats.queued}</strong>
          </div>
          <div className="adminMetric">
            <span>Due queued</span>
            <strong>{stats.dueQueued}</strong>
          </div>
          <div className="adminMetric">
            <span>Failed</span>
            <strong>{stats.failed}</strong>
          </div>
          <div className="adminMetric adminMetricWide">
            <span>Latest job</span>
            <strong>{latestJob ? `${latestJob.jobType} #${latestJob.id}` : "No jobs yet"}</strong>
          </div>
        </div>

        <div className="adminStatsGrid adminStatsGridFour">
          <div className="adminMetric">
            <span>Total</span>
            <strong>{stats.total}</strong>
          </div>
          <div className="adminMetric">
            <span>Running</span>
            <strong>{stats.running}</strong>
          </div>
          <div className="adminMetric">
            <span>Oldest due age</span>
            <strong>{formatAge(stats.oldestDueQueuedAgeMinutes)}</strong>
          </div>
          <div className="adminMetric adminMetricWide">
            <span>Last worker run</span>
            <strong>{formatDate(stats.lastWorkerRunAt)}</strong>
          </div>
        </div>
        <div className="adminStatsGrid adminStatsGridFour">
          <div className="adminMetric">
            <span>Retrying</span>
            <strong>{stats.retrying}</strong>
          </div>
          <div className="adminMetric">
            <span>Stale running</span>
            <strong>{stats.staleRunning}</strong>
          </div>
          <div className="adminMetric adminMetricWide">
            <span>Oldest due job</span>
            <strong>{formatDate(stats.oldestDueQueuedAt)}</strong>
          </div>
        </div>
        <div className="adminStatsGrid adminStatsGridFour">
          <div className="adminMetric">
            <span>Gmail health</span>
            <strong>{gmailHealthLabel}</strong>
          </div>
          <div className="adminMetric">
            <span>Needs reconnect</span>
            <strong>{inboxHealth.needsReconnect}</strong>
          </div>
          <div className="adminMetric">
            <span>Expired watches</span>
            <strong>{inboxHealth.watchExpired}</strong>
          </div>
          <div className="adminMetric adminMetricWide">
            <span>Last Gmail sync</span>
            <strong>{formatDate(inboxHealth.lastSyncAt)}</strong>
          </div>
        </div>

        <div className="adminToolbar">
          <div>
            <h2>Recent background jobs</h2>
            <p>Showing the latest {jobs.length} queued, running, completed, retrying, and failed jobs.</p>
          </div>
          <span className="adminLivePill">Live database</span>
        </div>

        <div className="adminTableWrap">
          <table className="adminTable adminJobsTable">
            <thead>
              <tr>
                <th>Job</th>
                <th>Status</th>
                <th>Attempts</th>
                <th>Run after</th>
                <th>Locked</th>
                <th>Completed</th>
                <th>Payload</th>
                <th>Last error</th>
              </tr>
            </thead>
            <tbody>
              {jobs.map((job) => (
                <tr key={job.id}>
                  <td>
                    <strong>{job.jobType}</strong>
                    <small>#{job.id}</small>
                  </td>
                  <td>
                    <span className={`adminJobStatus adminJobStatus-${getStatusLabel(job)}`}>
                      {getStatusLabel(job)}
                    </span>
                  </td>
                  <td>{job.attempts}/{job.maxAttempts}</td>
                  <td>{formatDate(job.runAfter)}</td>
                  <td>{job.lockedBy ? `${job.lockedBy} - ${formatDate(job.lockedAt)}` : "Not locked"}</td>
                  <td>{formatDate(job.completedAt)}</td>
                  <td><code>{formatPayload(job.payload)}</code></td>
                  <td>{job.lastError ? <code>{job.lastError}</code> : "None"}</td>
                </tr>
              ))}
              {jobs.length === 0 ? (
                <tr>
                  <td colSpan={8}>
                    <div className="adminEmptyState">
                      <strong>No background jobs yet.</strong>
                      <span>Pub/Sub, GitHub scheduler, and cron recovery jobs will appear here after they run.</span>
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
