import WaitlistForm from "./waitlist-form";

export default function Home() {
  return (
    <main>
      <nav className="nav">
        <a href="#" className="logo" aria-label="Mailodi home"><img src="/mailodi-logo.png" alt="Mailodi" /></a>

        <div className="navLinks">
          <a href="#how">How it works</a>
          <a href="#features">Features</a>
          <a href="#pricing">Pricing</a>
          <a href="#pricing" className="navCta">
            Start Free Trial
          </a>
        </div>
      </nav>

      <section className="hero">
        <div>
          <div className="liveBadge">
            <span></span>
            Beta - Limited Spots
          </div>

          <p className="eyebrow">AI Email Chief of Staff</p>

          <h1>
            Your inbox.
            <br />
            <em>Thinks</em> for you.
          </h1>

          <p className="heroText">
            Mailodi reads your email, tracks every commitment, and tells you
            exactly what needs your attention before you drop the ball on a deal
            that matters.
          </p>

          <div className="heroActions">
            <a href="#pricing" className="primaryBtn">
              Start 7-Day Free Trial
            </a>
            <a href="#how" className="ghostBtn">
              See how it works →
            </a>
          </div>
        </div>

        <div className="inboxPreview">
          <div className="inboxHeader">
            <span className="dot red"></span>
            <span className="dot yellow"></span>
            <span className="dot green"></span>
            <span className="inboxTitle">MAILODI - DAILY DIGEST</span>
          </div>

          <div className="inboxBody">
            <p className="digestLabel">Today&apos;s Priorities - 3 actions needed</p>

            <div className="emailList">
              <div className="emailItem">
                <span className="priority high"></span>
                <div>
                  <strong>Rahul Mehta - Flippa Buyer</strong>
                  <p>Re: Acquisition - awaiting your counter</p>
                </div>
                <b className="tag urgent">Urgent</b>
              </div>

              <div className="emailItem">
                <span className="priority mid"></span>
                <div>
                  <strong>Anita Shah - M&amp;A Lawyer</strong>
                  <p>Due diligence docs - overdue 2 days</p>
                </div>
                <b className="tag follow">Follow up</b>
              </div>

              <div className="emailItem">
                <span className="priority low"></span>
                <div>
                  <strong>Priya Ventures</strong>
                  <p>Intro call confirmed - Thursday 3pm</p>
                </div>
                <b className="tag done">Done</b>
              </div>
            </div>

            <div className="aiInsight">
              <strong>Mailodi says:</strong> Rahul has not replied in 4 days.
              Based on his past pattern, he is still interested. Send a brief
              nudge today before he goes cold.
            </div>
          </div>
        </div>
      </section>

      <section className="statsBar">
        <div className="statItem">
          <strong>
            2.5<span>hr</span>
          </strong>
          <p>saved per day on average</p>
        </div>

        <div className="statItem">
          <strong>
            0<span>%</span>
          </strong>
          <p>missed follow-ups reported</p>
        </div>

        <div className="statItem">
          <strong>
            ₹999<span>/mo</span>
          </strong>
          <p>starting - less than one cup per day</p>
        </div>

        <div className="statItem">
          <strong>
            7<span>day</span>
          </strong>
          <p>free trial, no card required</p>
        </div>
      </section>

      <section id="how" className="section">
        <p className="sectionEyebrow">How It Works</p>
        <h2 className="sectionHeading">
          Set up in 2 minutes.
          <br />
          Works while you sleep.
        </h2>
        <p className="sectionText">
          No training, no configuration. Connect your Gmail and Mailodi starts
          thinking immediately.
        </p>

        <div className="stepsGrid">
          <div className="stepCard">
            <strong>01</strong>
            <h3>Connect your inbox</h3>
            <p>
              One-click Gmail or Outlook OAuth. No passwords stored. Mailodi
              reads your threads securely and learns who matters to you.
            </p>
          </div>

          <div className="stepCard">
            <strong>02</strong>
            <h3>Get your Daily Digest</h3>
            <p>
              Every morning at 8am, Mailodi delivers a ranked list: what to
              reply to, what is overdue, and what you can safely ignore.
            </p>
          </div>

          <div className="stepCard">
            <strong>03</strong>
            <h3>Close more deals</h3>
            <p>
              Never drop the ball on a buyer, client, or prospect again. Mailodi
              tracks every commitment and nudges you before it is too late.
            </p>
          </div>
        </div>
      </section>

      <section id="features" className="featureBand">
        <div className="section">
          <p className="sectionEyebrow">Features</p>
          <h2 className="sectionHeading">
            Not just faster email.
            <br />
            Smarter decisions.
          </h2>
          <p className="sectionText">
            Tools help you write faster. Mailodi thinks about what to write,
            who needs attention, and when to follow up.
          </p>

          <div className="featuresGrid">
            <article className="featureCard">
              <span className="featureIcon">AI</span>
              <h3>Priority Triage</h3>
              <p>
                Ranks email by business context, not just keywords. A silent
                buyer beats a newsletter every time.
              </p>
            </article>

            <article className="featureCard">
              <span className="featureIcon">FU</span>
              <h3>Follow-up Radar</h3>
              <p>
                Tracks promises made and received, then surfaces overdue replies
                before an opportunity goes cold.
              </p>
            </article>

            <article className="featureCard">
              <span className="featureIcon">DM</span>
              <h3>Deal Memory</h3>
              <p>
                Builds a relationship map from old threads so you always know
                the full history before replying.
              </p>
            </article>

            <article className="featureCard">
              <span className="featureIcon">DR</span>
              <h3>Draft in Your Voice</h3>
              <p>
                Learns your writing style from past replies and prepares clear,
                confident drafts you can approve.
              </p>
            </article>

            <article className="featureCard">
              <span className="featureIcon">CI</span>
              <h3>Calendar Intelligence</h3>
              <p>
                Connects meetings and inbox context so follow-ups happen at the
                right moment, not whenever you remember.
              </p>
            </article>

            <article className="featureCard">
              <span className="featureIcon">RA</span>
              <h3>Relationship Audit</h3>
              <p>
                Weekly review of high-value contacts you have not replied to,
                nudged, or checked in with recently.
              </p>
            </article>
          </div>
        </div>
      </section>
      <section id="pricing" className="section pricingSection">
        <p className="sectionEyebrow">Pricing</p>
        <h2 className="sectionHeading">
          Cheaper than a part-time EA.
          <br />
          Smarter than one too.
        </h2>
        <p className="sectionText">
          A real executive assistant costs ₹25,000+ per month. Mailodi starts
          at ₹999, and every plan includes a 7-day free trial.
        </p>

        <div className="pricingGrid">
          <article className="priceCard">
            <p className="priceLabel">Solo</p>
            <h3>₹999</h3>
            <p className="pricePeriod">/month · billed monthly</p>
            <p className="priceDesc">
              For consultants and freelancers managing one inbox and a handful
              of key relationships.
            </p>
            <ul>
              <li>Daily Priority Digest</li>
              <li>Follow-up Radar</li>
              <li>1 Gmail or Outlook inbox</li>
              <li>30-day email memory</li>
              <li>AI reply drafts, 5 per day</li>
            </ul>
            <a href="#" className="priceButton priceButtonLight">
              Start Free Trial
            </a>
          </article>

          <article className="priceCard featuredPrice">
            <span className="priceBadge">Most Popular</span>
            <p className="priceLabel">Pro</p>
            <h3>₹1,999</h3>
            <p className="pricePeriod">/month · billed monthly</p>
            <p className="priceDesc">
              For brokers and consultants with multiple active deals and
              relationships to track.
            </p>
            <ul>
              <li>Everything in Solo</li>
              <li>3 connected inboxes</li>
              <li>Unlimited deal memory</li>
              <li>Weekly Relationship Audit</li>
              <li>Unlimited AI reply drafts</li>
              <li>Calendar Intelligence</li>
            </ul>
            <a href="#" className="priceButton priceButtonDark">
              Start Free Trial
            </a>
          </article>

          <article className="priceCard">
            <p className="priceLabel">Broker / Agency</p>
            <h3>₹3,499</h3>
            <p className="pricePeriod">/month · billed monthly</p>
            <p className="priceDesc">
              For high-ticket deal brokers and boutique agencies where every
              relationship can become revenue.
            </p>
            <ul>
              <li>Everything in Pro</li>
              <li>Unlimited inboxes</li>
              <li>CRM export</li>
              <li>Priority support</li>
              <li>Custom onboarding call</li>
            </ul>
            <a href="#" className="priceButton priceButtonLight">
              Start Free Trial
            </a>
          </article>
        </div>
      </section>
      <section className="section testimonialsSection">
        <p className="sectionEyebrow">Early Users</p>
        <h2 className="sectionHeading">What beta users say.</h2>
        <p className="sectionText">
          Built for consultants, brokers, and founders who cannot afford to let
          important relationships slip through a crowded inbox.
        </p>

        <div className="testimonialsGrid">
          <article className="testimonialCard">
            <p>
              “I was losing deals because I would forget to follow up. Mailodi
              gives me the exact conversations that need attention before they
              go cold.”
            </p>
            <div className="testimonialAuthor">
              <span>RK</span>
              <div>
                <strong>Rohit K.</strong>
                <small>Business Broker, Mumbai</small>
              </div>
            </div>
          </article>

          <article className="testimonialCard">
            <p>
              “I manage multiple client retainers. The daily digest feels like
              having someone read everything overnight and hand me only what
              matters.”
            </p>
            <div className="testimonialAuthor">
              <span>SM</span>
              <div>
                <strong>Sneha M.</strong>
                <small>Strategy Consultant, Bangalore</small>
              </div>
            </div>
          </article>

          <article className="testimonialCard">
            <p>
              “The relationship audit is the part I did not know I needed. It
              catches important people I forgot to reply to before damage is
              done.”
            </p>
            <div className="testimonialAuthor">
              <span>AV</span>
              <div>
                <strong>Arjun V.</strong>
                <small>Founder, B2B SaaS, Delhi</small>
              </div>
            </div>
          </article>
        </div>
      </section>

      <section className="ctaSection">
        <div className="ctaInner">
          <p className="ctaEyebrow">Get Early Access</p>
          <h2>Stop losing deals to a cluttered inbox.</h2>
          <p>
            Join the Mailodi beta and get a daily AI brief of what to reply to,
            who to follow up with, and which relationships need attention now.
          </p>

          <WaitlistForm />

          <small>7-day free trial · No credit card required · Cancel anytime</small>
        </div>
      </section>

      <footer className="footer">
        <a href="#" className="footerLogo" aria-label="Mailodi home"><img src="/mailodi-logo.png" alt="Mailodi" /></a>
        <p>© 2026 Mailodi. All rights reserved.</p>
        <div>
          <a href="#">Privacy</a>
          <a href="#">Terms</a>
          <a href="#">Contact</a>
        </div>
      </footer>
    </main>
  );
}




