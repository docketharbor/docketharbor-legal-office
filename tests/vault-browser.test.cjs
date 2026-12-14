'use strict';
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const path = require('node:path');
const {test} = require('node:test');
const {webcrypto} = require('node:crypto');
const {runInContext, createContext} = require('node:vm');

const read = file => readFileSync(path.join(__dirname, '..', file), 'utf8');
const password = 'example test passphrase only';
const photo = new Uint8Array([137, 80, 78, 71, 90, 222, 132, 30, 9]);
const inputFile = (name, type, bytes) => ({
  name, type, size:bytes.length,
  arrayBuffer: async () => Uint8Array.from(bytes).buffer
});

function makeBrowser(extra = {}) {
  const inputs = Object.fromEntries([...read('document-vault.html').matchAll(/ id="([^"]+)"/g)].map((m) => {
    const obj={hidden:true,listeners:{},files:[],textContent:'',v:'',set value(x){this.v=x;if(!x)this.files=[];},get value(){return this.v;},
      addEventListener(name,fn){this.listeners[name]=fn;},replaceChildren(){},add(){}};
    return [m[1],obj];
  }));
  const downloads=[], blobs=new Map();
  let confirm=false;
  const events={};
  const ctx = createContext({
    window:null, self:null, top:null, isSecureContext:true, crypto:webcrypto,
    Uint8Array, DataView, TextDecoder, TextEncoder, Blob,
    URL:{createObjectURL(blob){const u='blob:test-'+blobs.size;blobs.set(u,blob);return u;},revokeObjectURL(){}},
    setTimeout(){}, confirm(){return confirm;}, addEventListener(n,fn){events[n]=fn;},
    document:{getElementById:id=>inputs[id],body:{append(){}},
      createElement(){return {click(){downloads.push({name:this.download,body:blobs.get(this.href)});},remove(){}};}},
    Option:function(){},
    ...extra,
  });
  ctx.window=ctx.self=ctx.top=ctx;
  inputs.controls.querySelectorAll=()=>Object.values(inputs).filter(x=>x!==inputs.controls);
  runInContext(read('vault-crypto.js'), ctx);
  runInContext(read('document-vault.js'), ctx);
  return {inputs,downloads,events,confirmExport(){confirm=true;},click:id=>inputs[id].listeners.click()};
}

test('mobile save fallback encrypts a camera file before a second, explicit save tap', async () => {
  const h=makeBrowser(), e=h.inputs;
  assert.match(e.status.textContent,/Ready/);
  assert.equal(e['choose-directory'].hidden,true);
  e.camera.files=[inputFile('scan.png','image/png',photo)];
  e['seal-password'].value=e['seal-confirm'].value=password;
  await h.click('seal');
  assert.match(e.status.textContent,/Encrypted file ready/);
  assert.equal(h.downloads.length,0);
  assert.equal(e['save-download'].hidden,false);
  h.click('save-download');
  assert.equal(h.downloads.length,1);
  const encrypted=new Uint8Array(await h.downloads[0].body.arrayBuffer());
  assert.equal(Buffer.from(encrypted.subarray(0,4)).toString(),'DHV1');
  assert.match(h.downloads[0].name,/^[a-f0-9-]+\.dhvault$/i);
  assert.match(e.status.textContent,/Files on iPhone or Downloads on Android/);
  e['encrypted-file'].files=[inputFile(h.downloads[0].name,'',encrypted)];
  e['open-password'].value='not the true passphrase';
  await h.click('open');
  assert.match(e.status.textContent,/Could not unlock/);
  e['open-password'].value=password;
  await h.click('open');
  assert.match(e.status.textContent,/Export canceled/);
  assert.equal(h.downloads.length,1);
  h.confirmExport();
  e['open-password'].value=password;
  await h.click('open');
  assert.equal(h.downloads[1].name,'scan.png');
  assert.deepEqual(new Uint8Array(await h.downloads[1].body.arrayBuffer()),photo);
  h.events.pagehide();
  assert.equal(e['save-download'].hidden,true);
});

test('chosen desktop directory receives an encrypted package, not the original', async()=>{
  const files=new Map();
  const directory={
    async *entries(){ for (const key of files.keys()) yield [key,{kind:'file'}]; },
    async getFileHandle(name,options) {
      if(!options?.create && !files.has(name)) {const e=Error('absent');e.name='NotFoundError';throw e;}
      return {async createWritable(){return {async write(b){files.set(name,b.slice());},async close(){}};}};
    }
  };
  const h=makeBrowser({showDirectoryPicker:async()=>directory}),e=h.inputs;
  e['folder-files'].add=()=>{};
  await h.click('choose-directory');
  const pdf=new Uint8Array(Buffer.from('%PDF-1.7 non-sensitive test'));
  e['import-file'].files=[inputFile('not exposed.pdf','application/pdf',pdf)];
  e['seal-password'].value=e['seal-confirm'].value=password;
  await h.click('seal');
  assert.match(e.status.textContent,/saved to your vault folder/);
  assert.equal(h.downloads.length,0);
  assert.equal(files.size,1);
  const [name,bytes]=[...files][0];
  assert.match(name,/\.dhvault$/);
  assert.equal(Buffer.from(bytes.subarray(0,4)).toString(),'DHV1');
  assert.equal(Buffer.from(bytes).includes('not exposed'),false);
});
