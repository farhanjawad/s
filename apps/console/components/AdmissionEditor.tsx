"use client";

import { useState, type FormEvent } from "react";
import { createAdmission, type AdmissionBranch } from "../lib/console/leadActions";

export function AdmissionEditor({ branches }: { branches: AdmissionBranch[] }) {
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);
    try {
      await createAdmission(new FormData(event.currentTarget));
      event.currentTarget.reset();
      window.location.reload();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Admission failed");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form className="console-form" onSubmit={submit}>
      <h2>Create admission</h2>
      <label>
        <span>Student name</span>
        <input name="student_name" required />
      </label>
      <label>
        <span>Branch</span>
        <select name="branch_id" required>
          <option value="">Select branch</option>
          {branches.map(branch => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
        </select>
      </label>
      <label>
        <span>Registration number</span>
        <input name="registration_no" inputMode="numeric" pattern="[0-9]{10}" maxLength={10} required />
      </label>
      <label>
        <span>Roll number</span>
        <input name="roll_no" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required />
      </label>
      {error ? <p role="alert">{error}</p> : null}
      <button type="submit" disabled={isSubmitting}>
        {isSubmitting ? "Creating..." : "Create admission"}
      </button>
    </form>
  );
}
