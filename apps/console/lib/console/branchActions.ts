"use server";

import type { PoolClient } from "pg";
import { Pool } from "pg";
import { auth } from "../auth/server";
import { hasGlobalAdminAccess } from "./access";
import { getConsolePrincipal } from "./principal";

const connectionString = process.env.DATABASE_POOLER_URL;
if (!connectionString) throw new Error("DATABASE_POOLER_URL is required");
const pool = new Pool({ connectionString });

export type BranchRecord = {
  id: string;
  name: string;
  address: string | null;
  phone: string | null;
  is_active: boolean;
  deactivated_at: string | null;
  updated_at: string;
};

export type BranchAuditRecord = {
  id: string;
  branch_id: string | null;
  actor_id: string | null;
  action: "insert" | "update" | "delete";
  changed_fields: Record<string, unknown>;
  previous_values: Record<string, unknown> | null;
  new_values: Record<string, unknown> | null;
  created_at: string;
};

async function requireAdmin(): Promise<string> {
  const { data: session } = await auth.getSession();
  if (!session?.user) throw new Error("Unauthorized");
  const principal = await getConsolePrincipal(session.user.id);
  if (!hasGlobalAdminAccess(principal)) throw new Error("Forbidden");
  return session.user.id;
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

function readInput(formData: FormData) {
  return {
    name: String(formData.get("name") ?? "").trim(),
    address: String(formData.get("address") ?? "").trim(),
    phone: String(formData.get("phone") ?? "").trim(),
  };
}

export async function getBranches(): Promise<BranchRecord[]> {
  await requireAdmin();
  const result = await pool.query(`
    SELECT id::text,name,address,phone,is_active,deactivated_at::text,updated_at::text
    FROM branches ORDER BY name
  `);
  return result.rows as BranchRecord[];
}

export async function getBranchAudit(): Promise<BranchAuditRecord[]> {
  await requireAdmin();
  const result = await pool.query(`
    SELECT id::text,branch_id::text,actor_id,action,changed_fields,
      previous_values,new_values,created_at::text
    FROM branch_audit ORDER BY created_at DESC,id DESC
  `);
  return result.rows as BranchAuditRecord[];
}

export async function createBranch(formData: FormData): Promise<void> {
  const actorId = await requireAdmin();
  const input = readInput(formData);
  if (!input.name) throw new Error("Branch name is required");
  await withActor(actorId, async client => {
    await client.query(
      "INSERT INTO branches(name,address,phone) VALUES($1,NULLIF($2,''),NULLIF($3,''))",
      [input.name, input.address, input.phone],
    );
  });
}

export async function updateBranch(formData: FormData): Promise<void> {
  const actorId = await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const input = readInput(formData);
  if (!input.name) throw new Error("Branch name is required");
  await withActor(actorId, async client => {
    await client.query(
      "UPDATE branches SET name=$1,address=NULLIF($2,''),phone=NULLIF($3,'') WHERE id=$4",
      [input.name, input.address, input.phone, id],
    );
  });
}

export async function deactivateBranch(formData: FormData): Promise<void> {
  const actorId = await requireAdmin();
  const id = String(formData.get("id") ?? "");
  await withActor(actorId, async client => {
    const dependency = await client.query(`
      SELECT
        EXISTS(SELECT 1 FROM students WHERE home_branch_id=$1 AND status='active') AS active_students,
        EXISTS(SELECT 1 FROM enrollments WHERE branch_id=$1 AND status='active') AS active_enrollments,
        EXISTS(SELECT 1 FROM batches WHERE branch_id=$1 AND is_active=true) AS active_batches,
        EXISTS(SELECT 1 FROM class_schedules WHERE branch_id=$1 AND status<>'cancelled' AND deleted_at IS NULL) AS active_classes,
        EXISTS(SELECT 1 FROM admission_leads WHERE branch_id=$1 AND status NOT IN ('converted','lost')) AS open_leads
    `, [id]);
    const row = dependency.rows[0] as Record<string, boolean>;
    if (Object.values(row).some(Boolean)) {
      throw new Error("Branch has active operational dependencies");
    }
    await client.query(
      "UPDATE branches SET is_active=false,deactivated_at=now(),deactivated_by=$1 WHERE id=$2",
      [actorId, id],
    );
  });
}
