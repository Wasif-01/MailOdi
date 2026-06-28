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
    text: "One-click Gmail or Outlook OAuth. No passwords stored. Mailodi reads your threads securely and learns which people and deals matter.",
  },
  {
    number: "02",
    title: "Wake up to priorities",
    text: "Every morning, Mailodi delivers the conversations that need action, the replies that are overdue, and the threads you can ignore.",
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
    name: "Solo",
    price: "₹999",
    desc: "For consultants and freelancers managing one inbox and a handful of key relationships.",
    items: ["Daily Priority Digest", "Follow-up Radar", "1 Gmail or Outlook inbox", "30-day email memory", "AI reply drafts, 5 per day"],
    featured: false,
  },
  {
    name: "Pro",
    price: "₹1,999",
    desc: "For brokers and consultants with multiple active deals and relationships to track.",
    items: ["Everything in Solo", "3 connected inboxes", "Unlimited deal memory", "Weekly Relationship Audit", "Unlimited AI reply drafts", "Calendar Intelligence"],
    featured: true,
  },
  {
    name: "Broker / Agency",
    price: "₹3,499",
    desc: "For high-ticket deal brokers and boutique agencies where every relationship can become revenue.",
    items: ["Everything in Pro", "Unlimited inboxes", "CRM export", "Priority support", "Custom onboarding call"],
    featured: false,
  },
];

export default function Home() {
  return (
    <main>
      <nav className="nav">
        <a href="#" className="logo" aria-label="Mailodi home">
          <img src="/mailodi-logo.png" alt="Mailodi" />
        </a>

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
            Mailodi reads your email, tracks every commitment, and tells you exactly what needs your attention before a deal, client, or relationship slips away.
          </p>
          <div className="heroActions">
            <a href="/dashboard" className="primaryBtn">Open Dashboard</a>
            <a href="#how" className="ghostBtn">See how it works →</a>
          </div>
          <div className="trustStrip" aria-label="Mailodi benefits">
            <span>No card required</span>
            <span>Private beta</span>
            <span>Built for deal-driven inboxes</span>
          </div>
        </div>

        <div className="inboxPreview" aria-label="Mailodi daily digest preview">
          <div className="inboxHeader">
            <span className="dot red"></span>
            <span className="dot yellow"></span>
            <span className="dot green"></span>
            <span className="inboxTitle">MAILODI - DAILY DIGEST</span>
          </div>
          <div className="inboxBody">
            <div className="digestTopline">
              <p className="digestLabel">Today's Priorities - 3 actions needed</p>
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
              <strong>Mailodi says:</strong> Rahul has not replied in 4 days. Based on his past pattern, he is still interested. Send a brief nudge today before he goes cold.
            </div>
          </div>
        </div>
      </section>

      <section className="statsBar">
        <div className="statItem"><strong>2.5<span>hr</span></strong><p>saved per day on average</p></div>
        <div className="statItem"><strong>0<span>%</span></strong><p>missed follow-ups reported</p></div>
        <div className="statItem"><strong>₹999<span>/mo</span></strong><p>starting price after beta</p></div>
        <div className="statItem"><strong>7<span>day</span></strong><p>trial before paid plans</p></div>
      </section>

      <section id="how" className="section splitSection">
        <div>
          <p className="sectionEyebrow">How It Works</p>
          <h2 className="sectionHeading">Set up in minutes. Works while you sleep.</h2>
          <p className="sectionText">
            Mailodi turns your inbox into an action list, then gives you the context and draft needed to move fast without sounding careless.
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
            Tools help you write faster. Mailodi thinks about what to write, who needs attention, and when to follow up.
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
        <h2 className="sectionHeading">Cheaper than a part-time EA. Built for founders first.</h2>
        <p className="sectionText">
          A real assistant costs ₹25,000+ per month. Mailodi starts at ₹999, and beta users get early pricing before public launch.
        </p>
        <div className="pricingGrid">
          {plans.map((plan) => (
            <article className={`priceCard ${plan.featured ? "featuredPrice" : ""}`} key={plan.name}>
              {plan.featured ? <span className="priceBadge">Most Popular</span> : null}
              <p className="priceLabel">{plan.name}</p>
              <h3>{plan.price}</h3>
              <p className="pricePeriod">/month · billed monthly</p>
              <p className="priceDesc">{plan.desc}</p>
              <ul>{plan.items.map((item) => <li key={item}>{item}</li>)}</ul>
              <a href="#join" className={`priceButton ${plan.featured ? "priceButtonDark" : "priceButtonLight"}`}>Join Waitlist</a>
            </article>
          ))}
        </div>
      </section>

      <section className="section testimonialsSection">
        <p className="sectionEyebrow">Early Users</p>
        <h2 className="sectionHeading">Built for people whose inbox is revenue.</h2>
        <p className="sectionText">Consultants, brokers, and founders cannot afford to let important relationships slip through a crowded inbox.</p>
        <div className="testimonialsGrid">
          <article className="testimonialCard"><p>"I was losing deals because I would forget to follow up. Mailodi gives me the exact conversations that need attention before they go cold."</p><div className="testimonialAuthor"><span>RK</span><div><strong>Rohit K.</strong><small>Business Broker, Mumbai</small></div></div></article>
          <article className="testimonialCard"><p>"The daily digest feels like having someone read everything overnight and hand me only what matters."</p><div className="testimonialAuthor"><span>SM</span><div><strong>Sneha M.</strong><small>Strategy Consultant, Bangalore</small></div></div></article>
          <article className="testimonialCard"><p>"The relationship audit catches important people I forgot to reply to before damage is done."</p><div className="testimonialAuthor"><span>AV</span><div><strong>Arjun V.</strong><small>Founder, B2B SaaS, Delhi</small></div></div></article>
        </div>
      </section>

      <section id="join" className="ctaSection">
        <div className="ctaInner">
          <p className="ctaEyebrow">Get Early Access</p>
          <h2>Stop losing deals to a cluttered inbox.</h2>
          <p>Join the Mailodi beta and get a daily AI brief of what to reply to, who to follow up with, and which relationships need attention now.</p>
          <WaitlistForm />
          <small>Private beta · No credit card required · We will email access details</small>
        </div>
      </section>

      <footer className="footer">
        <a href="#" className="footerLogo" aria-label="Mailodi home"><img src="/mailodi-logo.png" alt="Mailodi" /></a>
        <p>© 2026 Mailodi. All rights reserved.</p>
        <div><a href="/pricing">Pricing</a><a href="/privacy">Privacy</a><a href="/terms">Terms</a><a href="/refund">Refunds</a><a href="/contact">Contact</a></div>
      </footer>
    </main>
  );
}

