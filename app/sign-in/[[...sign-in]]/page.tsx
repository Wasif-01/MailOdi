import { SignIn } from "@clerk/nextjs";
import Link from "next/link";
import { MailodiLogo } from "@/components/mailodi-logo";

export default function Page() {
  return (
    <main className="authPage">
      <section className="authShell">
        <div className="authCopy">
          <Link href="/" className="authLogo" aria-label="MailOdi home">
            <MailodiLogo priority />
          </Link>
          <p className="authEyebrow">Welcome back</p>
          <h1>Your inbox chief of staff is waiting.</h1>
          <p>Sign in to view your priorities, follow-ups, and daily digest.</p>
        </div>
        <SignIn routing="path" path="/sign-in" signUpUrl="/sign-up" />
      </section>
    </main>
  );
}
