"use server";

import { Pool } from "pg";
import { auth } from "../auth/server";
import { hasSurfaceRole } from "./access";
import { getConsolePrincipal } from "./principal";

const connectionString = process.env.DATABASE_POOLER_URL;
if (!connectionString) throw new Error("DATABASE_POOLER_URL is required");
const pool = new Pool({ connectionString });

export type ReconciliationRecord = {
  enrollment_id: string;
  net_fee: string;
  paid_total: string;
  due_total: string;
};

async function requireStaff(): Promise<void> {
  const { data: session } = await auth.getSession();
  if (!session?.user) throw new Error("Unauthorized");
  const principal = await getConsolePrincipal(session.user.id);
  const roles = new Set(principal.roles.map(role => role.trim().toLowerCase()));
  if (!hasSurfaceRole(principal, "admin") && !roles.has("office staff") && !roles.has("staff")) throw new Error("Forbidden");
}

export async function getReconciliation(month: string): Promise<ReconciliationRecord[]> {
  await requireStaff();
  const monthStart = /^\d{4}-\d{2}$/.test(month) ? `${month}-01` : month;
  const result = await pool.query(`
    SELECT eb.enrollment_id::text,eb.net_fee::text,eb.paid_total::text,
      (eb.net_fee-eb.paid_total)::text AS due_total
    FROM enrollment_balances eb
    JOIN enrollments e ON e.id=eb.enrollment_id
    WHERE e.enrolled_on >= ($1::date)
      AND e.enrolled_on < (($1::date) + interval '1 month')
    ORDER BY eb.enrollment_id
  `, [monthStart]);
  return result.rows as ReconciliationRecord[];
}
