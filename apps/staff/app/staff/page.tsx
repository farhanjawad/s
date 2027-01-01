import { Pool } from "pg";
import { auth } from "@scientica/console/lib/auth/server";
import { hasSurfaceRole } from "@scientica/console/lib/console/access";
import { getConsolePrincipal } from "@scientica/console/lib/console/principal";

const connectionString = process.env.DATABASE_POOLER_URL;
if (!connectionString) throw new Error("DATABASE_POOLER_URL is required");
const pool = new Pool({ connectionString });

export const dynamic = "force-dynamic";

async function getDashboardStats() {
  const { data: session } = await auth.getSession();
  if (!session?.user) throw new Error("Unauthorized");
  const principal = await getConsolePrincipal(session.user.id);
  const isAdmin = hasSurfaceRole(principal, "admin");
  const leadParams = isAdmin ? [] : [session.user.id];
  const leadWhere = isAdmin ? "" : "WHERE assigned_to=$1";
  const [leads, enrollments, collection, expenses] = await Promise.all([
    pool.query(`SELECT count(*)::int AS count FROM admission_leads ${leadWhere}`, leadParams),
    pool.query("SELECT count(*)::int AS count FROM enrollments WHERE status='active'"),
    pool.query(`
      SELECT COALESCE(sum(CASE
        WHEN kind='payment' THEN amount
        WHEN kind IN ('reversal','correction_reversal') THEN -amount
        ELSE 0 END),0)::text AS amount
      FROM student_payments
      WHERE (paid_at AT TIME ZONE 'Asia/Dhaka')::date =
            (now() AT TIME ZONE 'Asia/Dhaka')::date
    `),
    pool.query("SELECT count(*)::int AS count FROM expenses WHERE status='pending'"),
  ]);
  return {
    assignedLeads: leads.rows[0]?.count ?? 0,
    activeEnrollments: enrollments.rows[0]?.count ?? 0,
    todayCollection: collection.rows[0]?.amount ?? "0",
    pendingExpenses: expenses.rows[0]?.count ?? 0,
  };
}

function formatMoney(value: string): string {
  return `BDT ${Number(value).toLocaleString("en-BD", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default async function StaffConsolePage() {
  const stats = await getDashboardStats();
  return (
    <div className="staff-dashboard">
      <header className="staff-dashboard-hero">
        <div>
          <p className="staff-dashboard-eyebrow">STAFF WORKSPACE</p>
          <h1>Good day. Here is your operational overview.</h1>
          <p>Review today's workload, move between core workflows, and keep front-desk and finance activity current.</p>
        </div>
        <a className="staff-dashboard-primary" href="/staff/leads">Open lead tracker <span>→</span></a>
      </header>

      <section aria-labelledby="overview-title">
        <div className="staff-section-heading">
          <div>
            <p className="staff-dashboard-eyebrow">OVERVIEW</p>
            <h2 id="overview-title">Today at a glance</h2>
          </div>
          <span>Live test-branch data</span>
        </div>
        <div className="staff-stat-grid">
          <article className="staff-stat-card">
            <span className="staff-stat-label">Assigned leads</span>
            <strong>{stats.assignedLeads}</strong>
            <p>Leads currently assigned to your staff account.</p>
          </article>
          <article className="staff-stat-card">
            <span className="staff-stat-label">Active enrollments</span>
            <strong>{stats.activeEnrollments}</strong>
            <p>Current active student-course enrollments.</p>
          </article>
          <article className="staff-stat-card">
            <span className="staff-stat-label">Today's net collection</span>
            <strong>{formatMoney(stats.todayCollection)}</strong>
            <p>Payments posted today, net of reversals and corrections.</p>
          </article>
          <article className="staff-stat-card">
            <span className="staff-stat-label">Pending expenses</span>
            <strong>{stats.pendingExpenses}</strong>
            <p>Expense submissions waiting for approval.</p>
          </article>
        </div>
      </section>

      <section aria-labelledby="shortcuts-title">
        <div className="staff-section-heading">
          <div>
            <p className="staff-dashboard-eyebrow">SHORTCUTS</p>
            <h2 id="shortcuts-title">Core workflows</h2>
          </div>
          <span>Frequently used staff tools</span>
        </div>
        <div className="staff-workflow-grid">
          <a className="staff-workflow-card" href="/staff/leads"><span>01</span><h3>Lead tracker</h3><p>Create, assign, follow up, and convert admission leads.</p><b>Open workflow →</b></a>
          <a className="staff-workflow-card" href="/staff/enrollments"><span>02</span><h3>Enrollments</h3><p>Create enrollments and unified installment plans.</p><b>Open workflow →</b></a>
          <a className="staff-workflow-card" href="/staff/payments"><span>03</span><h3>Payments</h3><p>Post collections, reversals, corrections, and cash summaries.</p><b>Open workflow →</b></a>
          <a className="staff-workflow-card" href="/staff/attendance"><span>04</span><h3>QR attendance</h3><p>Scan student IDs and record class attendance.</p><b>Open workflow →</b></a>
          <a className="staff-workflow-card" href="/staff/handouts"><span>05</span><h3>Handouts</h3><p>Issue lecture sheets and books with duplicate protection.</p><b>Open workflow →</b></a>
          <a className="staff-workflow-card" href="/staff/pdfs"><span>06</span><h3>Receipts and cards</h3><p>Generate authoritative receipts, ID cards, and admit cards.</p><b>Open workflow →</b></a>
        </div>
      </section>
    </div>
  );
}
