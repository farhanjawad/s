"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

export function PortalShell({
  children,
  role = "student",
}: {
  children: ReactNode;
  role?: "student" | "guardian";
}) {
  const pathname = usePathname();
  const items = [
    { href: "/dashboard", label: "Overview", icon: "⌂" },
    { href: "/exams", label: "Exams", icon: "✓" },
    ...(role === "guardian" ? [{ href: "/guardian", label: "Progress", icon: "◫" }] : []),
    { href: "/engagement", label: "Support", icon: "◎" },
  ];
  const active = items.find(item => pathname === item.href || pathname.startsWith(`${item.href}/`));
  return (
    <main className="portal-app">
      <aside className="portal-sidebar">
        <Link className="portal-brand" href="/dashboard" aria-label="Scientica Portal overview">
          <img className="portal-brand-mark" src="/images/Logo.png" alt="" />
          <span className="portal-brand-copy">
            Scientica
            <small>{role === "guardian" ? "Guardian Portal" : "Student Portal"}</small>
          </span>
        </Link>
        <nav className="portal-nav" aria-label="Portal navigation">
          {items.map(item => (
            <Link key={item.href} href={item.href} className={active?.href === item.href ? "active" : undefined}>
              <span className="portal-nav-icon" aria-hidden="true">{item.icon}</span>
              <span>{item.label}</span>
            </Link>
          ))}
        </nav>
        <div className="portal-sidebar-footer">
          <div className="portal-user">
            <span className="portal-avatar">{role === "guardian" ? "GU" : "ST"}</span>
            <span className="portal-user-copy">
              <strong>{role === "guardian" ? "Guardian account" : "Student account"}</strong>
              <small>Portal member</small>
            </span>
          </div>
        </div>
      </aside>
      <section className="portal-main">
        <header className="portal-topbar">
          <div className="portal-page-title">
            <strong>{active?.label ?? "Portal"}</strong>
            <small>Scientica Learning</small>
          </div>
          <div className="portal-top-actions">
            <button className="portal-icon-button" type="button" aria-label="Notifications">◎</button>
            <button className="portal-icon-button" type="button" aria-label="Account">{role === "guardian" ? "GU" : "ST"}</button>
          </div>
        </header>
        <div className="portal-content">{children}</div>
      </section>
    </main>
  );
}
