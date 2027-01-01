"use server";

import { Pool } from "pg";
import { auth } from "../auth/server";
import { hasSurfaceRole } from "./access";
import { getConsolePrincipal } from "./principal";
import { isStudentIdentifier } from "./studentIdentifiers";

const connectionString = process.env.DATABASE_POOLER_URL;
if (!connectionString) throw new Error("DATABASE_POOLER_URL is required");
const pool = new Pool({ connectionString });

async function requireStaff(): Promise<void> {
  const { data: session } = await auth.getSession();
  if (!session?.user) throw new Error("Unauthorized");
  const principal = await getConsolePrincipal(session.user.id);
  const roles = new Set(principal.roles.map(role => role.trim().toLowerCase()));
  if (!hasSurfaceRole(principal, "admin") && !roles.has("office staff") && !roles.has("staff")) throw new Error("Forbidden");
}

export async function recordAttendance(
  classScheduleId: string,
  studentIdentifier: string,
  method: "scan" | "manual",
): Promise<{ ok: boolean; duplicate?: boolean; error?: string }> {
  await requireStaff();
  if (
    typeof classScheduleId !== "string"
    || !/^[1-9]\d*$/.test(classScheduleId)
    || typeof studentIdentifier !== "string"
  ) {
    return { ok: false, error: "A valid class and student identifier are required" };
  }
  const identifier = studentIdentifier.trim();
  if (!isStudentIdentifier(identifier)) {
    return { ok: false, error: "Enter a 6-digit roll number or 10-digit registration number" };
  }
  if (method !== "scan" && method !== "manual") {
    return { ok: false, error: "Invalid attendance method" };
  }
  const student = await pool.query(
    "SELECT id FROM students WHERE roll_no=$1 OR registration_no=$1 LIMIT 1",
    [identifier],
  );
  if (!student.rows[0]) return { ok: false, error: "Student ID not found" };
  const classRow = await pool.query(
    "SELECT id FROM class_schedules WHERE id=$1 AND status<>'cancelled' AND deleted_at IS NULL",
    [classScheduleId],
  );
  if (!classRow.rows[0]) return { ok: false, error: "Scheduled class not found" };
  try {
    await pool.query(
      "INSERT INTO attendances(class_schedule_id,student_id,method) VALUES($1,$2,$3)",
      [classScheduleId, student.rows[0].id, method],
    );
    return { ok: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (/duplicate|unique/i.test(message)) return { ok: false, duplicate: true, error: "Attendance already recorded" };
    return { ok: false, error: message };
  }
}
