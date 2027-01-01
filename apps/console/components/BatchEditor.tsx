"use client";

import {
  assignEnrollmentToBatch,
  createBatch,
  deactivateBatch,
  updateBatch,
  type BatchOption,
  type BatchRecord,
  type EnrollmentOption,
  type SubjectOption,
} from "../lib/console/batchActions";

export function BatchEditor({
  batches,
  batchOptions,
  enrollments,
  subjects,
}: {
  batches: BatchRecord[];
  batchOptions: BatchOption[];
  enrollments: EnrollmentOption[];
  subjects: SubjectOption[];
}) {
  return (
    <section>
      <h2>Create batch</h2>
      <form action={createBatch} style={{ display: "grid", gap: "8px", maxWidth: "520px" }}>
        <input name="name" required placeholder="Batch name" />
        <input name="branch_id" required placeholder="Branch ID" />
        <select name="subject_id" required>{subjects.map(subject => <option key={subject.id} value={subject.id}>{subject.name}</option>)}</select>
        <input name="academic_session_id" required placeholder="Academic session ID" />
        <fieldset><legend>Weekdays</legend>{[1,2,3,4,5,6,7].map(day => <label key={day}><input type="checkbox" name="days_of_week" value={day} /> {day}</label>)}</fieldset>
        <input name="default_start_time" type="time" />
        <input name="default_end_time" type="time" />
        <input name="starts_on" type="date" />
        <input name="ends_on" type="date" />
        <button type="submit">Create batch</button>
      </form>
      <h2>Assign enrollment to batch</h2>
      <form action={assignEnrollmentToBatch}>
        <select name="enrollment_id" required>{enrollments.map(enrollment => <option key={enrollment.id} value={enrollment.id}>{enrollment.label}</option>)}</select>
        <select name="batch_id" required>{batchOptions.map(batch => <option key={batch.id} value={batch.id}>{batch.name}</option>)}</select>
        <select name="subject_id" required>{subjects.map(subject => <option key={subject.id} value={subject.id}>{subject.name}</option>)}</select>
        <button type="submit">Assign</button>
      </form>
      <h2>Batches</h2>
      {batches.map(batch => (
        <article key={batch.id} style={{ borderTop: "1px solid #ddd", paddingTop: "16px" }}>
          <h3>{batch.name}</h3>
          <p>{batch.is_active ? "Active" : "Deactivated"}</p>
          <form action={updateBatch} style={{ display: "grid", gap: "8px", maxWidth: "520px" }}>
            <input type="hidden" name="id" value={batch.id} />
            <input name="name" defaultValue={batch.name} required />
            <input name="branch_id" defaultValue={batch.branch_id} required />
            <select name="subject_id" defaultValue={batch.subject_id}>{subjects.map(subject => <option key={subject.id} value={subject.id}>{subject.name}</option>)}</select>
            <input name="academic_session_id" defaultValue={batch.academic_session_id} required />
            <input name="default_start_time" type="time" defaultValue={batch.default_start_time ?? ""} />
            <input name="default_end_time" type="time" defaultValue={batch.default_end_time ?? ""} />
            <input name="starts_on" type="date" defaultValue={batch.starts_on ?? ""} />
            <input name="ends_on" type="date" defaultValue={batch.ends_on ?? ""} />
            <button type="submit">Save batch</button>
          </form>
          <form action={deactivateBatch}>
            <input type="hidden" name="id" value={batch.id} />
            <button type="submit" disabled={!batch.is_active}>Deactivate</button>
          </form>
        </article>
      ))}
    </section>
  );
}
