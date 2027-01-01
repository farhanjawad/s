export type CourseInput = {
  name: string;
  type: "program" | "subject" | "bundle";
  academicSessionId: string;
  baseFee: string;
};

export function validateCourseInput(input: CourseInput): string | null {
  if (!input.name.trim()) return "Course name is required";
  if (!input.academicSessionId) return "Academic session is required";
  if (!["program", "subject", "bundle"].includes(input.type)) return "Invalid course type";
  const baseFee = Number(input.baseFee);
  if (!Number.isFinite(baseFee) || baseFee < 0) return "Base fee must be non-negative";
  return null;
}

export function validateBundleSubjects(subjectIds: readonly string[]): string | null {
  if (subjectIds.length < 2) return "A bundle requires at least two subjects";
  if (new Set(subjectIds).size !== subjectIds.length) return "Duplicate constituent subject";
  return null;
}
