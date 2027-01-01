import { createSign, createVerify, randomInt, randomUUID } from 'node:crypto';
import { shuffleWithSeed } from '@scientica/domain/mulberry32';

export type PrintClient = {
  query(sql: string, params?: unknown[]): Promise<{ rows: Array<Record<string, unknown>> }>;
};

export type PrintReservation = {
  examId: string;
  examSetId: string;
  quantity: number;
};

export type ReservedPaper = {
  printedPaperId: string;
  serialNo: string;
  shuffleSeed: number;
  qrToken: string;
  orderedExamSetQuestionIds: string[];
};

async function getOrderedQuestionIds(
  client: PrintClient,
  examSetId: string,
): Promise<string[]> {
  const result = await client.query(
    `SELECT id::text AS exam_set_question_id
     FROM exam_set_questions
     WHERE exam_set_id = $1
     ORDER BY position ASC, id ASC`,
    [examSetId],
  );
  return result.rows.map(row => String(row.exam_set_question_id));
}

export function signQrPayload(
  payload: Record<string, string>,
  privateKeyPem: string,
  keyId: string,
): string {
  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = createSign('RSA-SHA256')
    .update(encodedPayload)
    .sign(privateKeyPem, 'base64');
  return `${keyId}.${encodedPayload}.${signature.replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')}`;
}

export function verifyQrPayload(
  token: string,
  publicKeyPem: string,
  trustedKeyIds: ReadonlySet<string>,
  expected: { examId: string; examSetId: string; batchId: string; printedPaperId: string },
): { ok: true } | { ok: false; error: string } {
  const parts = token.split('.');
  if (parts.length !== 3) return { ok: false, error: 'Invalid QR token format' };
  const [keyId, encodedPayload, encodedSignature] = parts;
  if (!keyId || !trustedKeyIds.has(keyId)) {
    return { ok: false, error: 'Untrusted QR signing key' };
  }
  if (!encodedPayload || !encodedSignature) {
    return { ok: false, error: 'Invalid QR token format' };
  }
  let payload: Record<string, string>;
  try {
    payload = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString()) as Record<string, string>;
  } catch {
    return { ok: false, error: 'Invalid QR token payload' };
  }
  const verifier = createVerify('RSA-SHA256');
  verifier.update(encodedPayload);
  if (!verifier.verify(publicKeyPem, Buffer.from(encodedSignature, 'base64url'))) {
    return { ok: false, error: 'Invalid QR signature' };
  }
  if (
    payload.keyId !== keyId
    || payload.examId !== expected.examId
    || payload.examSetId !== expected.examSetId
    || payload.batchId !== expected.batchId
    || payload.printedPaperId !== expected.printedPaperId
  ) {
    return { ok: false, error: 'QR identity mismatch' };
  }
  return { ok: true };
}

export async function reservePrintBatch(
  client: PrintClient,
  input: PrintReservation,
  privateKeyPem: string,
  keyId: string,
): Promise<{ batchId: string; papers: ReservedPaper[] }> {
  if (!Number.isInteger(input.quantity) || input.quantity < 1 || input.quantity > 500) {
    throw Object.assign(new Error('Invalid requested paper count'), { status: 400 });
  }

  await client.query('BEGIN');
  try {
    const selectedSet = await client.query(
      `SELECT e.id::text AS exam_id, es.id::text AS exam_set_id
       FROM exams e
       JOIN exam_sets es ON es.exam_id = e.id
       WHERE e.id = $1 AND es.id = $2 AND es.is_selected = true
       FOR UPDATE OF e, es`,
      [input.examId, input.examSetId],
    );
    if (selectedSet.rows.length !== 1) {
      throw Object.assign(new Error('Invalid exam or selected exam set'), { status: 400 });
    }
    const questionIds = await getOrderedQuestionIds(client, input.examSetId);
    if (questionIds.length === 0) {
      throw Object.assign(new Error('Selected exam set has no questions'), { status: 400 });
    }

    const batchId = randomUUID();
    const papers: ReservedPaper[] = [];
    for (let index = 1; index <= input.quantity; index += 1) {
      const serialNo = `P-${input.examId}-${input.examSetId}-${batchId}-${String(index).padStart(4, '0')}`;
      const shuffleSeed = randomInt(0, 2_147_483_647);
      const pendingQrToken = `pending-${batchId}-${index}`;
      const inserted = await client.query(
        `INSERT INTO printed_papers
           (exam_id, exam_set_id, serial_no, shuffle_seed, qr_token, status)
         VALUES ($1, $2, $3, $4, $5, 'generated')
         RETURNING id::text AS printed_paper_id, serial_no, shuffle_seed::integer AS shuffle_seed`,
        [input.examId, input.examSetId, serialNo, shuffleSeed, pendingQrToken],
      );
      const row = inserted.rows[0];
      if (!row) {
        throw Object.assign(new Error('Printed paper reservation failed'), { status: 500 });
      }
      const printedPaperId = String(row.printed_paper_id);
      const qrToken = signQrPayload({
        keyId,
        examId: input.examId,
        examSetId: input.examSetId,
        batchId,
        printedPaperId,
        serialNo,
      }, privateKeyPem, keyId);
      await client.query(
        'UPDATE printed_papers SET qr_token = $1 WHERE id = $2',
        [qrToken, printedPaperId],
      );
      papers.push({
        printedPaperId,
        serialNo,
        shuffleSeed,
        qrToken,
        orderedExamSetQuestionIds: shuffleWithSeed(questionIds, shuffleSeed),
      });
    }
    await client.query('COMMIT');
    return { batchId, papers };
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw error;
  }
}

export async function voidAndReprint(
  client: PrintClient,
  printedPaperId: string,
  reason: string,
  privateKeyPem: string,
  keyId: string,
): Promise<ReservedPaper> {
  if (!reason.trim()) {
    throw Object.assign(new Error('A void reason is required'), { status: 400 });
  }

  await client.query('BEGIN');
  try {
    const original = await client.query(
      `SELECT id::text AS printed_paper_id, exam_id::text AS exam_id,
              exam_set_id::text AS exam_set_id, serial_no, status
       FROM printed_papers
       WHERE id = $1
       FOR UPDATE`,
      [printedPaperId],
    );
    if (original.rows.length !== 1) {
      throw Object.assign(new Error('Printed paper not found'), { status: 404 });
    }
    const row = original.rows[0];
    if (!row) {
      throw Object.assign(new Error('Printed paper not found'), { status: 404 });
    }
    if (row.status === 'voided') {
      throw Object.assign(new Error('Printed paper is already voided'), { status: 409 });
    }
    const questionIds = await getOrderedQuestionIds(client, String(row.exam_set_id));
    if (questionIds.length === 0) {
      throw Object.assign(new Error('Selected exam set has no questions'), { status: 409 });
    }

    await client.query(
      `UPDATE printed_papers
       SET status = 'voided', voided_reason = $1
       WHERE id = $2`,
      [reason.trim(), printedPaperId],
    );

    const batchId = randomUUID();
    const serialNo = `P-R-${printedPaperId}-${batchId}`;
    const shuffleSeed = randomInt(0, 2_147_483_647);
    const inserted = await client.query(
      `INSERT INTO printed_papers
         (exam_id, exam_set_id, serial_no, shuffle_seed, qr_token, status, reprint_of_id)
       VALUES ($1, $2, $3, $4, $5, 'generated', $6)
       RETURNING id::text AS printed_paper_id`,
      [String(row.exam_id), String(row.exam_set_id), serialNo, shuffleSeed,
        `pending-${batchId}`, printedPaperId],
    );
    const replacement = inserted.rows[0];
    if (!replacement) {
      throw Object.assign(new Error('Replacement paper creation failed'), { status: 500 });
    }
    const replacementId = String(replacement.printed_paper_id);
    const qrToken = signQrPayload({
      keyId,
      examId: String(row.exam_id),
      examSetId: String(row.exam_set_id),
      batchId,
      printedPaperId: replacementId,
      serialNo,
    }, privateKeyPem, keyId);
    await client.query(
      'UPDATE printed_papers SET qr_token = $1 WHERE id = $2',
      [qrToken, replacementId],
    );
    await client.query('COMMIT');
    return {
      printedPaperId: replacementId,
      serialNo,
      shuffleSeed,
      qrToken,
      orderedExamSetQuestionIds: shuffleWithSeed(questionIds, shuffleSeed),
    };
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw error;
  }
}
