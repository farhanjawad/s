export type ReviewClient = {
  query(sql: string, params?: unknown[]): Promise<{ rows: Array<Record<string, unknown>> }>;
};

export function assertStaffOmrReviewPermission(role: string | null | undefined): void {
  if (!role || !['staff', 'admin', 'principal'].includes(role)) {
    throw Object.assign(new Error('Forbidden OMR review scope'), { status: 403 });
  }
}

export async function getOmrReviewQueue(
  client: ReviewClient,
  branchId: string,
): Promise<Array<Record<string, unknown>>> {
  const result = await client.query(
    `SELECT s.id::text AS scan_id, s.exam_id::text AS exam_id,
            s.printed_paper_id::text AS printed_paper_id,
            s.detected_roll_no, s.r2_webp_path, s.local_archive_ref,
            s.scanned_at::text AS scanned_at, s.status
     FROM omr_scans s
     JOIN printed_papers p ON p.id = s.printed_paper_id
     JOIN students st ON st.roll_no = s.detected_roll_no
     WHERE s.status IN ('queued', 'needs_review')
       AND st.home_branch_id = $1
     ORDER BY s.scanned_at DESC`,
    [branchId],
  );
  return result.rows;
}

export async function matchUniqueStudent(
  client: ReviewClient,
  rollNo: string,
  branchId: string,
): Promise<{ studentId: string } | { ambiguous: true }> {
  const result = await client.query(
    `SELECT id::text AS student_id
     FROM students
     WHERE roll_no = $1 AND home_branch_id = $2
     LIMIT 2`,
    [rollNo, branchId],
  );
  if (result.rows.length !== 1) return { ambiguous: true };
  const row = result.rows[0];
  if (!row) return { ambiguous: true };
  return { studentId: String(row.student_id) };
}

export async function acceptOmrScan(
  client: ReviewClient,
  input: { scanId: string; studentId: string; reviewerId: string; branchId: string },
): Promise<{ accepted: true }> {
  await client.query('BEGIN');
  try {
    const scan = await client.query(
      `SELECT s.id::text AS scan_id, s.exam_id::text AS exam_id,
              s.printed_paper_id::text AS printed_paper_id,
              p.exam_set_id::text AS exam_set_id
       FROM omr_scans s
       JOIN printed_papers p ON p.id = s.printed_paper_id
       WHERE s.id = $1
       FOR UPDATE OF s`,
      [input.scanId],
    );
    const scanRow = scan.rows[0];
    if (!scanRow) throw Object.assign(new Error('OMR scan not found'), { status: 404 });

    const responses = await client.query(
      `SELECT exam_set_question_id::text AS exam_set_question_id,
              marked_labels, read_status
       FROM omr_responses
       WHERE omr_scan_id = $1`,
      [input.scanId],
    );
    if (responses.rows.some(row => row.read_status === 'multiple' || row.read_status === 'unclear')) {
      throw Object.assign(new Error('Ambiguous response classifications cannot be accepted'), { status: 409 });
    }

    const student = await client.query(
      'SELECT id::text AS student_id FROM students WHERE id = $1 AND home_branch_id = $2',
      [input.studentId, input.branchId],
    );
    if (student.rows.length !== 1) {
      throw Object.assign(new Error('Student identity is ambiguous or outside branch scope'), { status: 409 });
    }

    await client.query(
      `INSERT INTO exam_attempts
         (exam_id, student_id, branch_id, exam_set_id, printed_paper_id, source, status)
       VALUES ($1, $2, $3, $4, $5, 'omr', 'submitted')
       ON CONFLICT (exam_id, student_id) DO UPDATE
       SET branch_id = EXCLUDED.branch_id,
           exam_set_id = EXCLUDED.exam_set_id,
           printed_paper_id = EXCLUDED.printed_paper_id,
           source = CASE WHEN exam_attempts.source = 'hybrid' THEN 'hybrid' ELSE 'omr' END,
           status = 'submitted'`,
      [String(scanRow.exam_id), input.studentId, input.branchId,
        String(scanRow.exam_set_id), String(scanRow.printed_paper_id)],
    );
    const attempt = await client.query(
      'SELECT id::text AS attempt_id FROM exam_attempts WHERE exam_id = $1 AND student_id = $2',
      [String(scanRow.exam_id), input.studentId],
    );
    const attemptRow = attempt.rows[0];
    if (!attemptRow) throw Object.assign(new Error('Exam attempt persistence failed'), { status: 500 });
    for (const response of responses.rows) {
      await client.query(
        `INSERT INTO exam_attempt_answers
           (exam_attempt_id, exam_set_question_id, selected_labels)
         VALUES ($1, $2, $3)
         ON CONFLICT (exam_attempt_id, exam_set_question_id) DO UPDATE
         SET selected_labels = EXCLUDED.selected_labels`,
        [String(attemptRow.attempt_id), String(response.exam_set_question_id),
          Array.isArray(response.marked_labels) ? response.marked_labels : []],
      );
    }
    await client.query(
      `UPDATE omr_scans
       SET status = 'accepted', student_id = $1, reviewed_by = $2, reviewed_at = now()
       WHERE id = $3`,
      [input.studentId, input.reviewerId, input.scanId],
    );
    await client.query('COMMIT');
    return { accepted: true };
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw error;
  }
}

export async function rejectOmrScan(
  client: ReviewClient,
  input: { scanId: string; reviewerId: string; reason: string },
): Promise<{ rejected: true }> {
  if (!input.reason.trim()) {
    throw Object.assign(new Error('Rejection reason is required'), { status: 400 });
  }
  await client.query(
    `UPDATE omr_scans
     SET status = 'rejected', rejection_reason = $1,
         reviewed_by = $2, reviewed_at = now()
     WHERE id = $3`,
    [input.reason.trim(), input.reviewerId, input.scanId],
  );
  return { rejected: true };
}
