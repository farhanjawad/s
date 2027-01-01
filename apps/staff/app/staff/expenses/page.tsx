import { ExpenseEditor } from "@scientica/console/components/ExpenseEditor";
import { getExpensePageData } from "@scientica/console/lib/console/expenseActions";

export const dynamic = "force-dynamic";

export default async function ExpensesPage() {
  const data = await getExpensePageData();
  return (
    <section>
      <h1>Expenses</h1>
      <ExpenseEditor {...data} />
    </section>
  );
}
