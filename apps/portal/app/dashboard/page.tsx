import { formatDhakaDate } from "../../lib/portal-format";
import { PortalShell } from "@/components/portal-shell";
import { PortalCard, PortalStatus } from "@/components/portal-primitives";
import { getPortalPrincipal } from "@/lib/portal-session";
import { getStudentLearningOverview } from "@/lib/student-dashboard";

export default async function DashboardPage() {
  const principal = await getPortalPrincipal();
  const overview = principal?.kind === "student"
    ? await getStudentLearningOverview(principal.studentId)
    : { schedules: [], notices: [] };
  return (
    <PortalShell role={principal?.kind === "guardian" ? "guardian" : "student"}>
      <section>
        <div className="portal-welcome">
          <div>
            <span className="portal-eyebrow">Today</span>
            <h1>My learning</h1>
          </div>
          <time className="portal-date">{formatDhakaDate(new Date())}</time>
        </div>
        <div className="portal-grid">
          <PortalCard title="Today's schedule">
            {overview.schedules.length === 0
              ? <PortalStatus>No published schedule is available for this session.</PortalStatus>
              : <ul className="portal-list">{overview.schedules.map(schedule => (
                  <li className="portal-list-item" key={schedule.id}>
                    <span className="portal-list-dot" />
                    <span>{schedule.title}<br /><small>{formatDhakaDate(schedule.startsAt)}</small></span>
                  </li>
                ))}</ul>}
          </PortalCard>
          <PortalCard title="Notices">
            {overview.notices.length === 0
              ? <PortalStatus>No notices are available.</PortalStatus>
              : <ul className="portal-list">{overview.notices.map(notice => (
                  <li className="portal-list-item" key={notice.id}>
                    <span className="portal-list-dot" />
                    <strong>{notice.pinned ? "Pinned: " : ""}{notice.title}</strong>
                  </li>
                ))}</ul>}
          </PortalCard>
        </div>
      </section>
    </PortalShell>
  );
}
