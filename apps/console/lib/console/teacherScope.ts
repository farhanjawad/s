import { Pool } from "pg";
import { resolveTeacherScope } from "@scientica/auth/dist/teacherScope";

const connectionString = process.env.DATABASE_POOLER_URL;
if (!connectionString) throw new Error("DATABASE_POOLER_URL is required");
const pool = new Pool({ connectionString });

export async function getTeacherScope(teacherId: string) {
  const result = await pool.query(
    `
      SELECT teacher_id, branch_id, course_id, subject_id,
             valid_from::text AS valid_from, valid_to::text AS valid_to,
             deleted_at::text AS deleted_at
      FROM teacher_assignments
      WHERE teacher_id = $1
    `,
    [teacherId],
  );
  return resolveTeacherScope(
    teacherId,
    result.rows.map(row => ({
      teacherId: row.teacher_id,
      branchId: BigInt(row.branch_id),
      courseId: BigInt(row.course_id),
      subjectId: row.subject_id === null ? null : BigInt(row.subject_id),
      validFrom: String(row.valid_from),
      validTo: row.valid_to === null ? null : String(row.valid_to),
      deletedAt: row.deleted_at === null ? null : String(row.deleted_at),
    })),
  );
}

export function requireScopedId(
  scope: ReadonlySet<bigint>,
  id: string,
  label: string,
): void {
  let parsed: bigint;
  try {
    parsed = BigInt(id);
  } catch {
    throw new Error(`Invalid ${label}`);
  }
  if (!scope.has(parsed)) throw new Error(`Out-of-scope ${label}`);
}
