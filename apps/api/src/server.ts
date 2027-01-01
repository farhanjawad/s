import { createServer } from 'node:http';
import { createPublicKey } from 'node:crypto';
import path from 'node:path';
import { config } from 'dotenv';
import { Pool } from 'pg';
import { createOmrPutUrlSigner } from './storage.js';
import { handleApiRequest } from './apiHandler.js';
import type { ApiDependencies } from './apiHandler.js';
import { readPhase3FeatureFlags } from './phase3FeatureFlags.js';
import {
  desktopCorsHeaders,
  isAllowedDesktopPreflight,
  parseDesktopCorsOrigins,
} from './desktopCors.js';

config({ path: path.resolve(process.cwd(), '..', '..', '.env.local') });
config({ path: path.resolve(process.cwd(), '.env') });

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required to start apps/api`);
  return value;
}

const pool = new Pool({ connectionString: required('DATABASE_POOLER_URL') });
const privateKeyPem = required('QR_SIGNING_PRIVATE_KEY').replace(/\\n/g, '\n');
const publicKeyPem = createPublicKey(privateKeyPem).export({ type: 'spki', format: 'pem' }).toString();
const qrKeyId = required('QR_SIGNING_KEY_ID');
const signer = createOmrPutUrlSigner({
  endpoint: required('AWS_ENDPOINT_URL_S3'),
  region: required('AWS_REGION'),
  accessKeyId: required('AWS_ACCESS_KEY_ID'),
  secretAccessKey: required('AWS_SECRET_ACCESS_KEY'),
  bucket: required('NEON_ASSETS_BUCKET'),
});
const uploaderUserId = process.env.DESKTOP_UPLOADER_USER_ID;
const desktopCorsOrigins = parseDesktopCorsOrigins(process.env.DESKTOP_CORS_ORIGINS);
const dependencies: ApiDependencies = {
  connect: () => pool.connect(),
  desktopBearerToken: required('DESKTOP_BEARER_TOKEN'),
  privateKeyPem,
  qrKeyId,
  publicKeyPem,
  ...(uploaderUserId ? { uploaderUserId } : {}),
  signPutUrl: signer,
  featureFlags: readPhase3FeatureFlags(process.env),
};

const server = createServer(async (incoming, outgoing) => {
  const origin = typeof incoming.headers.origin === 'string' ? incoming.headers.origin : undefined;
  const corsHeaders = desktopCorsHeaders(origin, desktopCorsOrigins);
  const requestUrl = new URL(incoming.url ?? '/', `http://${incoming.headers.host ?? 'localhost'}`);

  if (incoming.method === 'OPTIONS' && requestUrl.pathname.startsWith('/api/')) {
    const requestedMethod = incoming.headers['access-control-request-method'];
    if (!isAllowedDesktopPreflight(origin, requestedMethod, desktopCorsOrigins)) {
      outgoing.writeHead(403, { ...corsHeaders, 'content-type': 'application/json' });
      outgoing.end(JSON.stringify({ error: 'Desktop CORS preflight denied' }));
      return;
    }
    outgoing.writeHead(204, corsHeaders);
    outgoing.end();
    return;
  }

  try {
    const chunks: Buffer[] = [];
    let size = 0;
    for await (const chunk of incoming) {
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      size += buffer.length;
      if (size > 1_048_576) {
        outgoing.writeHead(413, { ...corsHeaders, 'content-type': 'application/json' });
        outgoing.end(JSON.stringify({ error: 'Request body is too large' }));
        return;
      }
      chunks.push(buffer);
    }
    const headers = new Headers();
    for (const [name, value] of Object.entries(incoming.headers)) {
      if (Array.isArray(value)) headers.set(name, value.join(', '));
      else if (value) headers.set(name, value);
    }
    const requestInit: RequestInit = {
      method: incoming.method ?? 'GET',
      headers,
    };
    if (size) requestInit.body = new Uint8Array(Buffer.concat(chunks));
    const request = new Request(`http://${incoming.headers.host ?? 'localhost'}${incoming.url ?? '/'}`, requestInit);
    const response = await handleApiRequest(request, dependencies);
    outgoing.writeHead(response.status, {
      ...Object.fromEntries(response.headers.entries()),
      ...corsHeaders,
    });
    outgoing.end(Buffer.from(await response.arrayBuffer()));
  } catch (error) {
    console.error('API transport failed', error);
    if (!outgoing.headersSent) {
      outgoing.writeHead(500, { ...corsHeaders, 'content-type': 'application/json' });
    }
    outgoing.end(JSON.stringify({ error: 'Internal server error' }));
  }
});

const port = Number(process.env.PORT ?? '8787');
server.listen(port, () => console.log(`Scientica API listening on port ${port}`));

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    server.close(() => {
      void pool.end();
    });
  });
}
