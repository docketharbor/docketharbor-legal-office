const assert=require('node:assert/strict');
const {test}=require('node:test');
const {readFileSync}=require('node:fs');
const {webcrypto}=require('node:crypto');
const path=require('node:path');
const vm=require('node:vm');
const script=readFileSync(path.join(__dirname,'../index.html'),'utf8').match(/<script>\s*([\s\S]*)<\/script>/)[1];
const social=(provider='google',id='social-a')=>({id,email:'owner@example.invalid',email_confirmed_at:'2026-12-14',app_metadata:{provider},user_metadata:{full_name:'Sample Owner',role:'Attorney'}});
function harness(user=social()) {
  const fields={socialFirmName:{value:'Sample Firm'},socialStartBlank:{checked:true}};
  const ls=new Map();
  const ctx=vm.createContext({ user,fields,setTimeout(){},crypto:webcrypto,window:{addEventListener(){}},
    localStorage:{getItem:key=>ls.get(key)||null,setItem:(key,val)=>ls.set(key,val)},
    document:{getElementById:id=>fields[id]||null}
  });
  vm.runInContext(script,ctx);
  vm.runInContext(`
    state=createInitialState();
    var modal;
    var failure=false;
    openModal=(...args)=>{modal=args;};
    closeModal=()=>{};
    showToast=()=>{};
    navigate=()=>{};
    render=()=>{};
    encryptPayload=async()=>({});
    getSupabaseClient=()=>({auth:{getUser:async()=>failure ? {error:Error('invalid')} : {data:{user}}}});
  `,ctx);
  return code=>vm.runInContext(code,ctx);
}
for(const provider of ['google','github']) {
  test(provider+' opens a checked blank option and never creates a workspace without confirmation',async()=>{
    const run=harness(social(provider));
    await run('initApp()');
    assert.match(run('modal[1]'),/id="socialStartBlank" type="checkbox" checked/);
    assert.equal(run('state.firmId'),'firm_demo_default');
    await run('fields.socialStartBlank.checked=false; submitSocialFirmSetup()');
    assert.equal(run('state.firmId'),'firm_demo_default');
    await run('fields.socialStartBlank.checked=true; submitSocialFirmSetup()');
    assert.equal(run('state.firmName'),'Sample Firm');
    assert.equal(run('state.clients.length+state.invoices.length+state.timeEntries.length'),0);
    assert.equal(run('state.users.length'),1);
    assert.equal(run('state.users[0].authUserId'),'social-a');
    assert.equal(run('state.users[0].role'),'Managing Partner');
    await run('modal=null; initApp()');
    assert.equal(run('modal'),null);
    assert.equal(run('state.users.length'),1);
  });
}
test('unverified or changed session cannot add a user or create a firm',async()=>{
  const run=harness();
  await run('user.email_confirmed_at=null; initApp()');
  assert.equal(run('modal'),undefined);
  await run("user.email_confirmed_at='verified'; initApp()");
  const before=run('JSON.stringify(state)');
  await run("user.id='other-session'; submitSocialFirmSetup()");
  assert.equal(run('JSON.stringify(state)'),before);
  await run("user.id='social-a'; failure=true; submitSocialFirmSetup()");
  assert.equal(run('JSON.stringify(state)'),before);
});
test('social sign-in never claims a pre-existing firm just by email',async()=>{
  const run=harness();
  await run(`
    state={...state,firmId:'existing-local-firm',firmName:'Existing Practice',clients:[],users:[{active:true,email:user.email,id:'legacy',role:'Managing Partner'}],currentUserId:'legacy'};
    saveState();
    `);
  const before=run('JSON.stringify(state)');
  await run('initApp()');
  assert.equal(run('modal'),undefined);
  assert.equal(run('JSON.stringify(state)'),before);
});
