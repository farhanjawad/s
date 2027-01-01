"use client";

import { useState, type FormEvent } from "react";
import { correctionReversal, postPayment, reversePayment, type PaymentRecord } from "../lib/console/paymentActions";
import type { EnrollmentRecord } from "../lib/console/enrollmentActions";

export function PaymentEditor({
  payments,
  enrollments,
}: {
  payments: readonly PaymentRecord[];
  enrollments: readonly EnrollmentRecord[];
}) {
  const [error, setError] = useState("");
  async function submit(action: (formData: FormData) => Promise<void>, event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    try {
      await action(new FormData(event.currentTarget));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Financial mutation failed");
    }
  }
  return (
    <section>
      <h2>Post append-only payment</h2>
      <form onSubmit={event => submit(postPayment, event)} style={{ display: "grid", gap: "8px", maxWidth: "520px" }}>
        <input name="receipt_no" required placeholder="Receipt number" />
        <select name="enrollment_id" required>{enrollments.map(enrollment => <option key={enrollment.id} value={enrollment.id}>Enrollment {enrollment.id}</option>)}</select>
        <input name="branch_id" required placeholder="Receiving branch ID" />
        <input name="amount" type="number" min="0.01" step="0.01" required />
        <select name="method" required><option value="cash">Cash</option><option value="bkash">bKash</option><option value="nagad">Nagad</option><option value="bank">Bank</option><option value="other">Other</option></select>
        <input name="note" placeholder="Note" />
        <button type="submit">Post payment</button>
      </form>
      <h2>Payments</h2>
      {payments.map(payment => (
        <article key={payment.id}>
          <p>{payment.receipt_no} — {payment.kind} — {payment.amount} — {payment.method} — branch {payment.branch_id} — {payment.paid_at}</p>
          <p>Received by {payment.received_by ?? "none"}; note {payment.note ?? "none"}</p>
        </article>
      ))}
      <h2>Same-day reversal</h2>
      <form onSubmit={event => submit(reversePayment, event)} style={{ display: "grid", gap: "8px", maxWidth: "520px" }}>
        <input name="original_id" required placeholder="Original payment ID" />
        <input name="receipt_no" required placeholder="Reversal receipt number" />
        <input name="note" placeholder="Reason" />
        <button type="submit">Reverse same-day payment</button>
      </form>
      <h2>Director-approved correction reversal</h2>
      <form onSubmit={event => submit(correctionReversal, event)} style={{ display: "grid", gap: "8px", maxWidth: "520px" }}>
        <input name="original_id" required placeholder="Original payment ID" />
        <input name="receipt_no" required placeholder="Correction receipt number" />
        <input name="reason" required placeholder="Correction reason" />
        <button type="submit">Approve correction reversal</button>
      </form>
      {error ? <p role="alert">{error}</p> : null}
    </section>
  );
}
