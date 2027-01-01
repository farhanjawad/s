import { HonorariumApprovalQueue } from "@scientica/console/components/HonorariumApprovalQueue";
import { getHonorariumApprovalData } from "@scientica/console/lib/console/honorariumActions";

export const dynamic = "force-dynamic";

export default async function AdminHonorariumsPage() {
  const payouts = await getHonorariumApprovalData();
  return (
    <section>
      <h1>Honorarium approvals</h1>
      <HonorariumApprovalQueue payouts={payouts} />
    </section>
  );
}
