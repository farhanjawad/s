export type LiveExamQuestion = {
  questionId: string;
  position: number;
  body: string;
  options: Array<{ label: string; body: string }>;
};

export function projectLiveSnapshot(snapshot: unknown, questionId: string, position: number): LiveExamQuestion {
  const record = snapshot && typeof snapshot === "object" ? snapshot as Record<string, unknown> : {};
  const rawOptions = Array.isArray(record.options) ? record.options : [];
  return {
    questionId,
    position,
    body: typeof record.body_md === "string" ? record.body_md : "Question",
    options: rawOptions
      .filter((option): option is Record<string, unknown> => Boolean(option && typeof option === "object"))
      .map(option => ({
        label: typeof option.label === "string" ? option.label : "",
        body: typeof option.body_md === "string" ? option.body_md : "",
      }))
      .filter(option => option.label && option.body),
  };
}
