"use client";

import { confirmClass, updateClassStatus, type ClassRecord } from "../lib/console/classActions";

export function ClassEditor({ classes }: { classes: readonly ClassRecord[] }) {
  return (
    <section>
      {classes.map(cls => (
        <article key={cls.id} style={{ borderTop: "1px solid #ddd", paddingTop: "16px" }}>
          <h3>Class {cls.id} — {cls.status}</h3>
          <p>{cls.starts_at} to {cls.ends_at}</p>
          <p>Confirmed by {cls.confirmed_by ?? "none"} at {cls.confirmed_at ?? "none"}; rate {cls.rate_snapshot ?? "none"}</p>
          <form action={confirmClass}>
            <input type="hidden" name="id" value={cls.id} />
            <button type="submit" disabled={cls.status === "confirmed"}>Confirm class</button>
          </form>
          <form action={updateClassStatus}>
            <input type="hidden" name="id" value={cls.id} />
            <select name="status" defaultValue="taught">
              <option value="taught">Taught</option>
              <option value="cancelled">Cancelled</option>
            </select>
            <button type="submit">Update status</button>
          </form>
        </article>
      ))}
    </section>
  );
}
