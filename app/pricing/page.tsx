import type { Metadata } from "next";
import Link from "next/link";
import { MailodiLogo } from "@/components/mailodi-logo";

export const metadata: Metadata = {
  title: "Pricing",
  description: "MailOdi beta pricing plans for AI Gmail priority, sender trust, follow-ups, and reply drafts.",
};

const plans = [
  {
    name: "Free",
    price: "\u20B90",
    detail: "Perfect for students, casual users, and anyone testing MailOdi with one Gmail account.",
    features: ["1 Gmail connection", "20 processed emails/day", "Deterministic Priority v0", "Commitment Intelligence v1", "Reply Draft v0", "Sender trust and scam checks"],
    status: "Available now",
    action: "Start Free",
    active: true,
  },
  {
    name: "Standard",
    price: "\u20B9149",
    detail: "For users who need more daily email capacity and the first paid MailOdi intelligence tier as it rolls out.",
    features: ["50 processed emails/day", "Everything in Free", "AI Priority v1 when implemented", "AI Reply v1 when implemented", "Higher usage and reply limits"],
    status: "Founding Member Price",
    highlighted: true,
  },
  {
    name: "Pro",
    price: "\u20B9799",
    detail: "For founders, consultants, recruiters, and salespeople who live inside email.",
    features: ["Higher processed email limits", "Relationship tracking", "Meeting extraction", "Advanced drafting", "Opportunity alerts"],
    status: "Coming soon",
  },
  {
    name: "Business",
    price: "Custom",
    detail: "For teams and workflows that need custom rules, shared inboxes, and integrations.",
    features: ["Custom rules", "Team dashboard", "Shared inbox", "CRM integrations", "Slack alerts", "API access"],
    status: "Coming soon",
  },
];

export default function PricingPage() {
  return (
    <main className="policyPage">
      <nav className="policyNav">
        <Link href="/" className="footerLogo"><MailodiLogo priority /></Link>
        <Link href="/dashboard" className="policyNavAction">Open Dashboard</Link>
      </nav>
      <section className="policyHero">
        <p className="sectionEyebrow">Pricing</p>
        <h1>Simple beta pricing for your AI email chief of staff.</h1>
        <p>Free and Standard are the first active MailOdi plans. Standard is priced at the founding member rate before regular pricing starts.</p>
      </section>
      <section className="policyPricingGrid">
        {plans.map((plan) => (
          <article className={`priceCard ${plan.highlighted ? "featuredPrice" : ""}`} key={plan.name}>
            {plan.highlighted ? <span className="priceBadge">Best next step</span> : <span className="priceBadge mutedBadge">{plan.status}</span>}
            <p className="priceLabel">{plan.name}</p>
            <h3>{plan.price}</h3>
            <p className="pricePeriod">{plan.name === "Standard" ? "/month - Founding Member Price. Regular price ₹199/month" : plan.price === "\u20B90" ? "Free during beta" : plan.price === "Custom" ? "Usage-based team pricing" : "/month - coming soon"}</p>
            <p className="priceDesc">{plan.detail}</p>
            <ul>{plan.features.map((feature) => <li key={feature}>{feature}</li>)}</ul>
            {plan.active ? <Link href="/dashboard" className="priceButton priceButtonDark">Start Free</Link> : <span className={`priceButton ${plan.highlighted ? "priceButtonDark" : "priceButtonLight"} disabledPriceButton`}>{plan.name === "Standard" ? "Upgrade coming soon" : "Coming Soon"}</span>}
          </article>
        ))}
      </section>
      <section className="policySection">
        <h2>Billing notes</h2>
        <p>Standard is active in the entitlement system. Razorpay Checkout runs in Test Mode first, and Standard access activates only after a verified webhook confirms the subscription.</p>
        <p>No payment is collected through MailOdi until the payment gateway is approved and checkout is enabled.</p>
      </section>
    </main>
  );
}
