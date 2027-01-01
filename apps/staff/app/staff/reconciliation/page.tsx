import { ReconciliationEditor } from "@scientica/console/components/ReconciliationEditor";

export const dynamic = "force-dynamic";

export default function ReconciliationPage() {
  return (
    <section>
      <h1>Financial reconciliation</h1>
      <ReconciliationEditor />
    </section>
  );
}
