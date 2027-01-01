import { TransferEditor } from "@scientica/console/components/TransferEditor";
import { getEnrollmentCatalog } from "@scientica/console/lib/console/enrollmentActions";
import { getBatchCatalog } from "@scientica/console/lib/console/batchActions";

export const dynamic = "force-dynamic";

export default async function TransfersPage() {
  const [enrollmentCatalog, batchCatalog] = await Promise.all([getEnrollmentCatalog(), getBatchCatalog()]);
  return (
    <section>
      <h1>One-subject transfers</h1>
      <TransferEditor enrollments={enrollmentCatalog.enrollments} batches={batchCatalog.batchOptions} subjects={batchCatalog.subjects} />
    </section>
  );
}
