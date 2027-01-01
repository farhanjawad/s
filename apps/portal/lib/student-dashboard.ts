import { Pool } from "pg";

export type StudentLearningOverview = {
  schedules: Array<{ id: string; title: string; startsAt: string; endsAt: string }>;
  notices: Array<{ id: string; title: string; body: string | null; pinned: boolean }>;
};

export async function getStudentLearningOverview(studentId: string): Promise<StudentLearningOverview> {
  if (!process.env.DATABASE_POOLER_URL) {
    throw new Error("DATABASE_POOLER_URL is required");
  }
  const pool = new Pool({ connectionString: process.env.DATABASE_POOLER_URL });
  try {
    const [schedules, notices] = await Promise.all([
      pool.query(`
        SELECT cs.id::text,
               COALESCE(su.name, 'Class') AS title,
               cs.starts_at::text,
               cs.ends_at::text
        FROM enrollments e
        JOIN enrollment_batches eb ON eb.enrollment_id = e.id AND eb.status = 'active'
        JOIN batches b ON b.id = eb.batch_id
        JOIN class_schedules cs ON cs.batch_id = b.id
          AND cs.branch_id = e.branch_id
          AND cs.status <> 'cancelled'
          AND cs.deleted_at IS NULL
          AND cs.starts_at >= now() - interval '1 day'
        LEFT JOIN subjects su ON su.id = cs.subject_id
        WHERE e.student_id = $1 AND e.status = 'active'
        ORDER BY cs.starts_at ASC
        LIMIT 20
      `, [studentId]),
      pool.query(`
        SELECT DISTINCT a.id::text,
               a.title,
               a.body_md AS body,
               a.is_pinned AS pinned,
               a.published_at
        FROM announcements a
        JOIN enrollments e ON e.student_id = $1 AND e.status = 'active'
        JOIN enrollment_batches eb ON eb.enrollment_id = e.id AND eb.status = 'active'
        WHERE a.published_at IS NOT NULL
          AND (a.expires_at IS NULL OR a.expires_at > now())
          AND (
            a.branch_id IS NULL
            OR a.branch_id = e.branch_id
          )
          AND (
            a.course_id IS NULL
            OR a.course_id = e.course_id
          )
          AND (
            a.batch_id IS NULL
            OR a.batch_id = eb.batch_id
          )
        ORDER BY pinned DESC, a.published_at DESC NULLS LAST
        LIMIT 20
      `, [studentId]),
    ]);
    return {
      schedules: schedules.rows,
      notices: notices.rows,
    };
  } finally {
    await pool.end();
  }
}
