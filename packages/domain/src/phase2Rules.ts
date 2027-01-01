export type QuestionState = 'draft' | 'in_review' | 'approved' | 'archived';
export type ExamSetName = 'A' | 'B' | 'C' | 'D';

export function canTransitionQuestion(
  from: QuestionState,
  to: QuestionState,
): boolean {
  return (
    (from === 'draft' && to === 'in_review') ||
    (from === 'in_review' && to === 'approved') ||
    (from === 'approved' && to === 'archived')
  );
}

export function validateWrittenMarks(
  marks: number,
  maximum: number,
  precision: number = 2,
): boolean {
  if (!Number.isFinite(marks) || !Number.isFinite(maximum)) return false;
  if (marks < 0 || marks > maximum) return false;
  const scale = 10 ** precision;
  return Math.round(marks * scale) / scale === marks;
}

export function validateExamSetSelection(
  selectedNames: readonly ExamSetName[],
  nextName: ExamSetName,
): boolean {
  if (!['A', 'B', 'C', 'D'].includes(nextName)) return false;
  return selectedNames.length === 0 || !selectedNames.includes(nextName);
}

