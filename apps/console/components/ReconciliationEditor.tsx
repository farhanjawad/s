"use client";

import { useState, type FormEvent } from "react";
import { getReconciliation, type ReconciliationRecord } from "../lib/console/reconciliationActions";

export function ReconciliationEditor() {
  const [rows, setRows] = useState<ReconciliationRecord[]>([]);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const month = String(new FormData(event.currentTarget).get("month") ?? "");
    setRows(await getReconciliation(month));
  }
  return (
    <section>
      <h2>Paisa-accurate reconciliation</h2>
      <form onSubmit={submit}>
        <input name="month" type="month" required />
        <button type="submit">Reconcile month</button>
      </form>
      {rows.map(row => (
        <p key={row.enrollment_id}>
          Enrollment {row.enrollment_id} — net {row.net_fee} — paid {row.paid_total} — due {row.due_total}
        </p>
      ))}
    </section>
  );
}
