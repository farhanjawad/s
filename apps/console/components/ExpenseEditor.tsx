import {
  approveExpense,
  submitExpense,
} from "../lib/console/expenseActions";

type ExpenseEditorProps = {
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
  canSubmit?: boolean;
};

export function ExpenseEditor({
  branches,
  categories,
  expenses,
  canApprove,
  canSubmit = true,
}: ExpenseEditorProps) {
  return (
    <section>
      {canSubmit ? (
        <>
          <h2>Submit expense</h2>
          <form action={submitExpense} style={{ display: "grid", gap: "8px", maxWidth: "520px" }}>
            <label>
              Branch
              <select name="branch_id" required>
                {branches.map(branch => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
              </select>
            </label>
            <label>
              Category
              <select name="category_id" required>
                {categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}
              </select>
            </label>
            <label>Amount<input name="amount" inputMode="decimal" pattern="[0-9]+([.][0-9]{1,2})?" required /></label>
            <label>Date<input name="expense_date" type="date" required /></label>
            <label>Description<textarea name="description" maxLength={2000} required /></label>
            <button type="submit">Submit for approval</button>
          </form>
        </>
      ) : null}

      <h2>Expenses</h2>
      {expenses.map(expense => (
        <article key={expense.id} style={{ borderTop: "1px solid #ddd", padding: "12px 0" }}>
          <h3>{expense.category_name} — {expense.amount}</h3>
          <p>{expense.branch_name} · {expense.expense_date} · {expense.status}</p>
          <p>{expense.description}</p>
          {expense.approver_name ? (
            <p>Approved by {expense.approver_name} at {expense.approved_at}; reason: {expense.approval_reason}</p>
          ) : null}
          {canApprove && expense.status === "pending" ? (
            <form action={approveExpense} style={{ display: "grid", gap: "8px", maxWidth: "520px" }}>
              <input type="hidden" name="id" value={expense.id} />
              <label>Approval reason<textarea name="reason" maxLength={1000} required /></label>
              <button type="submit">Approve expense</button>
            </form>
          ) : null}
        </article>
      ))}
    </section>
  );
}
