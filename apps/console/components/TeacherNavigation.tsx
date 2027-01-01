"use client";

import { usePathname } from "next/navigation";
import type { Phase1Feature } from "../lib/console/features";

export function TeacherNavigation({ features }: { features: readonly Phase1Feature[] }) {
  const pathname = usePathname();

  return (
    <nav className="teacher-navigation" aria-label="teacher console navigation">
      <a
        className={`teacher-nav-link${pathname === "/teacher" ? " teacher-nav-active" : ""}`}
        href="/teacher"
        aria-current={pathname === "/teacher" ? "page" : undefined}
      >
        <span className="teacher-nav-symbol" aria-hidden="true">D</span>
        Dashboard
      </a>
      {features.map((feature, index) => {
        const isCurrent = pathname === feature.href;
        return (
          <a
            key={feature.id}
            className={`teacher-nav-link${isCurrent ? " teacher-nav-active" : ""}`}
            href={feature.href}
            aria-current={isCurrent ? "page" : undefined}
          >
            <span className="teacher-nav-symbol" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
            {feature.label}
          </a>
        );
      })}
    </nav>
  );
}
