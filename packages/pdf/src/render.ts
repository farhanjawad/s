import { spawn } from 'node:child_process';
import path from 'node:path';

export function renderBanglaPdf(content: string, outputPath: string): Promise<void> {
  const packageRoot = path.resolve(__dirname, '..');
  const typstBinary = process.platform === 'win32'
    ? path.join(packageRoot, 'assets', 'typst-win', 'typst-x86_64-pc-windows-msvc', 'typst.exe')
    : path.join(packageRoot, 'assets', 'typst-linux', 'typst-x86_64-unknown-linux-musl', 'typst');
  const fontPath = path.join(packageRoot, 'assets', 'fonts');
  const templatePath = path.join(packageRoot, 'templates', 'bangla.typ');
  return new Promise((resolve, reject) => {
    const child = spawn(typstBinary, [
      'compile',
      '--font-path', fontPath,
      '--input', `content=${content}`,
      templatePath,
      outputPath,
    ], { stdio: ['ignore', 'pipe', 'pipe'] });
    let stderr = '';
    child.stderr.on('data', chunk => { stderr += chunk.toString(); });
    child.on('error', reject);
    child.on('close', code => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`Typst render failed (${code}): ${stderr}`));
      }
    });
  });
}
