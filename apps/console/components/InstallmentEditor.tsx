"use client";

import { createInstallmentPlan } from "../lib/console/installmentActions";
import type { EnrollmentRecord } from "../lib/console/enrollmentActions";

export function InstallmentEditor({ enrollments }: { enrollments: readonly EnrollmentRecord[] }) {
  return (
    <section>
      <h2>Create unified installment plan</h2>
      <form action={createInstallmentPlan} style={{ display: "grid", gap: "8px", maxWidth: "520px" }}>
        <select name="enrollment_id" required>
          {enrollments.map(enrollment => <option key={enrollment.id} value={enrollment.id}>Enrollment {enrollment.id} — student {enrollment.student_id}</option>)}
        </select>
        <fieldset>
          <legend>Sequential installments</legend>
          {[1,2,3,4].map(seq => (
            <div key={seq}>
              <input name="due_on" type="date" required />
              <input name="amount" type="number" min="0" step="0.01" required placeholder={`Installment ${seq} amount`} />
            </div>
          ))}
        </fieldset>
        <button type="submit">Create plan</button>
      </form>
    </section>
  );
}
