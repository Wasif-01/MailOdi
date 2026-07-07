import { SignUp } from "@clerk/nextjs";
import Link from "next/link";
import { MailodiLogo } from "@/components/mailodi-logo";

export default function Page() {
  return (
    <main className="authPage">
      <section className="authShell">
        <div className="authCopy">
          <Link href="/" className="authLogo" aria-label="Mailodi home">
            <MailodiLogo priority />
          </Link>
          <p className="authEyebrow">Create account</p>
          <h1>Start building your AI email command center.</h1>
          <p>Create your Mailodi account. Gmail connection comes next.</p>
        </div>
        <SignUp routing="path" path="/sign-up" signInUrl="/sign-in" />
      </section>
    </main>
  );
}
