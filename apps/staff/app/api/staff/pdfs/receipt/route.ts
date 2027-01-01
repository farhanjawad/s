import { Pool } from "pg";
import { auth } from "@scientica/console/lib/auth/server";
import {
  hasBranchAccess,
  hasSurfaceRole,
} from "@scientica/console/lib/console/access";
import { getConsolePrincipal } from "@scientica/console/lib/console/principal";
import { renderPdfResponse } from "@scientica/console/lib/console/pdfResponse";
import { buildReceiptContent } from "@scientica/console/lib/console/receiptDocument";

const connectionString = process.env.DATABASE_POOLER_URL;
if (!connectionString) throw new Error("DATABASE_POOLER_URL is required");
const pool = new Pool({ connectionString });

type ReceiptRow = {
  id: string;
  receipt_no: string;
  amount: string;
  method: string;
  paid_at: string;
  student_name: string;
  roll_no: string;
  registration_no: string;
  course_name: string;
  branch_id: string;
  branch_name: string;
  branch_address: string | null;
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

  const paymentId = new URL(request.url).searchParams.get("paymentId") ?? "";
  if (!/^[1-9]\d*$/.test(paymentId)) {
    return Response.json({ error: "A valid payment ID is required" }, { status: 400 });
  }

  const result = await pool.query(`
    SELECT p.id::text,p.receipt_no,p.amount::text,p.method,
      to_char(p.paid_at AT TIME ZONE 'Asia/Dhaka','YYYY-MM-DD HH24:MI') AS paid_at,
      COALESCE(u.name,s.roll_no) AS student_name,s.roll_no,s.registration_no,
      c.name AS course_name,p.branch_id::text,b.name AS branch_name,b.address AS branch_address
    FROM student_payments p
    JOIN enrollments e ON e.id=p.enrollment_id
    JOIN students s ON s.id=e.student_id
    LEFT JOIN users u ON u.id=s.user_id
    JOIN courses c ON c.id=e.course_id
    JOIN branches b ON b.id=p.branch_id
    WHERE p.id=$1 AND p.kind='payment'
  `, [paymentId]);
  const row = result.rows[0] as ReceiptRow | undefined;
  if (!row || !hasBranchAccess(principal, row.branch_id)) {
    return Response.json({ error: "Payment not found" }, { status: 404 });
  }

  const methods: Record<string, string> = {
    cash: "নগদ",
    bkash: "বিকাশ",
    nagad: "নগদ",
    bank: "ব্যাংক",
    other: "অন্যান্য",
  };
  const content = buildReceiptContent({
    receiptNo: row.receipt_no,
    studentName: row.student_name,
    rollNo: row.roll_no,
    registrationNo: row.registration_no,
    courseName: row.course_name,
    amount: row.amount,
    method: methods[row.method] ?? row.method,
    paidAt: row.paid_at,
    branchName: row.branch_name,
    branchAddress: row.branch_address,
  });
  return renderPdfResponse(content, `receipt-${row.id}.pdf`);
}
