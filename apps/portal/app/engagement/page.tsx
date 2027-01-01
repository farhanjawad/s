import { PortalShell } from "@/components/portal-shell";
import { PortalCard, PortalStatus } from "@/components/portal-primitives";
import { getPortalPrincipal } from "@/lib/portal-session";
import { getPortalEngagement } from "@/lib/portal-engagement";

export default async function EngagementPage() {
  const principal = await getPortalPrincipal();
  const engagement = principal ? await getPortalEngagement(principal).catch(() => ({ classes: [], threads: [] })) : { classes: [], threads: [] };
  const studentId = principal?.kind === "student"
    ? principal.studentId
    : principal?.kind === "guardian"
      ? principal.selectedChildId
      : null;
  return (
    <PortalShell role={principal?.kind === "guardian" ? "guardian" : "student"}>
      <div className="portal-welcome">
        <div>
          <span className="portal-eyebrow">Support</span>
          <h1>Learning support</h1>
        </div>
      </div>
      <div className="portal-grid">
        <PortalCard title="Master Classes">
          {engagement.classes.length
            ? engagement.classes.map((item: { id: string; title: string }) => <p key={item.id}>{item.title}</p>)
            : <PortalStatus>No active scoped classes.</PortalStatus>}
        </PortalCard>
        <PortalCard title="Q&A">
          {engagement.threads.length
            ? engagement.threads.map((item: { id: string; title: string }) => <p key={item.id}>{item.title}</p>)
            : <PortalStatus>No authorized threads.</PortalStatus>}
        </PortalCard>
        <PortalCard title="Inquiries">
          {studentId ? (
            <form className="auth-form" action="/api/portal/engagement" method="post">
              <input type="hidden" name="action" value="inquiry" />
              <input type="hidden" name="studentId" value={studentId} />
              <label className="auth-field">
                Subject
                <input name="subject" required minLength={1} maxLength={200} />
              </label>
              <label className="auth-field">
                Inquiry
                <textarea name="bodyMd" required minLength={1} maxLength={10000} />
              </label>
              <button className="portal-primary" type="submit">Submit inquiry</button>
            </form>
          ) : <PortalStatus tone="warning">Select an authorized student or child first.</PortalStatus>}
        </PortalCard>
      </div>
    </PortalShell>
  );
}
