/* DocketHarbor vault v1: DHV1 | 16-byte salt | 12-byte IV | ciphertext and tag.
   Payload: 4-byte big-endian metadata length | JSON metadata | document bytes. */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('node:crypto').webcrypto);
  } else {
    root.DocketHarborVault = factory(root.crypto);
  }
})(globalThis, function (crypto) {
  'use strict';
  const MAX_BYTES = 50 * 1024 * 1024;
  const MAX_METADATA = 4096;
  const HEADER_BYTES = 32;
  const MAX_PACKAGE_BYTES = HEADER_BYTES + 16 + 4 + MAX_METADATA + MAX_BYTES;
  const magic = new Uint8Array([0x44, 0x48, 0x56, 0x31]);
  const encoder = new TextEncoder();
  const decoder = new TextDecoder('utf-8', {fatal:true});

  function metadata(name, type) {
    if (typeof name !== 'string' || !name.trim() || name === '.' || name === '..' ||
        encoder.encode(name).length > 1024 || /[\\/\u0000-\u001f\u007f]/u.test(name)) {
      throw new Error('Unsupported filename.');
    }
    if (typeof type !== 'string' || type.length > 127 ||
        (type && !/^[a-z0-9!#$&^_.+-]+\/[a-z0-9!#$&^_.+-]+$/i.test(type))) {
      throw new Error('Unsupported document type.');
    }
    return {name, type: type || 'application/octet-stream'};
  }

  function checkPassphrase(passphrase) {
    if (typeof passphrase !== 'string' || passphrase.length < 12 ||
        passphrase.length > 1024 || !passphrase.trim()) {
      throw new Error('Use a passphrase of 12–1024 characters.');
    }
  }

  async function makeKey(passphrase, salt, usage) {
    if (!crypto || !crypto.subtle) throw new Error('A secure browser context is required.');
    const bytes = encoder.encode(passphrase);
    try {
      const input = await crypto.subtle.importKey('raw', bytes, 'PBKDF2', false, ['deriveKey']);
      return await crypto.subtle.deriveKey({
        name: 'PBKDF2', hash: 'SHA-256', iterations: 600000, salt
      }, input, {name:'AES-GCM', length:256}, false, [usage]);
    } finally {
      bytes.fill(0);
    }
  }

  async function seal(doc, passphrase) {
    checkPassphrase(passphrase);
    if (!doc || !(doc.bytes instanceof Uint8Array) || !doc.bytes.length || doc.bytes.length > MAX_BYTES) {
      throw new Error('Document size must be between 1 byte and 50 MiB.');
    }
    const meta = encoder.encode(JSON.stringify(metadata(doc.name, doc.type)));
    if (meta.length > MAX_METADATA) throw new Error('Document metadata is too large.');
    if (!crypto || !crypto.subtle) throw new Error('A secure browser context is required.');
    const header = new Uint8Array(HEADER_BYTES);
    header.set(magic);
    const salt = crypto.getRandomValues(header.subarray(4, 20));
    const iv = crypto.getRandomValues(header.subarray(20, 32));
    const body = new Uint8Array(4 + meta.length + doc.bytes.length);
    new DataView(body.buffer).setUint32(0, meta.length);
    body.set(meta, 4);
    body.set(doc.bytes, 4 + meta.length);
    try {
      const key = await makeKey(passphrase, salt, 'encrypt');
      const ciphertext = await crypto.subtle.encrypt({
        name:'AES-GCM', iv, additionalData:header, tagLength:128
      }, key, body);
      const out = new Uint8Array(header.length + ciphertext.byteLength);
      out.set(header);
      out.set(new Uint8Array(ciphertext), header.length);
      return out;
    } finally {
      body.fill(0);
    }
  }

  async function open(file, passphrase) {
    let body;
    try {
      checkPassphrase(passphrase);
      if (!(file instanceof Uint8Array) || file.length < HEADER_BYTES + 21 ||
          file.length > MAX_PACKAGE_BYTES || !magic.every((byte, i) => file[i] === byte)) {
        throw new Error('Invalid vault package.');
      }
      const header = file.slice(0, HEADER_BYTES);
      const key = await makeKey(passphrase, header.subarray(4, 20), 'decrypt');
      body = new Uint8Array(await crypto.subtle.decrypt({
        name:'AES-GCM', iv:header.subarray(20, 32), additionalData:header, tagLength:128
      }, key, file.subarray(HEADER_BYTES)));
      const n = new DataView(body.buffer).getUint32(0);
      const length = body.length - (4 + n);
      if (n < 1 || n > MAX_METADATA || length < 1 || length > MAX_BYTES) throw new Error('Invalid payload.');
      const fields = JSON.parse(decoder.decode(body.subarray(4, 4 + n)));
      return {...metadata(fields.name, fields.type), bytes:body.slice(4 + n)};
    } catch {
      throw new Error('Cannot open this vault file. Check the passphrase and that the file is intact.');
    } finally {
      if (body) body.fill(0);
    }
  }

  return Object.freeze({seal, open, MAX_BYTES, MAX_PACKAGE_BYTES});
});
