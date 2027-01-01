import { PortalShell } from "@/components/portal-shell";
import { PortalCard, PortalStatus } from "@/components/portal-primitives";
import { getPortalPrincipal } from "@/lib/portal-session";

export default async function ExamsPage() {
  const principal = await getPortalPrincipal();
  return (
    <PortalShell role={principal?.kind === "guardian" ? "guardian" : "student"}>
      <div className="portal-welcome">
        <div>
          <span className="portal-eyebrow">Assessment</span>
          <h1>Exams</h1>
        </div>
      </div>
      <div className="portal-grid">
        <div className="portal-card portal-card-wide">
          <div className="portal-card-header"><h2>Upcoming exams</h2><span className="portal-card-link">Schedule</span></div>
          <PortalStatus>No eligible exam is currently open.</PortalStatus>
        </div>
        <PortalCard title="Exam preparation">
          <PortalStatus tone="neutral">Review your released practice topics before the next scheduled exam.</PortalStatus>
        </PortalCard>
      </div>
    </PortalShell>
  );
}
