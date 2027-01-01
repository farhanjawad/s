"use server";

import { Pool } from "pg";
import { auth } from "../auth/server";
import { hasSurfaceRole } from "./access";
import { getConsolePrincipal } from "./principal";

const connectionString = process.env.DATABASE_POOLER_URL;
if (!connectionString) throw new Error("DATABASE_POOLER_URL is required");
const pool = new Pool({ connectionString });

async function requireStaff(): Promise<void> {
  const { data: session } = await auth.getSession();
  if (!session?.user) throw new Error("Unauthorized");
  const principal = await getConsolePrincipal(session.user.id);
  const roles = new Set(principal.roles.map(role => role.trim().toLowerCase()));
  if (!hasSurfaceRole(principal, "admin") && !roles.has("office staff") && !roles.has("staff")) throw new Error("Forbidden");
}

export async function createInstallmentPlan(formData: FormData): Promise<void> {
  await requireStaff();
  const enrollmentId = String(formData.get("enrollment_id") ?? "");
  const dueDates = formData.getAll("due_on").map(String);
  const amounts = formData.getAll("amount").map(value => Number(String(value)));
  if (!enrollmentId || !dueDates.length || dueDates.length !== amounts.length || amounts.some(amount => !Number.isFinite(amount) || amount < 0)) {
    throw new Error("Enrollment and sequential due dates/amounts are required");
  }
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("DELETE FROM installments WHERE enrollment_id=$1", [enrollmentId]);
    for (let index = 0; index < dueDates.length; index += 1) {
      await client.query(
        "INSERT INTO installments(enrollment_id,seq,due_on,amount,status) VALUES($1,$2,$3,$4,'scheduled')",
        [enrollmentId, index + 1, dueDates[index], amounts[index]],
      );
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
