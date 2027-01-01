import { PaymentEditor } from "@scientica/console/components/PaymentEditor";
import { CashSummary } from "@scientica/console/components/CashSummary";
import { getPayments } from "@scientica/console/lib/console/paymentActions";
import { getEnrollmentCatalog } from "@scientica/console/lib/console/enrollmentActions";

export const dynamic = "force-dynamic";

export default async function PaymentsPage() {
  const [payments, catalog] = await Promise.all([getPayments(), getEnrollmentCatalog()]);
  return (
    <section>
      <h1>Payments</h1>
      <PaymentEditor payments={payments} enrollments={catalog.enrollments} />
      <CashSummary />
    </section>
  );
}
