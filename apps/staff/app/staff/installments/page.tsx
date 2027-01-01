import { InstallmentEditor } from "@scientica/console/components/InstallmentEditor";
import { getEnrollmentCatalog } from "@scientica/console/lib/console/enrollmentActions";

export const dynamic = "force-dynamic";

export default async function InstallmentsPage() {
  const catalog = await getEnrollmentCatalog();
  return (
    <section>
      <h1>Unified installment plans</h1>
      <InstallmentEditor enrollments={catalog.enrollments} />
    </section>
  );
}
