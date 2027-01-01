import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const root = path.resolve(new URL('../../..', import.meta.url).pathname.slice(1));
const vectors = JSON.parse(fs.readFileSync(path.join(root, 'packages/contracts/mulberry32-vectors.json'), 'utf8'));
const domain = await import(pathToFileURL(path.join(root, 'packages/domain/dist/mulberry32.js')).href);
const desktopSource = fs.readFileSync(path.join(root, 'apps/desktop/src/mulberry32.ts'), 'utf8');
const desktopJs = ts.transpileModule(desktopSource, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const desktopModule = { exports: {} };
new Function('exports', 'module', 'require', desktopJs)(desktopModule.exports, desktopModule, require);

test('domain and desktop Mulberry32 match shared golden vectors', () => {
  for (const [seed, expected] of Object.entries(vectors)) {
    const domainRandom = domain.mulberry32(Number(seed));
    const desktopRandom = desktopModule.exports.mulberry32(Number(seed));
    const domainOutput = Array.from({ length: expected.length }, () => domainRandom().toFixed(10));
    const desktopOutput = Array.from({ length: expected.length }, () => desktopRandom().toFixed(10));
    assert.deepEqual(domainOutput, expected);
    assert.deepEqual(desktopOutput, expected);
  }
});
