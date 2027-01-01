"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import type { ConsoleSurface, Phase1Feature } from "../lib/console/features";
import { TeacherNavigation } from "./TeacherNavigation";

export function ConsoleShell({
  surface,
  features,
  children,
}: {
  surface: ConsoleSurface;
  features: readonly Phase1Feature[];
  children: ReactNode;
}) {
  const isTeacher = surface === "teacher";
  const pathname = usePathname();
  const shellClass = isTeacher
    ? "console-shell teacher-console-shell"
    : `console-shell console-${surface}-shell`;
  return (
    <div className={shellClass}>
      <aside
        className={isTeacher ? "console-sidebar teacher-console-sidebar" : "console-sidebar"}
      >
        {isTeacher ? (
          <>
            <a className="teacher-brand" href="/teacher" aria-label="Scientica teacher console home">
              <span className="teacher-brand-mark" aria-hidden="true">S</span>
              <span><strong>SCIENTICA</strong><small>TEACHER WORKSPACE</small></span>
            </a>
            <p className="teacher-nav-label">WORKSPACE</p>
          </>
        ) : (
          <>
            <a className="console-brand" href={`/${surface}`} aria-label={`${surface} console home`}>
              <img src="/images/Logo.png" alt="" />
              <span><strong>SCIENTICA</strong><small>{surface.toUpperCase()} WORKSPACE</small></span>
            </a>
            <p className="console-nav-label">WORKSPACE</p>
          </>
        )}
        {isTeacher ? (
          <TeacherNavigation features={features} />
        ) : (
          <nav className="console-navigation" aria-label={`${surface} console navigation`}>
            <a className={`console-nav-link ${pathname === `/${surface}` ? "console-nav-active" : ""}`} href={`/${surface}`}><span className="console-nav-symbol">01</span>Dashboard</a>
            {features.map(feature => (
              <a className={`console-nav-link ${pathname === feature.href || pathname.startsWith(`${feature.href}/`) ? "console-nav-active" : ""}`} key={feature.id} href={feature.href}>
                <span className="console-nav-symbol">{String(features.indexOf(feature) + 2).padStart(2, "0")}</span>
                {feature.label}
              </a>
            ))}
          </nav>
        )}
        {isTeacher ? (
          <p className="teacher-sidebar-footer">Tools for teaching, assessment, and student support.</p>
        ) : (
          <p className="console-sidebar-footer">Secure internal workspace for Scientica Learning.</p>
        )}
      </aside>
      {isTeacher ? (
        <div className="console-main teacher-console-main">
          <div className="teacher-topbar"><span>Scientica Learning</span><span className="teacher-secure-label"><i /> Secure workspace</span></div>
          {children}
        </div>
      ) : (
        <div className="console-main">
          <div className="console-topbar">
            <span>Scientica Learning</span>
            <span className="console-secure-label"><i />Secure workspace</span>
          </div>
          <main className="console-content">{children}</main>
        </div>
      )}
    </div>
  );
}
