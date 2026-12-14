const test=require('node:test'), assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {scan,command}=require('../tools/docketharbor-scan.cjs');
test('platform commands',()=>{assert.equal(command('win32')[0].endsWith('NAPS2.Console.exe'),true); assert.equal(command('darwin')[1],'console'); assert.deepEqual(command('linux'),['naps2','console']); assert.throws(()=>command('other'));});
test('writes only ciphertext and cleans up even on scanner failure',async t=>{
const root=await fs.mkdtemp(path.join(os.tmpdir(),'dh-test-'));t.after(()=>fs.rm(root,{recursive:true,force:true}));const vault=path.join(root,'vault');await fs.mkdir(vault);
let scratch;const options={vault,temp:root,profile:'Office scanner',platform:'linux',ask:async()=> 'secret test passphrase',max:1000,seal:async (o,p)=>{assert.equal(p,'secret test passphrase');assert.equal(o.type,'application/pdf');return Buffer.from('ciphertext');},run:async(exe,args)=>{assert.equal(exe,'naps2');assert.equal(args[0],'console');assert.equal(args[3],'--profile');assert.equal(args[4],'Office scanner');scratch=path.dirname(args[2]);await fs.writeFile(args[2],'%PDF-1.7 example');}};
const file=await scan(options);assert.match(file,/^[a-f0-9-]{36}\.dhvault$/);assert.equal(await fs.readFile(path.join(vault,file),'utf8'),'ciphertext'); await assert.rejects(fs.stat(scratch),{code:'ENOENT'});
await assert.rejects(scan({...options,run:async(...args)=>{await options.run(...args);throw Error('test failure');}}),/Scanner could not/); await assert.rejects(fs.stat(scratch),{code:'ENOENT'});assert.deepEqual(await fs.readdir(vault),[file]);
});
