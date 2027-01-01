"use server";

import { revalidatePath } from "next/cache";
import { auth } from "../auth/server";
import { getConsolePrincipal } from "./principal";
import { Pool } from "pg";

const pool = new Pool({
  connectionString: process.env.DATABASE_POOLER_URL,
});

async function reviewer() {
  const { data: session } = await auth.getSession();
  if (!session?.user) throw new Error("Authentication required");
  const principal = await getConsolePrincipal(session.user.id);
  if (!principal.roles.some(role => ["staff", "office staff", "course coordinator", "coordinator"].includes(role.toLowerCase()))) {
    throw new Error("Forbidden OMR review scope");
  }
  return { userId: session.user.id, branches: principal.branches ?? [] };
}

export async function getOmrReviewQueueRows() {
  const { branches } = await reviewer();
  if (branches.length === 0) return [];
  const result = await pool.query(
    `SELECT s.id::text AS scan_id,
            s.exam_id::text AS exam_id,
            s.printed_paper_id::text AS printed_paper_id,
            s.detected_roll_no,
            s.r2_webp_path,
            s.local_archive_ref,
            s.scanned_at::text AS scanned_at,
            s.status
     FROM omr_scans s
     JOIN printed_papers p ON p.id = s.printed_paper_id
     JOIN students st ON st.roll_no = s.detected_roll_no
     WHERE s.status IN ('queued', 'needs_review')
       AND st.home_branch_id = ANY($1::bigint[])
     ORDER BY s.scanned_at DESC`,
    [branches],
  );
  return result.rows;
}

export async function acceptOmrReview(scanId: string, studentId: string) {
  const { userId, branches } = await reviewer();
  if (branches.length === 0) throw new Error("No branch scope");
  await pool.query("BEGIN");
  try {
    const scan = await pool.query(
      `SELECT s.id::text AS scan_id, s.exam_id::text AS exam_id,
              s.printed_paper_id::text AS printed_paper_id,
              p.exam_set_id::text AS exam_set_id
       FROM omr_scans s
       JOIN printed_papers p ON p.id = s.printed_paper_id
       WHERE s.id = $1
       FOR UPDATE OF s`,
      [scanId],
    );
    const row = scan.rows[0];
    if (!row) throw new Error("OMR scan not found");
    const student = await pool.query(
      "SELECT id::text AS student_id FROM students WHERE id = $1 AND home_branch_id = ANY($2::bigint[])",
      [studentId, branches],
    );
    if (student.rows.length !== 1) throw new Error("Student identity is ambiguous or outside branch scope");
    const responses = await pool.query(
      `SELECT exam_set_question_id::text AS exam_set_question_id, marked_labels
       FROM omr_responses
       WHERE omr_scan_id = $1 AND read_status IN ('clear', 'blank')`,
      [scanId],
    );
    const uncertain = await pool.query(
      "SELECT 1 FROM omr_responses WHERE omr_scan_id = $1 AND read_status IN ('multiple', 'unclear')",
      [scanId],
    );
    if (uncertain.rows.length > 0) throw new Error("Ambiguous response classifications cannot be accepted");

    await pool.query(
      `INSERT INTO exam_attempts
         (exam_id, student_id, branch_id, exam_set_id, printed_paper_id, source, status)
       VALUES ($1, $2, $3, $4, $5, 'omr', 'submitted')
       ON CONFLICT (exam_id, student_id) DO UPDATE
       SET branch_id = EXCLUDED.branch_id,
           exam_set_id = EXCLUDED.exam_set_id,
           printed_paper_id = EXCLUDED.printed_paper_id,
           source = CASE WHEN exam_attempts.source = 'hybrid' THEN 'hybrid' ELSE 'omr' END,
           status = 'submitted'`,
      [String(row.exam_id), studentId, branches[0], String(row.exam_set_id), String(row.printed_paper_id)],
    );
    const attempt = await pool.query(
      "SELECT id::text AS attempt_id FROM exam_attempts WHERE exam_id = $1 AND student_id = $2",
      [String(row.exam_id), studentId],
    );
    for (const response of responses.rows as Array<{ exam_set_question_id: string; marked_labels: string[] }>) {
      await pool.query(
        `INSERT INTO exam_attempt_answers (exam_attempt_id, exam_set_question_id, selected_labels)
         VALUES ($1, $2, $3)
         ON CONFLICT (exam_attempt_id, exam_set_question_id) DO UPDATE
         SET selected_labels = EXCLUDED.selected_labels`,
        [String(attempt.rows[0]?.attempt_id), response.exam_set_question_id, response.marked_labels ?? []],
      );
    }
    await pool.query(
      "UPDATE omr_scans SET status = 'accepted', student_id = $1, reviewed_by = $2, reviewed_at = now() WHERE id = $3",
      [studentId, userId, scanId],
    );
    await pool.query("COMMIT");
  } catch (error) {
    await pool.query("ROLLBACK").catch(() => undefined);
    throw error;
  }
  revalidatePath("/staff/omr-review");
}

export async function rejectOmrReview(scanId: string, reason: string) {
  const { userId } = await reviewer();
  const trimmedReason = reason.trim();
  if (!trimmedReason) throw new Error("Rejection reason is required");
  await pool.query(
    `UPDATE omr_scans
     SET status = 'rejected',
         rejection_reason = $1,
         reviewed_by = $2,
         reviewed_at = now()
     WHERE id = $3`,
    [trimmedReason, userId, scanId],
  );
  revalidatePath("/staff/omr-review");
}
