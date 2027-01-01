import { BatchEditor } from "@scientica/console/components/BatchEditor";
import { getBatchCatalog } from "@scientica/console/lib/console/batchActions";

export const dynamic = "force-dynamic";

export default async function BatchesPage() {
  const catalog = await getBatchCatalog();
  return (
    <section>
      <h1>Batches and assignments</h1>
      <BatchEditor {...catalog} />
    </section>
  );
}
