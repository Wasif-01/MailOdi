import type { Metadata } from "next";
import Link from "next/link";
import { MailodiLogo } from "@/components/mailodi-logo";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "MailOdi beta terms of service for using the AI email assistant.",
};

export default function TermsPage() {
  return (
    <main className="policyPage">
      <nav className="policyNav"><Link href="/" className="footerLogo"><MailodiLogo priority /></Link><Link href="/contact" className="policyNavAction">Contact</Link></nav>
      <section className="policyHero"><p className="sectionEyebrow">Terms</p><h1>Terms of Service</h1><p>Last updated: 9 July 2026. These beta terms explain how MailOdi may be used. They are a practical starter policy and should be legally reviewed before a full paid launch.</p></section>
      <section className="policySection"><h2>1. Service</h2><p>MailOdi is an AI email assistant that helps users review Gmail messages, identify priorities, flag sender-risk signals, detect commitments, and prepare editable reply drafts. MailOdi is not a legal, medical, financial, security, or emergency-response service.</p></section>
      <section className="policySection"><h2>2. User responsibility</h2><p>You are responsible for reviewing every recommendation and draft before acting. MailOdi may make mistakes, miss context, or rank messages incorrectly. Do not rely on MailOdi as the only source for urgent, legal, financial, medical, or safety decisions.</p></section>
      <section className="policySection"><h2>3. Gmail access</h2><p>MailOdi uses Google OAuth. During beta, MailOdi requests read-only Gmail access to list and read messages for priority, commitments, follow-ups, sender-risk checks, and editable reply drafts. MailOdi cannot send, delete, forward, archive, label, modify, or otherwise change Gmail messages. Reply drafts must be reviewed and sent by the user outside MailOdi.</p></section>
      <section className="policySection"><h2>4. Account safety</h2><p>You agree not to misuse MailOdi, attempt unauthorized access, upload harmful content, or use the service for spam, fraud, harassment, or illegal activity. We may restrict or remove access if abuse is detected.</p></section>
      <section className="policySection"><h2>5. Beta availability</h2><p>MailOdi is under active development. Features, limits, pricing, and availability may change. The service may be interrupted while we improve infrastructure, security, and product behavior.</p></section>
      <section className="policySection"><h2>6. Payments</h2><p>Paid plans are not enabled until checkout is approved and visible in the product. Any future paid subscription will show pricing and billing terms before payment.</p></section>
      <section className="policySection"><h2>7. Data deletion</h2><p>You can disconnect Gmail and request deletion of MailOdi-held data. Instructions are available on the <Link href="/data-deletion">Data Deletion</Link> page.</p></section>
      <section className="policySection"><h2>8. Contact</h2><p>For support or questions, contact MailOdi support at <a href="mailto:support@mailodi.com">support@mailodi.com</a>.</p></section>
    </main>
  );
}
