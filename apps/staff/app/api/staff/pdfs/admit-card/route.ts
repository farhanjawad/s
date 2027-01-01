import { Pool } from "pg";
import { auth } from "@scientica/console/lib/auth/server";
import {
  hasBranchAccess,
  hasSurfaceRole,
} from "@scientica/console/lib/console/access";
import { getConsolePrincipal } from "@scientica/console/lib/console/principal";
import { renderPdfResponse } from "@scientica/console/lib/console/pdfResponse";
import { buildAdmitCardContent } from "@scientica/console/lib/console/receiptDocument";

const connectionString = process.env.DATABASE_POOLER_URL;
if (!connectionString) throw new Error("DATABASE_POOLER_URL is required");
const pool = new Pool({ connectionString });

type AdmitCardRow = {
  student_id: string;
  student_name: string;
  roll_no: string;
  registration_no: string;
  branch_id: string;
  branch_name: string;
  exam_title: string;
  exam_date: string;
  venue: string;
};

export async function GET(request: Request): Promise<Response> {
  const { data: session } = await auth.getSession();
  if (!session?.user) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const principal = await getConsolePrincipal(session.user.id);
  const roles = new Set(principal.roles.map(role => role.trim().toLowerCase()));
  if (
    !hasSurfaceRole(principal, "admin")
    && !roles.has("office staff")
    && !roles.has("staff")
  ) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  const query = new URL(request.url).searchParams;
  const studentId = query.get("studentId") ?? "";
  const examId = query.get("examId") ?? "";
  if (!/^[1-9]\d*$/.test(studentId) || !/^[1-9]\d*$/.test(examId)) {
    return Response.json({ error: "Valid student and exam IDs are required" }, { status: 400 });
  }

  const result = await pool.query(`
    SELECT s.id::text AS student_id,COALESCE(u.name,s.roll_no) AS student_name,
      s.roll_no,s.registration_no,COALESCE(ex.branch_id,e.branch_id)::text AS branch_id,
      b.name AS branch_name,ex.title AS exam_title,
      to_char(ex.starts_at AT TIME ZONE 'Asia/Dhaka','YYYY-MM-DD HH24:MI') AS exam_date,
      ex.venue
    FROM exams ex
    JOIN enrollments e ON e.course_id=ex.course_id AND e.student_id=$2 AND e.status='active'
    JOIN students s ON s.id=e.student_id AND s.status='active'
    LEFT JOIN users u ON u.id=s.user_id
    JOIN branches b ON b.id=COALESCE(ex.branch_id,e.branch_id)
    WHERE ex.id=$1 AND ex.status='scheduled' AND ex.starts_at IS NOT NULL
      AND NULLIF(trim(ex.venue),'') IS NOT NULL
      AND (
        ex.branch_id IS NULL
        OR ex.branch_id=e.branch_id
        OR EXISTS (
          SELECT 1 FROM enrollment_batches eb
          JOIN batches batch ON batch.id=eb.batch_id
          WHERE eb.enrollment_id=e.id AND eb.status='active'
            AND batch.branch_id=ex.branch_id
        )
      )
    LIMIT 1
  `, [examId, studentId]);
  const row = result.rows[0] as AdmitCardRow | undefined;
  if (!row || !hasBranchAccess(principal, row.branch_id)) {
    return Response.json({ error: "Eligible scheduled exam or student not found" }, { status: 404 });
  }

  const content = buildAdmitCardContent({
    studentName: row.student_name,
    rollNo: row.roll_no,
    registrationNo: row.registration_no,
    branchName: row.branch_name,
    examTitle: row.exam_title,
    examDate: row.exam_date,
    venue: row.venue,
  });
  return renderPdfResponse(content, `admit-card-${row.student_id}-${examId}.pdf`);
}
