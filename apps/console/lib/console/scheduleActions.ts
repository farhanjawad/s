"use server";

import { Pool } from "pg";
import { auth } from "../auth/server";
import {
  hasGlobalAdminAccess,
  hasSurfaceRole,
} from "./access";
import { getConsolePrincipal } from "./principal";
import type { ConsolePrincipal } from "./access";
import { generateScheduleDates } from "./scheduleCatalog";

const connectionString = process.env.DATABASE_POOLER_URL;
if (!connectionString) throw new Error("DATABASE_POOLER_URL is required");
const pool = new Pool({ connectionString });

async function requireCoordinator(): Promise<ConsolePrincipal> {
  const { data: session } = await auth.getSession();
  if (!session?.user) throw new Error("Unauthorized");
  const principal = await getConsolePrincipal(session.user.id);
  const roles = new Set(principal.roles.map(role => role.trim().toLowerCase()));
  if (!hasSurfaceRole(principal, "admin") && !roles.has("course coordinator") && !roles.has("coordinator")) throw new Error("Forbidden");
  return principal;
}

export type ScheduleGenerationResult = {
  ok: boolean;
  error?: string;
  conflict?: {
    id: string;
    starts_at: string;
    ends_at: string;
    status: string;
  };
};

export async function generateBatchSchedule(formData: FormData): Promise<ScheduleGenerationResult> {
  const principal = await requireCoordinator();
  const isGlobalAdmin = hasGlobalAdminAccess(principal);
  const batchId = String(formData.get("batch_id") ?? "");
  const batch = await pool.query(`
    SELECT branch_id::text,subject_id::text,days_of_week,
      default_start_time::text,default_end_time::text,
      starts_on::text,ends_on::text
    FROM batches
    WHERE id=$1 AND is_active=true
      AND ($2::boolean OR branch_id=ANY($3::bigint[]))
  `, [batchId, isGlobalAdmin, principal.branches ?? []]);
  if (!batch.rows[0]) return { ok: false, error: "Active batch not found" };
  const row = batch.rows[0] as {
    branch_id: string;
    subject_id: string;
    days_of_week: number[] | null;
    default_start_time: string | null;
    default_end_time: string | null;
    starts_on: string | null;
    ends_on: string | null;
  };
  if (!row.days_of_week?.length || !row.default_start_time || !row.default_end_time || !row.starts_on || !row.ends_on) {
    return { ok: false, error: "Batch weekday, time, and date settings are required" };
  }
  const proposals = generateScheduleDates({
    startsOn: row.starts_on,
    endsOn: row.ends_on,
    daysOfWeek: row.days_of_week,
    startTime: row.default_start_time.slice(0, 5),
    endTime: row.default_end_time.slice(0, 5),
  });
  if (!proposals.length) return { ok: false, error: "No proposed classes match the batch settings" };
  const client = await pool.connect();
  let currentProposal = proposals[0];
  try {
    await client.query("BEGIN");
    for (const proposal of proposals) {
      currentProposal = proposal;
      await client.query(`
        INSERT INTO class_schedules(batch_id,branch_id,subject_id,starts_at,ends_at,status)
        VALUES($1,$2,$3,$4,$5,'scheduled')
      `, [batchId, row.branch_id, row.subject_id, proposal.startsAt, proposal.endsAt]);
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    const message = error instanceof Error ? error.message : String(error);
    if (/exclusion constraint|overlap/i.test(message) && currentProposal) {
      const conflict = await pool.query(`
        SELECT id::text,starts_at::text,ends_at::text,status
        FROM class_schedules
        WHERE batch_id=$1 AND status<>'cancelled' AND deleted_at IS NULL
          AND tstzrange(starts_at,ends_at,'[)') &&
              tstzrange($2::timestamptz,$3::timestamptz,'[)')
        ORDER BY starts_at LIMIT 1
      `, [batchId, currentProposal.startsAt, currentProposal.endsAt]);
      return {
        ok: false,
        error: "Schedule conflict: the proposal overlaps an existing class",
        conflict: conflict.rows[0] as ScheduleGenerationResult["conflict"],
      };
    }
    return { ok: false, error: message };
  } finally {
    client.release();
  }
  return { ok: true };
}
