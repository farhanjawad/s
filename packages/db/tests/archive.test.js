const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

test('mock archive exports both tables and creates upload markers', async () => {
  const outputDir = fs.mkdtempSync(path.join(os.tmpdir(), 'scientica-archive-'));
  process.argv = ['node', 'archive.mjs', '--year=2025', '--mock-external', '--mock-upload', `--output-dir=${outputDir}`];
  const { runArchiveCli } = await import('../scripts/archive.mjs');
  await runArchiveCli();
  assert.ok(fs.existsSync(path.join(outputDir, '2025-activity_log.ndjson.gz.uploaded')));
  assert.ok(fs.existsSync(path.join(outputDir, '2025-omr_responses.ndjson.gz.uploaded')));
});
