import { Pool } from "pg";
import { redirect } from "next/navigation";
import { getPortalPrincipal } from "@/lib/portal-session";
import { PortalShell } from "@/components/portal-shell";
import { PortalCard, PortalStatus } from "@/components/portal-primitives";
import { getGuardianProgress } from "@/lib/guardian-progress";

export default async function GuardianPage() {
  const principal = await getPortalPrincipal();
  if (principal?.kind === "student") {
    redirect("/dashboard");
  }
  const children: Array<{ id: string; label: string }> = [];
  if (principal?.kind === "guardian" && process.env.DATABASE_POOLER_URL) {
    const pool = new Pool({ connectionString: process.env.DATABASE_POOLER_URL });
    try {
      const result = await pool.query(`
        SELECT s.id::text, s.roll_no || ' — ' || COALESCE(s.institution_name, s.registration_no) AS label
        FROM guardian_student gs
        JOIN students s ON s.id = gs.student_id
        WHERE gs.guardian_id = $1
          AND gs.verified_at IS NOT NULL
          AND s.status = 'active'
        ORDER BY gs.is_primary DESC, s.roll_no
      `, [principal.guardianId]);
      children.push(...result.rows as Array<{ id: string; label: string }>);
    } finally {
      await pool.end();
    }
  }
  const month = new Date().toISOString().slice(0, 7);
  const progress = principal?.kind === "guardian" && principal.selectedChildId
    ? await getGuardianProgress(principal.guardianId, principal.selectedChildId, month)
    : null;
  return (
    <PortalShell role={principal?.kind === "guardian" ? "guardian" : "student"}>
      <div className="portal-welcome">
        <div>
          <span className="portal-eyebrow">Guardian</span>
          <h1>Progress overview</h1>
        </div>
      </div>
      <div className="portal-grid">
        <div className="portal-card portal-card-full">
          <form action="/api/portal/guardian/child" method="post" style={{ display: "grid", gridTemplateColumns: "minmax(220px, 1fr) auto", gap: "10px", alignItems: "end" }}>
            <label className="auth-field">
              Selected child
              <select name="childId" required defaultValue={principal?.kind === "guardian" ? principal.selectedChildId ?? "" : ""}>
                <option value="">Choose an authorized child</option>
                {children.map(child => <option key={child.id} value={child.id}>{child.label}</option>)}
              </select>
            </label>
            <button className="portal-primary" type="submit" style={{ minWidth: "130px", padding: "0 18px" }}>Switch child</button>
          </form>
        </div>
        {progress ? (
          <>
            <PortalCard title="Attendance"><div className="portal-metric"><strong>{progress.attendancePercent.toFixed(1)}%</strong><span>this month</span></div></PortalCard>
            <PortalCard title="Exam trend"><div className="portal-metric"><strong>{progress.examCount}</strong><span>released exams</span></div><p style={{ color: "var(--ink-500)", fontSize: "12px" }}>Latest rank: {progress.latestRank ?? "Not released"}</p></PortalCard>
            <PortalCard title="Fee context"><div className="portal-metric"><strong>৳{progress.feeBalance.toFixed(2)}</strong></div></PortalCard>
            <div className="portal-card portal-card-full">
              <form action="/api/portal/guardian/progress-card" method="post" style={{ display: "grid", gridTemplateColumns: "minmax(180px, 240px) auto", gap: "10px", alignItems: "end" }}>
                <input type="hidden" name="childId" value={progress.childId} />
                <label className="auth-field">Month<input name="month" type="month" defaultValue={month} required /></label>
                <button className="portal-primary" type="submit" style={{ padding: "0 18px" }}>Download progress card</button>
              </form>
            </div>
          </>
        ) : <div className="portal-card portal-card-full"><PortalStatus tone="warning">Choose an authorized child to view progress.</PortalStatus></div>}
      </div>
    </PortalShell>
  );
}
