export type PrintTemplateIdentity = {
  serialNo: string;
  qrToken: string;
};

export type QuestionBank = Readonly<Record<string, string>>;

export function parseQuestionBank(value: string): QuestionBank {
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    throw new Error('Question bank must be valid JSON');
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Question bank must be a JSON object keyed by exam-set question ID');
  }

  const bank: Record<string, string> = {};
  for (const [questionId, body] of Object.entries(parsed)) {
    if (!/^[1-9][0-9]*$/.test(questionId) || typeof body !== 'string' || !body.trim()) {
      throw new Error('Question bank entries require a numeric question ID and non-empty text body');
    }
    bank[questionId] = body;
  }
  return bank;
}

export function renderOrderedQuestionBank(
  questionIds: readonly string[],
  questionBank: QuestionBank,
): string {
  if (questionIds.length === 0 || new Set(questionIds).size !== questionIds.length) {
    throw new Error('Reserved question order must contain unique question IDs');
  }
  return questionIds.map((questionId, index) => {
    const body = questionBank[questionId];
    if (!body?.trim()) {
      throw new Error(`Question bank is missing reserved question ID ${questionId}`);
    }
    return `Question ${index + 1}\n${body}`;
  }).join('\n\n');
}

export function renderQuestionTemplate(
  template: string,
  identity: PrintTemplateIdentity,
  questionBody: string,
): string {
  return template
    .replaceAll('{{SERIAL_NO}}', identity.serialNo)
    .replaceAll('{{QR_TOKEN}}', identity.qrToken)
    .replaceAll('{{QUESTION_BODY}}', questionBody);
}

export function renderOmrTemplate(
  template: string,
  identity: PrintTemplateIdentity,
  rollBubbles: string,
  answerBubbles: string,
): string {
  return template
    .replaceAll('{{SERIAL_NO}}', identity.serialNo)
    .replaceAll('{{QR_TOKEN}}', identity.qrToken)
    .replaceAll('{{ROLL_BUBBLES}}', rollBubbles)
    .replaceAll('{{ANSWER_BUBBLES}}', answerBubbles);
}
