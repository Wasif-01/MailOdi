import type { Metadata } from "next";
import Link from "next/link";
import { MailodiLogo } from "@/components/mailodi-logo";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How Mailodi handles Gmail access, account data, and AI email analysis during beta.",
};

export default function PrivacyPage() {
  return (
    <main className="policyPage">
      <nav className="policyNav"><Link href="/" className="footerLogo"><MailodiLogo priority /></Link><Link href="/contact" className="policyNavAction">Contact</Link></nav>
      <section className="policyHero"><p className="sectionEyebrow">Privacy</p><h1>Privacy Policy</h1><p>Last updated: 28 June 2026. Mailodi is built around sensitive inbox data, so privacy and limited access are core product rules.</p></section>
      <section className="policySection"><h2>Information we collect</h2><p>When you sign in, Mailodi stores basic account information such as name, email, and Clerk user ID. When you connect Gmail, Mailodi may store your connected Gmail address, OAuth token metadata, message IDs, sender details, subjects, snippets, AI priority labels, sender trust labels, and timestamps needed to operate the service.</p></section>
      <section className="policySection"><h2>How we use Gmail data</h2><p>Gmail data is used to rank incoming mail, identify urgent or risky messages, create summaries, and prepare editable reply drafts. We do not sell Gmail data. We do not use Gmail data for advertising.</p></section>
      <section className="policySection"><h2>Access scope</h2><p>During beta, Mailodi uses read-only Gmail access. It does not automatically send emails, delete emails, modify labels, or forward messages. Future send features would require a separate permission upgrade and explicit user approval.</p></section>
      <section className="policySection"><h2>Storage and security</h2><p>Mailodi stores app data in Neon Postgres. OAuth tokens are encrypted using server-side secrets. Access to production secrets should remain limited to the owner. No system can be guaranteed perfectly secure, but we aim to minimize stored data and permissions.</p></section>
      <section className="policySection"><h2>AI processing</h2><p>Email snippets and related metadata may be processed by Mailodi rules and future AI providers to produce rankings, warnings, summaries, and drafts. Users should avoid connecting inboxes containing data they are not allowed to process through third-party services.</p></section>
      <section className="policySection"><h2>Deleting access</h2><p>You can disconnect Mailodi from your Google Account permissions at any time from your Google Account security settings. To request deletion of Mailodi account data, contact <a href="mailto:iamwasifali9734@gmail.com">iamwasifali9734@gmail.com</a>.</p></section>
    </main>
  );
}