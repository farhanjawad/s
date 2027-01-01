"use server";

import { revalidatePath } from "next/cache";
import type { PoolClient } from "pg";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import { auth } from "../auth/server";
import { hasSurfaceRole } from "./access";
import { getConsolePrincipal } from "./principal";
import { validateStudentIdentifiers } from "./studentIdentifiers";

const connectionString = process.env.DATABASE_POOLER_URL;
if (!connectionString) throw new Error("DATABASE_POOLER_URL is required");
const pool = new Pool({ connectionString });

export type LeadRecord = {
  id: string;
  branch_id: string;
  student_name: string;
  guardian_phone: string | null;
  institution_name: string | null;
  class_level: string | null;
  source: string;
  follow_up_date: string | null;
  status: string;
  assigned_to: string | null;
  notes: string | null;
};

export type LeadAuditRecord = {
  id: string;
  lead_id: string | null;
  actor_id: string | null;
  action: "insert" | "update" | "delete";
  changed_fields: Record<string, unknown>;
  previous_values: Record<string, unknown> | null;
  new_values: Record<string, unknown> | null;
  created_at: string;
};

export type AdmissionRecord = {
  lead_id: string;
  student_id: string;
  student_name: string;
  roll_no: string;
  registration_no: string;
  branch_name: string;
  lead_created_at: string;
};

export type AdmissionBranch = {
  id: string;
  name: string;
};

async function requireStaff(): Promise<{ userId: string; isAdmin: boolean }> {
  const { data: session } = await auth.getSession();
  if (!session?.user) throw new Error("Unauthorized");
  const principal = await getConsolePrincipal(session.user.id);
  const roles = new Set(principal.roles.map(role => role.trim().toLowerCase()));
  const isAdmin = hasSurfaceRole(principal, "admin");
  const isStaff = roles.has("office staff") || roles.has("staff");
  if (!isAdmin && !isStaff) throw new Error("Forbidden");
  return { userId: session.user.id, isAdmin };
}

async function withActor<T>(actorId: string, operation: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT set_config('app.actor_id',$1,true)", [actorId]);
    const result = await operation(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function getLeads(): Promise<{ leads: LeadRecord[]; audit: LeadAuditRecord[] }> {
  const principal = await requireStaff();
  const where = principal.isAdmin ? "" : "WHERE assigned_to=$1";
  const params = principal.isAdmin ? [] : [principal.userId];
  const [leads, audit] = await Promise.all([
    pool.query(`
      SELECT id::text,branch_id::text,student_name,guardian_phone,institution_name,
        class_level,source,follow_up_date::text,status,assigned_to,notes
      FROM admission_leads ${where} ORDER BY created_at DESC
    `, params),
    pool.query(`
      SELECT id::text,lead_id::text,actor_id,action,changed_fields,
        previous_values,new_values,created_at::text
      FROM admission_lead_audit ORDER BY created_at DESC,id DESC
    `),
  ]);
  return { leads: leads.rows as LeadRecord[], audit: audit.rows as LeadAuditRecord[] };
}

export async function getAdmissions(): Promise<AdmissionRecord[]> {
  await requireStaff();
  const result = await pool.query(`
    SELECT '' AS lead_id,s.id::text AS student_id,
      COALESCE(u.name,s.roll_no) AS student_name,s.roll_no,s.registration_no,
      b.name AS branch_name,'' AS lead_created_at
    FROM students s
    LEFT JOIN users u ON u.id=s.user_id
    JOIN branches b ON b.id=s.home_branch_id
    ORDER BY s.id DESC
  `);
  return result.rows as AdmissionRecord[];
}

export async function getAdmissionCatalog(): Promise<{ branches: AdmissionBranch[] }> {
  await requireStaff();
  const result = await pool.query(`
    SELECT id::text,name FROM branches WHERE is_active=true ORDER BY name
  `);
  return { branches: result.rows as AdmissionBranch[] };
}

export async function createAdmission(formData: FormData): Promise<void> {
  const principal = await requireStaff();
  const studentName = String(formData.get("student_name") ?? "").trim();
  const branchId = String(formData.get("branch_id") ?? "");
  const registrationNo = String(formData.get("registration_no") ?? "").trim();
  const rollNo = String(formData.get("roll_no") ?? "").trim();
  if (!studentName || !branchId) throw new Error("Student name and branch are required");
  const validationError = validateStudentIdentifiers(registrationNo, rollNo);
  if (validationError) throw new Error(validationError);
  try {
    await withActor(principal.userId, async client => {
      const branch = await client.query(
        "SELECT id FROM branches WHERE id=$1 AND is_active=true",
        [branchId],
      );
      if (!branch.rows[0]) throw new Error("Branch not found");
      const userId = `student-${randomUUID()}`;
      await client.query("INSERT INTO users(id,name,is_active) VALUES($1,$2,true)", [userId, studentName]);
      await client.query(
        "INSERT INTO students(user_id,roll_no,registration_no,home_branch_id,status) VALUES($1,$2,$3,$4,'active')",
        [userId, rollNo, registrationNo, branchId],
      );
    });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "23505") {
      throw new Error("Registration number and roll number must be unique across students.");
    }
    throw error;
  }
  revalidatePath("/staff/admissions");
}

export async function createLead(formData: FormData): Promise<void> {
  const principal = await requireStaff();
  const name = String(formData.get("student_name") ?? "").trim();
  const branchId = String(formData.get("branch_id") ?? "");
  const source = String(formData.get("source") ?? "");
  if (!name || !branchId || !["walk_in","referral","facebook","phone"].includes(source)) throw new Error("Name, branch, and valid source are required");
  await withActor(principal.userId, async client => {
    await client.query(`
      INSERT INTO admission_leads(branch_id,student_name,guardian_phone,institution_name,
        class_level,source,follow_up_date,status,notes,assigned_to)
      VALUES($1,$2,NULLIF($3,''),NULLIF($4,''),NULLIF($5,''),$6,NULLIF($7,'')::date,'new',NULLIF($8,''),$9)
    `, [
      branchId, name, String(formData.get("guardian_phone") ?? ""),
      String(formData.get("institution_name") ?? ""), String(formData.get("class_level") ?? ""),
      source, String(formData.get("follow_up_date") ?? ""),
      String(formData.get("notes") ?? ""), principal.userId,
    ]);
  });
  revalidatePath("/staff/leads");
}

export async function updateLead(formData: FormData): Promise<void> {
  const principal = await requireStaff();
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "");
  if (!["new","contacted","visited","converted","lost"].includes(status)) throw new Error("Invalid lead status");
  await withActor(principal.userId, async client => {
    await client.query(`
      UPDATE admission_leads SET status=$1,follow_up_date=NULLIF($2,'')::date,
        notes=NULLIF($3,''),assigned_to=NULLIF($4,'') WHERE id=$5
    `, [status, String(formData.get("follow_up_date") ?? ""), String(formData.get("notes") ?? ""), String(formData.get("assigned_to") ?? ""), id]);
  });
  revalidatePath("/staff/leads");
}

export async function convertLead(formData: FormData): Promise<void> {
  const principal = await requireStaff();
  const leadId = String(formData.get("id") ?? "");
  const registrationNo = String(formData.get("registration_no") ?? "").trim();
  const rollNo = String(formData.get("roll_no") ?? "").trim();
  const validationError = validateStudentIdentifiers(registrationNo, rollNo);
  if (validationError) throw new Error(validationError);
  try {
    await withActor(principal.userId, async client => {
      const lead = await client.query(
        "SELECT branch_id,student_name,status FROM admission_leads WHERE id=$1 FOR UPDATE",
        [leadId],
      );
      const row = lead.rows[0] as { branch_id: string; student_name: string; status: string } | undefined;
      if (!row) throw new Error("Lead not found");
      if (row.status === "converted") throw new Error("Lead already converted");
      const userId = `student-${randomUUID()}`;
      await client.query("INSERT INTO users(id,name,is_active) VALUES($1,$2,true)", [userId, row.student_name]);
      const student = await client.query(
        "INSERT INTO students(user_id,roll_no,registration_no,home_branch_id,status) VALUES($1,$2,$3,$4,'active') RETURNING id",
        [userId, rollNo, registrationNo, row.branch_id],
      );
      await client.query(
        "UPDATE admission_leads SET status='converted',converted_student_id=$1 WHERE id=$2",
        [student.rows[0].id, leadId],
      );
    });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "23505") {
      throw new Error("Registration number and roll number must be unique across students.");
    }
    throw error;
  }
  revalidatePath("/staff/leads");
}
