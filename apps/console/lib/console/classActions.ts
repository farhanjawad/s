"use server";

import { Pool } from "pg";
import { auth } from "../auth/server";
import {
  hasCoordinatorBranchAccess,
  hasGlobalAdminAccess,
  hasSurfaceRole,
} from "./access";
import { getConsolePrincipal } from "./principal";
import type { ConsolePrincipal } from "./access";

const connectionString = process.env.DATABASE_POOLER_URL;
if (!connectionString) throw new Error("DATABASE_POOLER_URL is required");
const pool = new Pool({ connectionString });

export type ClassRecord = {
  id: string;
  batch_id: string;
  branch_id: string;
  subject_id: string;
  teacher_id: string | null;
  starts_at: string;
  ends_at: string;
  status: "scheduled" | "taught" | "confirmed" | "cancelled";
  confirmed_by: string | null;
  confirmed_at: string | null;
  rate_snapshot: string | null;
};

async function requireCoordinator(): Promise<{ actorId: string; principal: ConsolePrincipal }> {
  const { data: session } = await auth.getSession();
  if (!session?.user) throw new Error("Unauthorized");
  const principal = await getConsolePrincipal(session.user.id);
  const roles = new Set(principal.roles.map(role => role.trim().toLowerCase()));
  if (!hasSurfaceRole(principal, "admin") && !roles.has("course coordinator") && !roles.has("coordinator")) throw new Error("Forbidden");
  return { actorId: session.user.id, principal };
}

export async function getClasses(): Promise<ClassRecord[]> {
  const { principal } = await requireCoordinator();
  const result = await pool.query(`
    SELECT id::text,batch_id::text,branch_id::text,subject_id::text,teacher_id,
      starts_at::text,ends_at::text,status,confirmed_by,confirmed_at::text,
      rate_snapshot::text
    FROM class_schedules
    WHERE deleted_at IS NULL
      AND ($1::boolean OR branch_id=ANY($2::bigint[]))
    ORDER BY starts_at DESC LIMIT 200
  `, [hasGlobalAdminAccess(principal), principal.branches ?? []]);
  return result.rows as ClassRecord[];
}

export async function confirmClass(formData: FormData): Promise<void> {
  const { actorId, principal } = await requireCoordinator();
  const classId = String(formData.get("id") ?? "");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const cls = await client.query(`
      SELECT teacher_id,branch_id,course_id,subject_id,starts_at
      FROM class_schedules cs
      JOIN batches b ON b.id=cs.batch_id
      LEFT JOIN courses c ON c.id=(SELECT course_id FROM course_subject WHERE subject_id=cs.subject_id LIMIT 1)
      WHERE cs.id=$1
        AND ($2::boolean OR cs.branch_id=ANY($3::bigint[]))
      FOR UPDATE OF cs
    `, [classId, hasGlobalAdminAccess(principal), principal.branches ?? []]);
    const row = cls.rows[0] as {
      teacher_id: string | null;
      branch_id: string;
      course_id: string | null;
      subject_id: string;
      starts_at: string;
    } | undefined;
    if (!row) throw new Error("Class not found or outside your assigned branch scope");
    if (!row?.teacher_id) throw new Error("A teacher is required before confirmation");
    const rate = await client.query(`
      SELECT rate_per_class FROM teacher_assignments
      WHERE teacher_id=$1 AND branch_id=$2 AND course_id=$3
        AND COALESCE(subject_id,$4)=$4
        AND valid_from<=(($5::timestamptz AT TIME ZONE 'Asia/Dhaka')::date)
        AND (valid_to IS NULL OR valid_to>=(($5::timestamptz AT TIME ZONE 'Asia/Dhaka')::date))
        AND deleted_at IS NULL
      ORDER BY valid_from DESC LIMIT 1
    `, [row.teacher_id, row.branch_id, row.course_id, row.subject_id, row.starts_at]);
    if (!rate.rows[0]) throw new Error("No applicable teacher rate");
    await client.query(`
      UPDATE class_schedules SET status='confirmed',confirmed_by=$1,
        confirmed_at=now(),rate_snapshot=$2 WHERE id=$3
    `, [actorId, rate.rows[0].rate_per_class, classId]);
    await client.query(
      "INSERT INTO activity_log(actor_id,action,entity_type,entity_id,metadata) VALUES($1,'class.confirmed','class_schedule',$2,$3)",
      [actorId, classId, JSON.stringify({ rate: rate.rows[0].rate_per_class })],
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function updateClassStatus(formData: FormData): Promise<void> {
  const { actorId, principal } = await requireCoordinator();
  const classId = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "");
  if (!["taught", "cancelled"].includes(status)) throw new Error("Invalid class status");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const updated = await client.query(`
      UPDATE class_schedules SET status=$1
      WHERE id=$2 AND ($3::boolean OR branch_id=ANY($4::bigint[]))
      RETURNING id
    `, [status, classId, hasGlobalAdminAccess(principal), principal.branches ?? []]);
    if (!updated.rowCount) {
      throw new Error("Class not found or outside your assigned branch scope");
    }
    await client.query(
      "INSERT INTO activity_log(actor_id,action,entity_type,entity_id,metadata) VALUES($1,$2,'class_schedule',$3,$4)",
      [actorId, `class.${status}`, classId, JSON.stringify({ status })],
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
