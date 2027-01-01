"use server";

import { Pool } from "pg";
import { auth } from "../auth/server";
import { hasSurfaceRole } from "./access";
import { getConsolePrincipal } from "./principal";

const connectionString = process.env.DATABASE_POOLER_URL;
if (!connectionString) throw new Error("DATABASE_POOLER_URL is required");
const pool = new Pool({ connectionString });

async function requireStaff(): Promise<string> {
  const { data: session } = await auth.getSession();
  if (!session?.user) throw new Error("Unauthorized");
  const principal = await getConsolePrincipal(session.user.id);
  const roles = new Set(principal.roles.map(role => role.trim().toLowerCase()));
  if (!hasSurfaceRole(principal, "admin") && !roles.has("office staff") && !roles.has("staff")) throw new Error("Forbidden");
  return session.user.id;
}

export async function transferSubject(formData: FormData): Promise<void> {
  const actorId = await requireStaff();
  const enrollmentId = String(formData.get("enrollment_id") ?? "");
  const subjectId = String(formData.get("subject_id") ?? "");
  const fromBatchId = String(formData.get("from_batch_id") ?? "");
  const toBatchId = String(formData.get("to_batch_id") ?? "");
  const duesMoved = formData.get("dues_moved") === "on";
  const reason = String(formData.get("reason") ?? "").trim();
  if (!enrollmentId || !subjectId || !fromBatchId || !toBatchId || fromBatchId === toBatchId) throw new Error("Enrollment, subject, and distinct source/destination batches are required");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const destination = await client.query("SELECT branch_id FROM batches WHERE id=$1 AND is_active=true", [toBatchId]);
    if (!destination.rows[0]) throw new Error("Active destination batch not found");
    await client.query(
      "INSERT INTO batch_transfers(enrollment_id,subject_id,from_batch_id,to_batch_id,reason,done_by,dues_moved) VALUES($1,$2,$3,$4,NULLIF($5,''),$6,$7)",
      [enrollmentId, subjectId, fromBatchId, toBatchId, reason, actorId, duesMoved],
    );
    await client.query(
      "INSERT INTO enrollment_batches(enrollment_id,batch_id,subject_id,status) VALUES($1,$2,$3,'active')",
      [enrollmentId, toBatchId, subjectId],
    );
    if (duesMoved) {
      await client.query("UPDATE enrollments SET branch_id=$1 WHERE id=$2", [destination.rows[0].branch_id, enrollmentId]);
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
