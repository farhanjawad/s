import { ClassEditor } from "@scientica/console/components/ClassEditor";
import { getClasses } from "@scientica/console/lib/console/classActions";

export const dynamic = "force-dynamic";

export default async function ClassesPage() {
  const classes = await getClasses();
  return (
    <section>
      <h1>Class confirmation and status</h1>
      <ClassEditor classes={classes} />
    </section>
  );
}
