(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const status = value => { $('status').textContent = value; };
  if (window.self !== window.top) { status('Open the vault in its own browser tab.'); return; }
  const api = globalThis.DocketHarborVault;
  if (!window.isSecureContext || !globalThis.crypto?.subtle || !api) {
    status('This vault needs a supported browser and a secure HTTPS page.'); return;
  }
  const supported = typeof window.showDirectoryPicker === 'function';
  let directory = null;
  let busy = false;
  let pendingEncryptedDownload = null;
  const controls = [...$('controls').querySelectorAll('button,input,select')];
  function paint() {
    $('save-download').hidden = !pendingEncryptedDownload;
    $('choose-directory').hidden = !supported;
    $('clear-directory').hidden = !directory;
    $('folder-browser').hidden = !directory;
    $('destination').textContent = directory
      ? 'Encrypted packages will save to the local folder you selected.'
      : 'Encrypted packages will download. Use your browser’s save dialog or move the encrypted package to your preferred local folder.';
    for (const el of controls) el.disabled = busy;
  }
  async function run(action, failure) {
    if (busy) return;
    busy = true; paint();
    try { await action(); }
    catch (error) { status(error?.name === 'AbortError' ? 'Selection canceled.' : failure); }
    finally { busy = false; paint(); }
  }
  async function refresh() {
    const select = $('folder-files');
    select.replaceChildren(new Option('Select an encrypted package', ''));
    if (!directory) return;
    const names = [];
    for await (const [name, entry] of directory.entries()) {
      if (entry.kind === 'file' && /\.dhvault$/i.test(name)) names.push(name);
    }
    for (const name of names.sort()) select.add(new Option(name, name));
  }
  function filename(name) {
    let safe = String(name ?? '').replace(/[<>:"/\\|?*\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/gu, '_').trim();
    safe = safe.replace(/^\.+|[ .]+$/g, '').slice(0, 180).replace(/[ .]+$/g, '');
    if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(safe)) safe = '_' + safe;
    return safe || 'document.bin';
  }
  function download(bytes, name) {
    const url = URL.createObjectURL(new Blob([bytes], {type:'application/octet-stream'}));
    const a = document.createElement('a');
    a.href = url; a.download = name; a.rel = 'noopener'; a.hidden = true;
    document.body.append(a);
    try { a.click(); } finally { a.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000); }
  }
  $('choose-directory').addEventListener('click', () => run(async () => {
    const chosen = await window.showDirectoryPicker({mode:'readwrite'});
    directory = chosen;
    try { await refresh(); } catch { directory = null; throw new Error('Unreadable folder'); }
    status('Local vault folder connected.');
  }, 'Could not connect the folder. Check browser permissions or use encrypted downloads.'));
  $('clear-directory').addEventListener('click', () => run(async () => {
    directory = null;
    await refresh();
    status('Folder disconnected. Encrypted downloads are available.');
  }, 'Could not disconnect the folder.'));
  $('refresh').addEventListener('click', () => run(async () => {
    await refresh(); status('Folder list refreshed.');
  }, 'Could not read the folder. Reconnect it and try again.'));
  for (const [one, other] of [['camera','import-file'],['import-file','camera']]) {
    $(one).addEventListener('change', () => { if ($(one).files.length) $(other).value = ''; });
  }
  $('encrypted-file').addEventListener('change', () => { if ($('encrypted-file').files.length) $('folder-files').value = ''; });
  $('folder-files').addEventListener('change', () => { if ($('folder-files').value) $('encrypted-file').value = ''; });
  $('save-download').addEventListener('click', () => {
    if (!pendingEncryptedDownload || busy) return;
    const {bytes, name} = pendingEncryptedDownload;
    download(bytes, name);
    status('Encrypted download requested. Check Files on iPhone or Downloads on Android, or choose a local folder if your browser asks.');
  });
  window.addEventListener('pagehide', () => {
    pendingEncryptedDownload = null;
    directory = null;
    for (const el of controls) if (el.type === 'password' || el.type === 'file') el.value = '';
    paint();
  });
  $('seal').addEventListener('click', () => run(async () => {
    const camera = $('camera').files[0];
    const file = camera || $('import-file').files[0];
    let password = $('seal-password').value;
    const matches = password === $('seal-confirm').value;
    $('seal-password').value = $('seal-confirm').value = '';
    if (!file) { status('Choose a photo, PDF or image first.'); return; }
    if (!file.size || file.size > api.MAX_BYTES) { status('This file is empty or exceeds the vault size limit.'); return; }
    if (!/^(application\/pdf|image\/[a-z0-9.+-]+)$/i.test(file.type) &&
        !(!file.type && /\.(pdf|png|jpe?g|heic|heif|webp|gif|tiff?|bmp|avif)$/i.test(file.name))) {
      status('Choose a PDF or image file.'); return;
    }
    if (!matches || [...password].length < 12) { status('Use a passphrase of at least 12 characters and enter it twice.'); return; }
    pendingEncryptedDownload = null;
    paint();
    status('Encrypting…');
    const bytes = new Uint8Array(await file.arrayBuffer());
    let encrypted;
    try { encrypted = await api.seal({name:file.name,type:file.type || 'application/octet-stream',bytes}, password); }
    finally { bytes.fill(0); password = ''; }
    const name = crypto.randomUUID() + '.dhvault';
    if (directory) {
      try {
        await directory.getFileHandle(name);
        throw new Error('An encrypted file already exists with that name');
      } catch (e) { if (e.name !== 'NotFoundError') throw e; }
      const handle = await directory.getFileHandle(name, {create:true});
      let stream;
      try {
        stream = await handle.createWritable();
        await stream.write(encrypted);
        await stream.close();
      } catch (e) {
        if (stream) { try { await stream.abort(); } catch {} }
        throw e;
      }
      try { await refresh(); } catch {}
      status('Encrypted package saved to your vault folder.');
    } else {
      pendingEncryptedDownload = {bytes:encrypted, name};
      status('Encrypted file ready. Tap Save encrypted file to save it to this device.');
    }
    $('camera').value = $('import-file').value = '';
  }, 'Could not save the encrypted package. Check your passphrase, available space and folder permissions.'));
  $('open').addEventListener('click', () => run(async () => {
    let password = $('open-password').value;
    $('open-password').value = '';
    if (!password) { status('Enter the passphrase for this package.'); return; }
    let file = $('encrypted-file').files[0];
    const name = $('folder-files').value;
    if (!file && directory && name) file = await (await directory.getFileHandle(name)).getFile();
    if (!file) { status('Choose an encrypted package first.'); return; }
    if (!file.size || file.size > api.MAX_PACKAGE_BYTES || !/\.dhvault$/i.test(file.name)) {
      status('Select a valid .dhvault package within the size limit.'); return;
    }
    status('Unlocking…');
    let unpacked;
    try { unpacked = await api.open(new Uint8Array(await file.arrayBuffer()), password); }
    finally { password = ''; }
    try {
      if (!window.confirm('Download an unencrypted copy? Choose a location where you intend to keep plaintext.')) {
        status('Export canceled. No plaintext copy was downloaded.'); return;
      }
      download(unpacked.bytes, filename(unpacked.name));
      status('Unencrypted download requested. Check your browser’s downloads or save dialog.');
    } finally { unpacked.bytes.fill(0); }
  }, 'Could not unlock or export the package. Check the passphrase and file.'));
  $('controls').hidden = false;
  paint();
  status('Ready. Nothing is uploaded.');
})();
