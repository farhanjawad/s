import { Pool } from "pg";
import { auth } from "@scientica/console/lib/auth/server";
import {
  hasBranchAccess,
  hasSurfaceRole,
} from "@scientica/console/lib/console/access";
import { getConsolePrincipal } from "@scientica/console/lib/console/principal";

const connectionString = process.env.DATABASE_POOLER_URL;
if (!connectionString) throw new Error("DATABASE_POOLER_URL is required");
const pool = new Pool({ connectionString });

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function htmlResponse(title: string, body: string): Response {
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>
    @page { margin: 12mm; }
    body { font-family: Arial, sans-serif; margin: 0; padding: 24px; color: #172d25; }
    .print-area { max-width: 760px; margin: 0 auto; border: 1px solid #dfe8e2; padding: 24px; }
    .print-actions { margin-bottom: 18px; }
    button { background: #17684d; border: 0; border-radius: 8px; color: #fff; padding: 10px 16px; }
    dl { display: grid; gap: 10px; grid-template-columns: 180px 1fr; margin: 20px 0 0; }
    dt { font-weight: 700; } dd { margin: 0; }
    .bangla { font-family: "Kalpurush", sans-serif; font-size: 18px; line-height: 1.8; }
    .card { max-width: 520px; }
    @media print {
      body { padding: 0; }
      .print-actions, button { display: none !important; }
      .print-area { border: 0; max-width: none; padding: 0; break-inside: avoid; }
      body { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
    }
  </style></head><body><div class="print-actions"><button type="button" onclick="window.print()">Print</button></div>${body}<script>window.addEventListener("load",()=>window.print())</script></body></html>`;
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "private, no-store" } });
}

function receiptHtml(row: {
  receipt_no: string;
  amount: string;
  method: string;
  paid_at: string;
  student_name: string;
  roll_no: string;
  registration_no: string;
  course_name: string;
  branch_name: string;
  branch_address: string | null;
}): string {
  const methods: Record<string, string> = {
    cash: "নগদ", bkash: "বিকাশ", nagad: "নগদ", bank: "ব্যাংক", other: "অন্যান্য",
  };
  const rows = [
    ["রসিদ নম্বর", row.receipt_no],
    ["শিক্ষার্থীর নাম", row.student_name],
    ["রোল নম্বর", row.roll_no],
    ["নিবন্ধন নম্বর", row.registration_no],
    ["কোর্স", row.course_name],
    ["পদ্ধতি", methods[row.method] ?? row.method],
    ["তারিখ", row.paid_at],
    ["শাখা", row.branch_name],
    ...(row.branch_address ? [["ঠিকানা", row.branch_address]] : []),
    ["মোট", row.amount],
  ] as Array<[string, string]>;
  return `<main class="print-area bangla"><h1>পেমেন্ট রসিদ</h1><dl>${rows.map(([label, value]) => `<dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd>`).join("")}</dl></main>`;
}

function studentCardHtml(row: {
  student_name: string;
  roll_no: string;
  registration_no: string;
  branch_name: string;
}): string {
  return `<main class="print-area card"><h1>STUDENT ID CARD</h1><dl>
    <dt>Student</dt><dd>${escapeHtml(row.student_name)}</dd>
    <dt>Roll number</dt><dd>${escapeHtml(row.roll_no)}</dd>
    <dt>Registration number</dt><dd>${escapeHtml(row.registration_no)}</dd>
    <dt>Branch</dt><dd>${escapeHtml(row.branch_name)}</dd>
    <dt>QR identifier</dt><dd>${escapeHtml(row.roll_no)}</dd>
  </dl></main>`;
}

function admitCardHtml(row: {
  student_name: string;
  roll_no: string;
  registration_no: string;
  branch_name: string;
  exam_title: string;
  exam_date: string;
  venue: string;
}): string {
  return `<main class="print-area card"><h1>ADMIT CARD</h1><dl>
    <dt>Student</dt><dd>${escapeHtml(row.student_name)}</dd>
    <dt>Roll number</dt><dd>${escapeHtml(row.roll_no)}</dd>
    <dt>Registration number</dt><dd>${escapeHtml(row.registration_no)}</dd>
    <dt>Branch</dt><dd>${escapeHtml(row.branch_name)}</dd>
    <dt>Exam / activity</dt><dd>${escapeHtml(row.exam_title)}</dd>
    <dt>Date</dt><dd>${escapeHtml(row.exam_date)}</dd>
    <dt>Venue</dt><dd>${escapeHtml(row.venue)}</dd>
  </dl></main>`;
}

async function authorize(request: Request): Promise<{ principal: Awaited<ReturnType<typeof getConsolePrincipal>> } | Response> {
  const { data: session } = await auth.getSession();
  if (!session?.user) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const principal = await getConsolePrincipal(session.user.id);
  const roles = new Set(principal.roles.map(role => role.trim().toLowerCase()));
  if (!hasSurfaceRole(principal, "admin") && !roles.has("office staff") && !roles.has("staff")) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }
  return { principal };
}

export async function GET(request: Request): Promise<Response> {
  const authorization = await authorize(request);
  if (authorization instanceof Response) return authorization;
  const query = new URL(request.url).searchParams;
  const kind = query.get("kind") ?? "";

  if (kind === "receipt") {
    const paymentId = query.get("paymentId") ?? "";
    if (!/^[1-9]\d*$/.test(paymentId)) return Response.json({ error: "A valid payment ID is required" }, { status: 400 });
    const result = await pool.query(`
      SELECT p.receipt_no,p.amount::text,p.method,
        to_char(p.paid_at AT TIME ZONE 'Asia/Dhaka','YYYY-MM-DD HH24:MI') AS paid_at,
        COALESCE(u.name,s.roll_no) AS student_name,s.roll_no,s.registration_no,
        c.name AS course_name,p.branch_id::text,b.name AS branch_name,b.address AS branch_address
      FROM student_payments p JOIN enrollments e ON e.id=p.enrollment_id
      JOIN students s ON s.id=e.student_id LEFT JOIN users u ON u.id=s.user_id
      JOIN courses c ON c.id=e.course_id JOIN branches b ON b.id=p.branch_id
      WHERE p.id=$1 AND p.kind='payment'
    `, [paymentId]);
    const row = result.rows[0];
    if (!row || !hasBranchAccess(authorization.principal, row.branch_id)) {
      return Response.json({ error: "Payment not found" }, { status: 404 });
    }
    return htmlResponse("Payment receipt", receiptHtml(row));
  }

  if (kind === "id-card") {
    const studentId = query.get("studentId") ?? "";
    if (!/^[1-9]\d*$/.test(studentId)) return Response.json({ error: "A valid student ID is required" }, { status: 400 });
    const result = await pool.query(`
      SELECT COALESCE(u.name,s.roll_no) AS student_name,s.roll_no,s.registration_no,
        s.home_branch_id::text AS branch_id,b.name AS branch_name
      FROM students s LEFT JOIN users u ON u.id=s.user_id JOIN branches b ON b.id=s.home_branch_id
      WHERE s.id=$1 AND s.status='active'
    `, [studentId]);
    const row = result.rows[0];
    if (!row || !hasBranchAccess(authorization.principal, row.branch_id)) {
      return Response.json({ error: "Active student not found" }, { status: 404 });
    }
    return htmlResponse("Student ID card", studentCardHtml(row));
  }

  if (kind === "admit-card") {
    const studentId = query.get("studentId") ?? "";
    const examId = query.get("examId") ?? "";
    if (!/^[1-9]\d*$/.test(studentId) || !/^[1-9]\d*$/.test(examId)) {
      return Response.json({ error: "Valid student and exam IDs are required" }, { status: 400 });
    }
    const result = await pool.query(`
      SELECT COALESCE(u.name,s.roll_no) AS student_name,s.roll_no,s.registration_no,
        COALESCE(ex.branch_id,e.branch_id)::text AS branch_id,b.name AS branch_name,
        ex.title AS exam_title,to_char(ex.starts_at AT TIME ZONE 'Asia/Dhaka','YYYY-MM-DD HH24:MI') AS exam_date,ex.venue
      FROM exams ex JOIN enrollments e ON e.course_id=ex.course_id AND e.student_id=$2 AND e.status='active'
      JOIN students s ON s.id=e.student_id AND s.status='active' LEFT JOIN users u ON u.id=s.user_id
      JOIN branches b ON b.id=COALESCE(ex.branch_id,e.branch_id)
      WHERE ex.id=$1 AND ex.status='scheduled' AND ex.starts_at IS NOT NULL
        AND NULLIF(trim(ex.venue),'') IS NOT NULL
        AND (ex.branch_id IS NULL OR ex.branch_id=e.branch_id OR EXISTS (
          SELECT 1 FROM enrollment_batches eb JOIN batches batch ON batch.id=eb.batch_id
          WHERE eb.enrollment_id=e.id AND eb.status='active' AND batch.branch_id=ex.branch_id))
      LIMIT 1
    `, [examId, studentId]);
    const row = result.rows[0];
    if (!row || !hasBranchAccess(authorization.principal, row.branch_id)) {
      return Response.json({ error: "Eligible scheduled exam or student not found" }, { status: 404 });
    }
    return htmlResponse("Admit card", admitCardHtml(row));
  }

  return Response.json({ error: "A valid print kind is required" }, { status: 400 });
}
