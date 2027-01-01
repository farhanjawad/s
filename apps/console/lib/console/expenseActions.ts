"use server";

import { revalidatePath } from "next/cache";
import { Pool } from "pg";
import { auth } from "../auth/server";
import {
  hasBranchAccess,
  hasGlobalAdminAccess,
  hasSurfaceRole,
} from "./access";
import {
  validateExpenseApproval,
  validateExpenseInput,
} from "./expenseRules";
import { getConsolePrincipal } from "./principal";
import { withActorTransaction } from "./withActorTransaction";

const connectionString = process.env.DATABASE_POOLER_URL;
if (!connectionString) throw new Error("DATABASE_POOLER_URL is required");
const pool = new Pool({ connectionString });

type ExpensePrincipal = {
  actorId: string;
  principal: Awaited<ReturnType<typeof getConsolePrincipal>>;
};

async function requireExpenseStaff(): Promise<ExpensePrincipal> {
  const { data: session } = await auth.getSession();
  if (!session?.user) throw new Error("Unauthorized");
  const principal = await getConsolePrincipal(session.user.id);
  if (!hasSurfaceRole(principal, "staff") && !hasGlobalAdminAccess(principal)) {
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

export async function getExpensePageData(): Promise<{
  branches: Array<{ id: string; name: string }>;
  categories: Array<{ id: string; name: string }>;
  expenses: Array<{
    id: string;
    branch_name: string;
    category_name: string;
    amount: string;
    expense_date: string;
    description: string;
    status: string;
    submitted_by: string;
    approver_name: string | null;
    approved_at: string | null;
    approval_reason: string | null;
  }>;
  canApprove: boolean;
}> {
  const { principal } = await requireExpenseStaff();
  const isGlobalAdmin = hasGlobalAdminAccess(principal);
  const branchIds = principal.branches ?? [];
  const [branches, categories, expenses] = await Promise.all([
    pool.query(`
      SELECT id::text,name FROM branches
      WHERE is_active=true AND ($1::boolean OR id=ANY($2::bigint[]))
      ORDER BY name
    `, [isGlobalAdmin, branchIds]),
    pool.query("SELECT id::text,name FROM expense_categories ORDER BY name"),
    pool.query(`
      SELECT e.id::text,b.name AS branch_name,ec.name AS category_name,e.amount::text,
        e.expense_date::text,e.note AS description,e.status,e.submitted_by,
        approver.name AS approver_name,e.approved_at::text,e.approval_reason
      FROM expenses e
      JOIN branches b ON b.id=e.branch_id
      JOIN expense_categories ec ON ec.id=e.category_id
      LEFT JOIN users approver ON approver.id=e.approved_by
      WHERE $1::boolean OR e.branch_id=ANY($2::bigint[])
      ORDER BY e.expense_date DESC,e.id DESC
      LIMIT 200
    `, [isGlobalAdmin, branchIds]),
  ]);
  return {
    branches: branches.rows as Array<{ id: string; name: string }>,
    categories: categories.rows as Array<{ id: string; name: string }>,
    expenses: expenses.rows as Array<{
      id: string;
      branch_name: string;
      category_name: string;
      amount: string;
      expense_date: string;
      description: string;
      status: string;
      submitted_by: string;
      approver_name: string | null;
      approved_at: string | null;
      approval_reason: string | null;
    }>,
    canApprove: isGlobalAdmin,
  };
}

export async function submitExpense(formData: FormData): Promise<void> {
  const { actorId, principal } = await requireExpenseStaff();
  const input = {
    categoryId: String(formData.get("category_id") ?? ""),
    branchId: String(formData.get("branch_id") ?? ""),
    amount: String(formData.get("amount") ?? "").trim(),
    expenseDate: String(formData.get("expense_date") ?? ""),
    description: String(formData.get("description") ?? "").trim(),
  };
  const validationError = validateExpenseInput(input);
  if (validationError) throw new Error(validationError);
  if (!hasBranchAccess(principal, input.branchId)) {
    throw new Error("Forbidden: branch is outside your assigned scope");
  }
  if (input.description.length > 2000) throw new Error("Expense description is too long");

  await withActorTransaction(pool, actorId, async client => {
    const category = await client.query(
      "SELECT id FROM expense_categories WHERE id=$1",
      [input.categoryId],
    );
    if (!category.rows[0]) throw new Error("Expense category not found");
    const expense = await client.query(`
      INSERT INTO expenses(branch_id,category_id,amount,submitted_by,note,expense_date,status)
      VALUES($1,$2,$3,$4,$5,$6,'pending')
      RETURNING id::text,branch_id::text,category_id::text,amount::text,expense_date::text,status
    `, [
      input.branchId,
      input.categoryId,
      input.amount,
      actorId,
      input.description,
      input.expenseDate,
    ]);
    await client.query(`
      INSERT INTO expense_audit(expense_id,actor_id,action,new_values)
      VALUES($1,$2,'submitted',$3::jsonb)
    `, [expense.rows[0].id, actorId, JSON.stringify(expense.rows[0])]);
  });
  revalidatePath("/staff/expenses");
}

export async function approveExpense(formData: FormData): Promise<void> {
  const actorId = await requireFinanceAdmin();
  const id = String(formData.get("id") ?? "");
  const reason = String(formData.get("reason") ?? "").trim();
  if (!/^[1-9]\d*$/.test(id)) throw new Error("A valid expense ID is required");

  await withActorTransaction(pool, actorId, async client => {
    const current = await client.query(`
      SELECT id::text,status,submitted_by,approved_by,approval_reason
      FROM expenses WHERE id=$1 FOR UPDATE
    `, [id]);
    const previous = current.rows[0] as {
      id: string;
      status: string;
      submitted_by: string | null;
      approved_by: string | null;
      approval_reason: string | null;
    } | undefined;
    if (!previous) throw new Error("Expense not found");
    const approvalError = validateExpenseApproval({
      status: previous.status,
      submittedBy: previous.submitted_by,
      actorId,
      reason,
    });
    if (approvalError) throw new Error(approvalError);

    const updated = await client.query(`
      UPDATE expenses
      SET status='approved',approved_by=$1,approved_at=now(),approval_reason=$2
      WHERE id=$3 AND status='pending'
      RETURNING id::text,status,approved_by,approved_at::text,approval_reason
    `, [actorId, reason, id]);
    if (!updated.rows[0]) throw new Error("Expense approval did not update a pending record");
    await client.query(`
      INSERT INTO expense_audit(expense_id,actor_id,action,reason,previous_values,new_values)
      VALUES($1,$2,'approved',$3,$4::jsonb,$5::jsonb)
    `, [id, actorId, reason, JSON.stringify(previous), JSON.stringify(updated.rows[0])]);
  });
  revalidatePath("/staff/expenses");
  revalidatePath("/admin/expenses");
}
