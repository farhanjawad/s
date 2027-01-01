import { Pool } from "pg";
import { auth } from "@scientica/console/lib/auth/server";
import {
  hasBranchAccess,
  hasSurfaceRole,
} from "@scientica/console/lib/console/access";
import { getConsolePrincipal } from "@scientica/console/lib/console/principal";
import { renderPdfResponse } from "@scientica/console/lib/console/pdfResponse";
import { buildStudentIdCardContent } from "@scientica/console/lib/console/receiptDocument";

const connectionString = process.env.DATABASE_POOLER_URL;
if (!connectionString) throw new Error("DATABASE_POOLER_URL is required");
const pool = new Pool({ connectionString });

type StudentCardRow = {
  id: string;
  student_name: string;
  roll_no: string;
  registration_no: string;
  branch_id: string;
  branch_name: string;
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

  const studentId = new URL(request.url).searchParams.get("studentId") ?? "";
  if (!/^[1-9]\d*$/.test(studentId)) {
    return Response.json({ error: "A valid student ID is required" }, { status: 400 });
  }

  const result = await pool.query(`
    SELECT s.id::text,COALESCE(u.name,s.roll_no) AS student_name,
      s.roll_no,s.registration_no,s.home_branch_id::text AS branch_id,b.name AS branch_name
    FROM students s
    LEFT JOIN users u ON u.id=s.user_id
    JOIN branches b ON b.id=s.home_branch_id
    WHERE s.id=$1 AND s.status='active'
  `, [studentId]);
  const row = result.rows[0] as StudentCardRow | undefined;
  if (!row || !hasBranchAccess(principal, row.branch_id)) {
    return Response.json({ error: "Active student not found" }, { status: 404 });
  }

  const content = buildStudentIdCardContent({
    studentName: row.student_name,
    rollNo: row.roll_no,
    registrationNo: row.registration_no,
    branchName: row.branch_name,
  });
  return renderPdfResponse(content, `student-id-${row.id}.pdf`);
}
