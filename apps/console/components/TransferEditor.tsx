"use client";

import { transferSubject } from "../lib/console/transferActions";
import type { EnrollmentRecord } from "../lib/console/enrollmentActions";
import type { BatchOption, SubjectOption } from "../lib/console/batchActions";

export function TransferEditor({
  enrollments,
  batches,
  subjects,
}: {
  enrollments: readonly EnrollmentRecord[];
  batches: readonly BatchOption[];
  subjects: readonly SubjectOption[];
}) {
  return (
    <form action={transferSubject} style={{ display: "grid", gap: "8px", maxWidth: "520px" }}>
      <h2>Transfer one subject</h2>
      <select name="enrollment_id" required>{enrollments.map(enrollment => <option key={enrollment.id} value={enrollment.id}>Enrollment {enrollment.id}</option>)}</select>
      <select name="subject_id" required>{subjects.map(subject => <option key={subject.id} value={subject.id}>{subject.name}</option>)}</select>
      <select name="from_batch_id" required>{batches.map(batch => <option key={batch.id} value={batch.id}>{batch.name}</option>)}</select>
      <select name="to_batch_id" required>{batches.map(batch => <option key={batch.id} value={batch.id}>{batch.name}</option>)}</select>
      <label><input type="checkbox" name="dues_moved" /> Move unpaid dues to destination branch</label>
      <input name="reason" placeholder="Transfer reason" />
      <button type="submit">Transfer subject</button>
    </form>
  );
}
