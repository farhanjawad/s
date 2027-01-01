import { buttonClass } from "@scientica/ui/primitives";

export function ReceiptDownload() {
  return (
    <form action="/api/staff/pdfs/receipt" method="get" style={{ display: "grid", gap: "8px", maxWidth: "420px" }}>
      <label>
        Payment ID
        <input name="paymentId" inputMode="numeric" pattern="[1-9][0-9]*" required />
      </label>
      <button className={buttonClass} type="submit">Generate Bangla receipt PDF</button>
      <button className={buttonClass} type="submit" formAction="/api/staff/pdfs/print?kind=receipt">Browser print receipt</button>
    </form>
  );
}

export function StudentIdDownload() {
  return (
    <form action="/api/staff/pdfs/id-card" method="get" style={{ display: "grid", gap: "8px", maxWidth: "420px" }}>
      <label>
        Student ID
        <input name="studentId" inputMode="numeric" pattern="[1-9][0-9]*" required />
      </label>
      <button className={buttonClass} type="submit">Generate student ID card</button>
      <button className={buttonClass} type="submit" formAction="/api/staff/pdfs/print?kind=id-card">Browser print ID card</button>
    </form>
  );
}

export function AdmitCardDownload() {
  return (
    <form action="/api/staff/pdfs/admit-card" method="get" style={{ display: "grid", gap: "8px", maxWidth: "420px" }}>
      <label>
        Student ID
        <input name="studentId" inputMode="numeric" pattern="[1-9][0-9]*" required />
      </label>
      <label>
        Exam ID
        <input name="examId" inputMode="numeric" pattern="[1-9][0-9]*" required />
      </label>
      <button className={buttonClass} type="submit">Generate admit card</button>
      <button className={buttonClass} type="submit" formAction="/api/staff/pdfs/print?kind=admit-card">Browser print admit card</button>
    </form>
  );
}
