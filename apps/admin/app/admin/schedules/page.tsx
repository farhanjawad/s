import { ScheduleGenerator } from "@scientica/console/components/ScheduleGenerator";
import { getBatchCatalog } from "@scientica/console/lib/console/batchActions";

export const dynamic = "force-dynamic";

export default async function SchedulesPage() {
  const catalog = await getBatchCatalog();
  return (
    <section>
      <h1>Schedule generation</h1>
      <ScheduleGenerator batches={catalog.batchOptions} />
    </section>
  );
}
