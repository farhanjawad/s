import { cookies } from "next/headers";
import { Pool } from "pg";
import {
  decodePortalPrincipal,
  encodePortalPrincipal,
  type PortalPrincipal,
} from "@/lib/portal-cookie";

export { decodePortalPrincipal, encodePortalPrincipal };
export type { PortalPrincipal };

export async function getPortalPrincipal(): Promise<PortalPrincipal | null> {
  const cookieStore = await cookies();
  const encoded = cookieStore.get("scientica_portal_session")?.value;
  if (!encoded) return null;
  return decodePortalPrincipal(encoded);
}


export async function requirePortalStudent(studentId: string): Promise<boolean> {
  if (!process.env.DATABASE_POOLER_URL) return false;
  const pool = new Pool({ connectionString: process.env.DATABASE_POOLER_URL });
  try {
    const result = await pool.query(
      "SELECT 1 FROM students WHERE id = $1 AND status = 'active' LIMIT 1",
      [studentId],
    );
    return result.rowCount === 1;
  } finally {
    await pool.end();
  }
}

export async function requirePortalGuardianChild(guardianId: string, childId: string): Promise<boolean> {
  if (!process.env.DATABASE_POOLER_URL) return false;
  const pool = new Pool({ connectionString: process.env.DATABASE_POOLER_URL });
  try {
    const result = await pool.query(`
      SELECT 1
      FROM guardian_student gs
      JOIN students s ON s.id = gs.student_id
      WHERE gs.guardian_id = $1
        AND gs.student_id = $2
        AND gs.verified_at IS NOT NULL
        AND s.status = 'active'
      LIMIT 1
    `, [guardianId, childId]);
    return result.rowCount === 1;
  } finally {
    await pool.end();
  }
}

export async function requirePortalAttemptScope(studentId: string, attemptId: string, sessionToken: string): Promise<boolean> {
  if (!process.env.DATABASE_POOLER_URL) return false;
  const pool = new Pool({ connectionString: process.env.DATABASE_POOLER_URL });
  try {
    const result = await pool.query(`
      SELECT 1
      FROM exam_attempts
      WHERE id = $1
        AND student_id = $2
        AND active_session_id = $3
        AND status = 'in_progress'
      LIMIT 1
    `, [attemptId, studentId, sessionToken]);
    return result.rowCount === 1;
  } finally {
    await pool.end();
  }
}
