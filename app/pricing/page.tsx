import type { Metadata } from "next";
import Link from "next/link";
import { MailodiLogo } from "@/components/mailodi-logo";
import { getPlanDisplayLabel, getUserEntitlements } from "@/lib/billing";
import { getCurrentMailodiUser } from "@/lib/users";
import { RazorpayStandardCheckoutButton } from "@/app/settings/razorpay-checkout-button";

export const metadata: Metadata = {
  title: "Pricing",
  description: "MailOdi beta pricing plans for AI Gmail priority, sender trust, follow-ups, and reply drafts.",
};

const plans = [
  {
    name: "Free",
    price: "₹0",
    detail: "Perfect for students, casual users, and anyone testing MailOdi with one Gmail account.",
    features: ["1 Gmail connection", "20 processed emails/day", "Deterministic Priority v0", "Commitment Intelligence v1", "Reply Draft v0", "Sender trust and scam checks"],
    status: "Available now",
    active: true,
  },
  {
    name: "Standard",
    price: "₹149",
    detail: "For users who need more daily email capacity and the first paid MailOdi intelligence tier as it rolls out.",
    features: ["50 processed emails/day", "Everything in Free", "AI Priority v1 when implemented", "AI Reply v1 when implemented", "Higher usage and reply limits"],
    status: "Founding Member Price",
    highlighted: true,
    active: true,
  },
  {
    name: "Pro",
    price: "₹799",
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

type PricingUserState = "signed_out" | "free" | "standard" | "admin_override";

function PlanAction({
  planName,
  isActive,
  userState,
  currentPlanLabel,
  cancelAtPeriodEnd,
}: {
  planName: string;
  isActive?: boolean;
  userState: PricingUserState;
  currentPlanLabel: string;
  cancelAtPeriodEnd: boolean;
}) {
  if (planName === "Free") {
    return userState === "free" ? (
      <span className="priceButton priceButtonLight currentPlanButton">{currentPlanLabel}</span>
    ) : (
      <Link href="/dashboard" className="priceButton priceButtonDark">Start Free</Link>
    );
  }

  if (planName === "Standard") {
    if (userState === "standard" || userState === "admin_override") {
      return (
        <div className="pricingCurrentPlanStack">
          <span className="priceButton priceButtonLight currentPlanButton">{currentPlanLabel}</span>
          {cancelAtPeriodEnd ? <span className="priceButton priceButtonDark disabledPriceButton">Reactivate Subscription</span> : null}
        </div>
      );
    }

    if (userState === "signed_out") {
      return <Link href="/sign-in" className="priceButton priceButtonDark">Sign in to choose Standard</Link>;
    }

    return <RazorpayStandardCheckoutButton />;
  }

  return <span className={`priceButton ${isActive ? "priceButtonDark" : "priceButtonLight"} disabledPriceButton`}>Coming Soon</span>;
}

function pricePeriod(plan: (typeof plans)[number]) {
  if (plan.name === "Standard") return "/month - Founding Member Price. Regular price ₹199/month";
  if (plan.price === "₹0") return "Free during beta";
  if (plan.price === "Custom") return "Usage-based team pricing";
  return "/month - coming soon";
}

export default async function PricingPage() {
  const user = await getCurrentMailodiUser();
  const entitlements = user ? await getUserEntitlements(user.id) : null;
  const currentPlanLabel = getPlanDisplayLabel(entitlements);
  const cancelAtPeriodEnd = Boolean(entitlements?.cancelAtPeriodEnd);
  const userState: PricingUserState = !user
    ? "signed_out"
    : entitlements?.source === "admin_override"
      ? "admin_override"
      : entitlements?.plan === "standard"
        ? "standard"
        : "free";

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
            {plan.highlighted ? <span className="priceBadge">Founding Member Price</span> : <span className="priceBadge mutedBadge">{plan.status}</span>}
            <p className="priceLabel">{plan.name}</p>
            <h3>{plan.price}</h3>
            <p className="pricePeriod">{pricePeriod(plan)}</p>
            <p className="priceDesc">{plan.detail}</p>
            <ul>{plan.features.map((feature) => <li key={feature}>{feature}</li>)}</ul>
            <PlanAction planName={plan.name} isActive={plan.active} userState={userState} currentPlanLabel={currentPlanLabel} cancelAtPeriodEnd={cancelAtPeriodEnd} />
          </article>
        ))}
      </section>
      <section className="policySection">
        <h2>Billing notes</h2>
        <p>Razorpay Checkout runs in Test Mode first. Standard access activates only after a verified Razorpay webhook confirms the subscription.</p>
        <p>Frontend checkout success alone does not change access. Pro and Business remain Coming Soon.</p>
      </section>
    </main>
  );
}
