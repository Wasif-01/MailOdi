import type { Metadata } from "next";
import Link from "next/link";
import { MailodiLogo } from "@/components/mailodi-logo";

export const metadata: Metadata = {
  title: "Contact",
  description: "Contact MailOdi beta support for product, privacy, billing, and account questions.",
};

export default function ContactPage() {
  return (
    <main className="policyPage">
      <nav className="policyNav"><Link href="/" className="footerLogo"><MailodiLogo priority /></Link><Link href="/dashboard" className="policyNavAction">Open Dashboard</Link></nav>
      <section className="policyHero"><p className="sectionEyebrow">Contact</p><h1>Need help with MailOdi?</h1><p>For beta support, account questions, privacy requests, Gmail access questions, or billing questions, reach out by email.</p></section>
      <section className="policyContactCard">
        <span>Beta support email</span>
        <a href="mailto:iamwasifali9734@gmail.com">iamwasifali9734@gmail.com</a>
        <p>Typical beta response time: 1 to 3 business days. For urgent safety, medical, legal, or financial issues, contact the appropriate professional or emergency service directly.</p>
      </section>
      <section className="policySection"><h2>Useful links</h2><div className="policyLinkGrid"><Link href="/privacy">Privacy Policy</Link><Link href="/terms">Terms of Service</Link><Link href="/refund">Refund Policy</Link><Link href="/data-deletion">Data Deletion</Link><Link href="/pricing">Pricing</Link></div></section>
    </main>
  );
}
