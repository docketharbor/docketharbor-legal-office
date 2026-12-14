const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {test} = require('node:test');
const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root,file),'utf8');
test('app exposes isolated vault in its responsive navigation', () => {
  assert.match(read('index.html'), /<nav\b[\s\S]*?<a[^>]*href="document-vault\.html"[^>]*target="_blank"[^>]*rel="noopener noreferrer"/);
  assert.match(read('index.html'), /<meta name="viewport"/);
});
test('vault supports phone camera and document picker without remote scripts or data connection', () => {
  const vault = read('document-vault.html');
  assert.match(vault, /accept="image\/\*" capture="environment"/);
  assert.match(vault, /id="import-file" type="file"/);
  assert.match(vault, /connect-src 'none'/);
  assert.match(vault, /id="save-download"[^>]+hidden/);
  const sources = [...vault.matchAll(/<script[^>]+src="([^"]+)"/g)].map(m=>m[1]);
  assert.deepEqual(sources,['vault-crypto.js','document-vault.js']);
});
