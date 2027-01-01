import { createVerify } from 'node:crypto';

export function verifyOfflineQr(
  token: string,
  publicKeyPem: string,
  trustedKeyIds: ReadonlySet<string>,
  expected: { examId: string; examSetId: string; batchId: string; printedPaperId: string },
): { ok: true } | { ok: false; error: string } {
  const [keyId, payload, signature] = token.split('.');
  if (!keyId || !payload || !signature) return { ok: false, error: 'Invalid QR token format' };
  if (!trustedKeyIds.has(keyId)) return { ok: false, error: 'Untrusted QR signing key' };
  let decoded: Record<string, string>;
  try {
    decoded = JSON.parse(Buffer.from(payload, 'base64url').toString()) as Record<string, string>;
  } catch {
    return { ok: false, error: 'Invalid QR payload' };
  }
  const verifier = createVerify('RSA-SHA256');
  verifier.update(payload);
  if (!verifier.verify(publicKeyPem, Buffer.from(signature, 'base64url'))) {
    return { ok: false, error: 'Invalid QR signature' };
  }
  if (
    decoded.keyId !== keyId
    || decoded.examId !== expected.examId
    || decoded.examSetId !== expected.examSetId
    || decoded.batchId !== expected.batchId
    || decoded.printedPaperId !== expected.printedPaperId
  ) {
    return { ok: false, error: 'QR identity mismatch' };
  }
  return { ok: true };
}
