import type { Metadata } from "next";
import Link from "next/link";
import { MailodiLogo } from "@/components/mailodi-logo";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "Mailodi beta terms of service for using the AI email assistant.",
};

export default function TermsPage() {
  return (
    <main className="policyPage">
      <nav className="policyNav"><Link href="/" className="footerLogo"><MailodiLogo priority /></Link><Link href="/contact" className="policyNavAction">Contact</Link></nav>
      <section className="policyHero"><p className="sectionEyebrow">Terms</p><h1>Terms of Service</h1><p>Last updated: 28 June 2026. These beta terms explain how Mailodi may be used. They are a practical starter policy and should be legally reviewed before a full paid launch.</p></section>
      <section className="policySection"><h2>1. Service</h2><p>Mailodi is an AI email assistant that helps users review Gmail messages, identify priorities, flag sender-risk signals, and prepare editable reply drafts. Mailodi is not a legal, medical, financial, security, or emergency-response service.</p></section>
      <section className="policySection"><h2>2. User responsibility</h2><p>You are responsible for reviewing every recommendation and draft before acting. Mailodi may make mistakes, miss context, or rank messages incorrectly. Do not rely on Mailodi as the only source for urgent, legal, financial, medical, or safety decisions.</p></section>
      <section className="policySection"><h2>3. Gmail access</h2><p>Mailodi uses Google OAuth. During beta, Mailodi requests read-only Gmail access for analysis. Mailodi does not send emails automatically. Reply drafts must be reviewed and sent by the user.</p></section>
      <section className="policySection"><h2>4. Account safety</h2><p>You agree not to misuse Mailodi, attempt unauthorized access, upload harmful content, or use the service for spam, fraud, harassment, or illegal activity. We may restrict or remove access if abuse is detected.</p></section>
      <section className="policySection"><h2>5. Beta availability</h2><p>Mailodi is under active development. Features, limits, pricing, and availability may change. The service may be interrupted while we improve infrastructure, security, and product behavior.</p></section>
      <section className="policySection"><h2>6. Payments</h2><p>Paid plans are not enabled until checkout is approved and visible in the product. Any future paid subscription will show pricing and billing terms before payment.</p></section>
      <section className="policySection"><h2>7. Contact</h2><p>For support or questions, contact beta support at <a href="mailto:iamwasifali9734@gmail.com">iamwasifali9734@gmail.com</a>.</p></section>
    </main>
  );
}