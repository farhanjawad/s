import crypto from 'node:crypto';

function decodeBase64Url(value: string): Buffer {
  return Buffer.from(value.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
}

function bodyClaimMatches(claim: string, rawBody: Buffer): boolean {
  const normalized = claim.replace(/^sha256:/i, '');
  const digest = crypto.createHash('sha256').update(rawBody).digest();
  const candidates = [
    digest.toString('hex'),
    digest.toString('base64'),
    digest.toString('base64url'),
  ];
  return candidates.includes(normalized);
}

export function verifyQStashSignature(
  rawBody: Buffer,
  signature: string,
  currentPublicKey: string,
  nextPublicKey?: string,
): boolean {
  const parts = signature.split('.');
  if (parts.length !== 3) {
    return false;
  }
  const [headerPart, payloadPart, signaturePart] = parts;
  const header = JSON.parse(decodeBase64Url(headerPart!).toString('utf8')) as { alg?: string };
  const payload = JSON.parse(decodeBase64Url(payloadPart!).toString('utf8')) as {
    iss?: string;
    exp?: number;
    body?: string;
  };
  if (header.alg !== 'RS256' || payload.iss !== 'Upstash' || typeof payload.exp !== 'number') {
    return false;
  }
  if (payload.exp < Math.floor(Date.now() / 1000)) {
    return false;
  }
  if (typeof payload.body !== 'string' || !bodyClaimMatches(payload.body, rawBody)) {
    return false;
  }
  const signingInput = `${headerPart}.${payloadPart}`;
  const signatureBuffer = decodeBase64Url(signaturePart!);
  const keys = nextPublicKey ? [currentPublicKey, nextPublicKey] : [currentPublicKey];
  return keys.some(key => crypto.verify('RSA-SHA256', Buffer.from(signingInput), key, signatureBuffer));
}
