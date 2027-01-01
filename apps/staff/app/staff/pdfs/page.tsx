import {
  AdmitCardDownload,
  ReceiptDownload,
  StudentIdDownload,
} from "@scientica/console/components/ReceiptDownload";

export const dynamic = "force-dynamic";

export default function PdfsPage() {
  return (
    <section>
      <h1>Receipts and cards</h1>
      <h2>Payment receipt</h2>
      <ReceiptDownload />
      <h2>Student ID card</h2>
      <StudentIdDownload />
      <h2>Admit card</h2>
      <AdmitCardDownload />
    </section>
  );
}
