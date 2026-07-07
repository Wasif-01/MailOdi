import type { Metadata } from "next";
import Link from "next/link";
import { MailodiLogo } from "@/components/mailodi-logo";

export const metadata: Metadata = {
  title: "Refund and Cancellation Policy",
  description: "Mailodi refund and cancellation policy for beta and future paid plans.",
};

export default function RefundPage() {
  return (
    <main className="policyPage">
      <nav className="policyNav"><Link href="/" className="footerLogo"><MailodiLogo priority /></Link><Link href="/pricing" className="policyNavAction">Pricing</Link></nav>
      <section className="policyHero"><p className="sectionEyebrow">Refunds</p><h1>Refund and Cancellation Policy</h1><p>Last updated: 28 June 2026. Mailodi is currently in beta and checkout is not enabled yet.</p></section>
      <section className="policySection"><h2>Beta access</h2><p>During free beta access, no payment is collected through Mailodi, so no refund is required.</p></section>
      <section className="policySection"><h2>Future paid subscriptions</h2><p>When paid plans launch, users will be able to cancel their subscription before the next billing cycle. Cancellation stops future renewal but does not automatically refund the current billing period unless required by law or explicitly offered at checkout.</p></section>
      <section className="policySection"><h2>Refund requests</h2><p>For the first paid launch, Mailodi plans to review refund requests case by case, especially for duplicate payments, accidental charges, or technical access failures. Requests should be sent within 7 days of payment to <a href="mailto:iamwasifali9734@gmail.com">iamwasifali9734@gmail.com</a>.</p></section>
      <section className="policySection"><h2>Processing time</h2><p>If a refund is approved, processing time will depend on the payment gateway and banking partner. Typical processing may take 5 to 10 business days.</p></section>
    </main>
  );
}