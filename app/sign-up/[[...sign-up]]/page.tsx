import { SignUp } from "@clerk/nextjs";

export default function Page() {
  return (
    <main className="authPage">
      <section className="authShell">
        <div className="authCopy">
          <a href="/" className="authLogo" aria-label="Mailodi home">
            <img src="/mailodi-logo.png" alt="Mailodi" />
          </a>
          <p className="authEyebrow">Create account</p>
          <h1>Start building your AI email command center.</h1>
          <p>Create your Mailodi account. Gmail connection comes next.</p>
        </div>
        <SignUp routing="path" path="/sign-up" signInUrl="/sign-in" />
      </section>
    </main>
  );
}
