"use server";

import { revalidatePath } from "next/cache";
import { Pool } from "pg";
import { auth } from "../auth/server";
import {
  hasCoordinatorBranchAccess,
  hasGlobalAdminAccess,
} from "./access";
import {
  calculateHonorariumTotal,
  findDuplicateScheduleIds,
  validateHonorariumApproval,
  validateHonorariumPeriod,
} from "./honorariumRules";
import { getConsolePrincipal } from "./principal";
import { withActorTransaction } from "./withActorTransaction";

const connectionString = process.env.DATABASE_POOLER_URL;
if (!connectionString) throw new Error("DATABASE_POOLER_URL is required");
const pool = new Pool({ connectionString });

type HonorariumPrincipal = {
  actorId: string;
  principal: Awaited<ReturnType<typeof getConsolePrincipal>>;
};

async function requireHonorariumCoordinator(): Promise<HonorariumPrincipal> {
  const { data: session } = await auth.getSession();
  if (!session?.user) throw new Error("Unauthorized");
  const principal = await getConsolePrincipal(session.user.id);
  const roles = new Set(principal.roles.map(role => role.trim().toLowerCase()));
  if (!hasGlobalAdminAccess(principal) && !roles.has("course coordinator") && !roles.has("coordinator")) {
    throw new Error("Forbidden");
  }
  return { actorId: session.user.id, principal };
}

async function requireFinanceAdmin(): Promise<string> {
  const { data: session } = await auth.getSession();
  if (!session?.user) throw new Error("Unauthorized");
  const principal = await getConsolePrincipal(session.user.id);
  if (!hasGlobalAdminAccess(principal)) throw new Error("Forbidden");
  return session.user.id;
}

function isDuplicateScheduleConstraint(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  if (!("code" in error) || !("constraint" in error)) return false;
  return error.code === "23505"
    && error.constraint === "honorarium_lines_class_schedule_id_key";
}

export async function getHonorariumPageData(): Promise<{
  branches: Array<{ id: string; name: string }>;
  payouts: Array<{
    id: string;
    teacher_name: string;
    branch_name: string;
    period_start: string;
    period_end: string;
    amount: string;
    status: string;
    line_count: number;
  }>;
}> {
  const { principal } = await requireHonorariumCoordinator();
  const isGlobalAdmin = hasGlobalAdminAccess(principal);
  const [branches, payouts] = await Promise.all([
    pool.query(`
      SELECT id::text,name FROM branches
      WHERE is_active=true AND ($1::boolean OR id=ANY($2::bigint[]))
      ORDER BY name
    `, [isGlobalAdmin, principal.branches ?? []]),
    pool.query(`
      SELECT hp.id::text,COALESCE(u.name,hp.teacher_id) AS teacher_name,b.name AS branch_name,
        hp.period_start::text,hp.period_end::text,hp.amount::text,hp.status,
        COUNT(hl.id)::integer AS line_count
      FROM honorarium_payouts hp
      JOIN users u ON u.id=hp.teacher_id
      JOIN branches b ON b.id=hp.branch_id
      LEFT JOIN honorarium_lines hl ON hl.payout_id=hp.id
      WHERE $1::boolean OR hp.branch_id=ANY($2::bigint[])
      GROUP BY hp.id,u.name,b.name
      ORDER BY hp.period_start DESC,hp.id DESC
      LIMIT 200
    `, [isGlobalAdmin, principal.branches ?? []]),
  ]);
  return {
    branches: branches.rows as Array<{ id: string; name: string }>,
    payouts: payouts.rows as Array<{
      id: string;
      teacher_name: string;
      branch_name: string;
      period_start: string;
      period_end: string;
      amount: string;
      status: string;
      line_count: number;
    }>,
  };
}

export async function draftHonorariumPayouts(formData: FormData): Promise<void> {
  const { actorId, principal } = await requireHonorariumCoordinator();
  const branchId = String(formData.get("branch_id") ?? "");
  const periodStart = String(formData.get("period_start") ?? "");
  const periodEnd = String(formData.get("period_end") ?? "");
  if (!/^[1-9]\d*$/.test(branchId)) throw new Error("A valid branch is required");
  const periodError = validateHonorariumPeriod(periodStart, periodEnd);
  if (periodError) throw new Error(periodError);
  if (!hasCoordinatorBranchAccess(principal, branchId)) {
    throw new Error("Forbidden: branch is outside your assigned scope");
  }

  try {
    await withActorTransaction(pool, actorId, async client => {
      const classes = await client.query(`
        SELECT cs.id::text,cs.teacher_id,cs.rate_snapshot::text,
          CEIL(EXTRACT(EPOCH FROM (cs.ends_at-cs.starts_at))/60)::integer AS billable_minutes
        FROM class_schedules cs
        WHERE cs.branch_id=$1
          AND cs.status='confirmed'
          AND cs.deleted_at IS NULL
          AND (cs.starts_at AT TIME ZONE 'Asia/Dhaka')::date BETWEEN $2::date AND $3::date
        ORDER BY cs.teacher_id,cs.starts_at,cs.id
        FOR UPDATE OF cs
      `, [branchId, periodStart, periodEnd]);
      if (!classes.rows.length) {
        throw new Error("No confirmed classes are available for this branch and period");
      }

      const classRows = classes.rows as Array<{
        id: string;
        teacher_id: string | null;
        rate_snapshot: string | null;
        billable_minutes: number;
      }>;
      const validClasses = classRows.map(classRow => {
        if (!classRow.teacher_id) throw new Error(`Confirmed class ${classRow.id} has no teacher`);
        if (classRow.rate_snapshot === null) throw new Error(`Confirmed class ${classRow.id} has no rate snapshot`);
        if (!Number.isInteger(classRow.billable_minutes) || classRow.billable_minutes <= 0) {
          throw new Error(`Confirmed class ${classRow.id} has an invalid duration`);
        }
        return {
          ...classRow,
          teacher_id: classRow.teacher_id,
          rate_snapshot: classRow.rate_snapshot,
        };
      });

      const scheduleIds = validClasses.map(row => row.id);
      const existing = await client.query(`
        SELECT class_schedule_id::text
        FROM honorarium_lines
        WHERE class_schedule_id=ANY($1::bigint[])
        FOR UPDATE
      `, [scheduleIds]);
      const duplicateIds = findDuplicateScheduleIds(
        scheduleIds,
        existing.rows.map((row: { class_schedule_id: string }) => row.class_schedule_id),
      );
      if (duplicateIds.length) {
        throw new Error(`Confirmed class already has a payout line: ${duplicateIds.join(", ")}`);
      }

      const byTeacher = new Map<string, typeof validClasses>();
      for (const classRow of validClasses) {
        const teacherId = classRow.teacher_id;
        const teacherClasses = byTeacher.get(teacherId) ?? [];
        teacherClasses.push(classRow);
        byTeacher.set(teacherId, teacherClasses);
      }

      for (const [teacherId, teacherClasses] of byTeacher) {
        const total = calculateHonorariumTotal(
          teacherClasses.map(row => row.rate_snapshot),
        );
        const payout = await client.query(`
          INSERT INTO honorarium_payouts(
            teacher_id,branch_id,period_start,period_end,amount,status,drafted_by
          )
          VALUES($1,$2,$3,$4,$5,'draft',$6)
          RETURNING id::text,teacher_id,branch_id::text,period_start::text,period_end::text,
            amount::text,status,drafted_by,drafted_at::text
        `, [teacherId, branchId, periodStart, periodEnd, total, actorId]);
        const payoutId = payout.rows[0].id as string;
        for (const classRow of teacherClasses) {
          await client.query(`
            INSERT INTO honorarium_lines(
              payout_id,class_schedule_id,amount,rate_snapshot,billable_minutes
            )
            VALUES($1,$2,$3,$3,$4)
          `, [payoutId, classRow.id, classRow.rate_snapshot, classRow.billable_minutes]);
        }
        await client.query(`
          INSERT INTO honorarium_payout_audit(payout_id,actor_id,action,new_values)
          VALUES($1,$2,'drafted',$3::jsonb)
        `, [
          payoutId,
          actorId,
          JSON.stringify({ ...payout.rows[0], line_count: teacherClasses.length }),
        ]);
      }
    });
  } catch (error) {
    if (isDuplicateScheduleConstraint(error)) {
      throw new Error("A confirmed class was added to another payout while this draft was being saved; no payout was created");
    }
    throw error;
  }
  revalidatePath("/staff/honorariums");
}

export async function getHonorariumApprovalData(): Promise<Array<{
  id: string;
  teacher_name: string;
  branch_name: string;
  period_start: string;
  period_end: string;
  amount: string;
  status: string;
  line_count: number;
  approver_name: string | null;
  approved_at: string | null;
  approval_reason: string | null;
}>> {
  const { data: session } = await auth.getSession();
  if (!session?.user) throw new Error("Unauthorized");
  const principal = await getConsolePrincipal(session.user.id);
  if (!hasGlobalAdminAccess(principal)) throw new Error("Forbidden");
  const result = await pool.query(`
    SELECT hp.id::text,COALESCE(u.name,hp.teacher_id) AS teacher_name,b.name AS branch_name,
      hp.period_start::text,hp.period_end::text,hp.amount::text,hp.status,
      COUNT(hl.id)::integer AS line_count,approver.name AS approver_name,
      hp.approved_at::text,hp.approval_reason
    FROM honorarium_payouts hp
    JOIN users u ON u.id=hp.teacher_id
    JOIN branches b ON b.id=hp.branch_id
    LEFT JOIN honorarium_lines hl ON hl.payout_id=hp.id
    LEFT JOIN users approver ON approver.id=hp.approved_by
    GROUP BY hp.id,u.name,b.name,approver.name
    ORDER BY hp.period_start DESC,hp.id DESC
    LIMIT 200
  `);
  return result.rows as Array<{
    id: string;
    teacher_name: string;
    branch_name: string;
    period_start: string;
    period_end: string;
    amount: string;
    status: string;
    line_count: number;
    approver_name: string | null;
    approved_at: string | null;
    approval_reason: string | null;
  }>;
}

export async function approveHonorariumPayout(formData: FormData): Promise<void> {
  const actorId = await requireFinanceAdmin();
  const id = String(formData.get("id") ?? "");
  const reason = String(formData.get("reason") ?? "").trim();
  if (!/^[1-9]\d*$/.test(id)) throw new Error("A valid payout ID is required");
  const approvalError = validateHonorariumApproval(reason);
  if (approvalError) throw new Error(approvalError);

  await withActorTransaction(pool, actorId, async client => {
    const current = await client.query(`
      SELECT id::text,status,approved_by,approval_reason
      FROM honorarium_payouts WHERE id=$1 FOR UPDATE
    `, [id]);
    const previous = current.rows[0] as {
      id: string;
      status: string;
      approved_by: string | null;
      approval_reason: string | null;
    } | undefined;
    if (!previous) throw new Error("Honorarium payout not found");
    if (previous.status !== "draft") throw new Error("Only draft honorarium payouts can be approved");

    const updated = await client.query(`
      UPDATE honorarium_payouts
      SET status='approved',approved_by=$1,approved_at=now(),approval_reason=$2
      WHERE id=$3 AND status='draft'
      RETURNING id::text,status,approved_by,approved_at::text,approval_reason
    `, [actorId, reason, id]);
    if (!updated.rows[0]) throw new Error("Honorarium approval did not update a draft payout");
    await client.query(`
      INSERT INTO honorarium_payout_audit(
        payout_id,actor_id,action,reason,previous_values,new_values
      )
      VALUES($1,$2,'approved',$3,$4::jsonb,$5::jsonb)
    `, [id, actorId, reason, JSON.stringify(previous), JSON.stringify(updated.rows[0])]);
  });
  revalidatePath("/admin/honorariums");
  revalidatePath("/staff/honorariums");
}
