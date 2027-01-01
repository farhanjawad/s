const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { renderBanglaPdf } = require('../dist/render.js');

const fixture = JSON.parse(fs.readFileSync(path.join(__dirname, 'bangla-golden.json'), 'utf8'));

test('Bangla golden fixture preserves conjunct and vowel-sign code points', () => {
  for (const sample of fixture.samples) {
    assert.equal([...sample.content].some(char => char === '\u09CD'), true);
    assert.equal([...sample.content].some(char => ['\u09BF', '\u09C0', '\u09C7', '\u09C8'].includes(char)), true);
    assert.equal(sample.expected, sample.content);
  }
});

test('Typst render produces a valid PDF from a Bangla fixture', async () => {
  const output = path.join(__dirname, '.bangla-golden.pdf');
  await renderBanglaPdf(fixture.samples[0].content, output);
  const pdf = fs.readFileSync(output);
  assert.equal(pdf.subarray(0, 5).toString('ascii'), '%PDF-');
  assert.ok(pdf.length > 1000);
  fs.unlinkSync(output);
});
