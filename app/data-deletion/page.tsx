import type { Metadata } from "next";
import Link from "next/link";
import { MailodiLogo } from "@/components/mailodi-logo";

export const metadata: Metadata = {
  title: "Data Deletion",
  description: "How to disconnect Gmail and delete MailOdi-held account and inbox data.",
};

export default function DataDeletionPage() {
  return (
    <main className="policyPage">
      <nav className="policyNav"><Link href="/" className="footerLogo"><MailodiLogo priority /></Link><Link href="/contact" className="policyNavAction">Contact</Link></nav>
      <section className="policyHero">
        <p className="sectionEyebrow">Data deletion</p>
        <h1>Delete MailOdi data or disconnect Gmail.</h1>
        <p>Last updated: 9 July 2026. This page explains how to remove MailOdi&apos;s access to Gmail and delete data stored by MailOdi.</p>
      </section>
      <section className="policySection">
        <h2>Disconnect Gmail access</h2>
        <p>You can revoke MailOdi&apos;s Gmail access at any time from your Google Account. Open your Google Account security settings, go to third-party app access or connected apps, choose MailOdi, and remove access. This stops future Gmail syncing but does not delete records already stored in MailOdi.</p>
      </section>
      <section className="policySection">
        <h2>Delete MailOdi account data</h2>
        <p>Signed-in users can open MailOdi settings and use the privacy/data controls to delete MailOdi-held data. This deletion removes MailOdi user records, encrypted Gmail tokens, Gmail message records stored by MailOdi, commitments, preferences, feedback, and related app data from MailOdi systems.</p>
        <p>If you cannot access your account, email <a href="mailto:iamwasifali9734@gmail.com">iamwasifali9734@gmail.com</a> from the Gmail address connected to MailOdi and request account deletion.</p>
      </section>
      <section className="policySection">
        <h2>What deletion does not do</h2>
        <p>Deleting MailOdi data does not delete your Google Account, your Gmail mailbox, or emails inside Gmail. It only deletes data stored by MailOdi. You remain responsible for managing or deleting emails directly inside Gmail.</p>
      </section>
      <section className="policySection">
        <h2>Processing time</h2>
        <p>Self-service deletion is designed to run immediately. Manual deletion requests are reviewed during beta support hours and are typically handled within 1 to 7 business days. Some minimal records may be retained if required for security, abuse prevention, legal compliance, or payment records once paid billing is enabled.</p>
      </section>
      <section className="policySection">
        <h2>Useful links</h2>
        <div className="policyLinkGrid">
          <Link href="/settings">Open settings</Link>
          <Link href="/privacy">Privacy Policy</Link>
          <Link href="/terms">Terms of Service</Link>
          <Link href="/contact">Contact support</Link>
        </div>
      </section>
    </main>
  );
}
