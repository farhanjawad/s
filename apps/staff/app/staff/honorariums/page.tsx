import { HonorariumEditor } from "@scientica/console/components/HonorariumEditor";
import { getHonorariumPageData } from "@scientica/console/lib/console/honorariumActions";

export const dynamic = "force-dynamic";

export default async function HonorariumsPage() {
  const data = await getHonorariumPageData();
  return (
    <section>
      <h1>Honorariums</h1>
      <HonorariumEditor {...data} />
    </section>
  );
}
