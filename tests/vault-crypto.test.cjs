'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { seal, open, MAX_BYTES, MAX_PACKAGE_BYTES } = require('../vault-crypto.js');

const secret = 'correct horse scanner sample';
const document = {
  name: 'Intake – sample.pdf',
  type: 'application/pdf',
  bytes: new Uint8Array(Buffer.from('%PDF-1.7\nprivate fixture only\n'))
};

test('round trips exact document bytes and keeps metadata and content out of plaintext', async () => {
  const encrypted = await seal(document, secret);
  assert.ok(encrypted instanceof Uint8Array);
  assert.equal(Buffer.from(encrypted.subarray(0, 4)).toString(), 'DHV1');
  const blob = Buffer.from(encrypted);
  for (const s of [document.name, document.type, 'private fixture only', secret]) assert.ok(!blob.includes(s));
  assert.deepEqual(await open(encrypted, secret), document);
});

test('uses fresh randomness and rejects wrong passwords and tampering', async () => {
  const file = await seal(document, secret);
  const again = await seal(document, secret);
  assert.notDeepEqual(file.subarray(4, 32), again.subarray(4, 32));
  await assert.rejects(open(file, 'not the correct passphrase'), /cannot open/i);
  for (const offset of [0, 4, 20, 32, file.length - 1]) {
    const bad = file.slice();
    bad[offset] ^= 1;
    await assert.rejects(open(bad, secret), /cannot open/i);
  }
  await assert.rejects(open(file.subarray(0, 33), secret), /cannot open/i);
});

test('rejects empty, oversized, unsafe metadata and weak new passphrases', async () => {
  await assert.rejects(seal({...document, bytes:new Uint8Array()}, secret), /size/i);
  await assert.rejects(seal({...document, bytes:new Uint8Array(MAX_BYTES + 1)}, secret), /size/i);
  for (const name of ['../unsafe.pdf', 'C:\\bad.pdf', '.','test\u0000.pdf']) {
    await assert.rejects(seal({...document, name}, secret), /filename/i);
  }
  await assert.rejects(seal({...document,type:'text/html; script'},secret), /type/i);
  await assert.rejects(seal(document, 'short'), /passphrase/i);
  await assert.rejects(open(new Uint8Array(MAX_PACKAGE_BYTES + 1), secret), /cannot open/i);
});

test('supports non-ASCII passphrases consistently without normalizing them', async () => {
  const passphrase = 'local café phrase 🔒';
  const file = await seal({...document,type:''}, passphrase);
  assert.equal((await open(file, passphrase)).type, 'application/octet-stream');
  await assert.rejects(open(file, passphrase.normalize('NFD')), /cannot open/i);
});
