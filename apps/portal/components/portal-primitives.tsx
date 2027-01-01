import type { ReactNode } from "react";

export function PortalCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <article className="portal-card" aria-labelledby={title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}>
      <h2 id={title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}>{title}</h2>
      {children}
    </article>
  );
}

export function PortalStatus({ tone = "neutral", children }: { tone?: "neutral" | "success" | "warning" | "error"; children: ReactNode }) {
  return <p className={`portal-status portal-status-${tone}`} role={tone === "error" ? "alert" : "status"}>{children}</p>;
}

export function PortalSkeleton({ label = "Loading" }: { label?: string }) {
  return <div className="portal-skeleton" role="status" aria-label={label}><span className="portal-sr-only">{label}</span></div>;
}

export function PortalToast({ children }: { children: ReactNode }) {
  return <div className="portal-toast" role="status" aria-live="polite">{children}</div>;
}

export function PortalDialog({ title, children, open = false }: { title: string; children: ReactNode; open?: boolean }) {
  return (
    <dialog className="portal-dialog" open={open} aria-labelledby="portal-dialog-title">
      <h2 id="portal-dialog-title">{title}</h2>
      {children}
    </dialog>
  );
}
