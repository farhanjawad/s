"use server";

import { Pool } from "pg";
import { auth } from "../auth/server";
import {
  hasCoordinatorBranchAccess,
  hasGlobalAdminAccess,
} from "./access";
import { getConsolePrincipal } from "./principal";
import type { ConsolePrincipal } from "./access";
import { validateActiveSubjectAssignment, validateBatchInput } from "./batchCatalog";

const connectionString = process.env.DATABASE_POOLER_URL;
if (!connectionString) throw new Error("DATABASE_POOLER_URL is required");
const pool = new Pool({ connectionString });

export type BatchRecord = {
  id: string;
  branch_id: string;
  subject_id: string;
  academic_session_id: string;
  name: string;
  days_of_week: number[];
  default_start_time: string | null;
  default_end_time: string | null;
  starts_on: string | null;
  ends_on: string | null;
  is_active: boolean;
};

export type BatchOption = { id: string; name: string; branch_id: string; subject_id: string; academic_session_id: string };
export type EnrollmentOption = { id: string; label: string };
export type SubjectOption = { id: string; name: string };

async function requireCoordinator(): Promise<ConsolePrincipal> {
  const { data: session } = await auth.getSession();
  if (!session?.user) throw new Error("Unauthorized");
  const principal = await getConsolePrincipal(session.user.id);
  const roles = new Set(principal.roles.map(role => role.trim().toLowerCase()));
  if (!hasGlobalAdminAccess(principal) && !roles.has("course coordinator") && !roles.has("coordinator")) throw new Error("Forbidden");
  return principal;
}

function requireBranchAccess(principal: ConsolePrincipal, branchId: string): void {
  if (!hasCoordinatorBranchAccess(principal, branchId)) {
    throw new Error("Forbidden: branch is outside your assigned scope");
  }
}

function readInput(formData: FormData) {
  return {
    name: String(formData.get("name") ?? ""),
    branchId: String(formData.get("branch_id") ?? ""),
    subjectId: String(formData.get("subject_id") ?? ""),
    academicSessionId: String(formData.get("academic_session_id") ?? ""),
    daysOfWeek: formData.getAll("days_of_week").map(String),
    defaultStartTime: String(formData.get("default_start_time") ?? ""),
    defaultEndTime: String(formData.get("default_end_time") ?? ""),
    startsOn: String(formData.get("starts_on") ?? ""),
    endsOn: String(formData.get("ends_on") ?? ""),
  };
}

export async function getBatchCatalog(): Promise<{
  batches: BatchRecord[];
  batchOptions: BatchOption[];
  enrollments: EnrollmentOption[];
  subjects: SubjectOption[];
}> {
  const principal = await requireCoordinator();
  const isGlobalAdmin = hasGlobalAdminAccess(principal);
  const branches = principal.branches ?? [];
  const [batches, enrollments, subjects] = await Promise.all([
    pool.query(`
      SELECT id::text,branch_id::text,subject_id::text,academic_session_id::text,name,
        days_of_week,default_start_time::text,default_end_time::text,
        starts_on::text,ends_on::text,is_active
      FROM batches
      WHERE $1::boolean OR branch_id=ANY($2::bigint[])
      ORDER BY name
    `, [isGlobalAdmin, branches]),
    pool.query(`
      SELECT e.id::text, s.roll_no || ' — ' || c.name AS label
      FROM enrollments e JOIN students s ON s.id=e.student_id JOIN courses c ON c.id=e.course_id
      WHERE e.status='active'
        AND ($1::boolean OR e.branch_id=ANY($2::bigint[]) OR EXISTS (
          SELECT 1 FROM enrollment_batches eb
          JOIN batches b ON b.id=eb.batch_id
          WHERE eb.enrollment_id=e.id AND eb.status='active'
            AND b.branch_id=ANY($2::bigint[])
        ))
      ORDER BY s.roll_no,c.name
    `, [isGlobalAdmin, branches]),
    pool.query("SELECT id::text,name FROM subjects WHERE is_active=true ORDER BY name"),
  ]);
  return {
    batches: batches.rows as BatchRecord[],
    batchOptions: batches.rows.map(row => ({
      id: String(row.id),
      name: String(row.name),
      branch_id: String(row.branch_id),
      subject_id: String(row.subject_id),
      academic_session_id: String(row.academic_session_id),
    })),
    enrollments: enrollments.rows as EnrollmentOption[],
    subjects: subjects.rows as SubjectOption[],
  };
}

export async function createBatch(formData: FormData): Promise<void> {
  const principal = await requireCoordinator();
  const input = readInput(formData);
  const error = validateBatchInput(input);
  if (error) throw new Error(error);
  requireBranchAccess(principal, input.branchId);
  await pool.query(`
    INSERT INTO batches(branch_id,subject_id,academic_session_id,name,days_of_week,
      default_start_time,default_end_time,starts_on,ends_on)
    VALUES($1,$2,$3,$4,$5,NULLIF($6,'')::time,NULLIF($7,'')::time,NULLIF($8,'')::date,NULLIF($9,'')::date)
  `, [
    input.branchId, input.subjectId, input.academicSessionId, input.name.trim(),
    input.daysOfWeek.map(Number), input.defaultStartTime, input.defaultEndTime,
    input.startsOn, input.endsOn,
  ]);
}

export async function updateBatch(formData: FormData): Promise<void> {
  const principal = await requireCoordinator();
  const id = String(formData.get("id") ?? "");
  const input = readInput(formData);
  const error = validateBatchInput(input);
  if (error) throw new Error(error);
  const existing = await pool.query(
    "SELECT branch_id::text FROM batches WHERE id=$1",
    [id],
  );
  if (!existing.rows[0]) throw new Error("Batch not found");
  requireBranchAccess(principal, String(existing.rows[0].branch_id));
  requireBranchAccess(principal, input.branchId);
  const updated = await pool.query(`
    UPDATE batches SET branch_id=$1,subject_id=$2,academic_session_id=$3,name=$4,
      days_of_week=$5,default_start_time=NULLIF($6,'')::time,default_end_time=NULLIF($7,'')::time,
      starts_on=NULLIF($8,'')::date,ends_on=NULLIF($9,'')::date WHERE id=$10
    RETURNING id
  `, [
    input.branchId, input.subjectId, input.academicSessionId, input.name.trim(),
    input.daysOfWeek.map(Number), input.defaultStartTime, input.defaultEndTime,
    input.startsOn, input.endsOn, id,
  ]);
  if (!updated.rowCount) throw new Error("Batch not found");
}

export async function deactivateBatch(formData: FormData): Promise<void> {
  const principal = await requireCoordinator();
  const id = String(formData.get("id") ?? "");
  const updated = await pool.query(`
    UPDATE batches SET is_active=false
    WHERE id=$1 AND ($2::boolean OR branch_id=ANY($3::bigint[]))
    RETURNING id
  `, [id, hasGlobalAdminAccess(principal), principal.branches ?? []]);
  if (!updated.rowCount) throw new Error("Batch not found or outside your assigned branch scope");
}

export async function assignEnrollmentToBatch(formData: FormData): Promise<void> {
  const principal = await requireCoordinator();
  const enrollmentId = String(formData.get("enrollment_id") ?? "");
  const batchId = String(formData.get("batch_id") ?? "");
  const subjectId = String(formData.get("subject_id") ?? "");
  const assignment = await pool.query(`
    SELECT b.branch_id::text AS batch_branch_id,e.branch_id::text AS enrollment_branch_id
    FROM batches b
    JOIN enrollments e ON e.id=$2 AND e.status='active'
    WHERE b.id=$1 AND b.is_active=true
  `, [batchId, enrollmentId]);
  if (!assignment.rows[0]) throw new Error("Active batch or enrollment not found");
  requireBranchAccess(principal, String(assignment.rows[0].batch_branch_id));
  requireBranchAccess(principal, String(assignment.rows[0].enrollment_branch_id));
  const existing = await pool.query(
    "SELECT subject_id::text FROM enrollment_batches WHERE enrollment_id=$1 AND status='active'",
    [enrollmentId],
  );
  const error = validateActiveSubjectAssignment(existing.rows.map(row => String(row.subject_id)), subjectId);
  if (error) throw new Error(error);
  await pool.query(
    "INSERT INTO enrollment_batches(enrollment_id,batch_id,subject_id,status) VALUES($1,$2,$3,'active')",
    [enrollmentId, batchId, subjectId],
  );
}
