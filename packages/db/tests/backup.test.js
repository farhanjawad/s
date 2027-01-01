const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

test('mock backup creates a traceable encrypted dump and upload marker', async () => {
  const outputDir = fs.mkdtempSync(path.join(os.tmpdir(), 'scientica-backup-'));
  process.argv = ['node', 'backup.mjs', '--mock-external', '--mock-upload', `--output-dir=${outputDir}`, '--timestamp=20270101T000000Z'];
  const { runBackup } = await import('../scripts/backup.mjs');
  const result = await runBackup();
  assert.equal(path.basename(result.encrypted), 'scientica-20270101T000000Z.dump.gpg');
  assert.ok(fs.existsSync(result.encrypted));
  assert.ok(fs.existsSync(`${result.encrypted}.uploaded`));
});
