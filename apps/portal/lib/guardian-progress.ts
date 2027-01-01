import { Pool } from "pg";

export type GuardianProgressSummary = {
  childId: string;
  attendancePercent: number;
  examCount: number;
  latestRank: number | null;
  feeBalance: number;
};

export async function getGuardianProgress(guardianId: string, childId: string, month: string): Promise<GuardianProgressSummary | null> {
  if (!process.env.DATABASE_POOLER_URL) throw new Error("DATABASE_POOLER_URL is required");
  const monthMatch = /^\d{4}-\d{2}$/.exec(month);
  if (!monthMatch) throw new Error("Invalid month");
  const pool = new Pool({ connectionString: process.env.DATABASE_POOLER_URL });
  try {
    const authorized = await pool.query(`
      SELECT 1
      FROM guardian_student gs
      JOIN students s ON s.id = gs.student_id
      WHERE gs.guardian_id = $1
        AND gs.student_id = $2
        AND gs.verified_at IS NOT NULL
        AND s.status = 'active'
      LIMIT 1
    `, [guardianId, childId]);
    if (authorized.rowCount !== 1) return null;

    const [attendance, exams, fee] = await Promise.all([
      pool.query(`
        SELECT count(*) FILTER (WHERE a.id IS NOT NULL)::numeric / NULLIF(count(cs.id), 0) AS percent
        FROM class_schedules cs
        LEFT JOIN attendances a ON a.class_schedule_id = cs.id AND a.student_id = $1
        WHERE cs.status <> 'cancelled'
          AND cs.deleted_at IS NULL
          AND cs.starts_at >= date($2 || '-01')
          AND cs.starts_at < date($2 || '-01') + interval '1 month'
      `, [childId, month]),
      pool.query(`
        SELECT count(ea.id)::int AS exam_count,
               max(er.branch_rank)::int AS latest_rank
        FROM exam_attempts ea
        JOIN exams e ON e.id = ea.exam_id
        LEFT JOIN exam_results er ON er.exam_attempt_id = ea.id
        WHERE ea.student_id = $1
          AND e.status = 'published'
          AND er.published_at IS NOT NULL
          AND ea.submitted_at >= date($2 || '-01')
          AND ea.submitted_at < date($2 || '-01') + interval '1 month'
      `, [childId, month]),
      pool.query(`
        SELECT COALESCE(sum(e.list_fee - e.discount_amount), 0)
          - COALESCE((
              SELECT sum(sp.amount)
              FROM student_payments sp
              JOIN enrollments sp_e ON sp_e.id = sp.enrollment_id
              WHERE sp_e.student_id = $1
                AND sp.kind = 'payment'
            ), 0) AS balance
        FROM enrollments e
        WHERE e.student_id = $1 AND e.status = 'active'
      `, [childId]),
    ]);
    return {
      childId,
      attendancePercent: Number(attendance.rows[0]?.percent ?? 0) * 100,
      examCount: Number(exams.rows[0]?.exam_count ?? 0),
      latestRank: exams.rows[0]?.latest_rank == null ? null : Number(exams.rows[0].latest_rank),
      feeBalance: Number(fee.rows[0]?.balance ?? 0),
    };
  } finally {
    await pool.end();
  }
}
