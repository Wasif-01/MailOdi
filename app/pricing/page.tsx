import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Pricing",
  description: "Mailodi beta pricing plans for AI Gmail priority, sender trust, follow-ups, and reply drafts.",
};

const plans = [
  {
    name: "Basic",
    price: "₹999",
    detail: "For one person testing Mailodi with one Gmail account.",
    features: ["1 Gmail connection", "20 new emails analyzed per day", "AI priority inbox", "Sender trust warnings", "Reply Draft v0", "Email support"],
  },
  {
    name: "Premium",
    price: "₹1,999",
    detail: "For busy founders, students, consultants, and operators who need more capacity.",
    features: ["1 Gmail connection", "100 new emails analyzed per day", "Priority and distress detection", "Follow-up radar", "Editable reply drafts", "Early feature access"],
    highlighted: true,
  },
  {
    name: "Business",
    price: "₹3,499",
    detail: "For professionals and small teams where missing a mail can cost money or trust.",
    features: ["Higher daily sync limits", "Business-sensitive sender checks", "Relationship follow-up view", "Admin support", "Custom onboarding", "Priority roadmap feedback"],
  },
];

export default function PricingPage() {
  return (
    <main className="policyPage">
      <nav className="policyNav">
        <Link href="/" className="footerLogo"><img src="/mailodi-logo.png" alt="Mailodi" /></Link>
        <Link href="/dashboard" className="policyNavAction">Open Dashboard</Link>
      </nav>
      <section className="policyHero">
        <p className="sectionEyebrow">Pricing</p>
        <h1>Simple beta pricing for your AI email chief of staff.</h1>
        <p>Mailodi is currently in beta. Paid plans will begin after payment approval and production hardening. Until then, beta access may be limited or manually approved.</p>
      </section>
      <section className="policyPricingGrid">
        {plans.map((plan) => (
          <article className={`priceCard ${plan.highlighted ? "featuredPrice" : ""}`} key={plan.name}>
            {plan.highlighted ? <span className="priceBadge">Recommended</span> : null}
            <p className="priceLabel">{plan.name}</p>
            <h3>{plan.price}</h3>
            <p className="pricePeriod">/month · billed monthly</p>
            <p className="priceDesc">{plan.detail}</p>
            <ul>{plan.features.map((feature) => <li key={feature}>{feature}</li>)}</ul>
            <Link href="/#join" className={`priceButton ${plan.highlighted ? "priceButtonDark" : "priceButtonLight"}`}>Join Beta</Link>
          </article>
        ))}
      </section>
      <section className="policySection">
        <h2>Billing notes</h2>
        <p>Prices are introductory beta prices and may change before public launch. Any paid launch will show the final amount, billing cycle, refund policy, and cancellation terms before checkout.</p>
        <p>No payment is collected through Mailodi until the payment gateway is approved and checkout is enabled.</p>
      </section>
    </main>
  );
}