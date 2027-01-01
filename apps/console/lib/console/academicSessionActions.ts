"use server";

import type { PoolClient } from "pg";
import { Pool } from "pg";
import { auth } from "../auth/server";
import { hasGlobalAdminAccess } from "./access";
import { getConsolePrincipal } from "./principal";
import { validateAcademicSessionRange } from "./academicSessions";

const connectionString = process.env.DATABASE_POOLER_URL;
if (!connectionString) {
  throw new Error("DATABASE_POOLER_URL is required");
}
const pool = new Pool({ connectionString });

export type AcademicSessionRecord = {
  id: string;
  name: string;
  starts_on: string;
  ends_on: string;
  is_active: boolean;
  archived_at: string | null;
  updated_at: string;
};

export type AcademicSessionAuditRecord = {
  id: string;
  session_id: string | null;
  actor_id: string | null;
  action: "insert" | "update" | "delete";
  changed_fields: Record<string, unknown>;
  previous_values: Record<string, unknown> | null;
  new_values: Record<string, unknown> | null;
  created_at: string;
};

async function requireAdmin(): Promise<string> {
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    throw new Error("Unauthorized");
  }
  const principal = await getConsolePrincipal(session.user.id);
  if (!hasGlobalAdminAccess(principal)) {
    throw new Error("Forbidden");
  }
  return session.user.id;
}

async function withActor<T>(
  actorId: string,
  operation: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT set_config('app.actor_id', $1, true)", [actorId]);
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
    name: String(formData.get("name") ?? ""),
    startsOn: String(formData.get("starts_on") ?? ""),
    endsOn: String(formData.get("ends_on") ?? ""),
  };
}

export async function getAcademicSessions(): Promise<AcademicSessionRecord[]> {
  await requireAdmin();
  const result = await pool.query(`
    SELECT id::text, name, starts_on::text, ends_on::text, is_active,
      archived_at::text, updated_at::text
    FROM academic_sessions
    ORDER BY starts_on DESC, name
  `);
  return result.rows as AcademicSessionRecord[];
}

export async function getAcademicSessionAudit(): Promise<AcademicSessionAuditRecord[]> {
  await requireAdmin();
  const result = await pool.query(`
    SELECT id::text, session_id::text, actor_id, action, changed_fields,
      previous_values, new_values, created_at::text
    FROM academic_session_audit
    ORDER BY created_at DESC, id DESC
  `);
  return result.rows as AcademicSessionAuditRecord[];
}

export async function createAcademicSession(formData: FormData): Promise<void> {
  const actorId = await requireAdmin();
  const input = readInput(formData);
  const error = validateAcademicSessionRange(input);
  if (error) {
    throw new Error(error);
  }
  await withActor(actorId, async client => {
    await client.query(
      "INSERT INTO academic_sessions(name, starts_on, ends_on) VALUES($1,$2,$3)",
      [input.name.trim(), input.startsOn, input.endsOn],
    );
  });
}

export async function updateAcademicSession(formData: FormData): Promise<void> {
  const actorId = await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const input = readInput(formData);
  const error = validateAcademicSessionRange(input);
  if (error) {
    throw new Error(error);
  }
  await withActor(actorId, async client => {
    await client.query(
      "UPDATE academic_sessions SET name=$1, starts_on=$2, ends_on=$3 WHERE id=$4",
      [input.name.trim(), input.startsOn, input.endsOn, id],
    );
  });
}

export async function activateAcademicSession(formData: FormData): Promise<void> {
  const actorId = await requireAdmin();
  const id = String(formData.get("id") ?? "");
  await withActor(actorId, async client => {
    await client.query(
      "UPDATE academic_sessions SET is_active=false WHERE is_active=true AND id<>$1",
      [id],
    );
    await client.query(
      "UPDATE academic_sessions SET is_active=true, archived_at=NULL, archived_by=NULL WHERE id=$1",
      [id],
    );
  });
}

export async function archiveAcademicSession(formData: FormData): Promise<void> {
  const actorId = await requireAdmin();
  const id = String(formData.get("id") ?? "");
  await withActor(actorId, async client => {
    await client.query(
      "UPDATE academic_sessions SET is_active=false, archived_at=now(), archived_by=$1 WHERE id=$2",
      [actorId, id],
    );
  });
}
