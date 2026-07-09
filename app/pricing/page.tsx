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
    features: ["1 Gmail connection", "10 analyzed emails/day", "100 AI credits/month", "Priority scoring", "Basic reply drafts", "Daily digest"],
    status: "Available now",
    action: "Start Free",
    active: true,
  },
  {
    name: "Standard",
    price: "\u20B9299",
    detail: "For freelancers and professionals who need consistent inbox help without a full assistant.",
    features: ["50 analyzed emails/day", "1,000 AI credits/month", "Better prioritization", "Commitment detection", "Follow-up reminders", "Weekly insights"],
    status: "Coming soon",
    highlighted: true,
  },
  {
    name: "Pro",
    price: "\u20B9799",
    detail: "For founders, consultants, recruiters, and salespeople who live inside email.",
    features: ["100 analyzed emails/day", "5,000 AI credits/month", "Relationship tracking", "Meeting extraction", "Advanced AI drafting", "Opportunity alerts"],
    status: "Coming soon",
  },
  {
    name: "Business",
    price: "Custom",
    detail: "For teams and workflows that need custom rules, shared inboxes, and integrations.",
    features: ["Custom models", "Custom rules", "Team dashboard", "Shared inbox", "CRM integrations", "Slack alerts", "API access"],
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
        <p>The Free plan is available now for beta users. Standard, Pro, and Business are coming soon after checkout and production limits are ready.</p>
      </section>
      <section className="policyPricingGrid">
        {plans.map((plan) => (
          <article className={`priceCard ${plan.highlighted ? "featuredPrice" : ""}`} key={plan.name}>
            {plan.highlighted ? <span className="priceBadge">Best next step</span> : <span className="priceBadge mutedBadge">{plan.status}</span>}
            <p className="priceLabel">{plan.name}</p>
            <h3>{plan.price}</h3>
            <p className="pricePeriod">{plan.price === "\u20B90" ? "Free during beta" : plan.price === "Custom" ? "Usage-based team pricing" : "/month - coming soon"}</p>
            <p className="priceDesc">{plan.detail}</p>
            <ul>{plan.features.map((feature) => <li key={feature}>{feature}</li>)}</ul>
            {plan.active ? <Link href="/dashboard" className="priceButton priceButtonDark">Start Free</Link> : <span className={`priceButton ${plan.highlighted ? "priceButtonDark" : "priceButtonLight"} disabledPriceButton`}>Coming Soon</span>}
          </article>
        ))}
      </section>
      <section className="policySection">
        <h2>Billing notes</h2>
        <p>Free is the only active plan right now. Paid plans are roadmap pricing and may change before launch. Any paid launch will show the final amount, billing cycle, refund policy, and cancellation terms before checkout.</p>
        <p>No payment is collected through MailOdi until the payment gateway is approved and checkout is enabled.</p>
      </section>
    </main>
  );
}
