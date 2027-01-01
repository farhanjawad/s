import { EnrollmentEditor } from "@scientica/console/components/EnrollmentEditor";
import { getEnrollmentCatalog } from "@scientica/console/lib/console/enrollmentActions";

export const dynamic = "force-dynamic";

export default async function EnrollmentsPage() {
  const catalog = await getEnrollmentCatalog();
  return (
    <section>
      <h1>Enrollments</h1>
      <EnrollmentEditor {...catalog} />
    </section>
  );
}
