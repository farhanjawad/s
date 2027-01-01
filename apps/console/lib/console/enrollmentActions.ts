"use server";

import { Pool } from "pg";
import { auth } from "../auth/server";
import { hasSurfaceRole } from "./access";
import { getConsolePrincipal } from "./principal";

const connectionString = process.env.DATABASE_POOLER_URL;
if (!connectionString) throw new Error("DATABASE_POOLER_URL is required");
const pool = new Pool({ connectionString });

export type EnrollmentRecord = {
  id: string;
  student_id: string;
  course_id: string;
  branch_id: string;
  status: string;
  enrolled_on: string;
  list_fee: string;
  discount_amount: string;
  discount_reason: string | null;
  discount_approved_by: string | null;
};

export type EnrollmentOption = { id: string; label: string };
export type CourseOption = { id: string; name: string; type: string; base_fee: string };
export type StudentOption = { id: string; roll_no: string; registration_no: string };

async function requireStaff(): Promise<string> {
  const { data: session } = await auth.getSession();
  if (!session?.user) throw new Error("Unauthorized");
  const principal = await getConsolePrincipal(session.user.id);
  const roles = new Set(principal.roles.map(role => role.trim().toLowerCase()));
  if (!hasSurfaceRole(principal, "admin") && !roles.has("office staff") && !roles.has("staff")) throw new Error("Forbidden");
  return session.user.id;
}

export async function getEnrollmentCatalog(): Promise<{
  enrollments: EnrollmentRecord[];
  students: StudentOption[];
  courses: CourseOption[];
}> {
  await requireStaff();
  const [enrollments, students, courses] = await Promise.all([
    pool.query(`
      SELECT id::text,student_id::text,course_id::text,branch_id::text,status,
        enrolled_on::text,list_fee::text,discount_amount::text,discount_reason,
        discount_approved_by
      FROM enrollments ORDER BY enrolled_on DESC,id DESC
    `),
    pool.query("SELECT id::text,roll_no,registration_no FROM students ORDER BY roll_no"),
    pool.query("SELECT id::text,name,type,base_fee::text FROM courses WHERE is_active=true ORDER BY name"),
  ]);
  return {
    enrollments: enrollments.rows as EnrollmentRecord[],
    students: students.rows as StudentOption[],
    courses: courses.rows as CourseOption[],
  };
}

export async function createEnrollment(formData: FormData): Promise<void> {
  const actorId = await requireStaff();
  const studentId = String(formData.get("student_id") ?? "");
  const courseId = String(formData.get("course_id") ?? "");
  const branchId = String(formData.get("branch_id") ?? "");
  const listFee = Number(String(formData.get("list_fee") ?? ""));
  const discountAmount = Number(String(formData.get("discount_amount") ?? "0"));
  const discountReason = String(formData.get("discount_reason") ?? "").trim();
  if (!studentId || !courseId || !branchId || !Number.isFinite(listFee) || listFee < 0 || !Number.isFinite(discountAmount) || discountAmount < 0) {
    throw new Error("Student, course, branch, and valid fees are required");
  }
  if (discountAmount > 0 && !discountReason) throw new Error("Discount reason is required");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const course = await client.query("SELECT base_fee FROM courses WHERE id=$1 AND is_active=true", [courseId]);
    if (!course.rows[0]) throw new Error("Active course not found");
    await client.query(`
      INSERT INTO enrollments(student_id,course_id,branch_id,status,enrolled_on,list_fee,
        discount_amount,discount_reason,discount_approved_by)
      VALUES($1,$2,$3,'active',current_date,$4,$5,NULLIF($6,''),NULLIF($7,''))
    `, [studentId, courseId, branchId, listFee, discountAmount, discountReason, discountAmount > 0 ? actorId : null]);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
