#!/usr/bin/env node
'use strict';
const fs=require('node:fs/promises'), path=require('node:path'), os=require('node:os');
const {randomUUID}=require('node:crypto');
const {execFile}=require('node:child_process'), {promisify,parseArgs}=require('node:util');
const {Writable}=require('node:stream'), {createInterface}=require('node:readline/promises');
const runFile=promisify(execFile);

function command(platform) {
  switch(platform) {
    case 'win32': return [path.win32.join(process.env.ProgramFiles || 'C:\\Program Files','NAPS2','NAPS2.Console.exe')];
    case 'darwin': return ['/Applications/NAPS2.app/Contents/MacOS/NAPS2','console'];
    case 'linux': return ['naps2','console'];
    default: throw Error('Unsupported scanner platform.');
  }
}

async function scan({vault,temp=os.tmpdir(),profile,platform=process.platform,ask,seal,max,
    run=(exe,args,scratch)=>runFile(exe,args,{windowsHide:true,timeout:300000,maxBuffer:1024*1024,env:{...process.env,TMPDIR:scratch,TEMP:scratch,TMP:scratch}})}) {
  if(typeof profile!=='string'||!profile.trim()||profile.startsWith('-')||/[\x00-\x1f]/.test(profile)) throw Error('Select an existing NAPS2 profile.');
  if(!Number.isSafeInteger(max)||max<6) throw Error('Invalid vault size limit.');
  const [exe,...prefix]=command(platform);
  const dest=await fs.realpath(vault);
  if(!(await fs.stat(dest)).isDirectory()) throw Error('Select a vault folder.');
  const pass=await ask();
  const scratch=await fs.mkdtemp(path.join(temp,'docketharbor-scan-'));
  let bytes;
  try {
    const pdf=path.join(scratch,'scan.pdf');
    try { await run(exe,[...prefix,'-o',pdf,'--profile',profile],scratch); }
    catch { throw Error('Scanner could not finish. Check the NAPS2 installation, profile and connection.'); }
    const handle=await fs.open(pdf,'r');
    try {
      const stat=await handle.stat();
      if(!stat.isFile()||stat.size<6||stat.size>max) throw Error('Scan was empty or exceeds the vault size limit.');
      bytes=Buffer.alloc(stat.size);
      for(let offset=0;offset<bytes.length;) {
        const {bytesRead}=await handle.read(bytes,offset,bytes.length-offset,offset);
        if(!bytesRead) throw Error('Scanner output changed while it was being read.');
        offset+=bytesRead;
      }
      if((await handle.stat()).size!==stat.size||bytes.subarray(0,5).toString('ascii')!=='%PDF-') throw Error('Scanner did not produce a stable PDF.');
    } finally { await handle.close(); }
    const sealed=await seal({name:'Scan '+new Date().toISOString().slice(0,10)+'.pdf',type:'application/pdf',bytes},pass);
    await fs.rm(pdf,{force:true});
    const uuid=randomUUID(), name=uuid+'.dhvault', pending=path.join(dest,'.'+uuid+'.part');
    let created=false;
    try {
      const out=await fs.open(pending,'wx',0o600);
      created=true;
      try { await out.writeFile(sealed); await out.sync(); } finally { await out.close(); }
      await fs.link(pending,path.join(dest,name));
    } finally { if(created) await fs.rm(pending,{force:true}); }
    return name;
  } finally {
    bytes?.fill(0);
    try { await fs.rm(scratch,{recursive:true,force:true}); }
    catch { throw Error('Temporary scanner files could not be removed. Check the temporary folder before leaving this computer.'); }
  }
}

async function inputSecret(label) {
  if(!process.stdin.isTTY||!process.stderr.isTTY) throw Error('Use an interactive terminal to enter the passphrase.');
  const mute=new Writable({write(_chunk,_enc,cb){cb();}});
  mute.isTTY=true;
  const rl=createInterface({input:process.stdin,output:mute,terminal:true});
  try {
    process.stderr.write(label);
    return await rl.question('',{signal:AbortSignal.timeout(180000)});
  } finally { rl.close(); process.stderr.write('\n'); }
}

async function main() {
  const {values}=parseArgs({strict:true,options:{vault:{type:'string'},profile:{type:'string'},temp:{type:'string'},help:{type:'boolean'}}});
  if(values.help) {
    console.log('Usage: node tools/docketharbor-scan.cjs --vault "local folder" --profile "NAPS2 profile" --temp "encrypted temporary folder"');
    return;
  }
  if(!values.vault||!values.profile||!values.temp) throw Error('Supply --vault, --profile and a private temporary folder on an encrypted volume with --temp. See --help.');
  const {seal,MAX_BYTES}=require('../vault-crypto.js');
  const name=await scan({...values,seal,max:MAX_BYTES,ask:async()=>{
    const first=await inputSecret('Vault passphrase: ');
    if(first!==await inputSecret('Confirm vault passphrase: ')) throw Error('Passphrases did not match.');
    if(first.length<12) throw Error('Use at least 12 characters for the vault passphrase.');
    return first;
  }});
  console.log('Encrypted scan saved: '+name);
}

module.exports={command,scan};
if(require.main===module) main().catch(error=>{console.error(error.code?'Scanner or disk operation failed. Check folder permissions and available space.':error.message);process.exitCode=1;});
