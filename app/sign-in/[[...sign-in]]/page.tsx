import { SignIn } from "@clerk/nextjs";

export default function Page() {
  return (
    <main className="authPage">
      <section className="authShell">
        <div className="authCopy">
          <a href="/" className="authLogo" aria-label="Mailodi home">
            <img src="/mailodi-logo.png" alt="Mailodi" />
          </a>
          <p className="authEyebrow">Welcome back</p>
          <h1>Your inbox chief of staff is waiting.</h1>
          <p>Sign in to view your priorities, follow-ups, and daily digest.</p>
        </div>
        <SignIn routing="path" path="/sign-in" signUpUrl="/sign-up" />
      </section>
    </main>
  );
}
