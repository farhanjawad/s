import { AcademicSessionEditor } from "@scientica/console/components/AcademicSessionEditor";
import {
  getAcademicSessionAudit,
  getAcademicSessions,
} from "@scientica/console/lib/console/academicSessionActions";

export const dynamic = "force-dynamic";

export default async function AcademicSessionsPage() {
  const sessions = await getAcademicSessions();
  const audit = await getAcademicSessionAudit();
  return (
    <section>
      <h1>Academic sessions</h1>
      <AcademicSessionEditor />
      <h2>Sessions</h2>
      {sessions.map(session => (
        <article key={session.id} style={{ borderTop: "1px solid #ddd", paddingTop: "16px" }}>
          <h3>{session.name}</h3>
          <p>{session.starts_on} to {session.ends_on}</p>
          <p>{session.is_active ? "Active" : session.archived_at ? "Archived" : "Inactive"}</p>
          <AcademicSessionEditor session={session} />
        </article>
      ))}
      <h2>Audit history</h2>
      {audit.map(entry => (
        <article key={entry.id}>
          <p>{entry.created_at} â€” {entry.action} â€” session {entry.session_id ?? "deleted"} â€” actor {entry.actor_id ?? "unknown"}</p>
          <pre>{JSON.stringify(entry.changed_fields)}</pre>
        </article>
      ))}
    </section>
  );
}
