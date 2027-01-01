"use client";

import { linkGuardian, verifyGuardianLink, type GuardianLinkRecord } from "../lib/console/guardianActions";

export function GuardianEditor({ links }: { links: readonly GuardianLinkRecord[] }) {
  return (
    <section>
      <h2>Link guardian</h2>
      <form action={linkGuardian} style={{ display: "grid", gap: "8px", maxWidth: "520px" }}>
        <input name="student_id" required placeholder="Student ID" />
        <input name="phone" required placeholder="+8801XXXXXXXXX" />
        <input name="relation" required placeholder="Relation" />
        <label><input type="checkbox" name="is_primary" /> Primary guardian</label>
        <label><input type="checkbox" name="can_view_fees" /> Can view fees</label>
        <button type="submit">Link guardian</button>
      </form>
      <h2>Guardian links</h2>
      {links.map(link => (
        <article key={`${link.guardian_id}-${link.student_id}`}>
          <p>Guardian {link.guardian_phone} — student {link.student_id} — relation {link.relation ?? "none"} — primary {String(link.is_primary)} — fee visibility {String(link.can_view_fees)}</p>
          <p>Verified by {link.verified_by ?? "none"} at {link.verified_at ?? "none"}</p>
          {!link.verified_at ? (
            <form action={verifyGuardianLink}>
              <input type="hidden" name="guardian_id" value={link.guardian_id} />
              <input type="hidden" name="student_id" value={link.student_id} />
              <button type="submit">Verify link</button>
            </form>
          ) : null}
        </article>
      ))}
    </section>
  );
}
