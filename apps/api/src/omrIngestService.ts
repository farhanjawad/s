import { verifyQrPayload } from './printBatchService.js';

export type OmrClient = {
  query(sql: string, params?: unknown[]): Promise<{ rows: Array<Record<string, unknown>> }>;
};

export type OmrResponse = {
  examSetQuestionId: string;
  markedLabels: string[];
  readStatus: 'clear' | 'blank' | 'multiple' | 'unclear';
};

export type OmrIngestInput = {
  scanId: string;
  examId: string;
  printedPaperId: string;
  qrToken: string;
  detectedRollNo?: string | undefined;
  localArchiveRef: string;
  neonObjectKey: string;
  scannedAt: string;
  responses: OmrResponse[];
};

export function expectedOmrObjectKey(examId: string, printedPaperId: string, scanId: string): string {
  return `omr/${examId}/${printedPaperId}/${scanId}.webp`;
}

export async function buildOmrUploadAuthorization(
  input: { scanId: string; examId: string; printedPaperId: string },
  signPutUrl: (objectKey: string, contentType: 'image/webp', expiresSeconds: number) => Promise<string>,
  now = new Date(),
  expiresSeconds = 300,
): Promise<{ uploadUrl: string; objectKey: string; expiresAt: string; requiredContentType: 'image/webp' }> {
  if (!Number.isInteger(expiresSeconds) || expiresSeconds < 1 || expiresSeconds > 300) {
    throw new RangeError('OMR upload authorization expiry must be between 1 and 300 seconds');
  }
  const objectKey = expectedOmrObjectKey(input.examId, input.printedPaperId, input.scanId);
  const expiresAt = new Date(now.getTime() + expiresSeconds * 1000).toISOString();
  return {
    uploadUrl: await signPutUrl(objectKey, 'image/webp', expiresSeconds),
    objectKey,
    expiresAt,
    requiredContentType: 'image/webp',
  };
}

export async function ingestOmrScan(
  client: OmrClient,
  input: OmrIngestInput,
  uploaderId: string,
  publicKeyPem: string,
  trustedKeyIds: ReadonlySet<string>,
): Promise<{ scanDbId: string; status: 'queued' | 'needs_review' }> {
  if (!input.localArchiveRef.trim()) {
    throw Object.assign(new Error('Local archive reference is required'), { status: 400 });
  }
  const expectedKey = expectedOmrObjectKey(input.examId, input.printedPaperId, input.scanId);
  if (input.neonObjectKey !== expectedKey) {
    throw Object.assign(new Error('Neon object key mismatches the scan identity'), { status: 400 });
  }

  await client.query('BEGIN');
  try {
    const paper = await client.query(
      `SELECT id::text AS printed_paper_id, exam_id::text AS exam_id,
              exam_set_id::text AS exam_set_id, qr_token
       FROM printed_papers
       WHERE id = $1
       FOR UPDATE`,
      [input.printedPaperId],
    );
    const row = paper.rows[0];
    if (!row || String(row.exam_id) !== input.examId) {
      throw Object.assign(new Error('Printed paper identity mismatch'), { status: 400 });
    }
    let batchId = '';
    try {
      const encodedPayload = input.qrToken.split('.')[1];
      if (!encodedPayload) throw new Error('Missing QR payload');
      const payload = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString()) as { batchId?: string };
      batchId = payload.batchId ?? '';
    } catch {
      throw Object.assign(new Error('Invalid QR token payload'), { status: 400 });
    }
    const payloadCheck = verifyQrPayload(input.qrToken, publicKeyPem, trustedKeyIds, {
      examId: input.examId,
      examSetId: String(row.exam_set_id),
      batchId,
      printedPaperId: input.printedPaperId,
    });
    if (!payloadCheck.ok) {
      throw Object.assign(new Error(payloadCheck.error), { status: 400 });
    }
    if (String(row.qr_token) !== input.qrToken) {
      throw Object.assign(new Error('Printed paper QR mismatch'), { status: 400 });
    }
    const responseQuestionIds = input.responses.map(response => response.examSetQuestionId);
    if (new Set(responseQuestionIds).size !== responseQuestionIds.length) {
      throw Object.assign(new Error('OMR response question IDs must be unique'), { status: 400 });
    }
    if (responseQuestionIds.length > 0) {
      const questions = await client.query(
        `SELECT id::text AS exam_set_question_id
         FROM exam_set_questions
         WHERE exam_set_id = $1 AND id = ANY($2::bigint[])`,
        [String(row.exam_set_id), responseQuestionIds],
      );
      if (questions.rows.length !== responseQuestionIds.length) {
        throw Object.assign(new Error('OMR response question does not belong to the reserved exam set'), { status: 400 });
      }
    }

    const needsReview = input.responses.some(response =>
      response.readStatus === 'multiple' || response.readStatus === 'unclear');
    const status = needsReview ? 'needs_review' : 'queued';
    const scan = await client.query(
      `INSERT INTO omr_scans
         (exam_id, printed_paper_id, detected_roll_no, r2_webp_path,
          local_archive_ref, scanned_at, uploaded_by, status, scan_idempotency_key)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       ON CONFLICT (scan_idempotency_key)
       WHERE scan_idempotency_key IS NOT NULL
       DO UPDATE
       SET r2_webp_path = EXCLUDED.r2_webp_path,
           local_archive_ref = EXCLUDED.local_archive_ref,
           status = EXCLUDED.status
       RETURNING id::text AS scan_db_id`,
      [input.examId, input.printedPaperId, input.detectedRollNo ?? null,
        input.neonObjectKey, input.localArchiveRef, input.scannedAt, uploaderId,
        status, input.scanId],
    );
    const scanRow = scan.rows[0];
    if (!scanRow) {
      throw Object.assign(new Error('OMR scan persistence failed'), { status: 500 });
    }
    for (const response of input.responses) {
      await client.query(
        `INSERT INTO omr_responses
           (omr_scan_id, exam_set_question_id, marked_labels, read_status)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (omr_scan_id, exam_set_question_id) DO UPDATE
         SET marked_labels = EXCLUDED.marked_labels,
             read_status = EXCLUDED.read_status`,
        [String(scanRow.scan_db_id), response.examSetQuestionId,
          response.markedLabels, response.readStatus],
      );
    }
    await client.query('COMMIT');
    return { scanDbId: String(scanRow.scan_db_id), status };
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw error;
  }
}
