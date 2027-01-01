import {
  omrIngestSchema,
  omrUploadAuthorizationResponseSchema,
} from '@scientica/contracts';
import type { OutboxRecord } from './outbox.js';

type ScanPayload = ReturnType<typeof omrIngestSchema.parse>;

type Fetch = typeof fetch;
type ArchiveReader = (scanId: string) => Promise<ArrayBuffer>;

export function expectedOmrObjectKey(
  examId: string,
  printedPaperId: string,
  scanId: string,
): string {
  return `omr/${examId}/${printedPaperId}/${scanId}.webp`;
}

function scanPayload(record: OutboxRecord): ScanPayload {
  if (!record.payload || typeof record.payload !== 'object') {
    throw new Error('Outbox scan payload must be a JSON object');
  }
  const raw = record.payload as Record<string, unknown>;
  const neonObjectKey = expectedOmrObjectKey(
    String(raw.examId ?? ''),
    String(raw.printedPaperId ?? ''),
    record.scanId,
  );
  const parsed = omrIngestSchema.parse({ ...raw, scanId: record.scanId, neonObjectKey });
  if (parsed.localArchiveRef !== record.archiveRef) {
    throw new Error('Outbox archive reference does not match the scan payload');
  }
  return parsed;
}

async function responseError(response: Response, action: string): Promise<Error> {
  const detail = await response.text();
  return new Error(`${action} failed: ${response.status}${detail ? ` ${detail}` : ''}`);
}

export async function uploadOmrArchive(
  apiBaseUrl: string,
  bearerToken: string,
  record: OutboxRecord,
  readArchive: ArchiveReader,
  fetchImpl: Fetch = fetch,
): Promise<string> {
  const payload = scanPayload(record);
  const archive = await readArchive(record.scanId);
  if (archive.byteLength < 12) throw new Error('Archived WebP evidence is empty or incomplete');

  const authorizationResponse = await fetchImpl(
    `${apiBaseUrl.replace(/\/+$/, '')}/api/omr/uploads/authorize`,
    {
      method: 'POST',
      headers: {
        authorization: `Bearer ${bearerToken}`,
        'x-desktop-version': '0.1.0',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        scanId: record.scanId,
        examId: payload.examId,
        printedPaperId: payload.printedPaperId,
      }),
    },
  );
  if (!authorizationResponse.ok) {
    throw await responseError(authorizationResponse, 'OMR upload authorization');
  }
  const authorization = omrUploadAuthorizationResponseSchema.parse(
    await authorizationResponse.json(),
  );
  const expectedKey = expectedOmrObjectKey(
    payload.examId,
    payload.printedPaperId,
    record.scanId,
  );
  if (authorization.objectKey !== expectedKey || authorization.requiredContentType !== 'image/webp') {
    throw new Error('API returned OMR upload authorization for a mismatched object');
  }
  if (new URL(authorization.uploadUrl).protocol !== 'https:') {
    throw new Error('OMR upload URL must use HTTPS');
  }

  const uploadResponse = await fetchImpl(authorization.uploadUrl, {
    method: 'PUT',
    headers: { 'content-type': authorization.requiredContentType },
    body: archive,
  });
  if (!uploadResponse.ok) throw await responseError(uploadResponse, 'Neon Object Storage upload');
  return authorization.objectKey;
}

export async function ingestOmrScan(
  apiBaseUrl: string,
  bearerToken: string,
  record: OutboxRecord,
  neonObjectKey: string,
  fetchImpl: Fetch = fetch,
): Promise<void> {
  const payload = scanPayload(record);
  const expectedKey = expectedOmrObjectKey(
    payload.examId,
    payload.printedPaperId,
    record.scanId,
  );
  if (neonObjectKey !== expectedKey) {
    throw new Error('Neon object key does not match the scan identity');
  }
  const response = await fetchImpl(`${apiBaseUrl.replace(/\/+$/, '')}/api/omr/scans`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${bearerToken}`,
      'x-desktop-version': '0.1.0',
      'content-type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
  if (!response.ok) throw await responseError(response, 'OMR scan ingest');
}
