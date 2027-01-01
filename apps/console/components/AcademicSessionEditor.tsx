"use client";

import {
  activateAcademicSession,
  archiveAcademicSession,
  createAcademicSession,
  updateAcademicSession,
  type AcademicSessionRecord,
} from "../lib/console/academicSessionActions";

export function AcademicSessionEditor({
  session,
}: {
  session?: AcademicSessionRecord;
}) {
  const action = session ? updateAcademicSession : createAcademicSession;
  return (
    <form action={action} style={{ display: "grid", gap: "8px", maxWidth: "520px" }}>
      {session ? <input type="hidden" name="id" value={session.id} /> : null}
      <label>Name<input name="name" defaultValue={session?.name ?? ""} required /></label>
      <label>Start date<input name="starts_on" type="date" defaultValue={session?.starts_on ?? ""} required /></label>
      <label>End date<input name="ends_on" type="date" defaultValue={session?.ends_on ?? ""} required /></label>
      <button type="submit">{session ? "Save changes" : "Create session"}</button>
      {session ? (
        <>
          <button formAction={activateAcademicSession} disabled={session.is_active}>Activate</button>
          <button formAction={archiveAcademicSession} disabled={session.archived_at !== null}>Archive</button>
        </>
      ) : null}
    </form>
  );
}
