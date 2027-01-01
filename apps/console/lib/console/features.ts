export type ConsoleSurface = "admin" | "staff" | "teacher";

export type Phase1Feature = {
  id: string;
  label: string;
  surface: ConsoleSurface;
  href: string;
  roles: readonly string[];
};

export const phase1Features: readonly Phase1Feature[] = [
  { id: "admin.academic-sessions", label: "Academic sessions", surface: "admin", href: "/admin/academic-sessions", roles: ["admin", "director"] },
  { id: "admin.branches", label: "Branches", surface: "admin", href: "/admin/branches", roles: ["admin", "director"] },
  { id: "admin.courses", label: "Courses and bundles", surface: "admin", href: "/admin/courses", roles: ["admin", "director"] },
  { id: "admin.batches", label: "Batches", surface: "admin", href: "/admin/batches", roles: ["admin", "director", "course coordinator", "coordinator"] },
  { id: "admin.schedules", label: "Schedules", surface: "admin", href: "/admin/schedules", roles: ["admin", "director", "course coordinator", "coordinator"] },
  { id: "admin.expenses", label: "Expense approvals", surface: "admin", href: "/admin/expenses", roles: ["admin", "director"] },
  { id: "admin.honorariums", label: "Honorarium approvals", surface: "admin", href: "/admin/honorariums", roles: ["admin", "director"] },
  { id: "admin.notices", label: "Notices", surface: "admin", href: "/admin/notices", roles: ["admin", "director", "office staff", "staff", "course coordinator", "coordinator"] },
  { id: "staff.leads", label: "Lead tracker", surface: "staff", href: "/staff/leads", roles: ["office staff", "staff"] },
  { id: "staff.admissions", label: "Admissions", surface: "staff", href: "/staff/admissions", roles: ["office staff", "staff"] },
  { id: "staff.enrollments", label: "Enrollments", surface: "staff", href: "/staff/enrollments", roles: ["office staff", "staff"] },
  { id: "staff.payments", label: "Payments", surface: "staff", href: "/staff/payments", roles: ["office staff", "staff"] },
  { id: "staff.attendance", label: "QR attendance", surface: "staff", href: "/staff/attendance", roles: ["office staff", "staff"] },
  { id: "staff.omr-review", label: "OMR review", surface: "staff", href: "/staff/omr-review", roles: ["office staff", "staff"] },
  { id: "staff.handouts", label: "Handouts", surface: "staff", href: "/staff/handouts", roles: ["office staff", "staff"] },
  { id: "staff.pdfs", label: "Receipts and cards", surface: "staff", href: "/staff/pdfs", roles: ["office staff", "staff"] },
  { id: "staff.expenses", label: "Expenses", surface: "staff", href: "/staff/expenses", roles: ["office staff", "staff", "course coordinator", "coordinator"] },
  { id: "staff.honorariums", label: "Honorariums", surface: "staff", href: "/staff/honorariums", roles: ["course coordinator", "coordinator"] },
  { id: "staff.notices", label: "Notices", surface: "staff", href: "/staff/notices", roles: ["office staff", "staff", "course coordinator", "coordinator"] },
  { id: "teacher.notes", label: "Class notes", surface: "teacher", href: "/teacher/notes", roles: ["teacher"] },
  { id: "teacher.questions", label: "Question bank", surface: "teacher", href: "/teacher/questions", roles: ["teacher"] },
  { id: "teacher.reports", label: "Question error reports", surface: "teacher", href: "/teacher/reports", roles: ["teacher"] },
  { id: "teacher.exams", label: "Exam builder", surface: "teacher", href: "/teacher/exams", roles: ["teacher"] },
  { id: "teacher.marks", label: "Written marks", surface: "teacher", href: "/teacher/marks", roles: ["teacher"] },
  { id: "teacher.master-classes", label: "Master Classes", surface: "teacher", href: "/teacher/master-classes", roles: ["teacher"] },
  { id: "teacher.qa", label: "Q&A", surface: "teacher", href: "/teacher/qa", roles: ["teacher"] },
  { id: "teacher.inquiries", label: "Inquiries", surface: "teacher", href: "/teacher/inquiries", roles: ["teacher"] },
] as const;

function normalize(value: string): string {
  return value.trim().toLowerCase();
}

export function getEnabledFeatureIds(): ReadonlySet<string> {
  const flags = process.env.PHASE1_FEATURE_FLAGS?.trim();
  if (!flags) {
    return new Set(phase1Features.map(feature => feature.id));
  }
  if (normalize(flags) === "none") {
    return new Set();
  }
  return new Set(flags.split(",").map(normalize).filter(Boolean));
}

export function getEnabledFeatures(
  surface: ConsoleSurface,
  roles: readonly string[],
): readonly Phase1Feature[] {
  const enabledIds = getEnabledFeatureIds();
  const normalizedRoles = new Set(roles.map(normalize));
  return phase1Features.filter(feature =>
    feature.surface === surface
    && enabledIds.has(feature.id)
    && feature.roles.some(role => normalizedRoles.has(normalize(role))),
  );
}
