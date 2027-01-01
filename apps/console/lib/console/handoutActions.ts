"use server";

import { Pool } from "pg";
import { auth } from "../auth/server";
import { hasSurfaceRole } from "./access";
import { getConsolePrincipal } from "./principal";
import { isStudentIdentifier } from "./studentIdentifiers";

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

export async function issueHandout(
  materialId: string,
  studentIdentifier: string,
  branchId: string,
): Promise<{ ok: boolean; duplicate?: boolean; error?: string }> {
  const actorId = await requireStaff();
  if (
    typeof materialId !== "string"
    || !/^[1-9]\d*$/.test(materialId)
    || typeof branchId !== "string"
    || !/^[1-9]\d*$/.test(branchId)
    || typeof studentIdentifier !== "string"
  ) {
    return { ok: false, error: "Valid material, student, and branch identifiers are required" };
  }
  const identifier = studentIdentifier.trim();
  if (!isStudentIdentifier(identifier)) {
    return { ok: false, error: "Enter a 6-digit roll number or 10-digit registration number" };
  }
  const student = await pool.query(
    "SELECT id FROM students WHERE roll_no=$1 OR registration_no=$1 LIMIT 1",
    [identifier],
  );
  if (!student.rows[0]) return { ok: false, error: "Student ID not found" };
  try {
    await pool.query(`
      INSERT INTO material_distributions(material_id,student_id,branch_id,issued_by,issued_at)
      VALUES($1,$2,$3,$4,now())
    `, [materialId, student.rows[0].id, branchId, actorId]);
    return { ok: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (/duplicate|unique/i.test(message)) return { ok: false, duplicate: true, error: "Material already issued to this student" };
    return { ok: false, error: message };
  }
}
