"use client";

import { useEffect, useState, type FormEvent } from "react";
import { authClient } from "@scientica/console/lib/auth/client";

export function SignInForm() {
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/auth/session-check", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error("Unable to check your current session");
        }
        const result = await response.json() as { redirect?: string };
        if (!cancelled && result.redirect) {
          window.location.assign(result.redirect);
        }
      })
      .catch((sessionError) => {
        if (!cancelled) {
          setError(sessionError instanceof Error ? sessionError.message : "Unable to check your current session");
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);
    const form = new FormData(event.currentTarget);
    try {
      const result = await authClient.signIn.email({
        email: String(form.get("email") ?? ""),
        password: String(form.get("password") ?? ""),
      });
      if (result.error) {
        setError(result.error.message ?? "Sign-in failed");
        return;
      }
      window.location.assign("/auth/sign-in");
    } catch (signInError) {
      setError(signInError instanceof Error ? signInError.message : "Sign-in failed");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form className="signin-form" onSubmit={submit}>
      <label className="signin-field">
        <span>Email address</span>
        <input name="email" type="email" autoComplete="username" placeholder="you@scientica.edu" required />
      </label>
      <label className="signin-field">
        <span>Password</span>
        <input name="password" type="password" autoComplete="current-password" placeholder="Enter your password" required />
      </label>
      {error ? <p className="signin-error" role="alert">{error}</p> : null}
      <button className="signin-submit" type="submit" disabled={isSubmitting}>
        {isSubmitting ? "Signing in..." : "Sign in"}
        <span aria-hidden="true">→</span>
      </button>
    </form>
  );
}
