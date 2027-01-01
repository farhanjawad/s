import { ExpenseEditor } from "@scientica/console/components/ExpenseEditor";
import { getExpensePageData } from "@scientica/console/lib/console/expenseActions";

export const dynamic = "force-dynamic";

export default async function AdminExpensesPage() {
  const data = await getExpensePageData();
  return (
    <section>
      <h1>Expense approvals</h1>
      <ExpenseEditor {...data} canSubmit={false} />
    </section>
  );
}
