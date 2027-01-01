import { SignInForm } from "./SignInForm";

export const dynamic = "force-dynamic";

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ forbidden?: string }>;
}) {
  const params = await searchParams;
  if (params.forbidden === "1") {
    return <main><h1>Forbidden</h1><p>Your account has no console role.</p></main>;
  }
  return (
    <main className="signin-page">
      <section className="signin-card" aria-labelledby="signin-title">
        <div className="signin-brand">
          <span className="signin-mark" aria-hidden="true">S</span>
          <span>SCIENTICA <span className="signin-brand-light">LEARNING</span></span>
        </div>
        <div className="signin-copy">
          <p className="signin-eyebrow">INTERNAL CONSOLE</p>
          <h1 id="signin-title">Welcome back</h1>
          <p className="signin-description">Sign in to continue to your Scientica workspace.</p>
        </div>
        <SignInForm />
        <p className="signin-footer">Authorized team members only</p>
      </section>
      <p className="signin-copyright">SCIENTICA LEARNING · SECURE STAFF ACCESS</p>
    </main>
  );
}
