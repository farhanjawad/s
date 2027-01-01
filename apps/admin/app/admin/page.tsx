import { Pool } from "pg";

const connectionString = process.env.DATABASE_POOLER_URL;
if (!connectionString) throw new Error("DATABASE_POOLER_URL is required");
const pool = new Pool({ connectionString });

export const dynamic = "force-dynamic";

async function getAdminStats() {
  const [sessions, branches, courses, expenses] = await Promise.all([
    pool.query("SELECT count(*)::int AS count FROM academic_sessions"),
    pool.query("SELECT count(*)::int AS count FROM branches WHERE is_active=true"),
    pool.query("SELECT count(*)::int AS count FROM courses WHERE is_active=true"),
    pool.query("SELECT count(*)::int AS count FROM expenses WHERE status='pending'"),
  ]);
  return {
    sessions: sessions.rows[0]?.count ?? 0,
    branches: branches.rows[0]?.count ?? 0,
    courses: courses.rows[0]?.count ?? 0,
    pendingExpenses: expenses.rows[0]?.count ?? 0,
  };
}

export default async function AdminConsolePage() {
  const stats = await getAdminStats();
  return (
    <div className="staff-dashboard">
      <header className="staff-dashboard-hero admin-dashboard-hero">
        <div>
          <p className="staff-dashboard-eyebrow">ADMIN WORKSPACE</p>
          <h1>Control the platform with a clear operational overview.</h1>
          <p>Manage academic setup, branches, catalog, schedules, approvals, notices, and release controls from one workspace.</p>
        </div>
        <a className="staff-dashboard-primary" href="/admin/academic-sessions">Open academic setup <span>→</span></a>
      </header>
      <section aria-labelledby="admin-overview-title">
        <div className="staff-section-heading">
          <div><p className="staff-dashboard-eyebrow">OVERVIEW</p><h2 id="admin-overview-title">Platform at a glance</h2></div>
          <span>Live test-branch data</span>
        </div>
        <div className="staff-stat-grid">
          <article className="staff-stat-card"><span className="staff-stat-label">Academic sessions</span><strong>{stats.sessions}</strong><p>Configured academic sessions.</p></article>
          <article className="staff-stat-card"><span className="staff-stat-label">Active branches</span><strong>{stats.branches}</strong><p>Operational branches currently active.</p></article>
          <article className="staff-stat-card"><span className="staff-stat-label">Active courses</span><strong>{stats.courses}</strong><p>Subjects, courses, and bundles available.</p></article>
          <article className="staff-stat-card"><span className="staff-stat-label">Pending expenses</span><strong>{stats.pendingExpenses}</strong><p>Expense submissions awaiting approval.</p></article>
        </div>
      </section>
      <section aria-labelledby="admin-workflows-title">
        <div className="staff-section-heading"><div><p className="staff-dashboard-eyebrow">SHORTCUTS</p><h2 id="admin-workflows-title">Core administration</h2></div><span>Frequently used admin tools</span></div>
        <div className="staff-workflow-grid">
          <a className="staff-workflow-card" href="/admin/academic-sessions"><span>01</span><h3>Academic sessions</h3><p>Create, edit, activate, and archive academic periods.</p><b>Open workflow →</b></a>
          <a className="staff-workflow-card" href="/admin/branches"><span>02</span><h3>Branches</h3><p>Maintain branch records, addresses, phones, and status.</p><b>Open workflow →</b></a>
          <a className="staff-workflow-card" href="/admin/courses"><span>03</span><h3>Courses and bundles</h3><p>Manage subjects, courses, bundles, and constituent subjects.</p><b>Open workflow →</b></a>
          <a className="staff-workflow-card" href="/admin/batches"><span>04</span><h3>Batches</h3><p>Create batches and assign active enrollments.</p><b>Open workflow →</b></a>
          <a className="staff-workflow-card" href="/admin/schedules"><span>05</span><h3>Schedules</h3><p>Generate schedules and resolve conflicts.</p><b>Open workflow →</b></a>
          <a className="staff-workflow-card" href="/admin/expenses"><span>06</span><h3>Expense approvals</h3><p>Review pending expenses and retain approval audit.</p><b>Open workflow →</b></a>
        </div>
      </section>
    </div>
  );
}
