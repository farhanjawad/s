"use server";

import { Pool } from "pg";
import { auth } from "../auth/server";
import { hasSurfaceRole } from "./access";
import { getConsolePrincipal } from "./principal";

const connectionString = process.env.DATABASE_POOLER_URL;
if (!connectionString) throw new Error("DATABASE_POOLER_URL is required");
const pool = new Pool({ connectionString });

export type PaymentRecord = {
  id: string;
  receipt_no: string;
  enrollment_id: string;
  branch_id: string;
  amount: string;
  kind: string;
  method: string;
  received_by: string | null;
  paid_at: string;
  note: string | null;
};

export type CashSummaryRecord = {
  branch_id: string;
  received_by: string | null;
  method: string;
  collection_date: string;
  amount: string;
};

async function requireStaff(): Promise<string> {
  const { data: session } = await auth.getSession();
  if (!session?.user) throw new Error("Unauthorized");
  const principal = await getConsolePrincipal(session.user.id);
  const roles = new Set(principal.roles.map(role => role.trim().toLowerCase()));
  if (!hasSurfaceRole(principal, "admin") && !roles.has("office staff") && !roles.has("staff")) throw new Error("Forbidden");
  return session.user.id;
}

export async function getPayments(): Promise<PaymentRecord[]> {
  await requireStaff();
  const result = await pool.query(`
    SELECT id::text,receipt_no,enrollment_id::text,branch_id::text,
      amount::text,kind,method,received_by,paid_at::text,note
    FROM student_payments ORDER BY paid_at DESC,id DESC LIMIT 200
  `);
  return result.rows as PaymentRecord[];
}

export async function postPayment(formData: FormData): Promise<void> {
  const actorId = await requireStaff();
  const receiptNo = String(formData.get("receipt_no") ?? "").trim();
  const enrollmentId = String(formData.get("enrollment_id") ?? "");
  const branchId = String(formData.get("branch_id") ?? "");
  const amount = Number(String(formData.get("amount") ?? ""));
  const method = String(formData.get("method") ?? "");
  const note = String(formData.get("note") ?? "").trim();
  if (!receiptNo || !enrollmentId || !branchId || !Number.isFinite(amount) || amount <= 0 || !["cash","bkash","nagad","bank","other"].includes(method)) {
    throw new Error("Receipt, enrollment, branch, positive amount, and valid method are required");
  }

  await pool.query(`
    INSERT INTO student_payments(receipt_no,enrollment_id,branch_id,amount,kind,method,
      received_by,paid_at,note)
    VALUES($1,$2,$3,$4,'payment',$5,$6,now(),NULLIF($7,''))
  `, [receiptNo, enrollmentId, branchId, amount, method, actorId, note]);
}

export async function reversePayment(formData: FormData): Promise<void> {
    const actorId = await requireStaff();
    const originalId = String(formData.get("original_id") ?? "");
    const receiptNo = String(formData.get("receipt_no") ?? "").trim();
    const note = String(formData.get("note") ?? "").trim();
    if (!originalId || !receiptNo) throw new Error("Original payment and reversal receipt are required");
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const original = await client.query(`
        SELECT id,enrollment_id,branch_id,amount,method,paid_at
        FROM student_payments WHERE id=$1 AND kind='payment' FOR UPDATE
      `, [originalId]);
      const row = original.rows[0] as {
        id: string;
        enrollment_id: string;
        branch_id: string;
        amount: string;
        method: string;
        paid_at: string;
      } | undefined;
      if (!row) throw new Error("Original payment not found");
      const sameDay = await client.query(`
        SELECT ((($1::timestamptz AT TIME ZONE 'Asia/Dhaka')::date) =
                ((now() AT TIME ZONE 'Asia/Dhaka')::date)) AS same_day
      `, [row.paid_at]);
      if (!sameDay.rows[0]?.same_day) throw new Error("Same-day reversal window expired; use Director-approved correction");
      await client.query(`
        INSERT INTO student_payments(receipt_no,enrollment_id,branch_id,amount,kind,
          reverses_payment_id,method,received_by,paid_at,note)
        VALUES($1,$2,$3,$4,'reversal',$5,$6,$7,now(),NULLIF($8,''))
      `, [receiptNo, row.enrollment_id, row.branch_id, row.amount, row.id, row.method, actorId, note]);
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
}
}

export async function correctionReversal(formData: FormData): Promise<void> {
      const { data: session } = await auth.getSession();
      if (!session?.user) throw new Error("Unauthorized");
      const principal = await getConsolePrincipal(session.user.id);
      const roles = new Set(principal.roles.map(role => role.trim().toLowerCase()));
      if (!roles.has("director")) throw new Error("Director approval required");
      const originalId = String(formData.get("original_id") ?? "");
      const receiptNo = String(formData.get("receipt_no") ?? "").trim();
      const reason = String(formData.get("reason") ?? "").trim();
      if (!originalId || !receiptNo || !reason) throw new Error("Original payment, receipt, and reason are required");
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const original = await client.query(`
          SELECT id,enrollment_id,branch_id,amount,method,paid_at
          FROM student_payments WHERE id=$1 AND kind='payment' FOR UPDATE
        `, [originalId]);
        const row = original.rows[0] as {
          id: string;
          enrollment_id: string;
          branch_id: string;
          amount: string;
          method: string;
          paid_at: string;
        } | undefined;
        if (!row) throw new Error("Original payment not found");
        const sameDay = await client.query(`
          SELECT ((($1::timestamptz AT TIME ZONE 'Asia/Dhaka')::date) =
                  ((now() AT TIME ZONE 'Asia/Dhaka')::date)) AS same_day
        `, [row.paid_at]);
        if (sameDay.rows[0]?.same_day) throw new Error("Use same-day reversal for a payment posted today");
        await client.query(`
          INSERT INTO student_payments(receipt_no,enrollment_id,branch_id,amount,kind,
            reverses_payment_id,method,received_by,approved_by,paid_at,note)
          VALUES($1,$2,$3,$4,'correction_reversal',$5,$6,$7,$8,now(),$9)
        `, [receiptNo, row.enrollment_id, row.branch_id, row.amount, row.id, row.method, session.user.id, session.user.id, reason]);
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally {
        client.release();
}
}

export async function getDailyCashSummary(date: string): Promise<CashSummaryRecord[]> {
  await requireStaff();
  const result = await pool.query(`
    SELECT branch_id::text,received_by,method,collection_date::text,amount::text
    FROM daily_collection_summary
    WHERE collection_date=$1
    ORDER BY branch_id,received_by,method
  `, [date]);
  return result.rows as CashSummaryRecord[];
}
