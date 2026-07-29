import Link from "next/link";
import { MailodiLogo } from "@/components/mailodi-logo";
import WaitlistForm from "./waitlist-form";

const priorities = [
  {
    name: "Rahul Mehta - Flippa Buyer",
    subject: "Re: Acquisition - awaiting your counter",
    detail: "4 days quiet after price discussion",
    tag: "Urgent",
    tone: "high",
  },
  {
    name: "Anita Shah - M&A Lawyer",
    subject: "Due diligence docs - overdue 2 days",
    detail: "Waiting on signed document pack",
    tag: "Follow up",
    tone: "mid",
  },
  {
    name: "Priya Ventures",
    subject: "Intro call confirmed - Thursday 3pm",
    detail: "Calendar matched and prepared",
    tag: "Done",
    tone: "low",
  },
];

const steps = [
  {
    number: "01",
    title: "Connect your inbox",
    text: "Connect Gmail securely. MailOdi reads messages to analyze what needs attention and sends only when you explicitly choose Send.",
  },
  {
    number: "02",
    title: "Wake up to priorities",
    text: "Every morning, MailOdi delivers the conversations that need action, the replies that are overdue, and the threads you can ignore.",
  },
  {
    number: "03",
    title: "Approve the next move",
    text: "Get suggested follow-ups and reply drafts in your voice, then approve, edit, or snooze each action before anything leaves your inbox.",
  },
];

const features = [
  ["Priority Triage", "Ranks email by business context, not just keywords. A silent buyer beats a newsletter every time.", "PT"],
  ["Follow-up Radar", "Tracks promises made and received, then surfaces overdue replies before an opportunity goes cold.", "FR"],
  ["Deal Memory", "Builds a relationship map from old threads so you always know the full history before replying.", "DM"],
  ["Draft in Your Voice", "Learns your writing style from past replies and prepares clear, confident drafts you can approve.", "DV"],
  ["Calendar Intelligence", "Connects meetings and inbox context so follow-ups happen at the right moment.", "CI"],
  ["Relationship Audit", "A weekly review of high-value contacts you have not replied to, nudged, or checked in with recently.", "RA"],
];

const plans = [
  {
    name: "Free",
    price: "\u20B90",
    desc: "Perfect for students, casual users, and anyone testing MailOdi with one Gmail account.",
    items: ["1 Gmail connection", "20 processed emails/day", "Deterministic Priority v0", "Commitment Intelligence v1", "Reply Draft v0", "Sender trust and scam checks"],
    featured: true,
    status: "Available now",
  },
  {
    name: "Standard",
    price: "\u20B9149",
    desc: "Founding Member Price for users who need more daily capacity and the first paid MailOdi intelligence tier as it rolls out.",
    items: ["50 processed emails/day", "Everything in Free", "AI Priority v1 when implemented", "AI Reply v1 when implemented", "Higher usage and reply limits"],
    featured: false,
    status: "Founding Member Price",
  },
  {
    name: "Pro",
    price: "\u20B9799",
    desc: "For founders, consultants, recruiters, and salespeople who live inside email.",
    items: ["Higher processed email limits", "Relationship tracking", "Meeting extraction", "Advanced drafting", "Inbox summaries", "Opportunity alerts"],
    featured: false,
    status: "Coming soon",
  },
  {
    name: "Business",
    price: "Custom",
    desc: "For teams that need custom rules, shared inboxes, and integrations.",
    items: ["Custom rules", "Team dashboard", "Shared inbox", "CRM integrations", "Slack alerts", "API access"],
    featured: false,
    status: "Coming soon",
  },
];

export default function Home() {
  return (
    <main>
      <nav className="nav">
        <Link href="/" className="logo" aria-label="MailOdi home">
          <MailodiLogo priority />
        </Link>

        <div className="navLinks">
          <a href="#how">How it works</a>
          <a href="#features">Features</a>
          <a href="/pricing">Pricing</a>
          <a href="#join" className="navCta">Join Beta</a>
        </div>
      </nav>

      <section className="hero">
        <div className="heroCopy">
          <div className="liveBadge"><span></span>Beta - Limited Spots</div>
          <p className="eyebrow">AI Email Chief of Staff</p>
          <h1>Your inbox.<br /><em>Thinks</em> for you.</h1>
          <p className="heroText">
            MailOdi securely reads Gmail to analyze your email, track commitments, and show what needs attention. When you choose to send, MailOdi delivers through your connected Gmail account.
          </p>
          <div className="heroActions">
            <a href="/dashboard" className="primaryBtn">Open Dashboard</a>
            <a href="#how" className="ghostBtn">See how it works &rarr;</a>
          </div>
          <div className="trustStrip" aria-label="MailOdi benefits">
            <span>No card required</span>
            <span>Private beta</span>
            <span>Sends only with your approval</span>
          </div>
        </div>

        <div className="inboxPreview" aria-label="MailOdi daily digest preview">
          <div className="inboxHeader">
            <span className="dot red"></span>
            <span className="dot yellow"></span>
            <span className="dot green"></span>
            <span className="inboxTitle">MailOdi - Daily Digest</span>
          </div>
          <div className="inboxBody">
            <div className="digestTopline">
              <p className="digestLabel">Today&apos;s Priorities - 3 actions needed</p>
              <span>8:00 AM</span>
            </div>
            <div className="emailList">
              {priorities.map((item) => (
                <div className="emailItem" key={item.name}>
                  <span className={`priority ${item.tone}`}></span>
                  <div>
                    <strong>{item.name}</strong>
                    <p>{item.subject}</p>
                    <small>{item.detail}</small>
                  </div>
                  <b className={`tag ${item.tone === "high" ? "urgent" : item.tone === "mid" ? "follow" : "done"}`}>{item.tag}</b>
                </div>
              ))}
            </div>
            <div className="aiInsight">
              <strong>MailOdi says:</strong> Rahul has not replied in 4 days. Based on his past pattern, he is still interested. Send a brief nudge today before he goes cold.
            </div>
          </div>
        </div>
      </section>

      <section className="statsBar">
        <div className="statItem"><strong>2.5<span>hr</span></strong><p>saved per day on average</p></div>
        <div className="statItem"><strong>0<span>%</span></strong><p>missed follow-ups reported</p></div>
        <div className="statItem"><strong>&#8377;0<span>/mo</span></strong><p>free plan available now</p></div>
        <div className="statItem"><strong>20<span>/day</span></strong><p>processed emails on Free</p></div>
      </section>

      <section id="how" className="section splitSection">
        <div>
          <p className="sectionEyebrow">How It Works</p>
          <h2 className="sectionHeading">Set up in minutes. Works while you sleep.</h2>
          <p className="sectionText">
            MailOdi turns your inbox into an action list, then gives you the context and draft needed to move fast without sounding careless.
          </p>
        </div>
        <div className="workflowPanel">
          <div className="workflowRow active"><span>Scan</span><strong>1,284 threads reviewed</strong></div>
          <div className="workflowRow"><span>Detect</span><strong>14 commitments found</strong></div>
          <div className="workflowRow"><span>Rank</span><strong>3 actions need attention today</strong></div>
          <div className="workflowRow"><span>Draft</span><strong>2 replies ready for approval</strong></div>
        </div>
      </section>

      <section className="section compactTop">
        <div className="stepsGrid">
          {steps.map((step) => (
            <div className="stepCard" key={step.number}>
              <strong>{step.number}</strong>
              <h3>{step.title}</h3>
              <p>{step.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="features" className="featureBand">
        <div className="section">
          <p className="sectionEyebrow">Features</p>
          <h2 className="sectionHeading">Not just faster email. Smarter decisions.</h2>
          <p className="sectionText">
            Tools help you write faster. MailOdi thinks about what to write, who needs attention, and when to follow up.
          </p>
          <div className="featuresGrid">
            {features.map(([title, text, icon]) => (
              <article className="featureCard" key={title}>
                <span className="featureIcon">{icon}</span>
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="pricing" className="section pricingSection">
        <p className="sectionEyebrow">Pricing</p>
        <h2 className="sectionHeading">Start free. Upgrade when MailOdi saves real time.</h2>
        <p className="sectionText">
          Free and Standard are the first MailOdi plans. Standard launches at the founding member price before the regular Rs. 199/month price.
        </p>
        <div className="pricingGrid">
          {plans.map((plan) => (
            <article className={`priceCard ${plan.featured ? "featuredPrice" : ""}`} key={plan.name}>
              <span className={`priceBadge ${plan.status === "Coming soon" ? "mutedBadge" : ""}`}>{plan.status}</span>
              <p className="priceLabel">{plan.name}</p>
              <h3>{plan.price}</h3>
              <p className="pricePeriod">{plan.name === "Standard" ? "/month - Founding Member Price. Regular price Rs. 199/month" : plan.price === "\u20B90" ? "Free during beta" : plan.price === "Custom" ? "Usage-based team pricing" : "/month - coming soon"}</p>
              <p className="priceDesc">{plan.desc}</p>
              <ul>{plan.items.map((item) => <li key={item}>{item}</li>)}</ul>
              {plan.price === "\u20B90" ? <a href="/dashboard" className="priceButton priceButtonDark">Start Free</a> : plan.name === "Standard" ? <a href="/pricing" className="priceButton priceButtonDark">Choose Standard</a> : <span className={`priceButton ${plan.featured ? "priceButtonDark" : "priceButtonLight"} disabledPriceButton`}>Coming Soon</span>}
            </article>
          ))}
        </div>
      </section>

      <section className="section testimonialsSection">
        <p className="sectionEyebrow">Early Users</p>
        <h2 className="sectionHeading">Built for people whose inbox is revenue.</h2>
        <p className="sectionText">Consultants, brokers, and founders cannot afford to let important relationships slip through a crowded inbox.</p>
        <div className="testimonialsGrid">
          <article className="testimonialCard"><p>&quot;I was losing deals because I would forget to follow up. MailOdi gives me the exact conversations that need attention before they go cold.&quot;</p><div className="testimonialAuthor"><span>RK</span><div><strong>Rohit K.</strong><small>Business Broker, Mumbai</small></div></div></article>
          <article className="testimonialCard"><p>&quot;The daily digest feels like having someone read everything overnight and hand me only what matters.&quot;</p><div className="testimonialAuthor"><span>SM</span><div><strong>Sneha M.</strong><small>Strategy Consultant, Bangalore</small></div></div></article>
          <article className="testimonialCard"><p>&quot;The relationship audit catches important people I forgot to reply to before damage is done.&quot;</p><div className="testimonialAuthor"><span>AV</span><div><strong>Arjun V.</strong><small>Founder, B2B SaaS, Delhi</small></div></div></article>
        </div>
      </section>

      <section id="join" className="ctaSection">
        <div className="ctaInner">
          <p className="ctaEyebrow">Get Early Access</p>
          <h2>Stop losing deals to a cluttered inbox.</h2>
          <p>Join the MailOdi beta and get a daily AI brief of what to reply to, who to follow up with, and which relationships need attention now.</p>
          <WaitlistForm />
          <small>Private beta &middot; No credit card required &middot; We will email access details</small>
        </div>
      </section>

      <footer className="footer">
        <Link href="/" className="footerLogo" aria-label="MailOdi home"><MailodiLogo /></Link>
        <p>&copy; 2026 MailOdi. All rights reserved.</p>
        <div><a href="/pricing">Pricing</a><a href="/privacy">Privacy</a><a href="/terms">Terms</a><a href="/refund">Refunds</a><a href="/data-deletion">Data Deletion</a><a href="/contact">Contact</a></div>
      </footer>
    </main>
  );
}
