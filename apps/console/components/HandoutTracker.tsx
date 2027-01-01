"use client";

import { useState, type FormEvent } from "react";
import { issueHandout } from "../lib/console/handoutActions";

export function HandoutTracker() {
  const [message, setMessage] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const outcome = await issueHandout(
      String(form.get("material_id") ?? ""),
      String(form.get("student_id") ?? ""),
      String(form.get("branch_id") ?? ""),
    );
    setMessage(outcome.error ?? "Handout issued");
  }
  return (
    <form onSubmit={submit} style={{ display: "grid", gap: "8px", maxWidth: "520px" }}>
      <input name="material_id" required placeholder="Material ID" />
      <input name="student_id" required placeholder="Student roll or registration number" />
      <input name="branch_id" required placeholder="Branch ID" />
      <button type="submit">Issue handout</button>
      <p role="status">{message}</p>
    </form>
  );
}
