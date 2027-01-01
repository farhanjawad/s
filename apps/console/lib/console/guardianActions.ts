"use server";

import { Pool } from "pg";
import { auth } from "../auth/server";
import { hasSurfaceRole } from "./access";
import { getConsolePrincipal } from "./principal";

const connectionString = process.env.DATABASE_POOLER_URL;
if (!connectionString) throw new Error("DATABASE_POOLER_URL is required");
const pool = new Pool({ connectionString });

export type GuardianLinkRecord = {
  guardian_id: string;
  student_id: string;
  guardian_phone: string;
  relation: string | null;
  is_primary: boolean;
  can_view_fees: boolean;
  verified_by: string | null;
  verified_at: string | null;
};

async function requireStaff(): Promise<string> {
  const { data: session } = await auth.getSession();
  if (!session?.user) throw new Error("Unauthorized");
  const principal = await getConsolePrincipal(session.user.id);
  const roles = new Set(principal.roles.map(role => role.trim().toLowerCase()));
  if (!hasSurfaceRole(principal, "admin") && !roles.has("office staff") && !roles.has("staff")) throw new Error("Forbidden");
  return session.user.id;
}

export async function getGuardianLinks(): Promise<GuardianLinkRecord[]> {
  await requireStaff();
  const result = await pool.query(`
    SELECT gs.guardian_id::text,gs.student_id::text,g.phone AS guardian_phone,
      gs.relation,gs.is_primary,gs.can_view_fees,gs.verified_by,gs.verified_at::text
    FROM guardian_student gs JOIN guardians g ON g.id=gs.guardian_id
    ORDER BY gs.verified_at DESC NULLS LAST
  `);
  return result.rows as GuardianLinkRecord[];
}

export async function linkGuardian(formData: FormData): Promise<void> {
  const actorId = await requireStaff();
  const studentId = String(formData.get("student_id") ?? "");
  const phone = String(formData.get("phone") ?? "").trim();
  const relation = String(formData.get("relation") ?? "").trim();
  const isPrimary = formData.get("is_primary") === "on";
  const canViewFees = formData.get("can_view_fees") === "on";
  if (!studentId || !phone || !relation) throw new Error("Student, phone, and relation are required");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    let guardian = await client.query("SELECT id FROM guardians WHERE phone=$1", [phone]);
    if (!guardian.rows[0]) {
      guardian = await client.query("INSERT INTO guardians(phone) VALUES($1) RETURNING id", [phone]);
    }
    await client.query(`
      INSERT INTO guardian_student(guardian_id,student_id,relation,is_primary,can_view_fees)
      VALUES($1,$2,$3,$4,$5)
    `, [guardian.rows[0].id, studentId, relation, isPrimary, canViewFees]);
    await client.query(
      "INSERT INTO activity_log(actor_id,action,entity_type,entity_id,metadata) VALUES($1,'guardian.linked','guardian_student',$2,$3)",
      [actorId, studentId, JSON.stringify({ guardian_id: guardian.rows[0].id, relation, is_primary: isPrimary, can_view_fees: canViewFees })],
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function verifyGuardianLink(formData: FormData): Promise<void> {
  const actorId = await requireStaff();
  const guardianId = String(formData.get("guardian_id") ?? "");
  const studentId = String(formData.get("student_id") ?? "");
  await pool.query(`
    UPDATE guardian_student SET verified_by=$1,verified_at=now()
    WHERE guardian_id=$2 AND student_id=$3
  `, [actorId, guardianId, studentId]);
  await pool.query(
    "INSERT INTO activity_log(actor_id,action,entity_type,entity_id,metadata) VALUES($1,'guardian.verified','guardian_student',$2,$3)",
    [actorId, studentId, JSON.stringify({ guardian_id: guardianId })],
  );
}
