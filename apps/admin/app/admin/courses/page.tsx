import { CourseCatalogEditor } from "@scientica/console/components/CourseCatalogEditor";
import { getCourseCatalog } from "@scientica/console/lib/console/courseActions";

export const dynamic = "force-dynamic";

export default async function CoursesPage() {
  const catalog = await getCourseCatalog();
  return (
    <section>
      <h1>Courses, subjects, and bundles</h1>
      <CourseCatalogEditor {...catalog} />
    </section>
  );
}
