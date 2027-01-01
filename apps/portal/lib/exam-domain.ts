export type ExamAnswerState = {
  questionId: string;
  selectedLabels: string[];
  isFlagged: boolean;
};

export function negativeMarkEstimate(params: {
  previewAllowed: boolean;
  earnedMarks: number;
  wrongAnswers: number;
  negativeMarkPerWrong: number;
  missedMarks: number;
}) {
  if (!params.previewAllowed) return null;
  return {
    earnedMarks: params.earnedMarks,
    missedMarks: params.missedMarks,
    negativeMarkLost: params.wrongAnswers * params.negativeMarkPerWrong,
  };
}

export function calculateWeakTopics(
  rows: Array<{ topicId: string; topicName: string; attemptCount: number; score: number }>,
): Array<{ topicId: string; topicName: string; evidence: "insufficient" | "adequate"; score: number }> {
  return rows
    .map((row) => ({
      topicId: row.topicId,
      topicName: row.topicName,
      evidence: row.attemptCount >= 3 ? ("adequate" as const) : ("insufficient" as const),
      score: row.score,
    }))
    .filter((row) => row.evidence === "adequate");
}

export function calculateWindowRanking(
  rows: Array<{ studentId: string; score: number }>,
  windowClosed: boolean,
  rankingPublished: boolean,
): Array<{ studentId: string; rank: number }> {
  if (!windowClosed || !rankingPublished) return [];
  return [...rows]
    .sort((left, right) => right.score - left.score)
    .map((row, index) => ({ studentId: row.studentId, rank: index + 1 }));
}

export type ExamWindowState = "before_window" | "eligible" | "after_window";

export function evaluateExamWindow(
  now: Date,
  startsAt: string | null,
  endsAt: string | null,
): ExamWindowState {
  if (startsAt && now.getTime() < Date.parse(startsAt)) return "before_window";
  if (endsAt && now.getTime() >= Date.parse(endsAt)) return "after_window";
  return "eligible";
}
