"use client";

import { useState, type FormEvent } from "react";
import { convertLead, createLead, updateLead, type LeadRecord } from "../lib/console/leadActions";

export function LeadEditor({ leads }: { leads: readonly LeadRecord[] }) {
  const [conversionError, setConversionError] = useState("");
  async function convert(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setConversionError("");
    try {
      await convertLead(new FormData(event.currentTarget));
    } catch (error) {
      setConversionError(error instanceof Error ? error.message : "Conversion failed");
    }
  }
  return (
    <section>
      <h2>Create lead</h2>
      <form action={createLead} style={{ display: "grid", gap: "8px", maxWidth: "520px" }}>
        <input name="student_name" required placeholder="Student name" />
        <input name="branch_id" required placeholder="Branch ID" />
        <input name="guardian_phone" placeholder="Guardian phone" />
        <input name="institution_name" placeholder="Institution" />
        <input name="class_level" placeholder="Class level" />
        <select name="source" required><option value="walk_in">Walk-in</option><option value="referral">Referral</option><option value="facebook">Facebook</option><option value="phone">Phone</option></select>
        <input name="follow_up_date" type="date" />
        <textarea name="notes" placeholder="Notes" />
        <button type="submit">Create lead</button>
      </form>
      <h2>Assigned leads</h2>
      {leads.map(lead => (
        <article key={lead.id} style={{ borderTop: "1px solid #ddd", paddingTop: "16px" }}>
          <h3>{lead.student_name} — {lead.status}</h3>
          <p>Assigned to {lead.assigned_to ?? "unassigned"}; follow-up {lead.follow_up_date ?? "none"}</p>
          <form action={updateLead}>
            <input type="hidden" name="id" value={lead.id} />
            <select name="status" defaultValue={lead.status}>
              <option value="new">New</option><option value="contacted">Contacted</option><option value="visited">Visited</option><option value="converted">Converted</option><option value="lost">Lost</option>
            </select>
            <input name="follow_up_date" type="date" defaultValue={lead.follow_up_date ?? ""} />
            <input name="assigned_to" defaultValue={lead.assigned_to ?? ""} placeholder="Assigned user ID" />
            <textarea name="notes" defaultValue={lead.notes ?? ""} />
            <button type="submit">Save lead</button>
          </form>
          {lead.status !== "converted" ? (
            <form onSubmit={convert}>
              <input type="hidden" name="id" value={lead.id} />
              <input name="registration_no" type="text" inputMode="numeric" pattern="[0-9]{10}" maxLength={10} required placeholder="Registration number (10 digits)" />
              <input name="roll_no" type="text" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required placeholder="Roll number (6 digits)" />
              <button type="submit">Convert to admission</button>
              {conversionError ? <p role="alert">{conversionError}</p> : null}
            </form>
          ) : null}
        </article>
      ))}
    </section>
  );
}
