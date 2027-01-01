"use client";

import { useState } from "react";
import { buttonClass } from "@scientica/ui/primitives";

export default function SignInPage() {
  const [role, setRole] = useState<"student" | "guardian">("student");

  return (
    <main className="auth-page">
      <section className="auth-story" aria-label="Scientica Learning">
        <a className="auth-brand" href="/">
          <img className="auth-brand-mark" src="/images/Logo.png" alt="" />
          <span>Scientica Learning</span>
        </a>
        <div className="auth-story-copy">
          <p className="portal-eyebrow" style={{ color: "rgba(255,255,255,.72)" }}>Learning, exams & progress</p>
          <h1>Everything you need to move forward.</h1>
          <p>Stay connected to your learning, prepare for exams, and keep progress visible in one focused workspace.</p>
        </div>
        <div className="auth-story-stats" aria-label="Portal highlights">
          <div><strong>One</strong><span>Learning hub</span></div>
          <div><strong>Secure</strong><span>Exam sessions</span></div>
          <div><strong>Clear</strong><span>Progress view</span></div>
        </div>
      </section>

      <section className="auth-panel">
        <div className="auth-card">
          <div className="auth-heading">
            <h2>Welcome back</h2>
            <p>Sign in to continue to your portal.</p>
          </div>

          <div className="auth-tabs" role="tablist" aria-label="Account type">
            <button type="button" role="tab" aria-selected={role === "student"} className={role === "student" ? "active" : undefined} onClick={() => setRole("student")}>
              Student
            </button>
            <button type="button" role="tab" aria-selected={role === "guardian"} className={role === "guardian" ? "active" : undefined} onClick={() => setRole("guardian")}>
              Guardian
            </button>
          </div>

          {role === "student" ? (
            <form className="auth-form" action="/api/portal/auth/student" method="post" aria-label="Student sign in">
              <label className="auth-field">
                Registration number
                <input name="registrationNo" autoComplete="username" inputMode="numeric" pattern="[0-9]{10}" minLength={10} maxLength={10} placeholder="Enter 10-digit registration number" required />
              </label>
              <label className="auth-field">
                Roll number
                <input name="rollNo" autoComplete="off" inputMode="numeric" pattern="[0-9]{6}" minLength={6} maxLength={6} placeholder="Enter 6-digit roll number" required />
              </label>
              <button className={`${buttonClass} auth-submit`} type="submit">Sign in to Student Portal</button>
            </form>
          ) : (
            <form className="auth-form" action="/api/portal/auth/guardian" method="post" aria-label="Guardian sign in">
              <label className="auth-field">
                Phone number
                <input name="phone" type="tel" autoComplete="tel" placeholder="+8801XXXXXXXXX" required />
              </label>
              <label className="auth-field">
                Password
                <input name="password" type="password" autoComplete="current-password" placeholder="Enter your password" minLength={8} required />
              </label>
              <button className={`${buttonClass} auth-submit`} type="submit">Sign in to Guardian Portal</button>
            </form>
          )}
        </div>
      </section>
    </main>
  );
}
