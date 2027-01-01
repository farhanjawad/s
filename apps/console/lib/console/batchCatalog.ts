export type BatchInput = {
  name: string;
  branchId: string;
  subjectId: string;
  academicSessionId: string;
  daysOfWeek: readonly string[];
  defaultStartTime: string;
  defaultEndTime: string;
  startsOn: string;
  endsOn: string;
};

export function validateBatchInput(input: BatchInput): string | null {
  if (!input.name.trim()) return "Batch name is required";
  if (!input.branchId || !input.subjectId || !input.academicSessionId) return "Branch, subject, and session are required";
  if (input.defaultStartTime && input.defaultEndTime && input.defaultEndTime <= input.defaultStartTime) return "End time must be after start time";
  if (input.startsOn && input.endsOn && input.endsOn < input.startsOn) return "End date must be on or after start date";
  return null;
}

export function validateActiveSubjectAssignment(existingSubjectIds: readonly string[], subjectId: string): string | null {
  if (existingSubjectIds.includes(subjectId)) return "This enrollment already has an active assignment for the subject";
  return null;
}
