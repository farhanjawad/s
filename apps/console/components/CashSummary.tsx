"use client";

import { useState, type FormEvent } from "react";
import { getDailyCashSummary, type CashSummaryRecord } from "../lib/console/paymentActions";

export function CashSummary() {
  const [rows, setRows] = useState<CashSummaryRecord[]>([]);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const date = String(new FormData(event.currentTarget).get("date") ?? "");
    setRows(await getDailyCashSummary(date));
  }
  return (
    <section>
      <h2>Daily Cash Drawer Summary</h2>
      <form onSubmit={submit}>
        <input name="date" type="date" required />
        <button type="submit">Load summary</button>
      </form>
      {rows.map(row => (
        <p key={`${row.branch_id}-${row.received_by}-${row.method}`}>
          Branch {row.branch_id} — receiver {row.received_by ?? "none"} — {row.method} — {row.amount}
        </p>
      ))}
    </section>
  );
}
