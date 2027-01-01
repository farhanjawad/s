import { Pool } from "pg";
import type { PortalPrincipal } from "./portal-session";

export async function getPortalEngagement(principal: PortalPrincipal) {
  if (!process.env.DATABASE_POOLER_URL) throw new Error("DATABASE_POOLER_URL is required");
  const pool = new Pool({ connectionString: process.env.DATABASE_POOLER_URL });
  try {
    if (principal.kind === "student") {
      const [classes, threads] = await Promise.all([
        pool.query(`
          SELECT DISTINCT mc.id::text, mc.title, mc.video_url, mc.starts_at::text
          FROM master_classes mc
          JOIN master_class_course mcc ON mcc.master_class_id = mc.id
          JOIN enrollments e ON e.course_id = mcc.course_id
          WHERE e.student_id = $1 AND e.status = 'active'
            AND mc.status = 'published'
            AND (mc.ends_at IS NULL OR mc.ends_at > now())
        `, [principal.studentId]),
        pool.query(`
          SELECT qt.id::text, qt.title, qt.status
          FROM qa_threads qt
          JOIN enrollments e ON e.course_id = qt.course_id
          WHERE qt.student_id = $1 OR (e.student_id = $1 AND e.status = 'active')
          ORDER BY qt.created_at DESC LIMIT 20
        `, [principal.studentId]),
      ]);
      return { classes: classes.rows, threads: threads.rows };
    }
    if (!principal.selectedChildId) return { classes: [], threads: [] };
    const [classes, threads] = await Promise.all([
      pool.query(`
        SELECT DISTINCT mc.id::text, mc.title, mc.video_url, mc.starts_at::text
        FROM master_classes mc
        JOIN master_class_course mcc ON mcc.master_class_id = mc.id
        JOIN enrollments e ON e.course_id = mcc.course_id
        WHERE e.student_id = $1 AND e.status = 'active'
          AND mc.status = 'published'
          AND (mc.ends_at IS NULL OR mc.ends_at > now())
      `, [principal.selectedChildId]),
      pool.query(`
        SELECT qt.id::text, qt.title, qt.status
        FROM qa_threads qt
        JOIN enrollments e ON e.course_id = qt.course_id
        WHERE e.student_id = $1 AND e.status = 'active'
        ORDER BY qt.created_at DESC LIMIT 20
      `, [principal.selectedChildId]),
    ]);
    return { classes: classes.rows, threads: threads.rows };
  } finally {
    await pool.end();
  }
}
