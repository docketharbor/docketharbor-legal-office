const assert = require('node:assert/strict');
const {test} = require('node:test');
const {readFileSync} = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const app = readFileSync(path.join(__dirname, '../index.html'), 'utf8').match(/<script>\s*([\s\S]*)<\/script>/)[1];
function harness() {
  const fields={rfFirmName:'Fictional QA Firm',rfAdminName:'Sample User',rfEmail:'sample@example.invalid',
    rfPassword:'fixture-only-123',rfRate:'350'};
  const ctx=vm.createContext({ setTimeout(){}, window:{addEventListener(){}}, document:{getElementById(id){
    return {value:fields[id]||'',checked:false};
  }} });
  vm.runInContext(app,ctx);
  vm.runInContext(`
    state = createInitialState();
    var modal;
    openModal = (...args)=>{modal = args;};
    closeModal = ()=>{};
    showToast = ()=>{};
    navigate = ()=>{};
    saveState = ()=>{};
    encryptPayload = async()=>({});
    getSupabaseClient = ()=>null;
    hashPasswordPBKDF2 = async()=>({hash:'fake',salt:'fake'});
  `,ctx);
  return code=>vm.runInContext(code,ctx);
}
test('every newly created firm starts blank; demo stays separate', async()=>{
  const run=harness();
  await run('submitRegisterNewFirm()');
  assert.equal(run('state.firmName'),'Fictional QA Firm');
  assert.equal(run('state.clients.length + state.timeEntries.length + state.invoices.length'),0);
  assert.equal(run('state.users.length'),1);
  assert.doesNotMatch(run('openRegisterFirmModal(); modal[1]'),/rfStartBlank/);
  assert.ok(run('createInitialState().clients.length')>0);
});
test('real firm guide, team, settings and login hide demo controls; reset is a no-op',async()=>{
  const run=harness();
  await run('submitRegisterNewFirm()');
  run("state.clients.push({id:'keep-test-client',name:'Keep me',security:{locked:false,encrypted:false},caseDocuments:[],billingDocuments:[]});");
  const before=run('JSON.stringify(state)');
  assert.doesNotMatch(run('renderSecurityView()'),/Reset Sample Data/);
  assert.doesNotMatch(run('renderGuideView()'),/Test Staff Sign-In|Mercer BioLabs/);
  assert.doesNotMatch(run('renderTeamView()'),/Demo PW/);
  assert.doesNotMatch(run('openSwitchUserModal(); modal[1]'),/Quick-Fill Demo Firm Credentials/);
  await run('executeResetDemoData()');
  assert.equal(run('JSON.stringify(state)'),before);
});
test('public demo still has onboarding and its own training, reset and credentials',()=>{
  const run=harness();
  assert.match(run('renderSecurityView()'),/Reset Sample Data/);
  assert.match(run('renderGuideView()'),/Test Staff Sign-In/);
  assert.match(run('renderTeamView()'),/Demo PW/);
  assert.match(run('openSwitchUserModal(); modal[1]'),/Quick-Fill Demo Firm Credentials/);
});
