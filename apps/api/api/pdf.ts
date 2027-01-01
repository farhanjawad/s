import { spawn } from 'node:child_process';
import fs from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import path from 'node:path';

const defaultContent = 'বাংলা যুক্তবর্ণ এবং স্বরচিহ্ন পরীক্ষা';

function runTypst(args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn('/tmp/scientica-pdf/typst', args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let stderr = '';
    child.stderr.on('data', chunk => { stderr += chunk.toString(); });
    child.on('error', reject);
    child.on('close', code => code === 0 ? resolve() : reject(new Error(`Typst render failed (${code}): ${stderr}`)));
  });
}

export default async function handler(request: IncomingMessage, response: ServerResponse): Promise<void> {
  try {
    const url = new URL(request.url ?? '/', `http://${request.headers.host ?? 'localhost'}`);
    const content = url.searchParams.get('content') ?? defaultContent;
    const runtimeDir = '/tmp/scientica-pdf';
    const fontDir = path.join(runtimeDir, 'fonts');
    fs.mkdirSync(fontDir, { recursive: true });
    fs.writeFileSync(path.join(runtimeDir, 'typst'), fs.readFileSync(path.join(__dirname, 'assets', 'typst')), { mode: 0o755 });
    fs.chmodSync(path.join(runtimeDir, 'typst'), 0o755);
    fs.writeFileSync(path.join(fontDir, 'Kalpurush.ttf'), fs.readFileSync(path.join(__dirname, 'assets', 'Kalpurush.ttf')));
    fs.writeFileSync(path.join(runtimeDir, 'bangla.typ'), fs.readFileSync(path.join(__dirname, 'assets', 'bangla.typ')));
    const outputPath = path.join(runtimeDir, 'preview.pdf');
    await runTypst([
      'compile',
      '--font-path', fontDir,
      '--input', `content=${content}`,
      path.join(runtimeDir, 'bangla.typ'),
      outputPath,
    ]);
    const pdf = fs.readFileSync(outputPath);
    response.statusCode = 200;
    response.setHeader('content-type', 'application/pdf');
    response.setHeader('cache-control', 'no-store');
    response.end(pdf);
  } catch (error) {
    console.error('Bangla PDF preview failed', error);
    response.statusCode = 500;
    response.setHeader('content-type', 'application/json');
    response.end(JSON.stringify({ error: 'Bangla PDF preview failed' }));
  }
}
