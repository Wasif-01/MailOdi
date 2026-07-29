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
      <section className="policyHero"><p className="sectionEyebrow">Terms</p><h1>Terms of Service</h1><p>Last updated: 29 July 2026. These beta terms explain how MailOdi may be used. They are a practical starter policy and should be legally reviewed before a full paid launch.</p></section>
      <section className="policySection"><h2>1. Service</h2><p>MailOdi is an AI email assistant that helps users review Gmail messages, identify priorities, flag sender-risk signals, detect commitments, prepare editable reply drafts, and send email through a connected Gmail account after an explicit user action. MailOdi is not a legal, medical, financial, security, or emergency-response service.</p></section>
      <section className="policySection"><h2>2. User responsibility</h2><p>You are responsible for reviewing every recommendation and draft before acting. Before sending, you must review the recipients, subject, content, attachments, and any AI-generated or suggested text. You must have the right to send the content and attached files. MailOdi may make mistakes, miss context, or rank messages incorrectly. Do not rely on MailOdi as the only source for urgent, legal, financial, medical, or safety decisions.</p></section>
      <section className="policySection"><h2>3. Gmail access and sending</h2><p>MailOdi uses Google OAuth and may request Gmail read and send permissions. Read access supports priority, commitment, follow-up, sender-risk, and draft features. Send access lets you deliver email through your connected Gmail account only after you press Send or otherwise give an explicit send instruction; MailOdi does not currently send email autonomously. Delivery, recipient acceptance, and uninterrupted Gmail or Google availability are not guaranteed and remain subject to Google&apos;s services, policies, limits, and account status.</p></section>
      <section className="policySection"><h2>4. Acceptable use</h2><p>You must not use MailOdi for spam, unauthorized bulk sending, abuse, impersonation, fraud, harassment, illegal content, harmful files, or unauthorized access. MailOdi may block, limit, or suspend sending or account access for security, abuse prevention, quota, provider, or legal reasons.</p></section>
      <section className="policySection"><h2>5. Beta availability</h2><p>MailOdi is under active development. Features, limits, pricing, and availability may change. The service may be interrupted while we improve infrastructure, security, and product behavior.</p></section>
      <section className="policySection"><h2>6. Payments</h2><p>Paid plans are not enabled until checkout is approved and visible in the product. Any future paid subscription will show pricing and billing terms before payment.</p></section>
      <section className="policySection"><h2>7. Data deletion</h2><p>You can disconnect Gmail and request deletion of MailOdi-held data. Instructions are available on the <Link href="/data-deletion">Data Deletion</Link> page.</p></section>
      <section className="policySection"><h2>8. Contact</h2><p>For support or questions, contact MailOdi support at <a href="mailto:support@mailodi.com">support@mailodi.com</a>.</p></section>
    </main>
  );
}
