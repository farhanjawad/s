import { GuardianEditor } from "@scientica/console/components/GuardianEditor";
import { getGuardianLinks } from "@scientica/console/lib/console/guardianActions";

export const dynamic = "force-dynamic";

export default async function GuardiansPage() {
  const links = await getGuardianLinks();
  return (
    <section>
      <h1>Guardian links</h1>
      <GuardianEditor links={links} />
    </section>
  );
}
