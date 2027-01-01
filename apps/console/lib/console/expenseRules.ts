export type ExpenseInput = {
  categoryId: string;
  branchId: string;
  amount: string;
  expenseDate: string;
  description: string;
};

function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function isPositiveMoney(value: string): boolean {
  const match = /^(\d{1,10})(?:\.(\d{1,2}))?$/.exec(value.trim());
  if (!match) return false;
  const minorUnits = BigInt(match[1]) * 100n + BigInt((match[2] ?? "").padEnd(2, "0"));
  return minorUnits > 0n;
}

export function validateExpenseInput(input: ExpenseInput): string | null {
  if (!/^[1-9]\d*$/.test(input.categoryId)) return "A valid expense category is required";
  if (!/^[1-9]\d*$/.test(input.branchId)) return "A valid branch is required";
  if (!isPositiveMoney(input.amount)) return "Amount must be greater than zero with at most two decimals";
  if (!isValidDate(input.expenseDate)) return "A valid expense date is required";
  if (!input.description.trim()) return "Expense description is required";
  return null;
}

export function validateExpenseApproval(input: {
  status: string;
  submittedBy: string | null;
  actorId: string;
  reason: string;
}): string | null {
  if (input.status !== "pending") return "Only pending expenses can be approved";
  if (input.submittedBy === input.actorId) return "Expense submitters cannot approve their own expenses";
  if (!input.reason.trim() || input.reason.length > 1000) {
    return "Approval reason is required and must be at most 1000 characters";
  }
  return null;
}
