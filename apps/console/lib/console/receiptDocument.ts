export type ReceiptDocumentData = {
  receiptNo: string;
  studentName: string;
  rollNo: string;
  registrationNo: string;
  courseName: string;
  amount: string;
  method: string;
  paidAt: string;
  branchName: string;
  branchAddress: string | null;
};

function formatAmount(amount: string): string {
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(amount.trim());
  if (!match) throw new Error("Payment amount is not a valid decimal value");
  const whole = match[1].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const fractional = (match[2] ?? "").padEnd(2, "0");
  return `৳ ${whole}.${fractional}`;
}

export function buildReceiptContent(data: ReceiptDocumentData): string {
  const rows = [
    `রসিদ নম্বর: ${data.receiptNo}`,
    `শিক্ষার্থীর নাম: ${data.studentName}`,
    `রোল নম্বর: ${data.rollNo}`,
    `নিবন্ধন নম্বর: ${data.registrationNo}`,
    `কোর্স: ${data.courseName}`,
    `পদ্ধতি: ${data.method}`,
    `তারিখ: ${data.paidAt}`,
    `শাখা: ${data.branchName}`,
    ...(data.branchAddress ? [`ঠিকানা: ${data.branchAddress}`] : []),
    `মোট: ${formatAmount(data.amount)}`,
  ];

  return ["পেমেন্ট রসিদ", "", ...rows].join("\n");
}

export type StudentIdCardData = {
  studentName: string;
  rollNo: string;
  registrationNo: string;
  branchName: string;
};

export function buildStudentIdCardContent(data: StudentIdCardData): string {
  return [
    "STUDENT ID CARD",
    "",
    `Student: ${data.studentName}`,
    `Roll number: ${data.rollNo}`,
    `Registration number: ${data.registrationNo}`,
    `Branch: ${data.branchName}`,
    `QR identifier: ${data.rollNo}`,
  ].join("\n");
}

export type AdmitCardData = {
  studentName: string;
  rollNo: string;
  registrationNo: string;
  branchName: string;
  examTitle: string;
  examDate: string;
  venue: string;
};

export function buildAdmitCardContent(data: AdmitCardData): string {
  return [
    "ADMIT CARD",
    "",
    `Student: ${data.studentName}`,
    `Roll number: ${data.rollNo}`,
    `Registration number: ${data.registrationNo}`,
    `Branch: ${data.branchName}`,
    `Exam / activity: ${data.examTitle}`,
    `Date: ${data.examDate}`,
    `Venue: ${data.venue}`,
  ].join("\n");
}
