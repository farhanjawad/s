import { omrIngestSchema, omrUploadAuthorizationSchema, printReserveSchema, printVoidReprintSchema } from '@scientica/contracts';
import type { PoolClient } from 'pg';
import { ingestOmrScan, buildOmrUploadAuthorization, expectedOmrObjectKey } from './omrIngestService.js';
import { reservePrintBatch, voidAndReprint } from './printBatchService.js';
import { validateDesktopRequest } from './desktopAuth.js';
import type { Phase3FeatureFlags } from './phase3FeatureFlags.js';

export type ApiDependencies = {
  connect: () => Promise<PoolClient>;
  desktopBearerToken: string;
  privateKeyPem: string;
  qrKeyId: string;
  publicKeyPem: string;
  uploaderUserId?: string;
  signPutUrl: (objectKey: string, contentType: 'image/webp', expiresSeconds: number) => Promise<string>;
  featureFlags: Phase3FeatureFlags;
  now?: () => Date;
};

function jsonResponse(body: unknown, status = 200): Response {
  return Response.json(body, { status });
}

async function parseJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw Object.assign(new Error('Invalid JSON request body'), { status: 400 });
  }
}

function authorize(request: Request, dependencies: ApiDependencies): Response | null {
  const result = validateDesktopRequest(
    request.headers.get('authorization'),
    request.headers.get('x-desktop-version'),
    dependencies.desktopBearerToken,
  );
  return result.ok ? null : jsonResponse({ error: result.error }, result.status);
}

async function withClient<T>(dependencies: ApiDependencies, callback: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await dependencies.connect();
  try {
    return await callback(client);
  } finally {
    client.release();
  }
}

export async function handleApiRequest(
  request: Request,
  dependencies: ApiDependencies,
): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname;
  try {
    const printBatchMatch = path.match(/^\/api\/print\/exams\/(\d+)\/batches$/);
    if (request.method === 'POST' && printBatchMatch) {
      const denied = authorize(request, dependencies);
      if (denied) return denied;
      if (!dependencies.featureFlags.printReservationsEnabled) {
        return jsonResponse({ error: 'Print reservations are disabled' }, 503);
      }
      const body = printReserveSchema.safeParse(await parseJson(request));
      if (!body.success || body.data.examId !== printBatchMatch[1]) {
        return jsonResponse({ error: 'Invalid print reservation' }, 400);
      }
      const result = await withClient(dependencies, client => reservePrintBatch(
        client,
        body.data,
        dependencies.privateKeyPem,
        dependencies.qrKeyId,
      ));
      return jsonResponse(result, 201);
    }

    const voidReprintMatch = path.match(/^\/api\/print\/papers\/(\d+)\/void-reprint$/);
    if (request.method === 'POST' && voidReprintMatch) {
      const denied = authorize(request, dependencies);
      if (denied) return denied;
      if (!dependencies.featureFlags.printReservationsEnabled) {
        return jsonResponse({ error: 'Print reservations are disabled' }, 503);
      }
      const printedPaperId = voidReprintMatch[1];
      if (!printedPaperId) return jsonResponse({ error: 'Invalid printed paper ID' }, 400);
      const body = printVoidReprintSchema.safeParse(await parseJson(request));
      if (!body.success) return jsonResponse({ error: 'A valid void reason is required' }, 400);
      const paper = await withClient(dependencies, client => voidAndReprint(
        client,
        printedPaperId,
        body.data.reason,
        dependencies.privateKeyPem,
        dependencies.qrKeyId,
      ));
      return jsonResponse(paper, 201);
    }

    const printStatusMatch = path.match(/^\/api\/print\/papers\/(\d+)\/printed$/);
    if (request.method === 'POST' && printStatusMatch) {
      const denied = authorize(request, dependencies);
      if (denied) return denied;
      const body = await parseJson(request) as { serialNo?: unknown; qrToken?: unknown };
      if (typeof body.serialNo !== 'string' || typeof body.qrToken !== 'string') {
        return jsonResponse({ error: 'Generated paper identity is required' }, 400);
      }
      const client = await dependencies.connect();
      try {
        await client.query('BEGIN');
        const paper = await client.query(
          `UPDATE printed_papers
           SET status = 'printed', printed_at = COALESCE(printed_at, now())
           WHERE id = $1 AND serial_no = $2 AND qr_token = $3 AND status = 'generated'
           RETURNING id::text AS printed_paper_id, status, printed_at::text AS printed_at`,
          [printStatusMatch[1], body.serialNo, body.qrToken],
        );
        if (paper.rows.length !== 1) {
          await client.query('ROLLBACK');
          return jsonResponse({ error: 'Reserved paper identity mismatch or invalid status' }, 409);
        }
        await client.query('COMMIT');
        return jsonResponse(paper.rows[0]);
      } catch (error) {
        await client.query('ROLLBACK').catch(() => undefined);
        throw error;
      } finally {
        client.release();
      }
    }

    if (request.method === 'POST' && path === '/api/omr/uploads/authorize') {
      const denied = authorize(request, dependencies);
      if (denied) return denied;
      if (!dependencies.featureFlags.omrIngestEnabled) {
        return jsonResponse({ error: 'OMR ingest is disabled' }, 503);
      }
      const body = omrUploadAuthorizationSchema.safeParse(await parseJson(request));
      if (!body.success || !/^\d+$/.test(body.data.examId) || !/^\d+$/.test(body.data.printedPaperId)) {
        return jsonResponse({ error: 'Invalid OMR upload authorization request' }, 400);
      }
      const objectKey = expectedOmrObjectKey(
        body.data.examId,
        body.data.printedPaperId,
        body.data.scanId,
      );
      const authorizedPaper = await withClient(dependencies, client => client.query(
        `SELECT id FROM printed_papers
         WHERE id = $1 AND exam_id = $2 AND status != 'voided'`,
        [body.data.printedPaperId, body.data.examId],
      ));
      if (authorizedPaper.rows.length !== 1) {
        return jsonResponse({ error: 'Unknown or mismatched printed paper' }, 404);
      }
      const authorization = await buildOmrUploadAuthorization(
        body.data,
        dependencies.signPutUrl,
        dependencies.now?.() ?? new Date(),
      );
      if (authorization.objectKey !== objectKey) {
        throw new Error('OMR upload object key construction changed unexpectedly');
      }
      return jsonResponse(authorization);
    }

    if (request.method === 'POST' && path === '/api/omr/scans') {
      const denied = authorize(request, dependencies);
      if (denied) return denied;
      if (!dependencies.featureFlags.omrIngestEnabled) {
        return jsonResponse({ error: 'OMR ingest is disabled' }, 503);
      }
      if (!dependencies.uploaderUserId) {
        return jsonResponse({ error: 'Desktop uploader identity is not configured' }, 503);
      }
      const body = omrIngestSchema.safeParse(await parseJson(request));
      if (!body.success) return jsonResponse({ error: 'Invalid OMR scan payload' }, 400);
      const uploaderUserId = dependencies.uploaderUserId;
      const result = await withClient(dependencies, client => ingestOmrScan(
        client,
        body.data,
        uploaderUserId,
        dependencies.publicKeyPem,
        new Set([dependencies.qrKeyId]),
      ));
      return jsonResponse(result, 201);
    }

    return jsonResponse({ error: 'Not found' }, 404);
  } catch (error) {
    if (error instanceof Error && 'status' in error && typeof error.status === 'number') {
      return jsonResponse({ error: error.message }, error.status);
    }
    console.error('API request failed', error);
    return jsonResponse({ error: 'Internal server error' }, 500);
  }
}
