import { UserButton } from "@clerk/nextjs";
import Link from "next/link";
import { getCurrentMailodiUser } from "@/lib/users";

const priorityItems = [
  {
    title: "Rahul Mehta - Flippa Buyer",
    detail: "No reply in 4 days after acquisition counter.",
    action: "Send warm nudge",
    urgency: "High",
  },
  {
    title: "Anita Shah - M&A Lawyer",
    detail: "Due diligence document pack is overdue by 2 days.",
    action: "Request signed docs",
    urgency: "Medium",
  },
  {
    title: "Priya Ventures",
    detail: "Intro call confirmed for Thursday 3pm.",
    action: "Review context",
    urgency: "Ready",
  },
];

export default async function DashboardPage() {
  const user = await getCurrentMailodiUser();
  const firstName = user?.first_name ?? "Founder";
  const setupSteps = [
    ["Account", user ? "Synced" : "Ready"],
    ["Gmail connection", "Next"],
    ["Inbox sync", "Queued"],
    ["AI digest", "Prototype"],
  ];

  return (
    <main className="dashboardPage">
      <aside className="dashboardSidebar">
        <Link href="/" className="dashboardLogo" aria-label="Mailodi home">
          <img src="/mailodi-logo.png" alt="Mailodi" />
        </Link>
        <nav className="dashboardNav" aria-label="Dashboard navigation">
          <a href="#priorities" className="active">Priorities</a>
          <a href="#followups">Follow-ups</a>
          <a href="#digest">Daily Digest</a>
          <a href="#settings">Settings</a>
        </nav>
      </aside>

      <section className="dashboardMain">
        <header className="dashboardHeader">
          <div>
            <p className="dashboardEyebrow">Mailodi Command Center</p>
            <h1>Good evening, {firstName}.</h1>
            <p>Your AI email chief of staff has 3 priority actions ready.</p>
            <span className="userSyncPill">Synced to Neon · User #{user?.id}</span>
          </div>
          <UserButton />
        </header>

        <div className="dashboardMetrics">
          <div><span>Priority actions</span><strong>3</strong></div>
          <div><span>Follow-ups due</span><strong>2</strong></div>
          <div><span>Drafts ready</span><strong>2</strong></div>
          <div><span>Time saved</span><strong>2.5h</strong></div>
        </div>

        <div className="dashboardGrid">
          <section id="priorities" className="dashboardPanel priorityPanel">
            <div className="panelHeader">
              <div>
                <p className="dashboardEyebrow">Today</p>
                <h2>Priority inbox</h2>
              </div>
              <span className="liveStatus">Sample data</span>
            </div>

            <div className="priorityList">
              {priorityItems.map((item) => (
                <article className="priorityCard" key={item.title}>
                  <div>
                    <span className={`urgencyDot ${item.urgency.toLowerCase()}`}></span>
                    <strong>{item.title}</strong>
                    <p>{item.detail}</p>
                  </div>
                  <div>
                    <span>{item.urgency}</span>
                    <button type="button">{item.action}</button>
                  </div>
                </article>
              ))}
            </div>
          </section>

          <aside className="dashboardPanel setupPanel">
            <div className="panelHeader compact">
              <div>
                <p className="dashboardEyebrow">Setup</p>
                <h2>Production path</h2>
              </div>
            </div>
            <div className="setupList">
              {setupSteps.map(([label, status]) => (
                <div key={label}>
                  <span>{label}</span>
                  <strong>{status}</strong>
                </div>
              ))}
            </div>
            <button className="connectButton" type="button">Connect Gmail</button>
            <p className="setupNote">This button becomes real after we create Google OAuth credentials and Gmail scopes.</p>
          </aside>

          <section id="followups" className="dashboardPanel followupPanel">
            <p className="dashboardEyebrow">Follow-up Radar</p>
            <h2>Relationships at risk</h2>
            <div className="followupRows">
              <div><strong>Rahul Mehta</strong><span>Deal may cool today</span></div>
              <div><strong>Rohit K.</strong><span>Proposal opened, no reply</span></div>
              <div><strong>Client onboarding</strong><span>Waiting on final confirmation</span></div>
            </div>
          </section>

          <section id="digest" className="dashboardPanel digestPanel">
            <p className="dashboardEyebrow">Daily Digest</p>
            <h2>What Mailodi would send at 8:00 AM</h2>
            <p>Reply to Rahul first, request Anita's document pack, and prepare for Priya's Thursday intro. No other threads need urgent action.</p>
          </section>
        </div>
      </section>
    </main>
  );
}
