const assert = require('node:assert/strict');
const test = require('node:test');
const { sanitizeMarkdown, sanitizeKaTeX } = require('../dist/sanitize.js');

test('sanitizeMarkdown removes raw HTML and scripts', () => {
  assert.equal(sanitizeMarkdown('<script>alert(1)</script><b>safe</b>'), 'safe');
  assert.equal(sanitizeMarkdown('<!-- hidden -->visible'), 'visible');
});

test('sanitizeKaTeX removes unsafe commands', () => {
  assert.equal(sanitizeKaTeX('\\href{https://bad.test}{x} + \\htmlClass{bad}{x}'), '{https://bad.test}{x} + {bad}{x}');
  assert.equal(sanitizeKaTeX('x^2 + y^2'), 'x^2 + y^2');
});
