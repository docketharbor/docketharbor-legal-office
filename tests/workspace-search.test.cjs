const assert=require('node:assert/strict');
const {test}=require('node:test');
const {readFileSync}=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const html=readFileSync(path.join(__dirname,'../index.html'),'utf8');
const script=html.match(/<script>\s*([\s\S]*)<\/script>/)[1];
const unlocked={id:'a',name:'Morgan Reed',matterTitle:'Hearing Review',matterNumber:'MAT-100',security:{locked:false},
  caseDocuments:[{id:'a-1',name:'Intake Notes.pdf',tags:['Interview'],batesRef:'ABC-001'},{id:'a-2',name:'<img src=bad>',tags:[]}]};
const locked={id:'b',name:'Locked Client',matterNumber:'MAT-101',security:{locked:true},
  caseDocuments:[{id:'b-1',name:'Hidden evidence.pdf',tags:['secret']}]};
const fixture={firmId:'workspace-a',clients:[unlocked,locked]};
function make() {
  const ctx=vm.createContext({fixture,unlocked,locked,document:{getElementById(){return null;}},
    window:{addEventListener(){}}});
  vm.runInContext(script,ctx); vm.runInContext('state=fixture',ctx);
  return expr=>vm.runInContext(expr,ctx);
}
test('header has an accessible search field available for sample and real workspaces',()=>{
  assert.match(html,/<input[^>]*type="search"[^>]*id="workspaceSearch"/);
  assert.match(html,/for="workspaceSearch"/);
});
test('search finds clients by name or matter and case files by name, tags and client',()=>{
  const go=make();
  assert.equal(go("findWorkspaceMatches(fixture,'Morgan').clients[0].id"),'a');
  assert.equal(go("findWorkspaceMatches(fixture,'MAT-101').clients[0].id"),'b');
  assert.equal(go("findWorkspaceMatches(fixture,'Intake').files[0].document.id"),'a-1');
  assert.equal(go("findWorkspaceMatches(fixture,'abc-001').files[0].document.id"),'a-1');
  assert.equal(go("findWorkspaceMatches(fixture,'interview').files[0].document.id"),'a-1');
  assert.equal(go("findWorkspaceMatches(fixture,'<img').files[0].document.name"),'<img src=bad>');
  assert.equal(go("findWorkspaceMatches(fixture,'Morgan').files.length"),2);
});
test('locked files do not match, and a different or blank firm gets no stale matches',()=>{
  const go=make();
  assert.equal(go("findWorkspaceMatches(fixture,'Hidden').files.length"),0);
  assert.equal(go("findWorkspaceMatches(fixture,'secret').files.length"),0);
  assert.equal(go("findWorkspaceMatches(fixture,'Locked Client').files.length"),0);
  assert.equal(go("findWorkspaceMatches({firmId:'new-firm',clients:[]},'Morgan').clients.length"),0);
  assert.equal(go("findWorkspaceMatches(fixture,' a ').files.length"),0);
});
test('opt-in locked names are searchable, but contents, tags and action to open are not exposed',()=>{
  const go=make();
  go("locked.security={encrypted:true,locked:true,showLockedCaseFilenames:true,lockedCaseFilenames:['Hidden evidence.pdf']}");
  assert.equal(go("findWorkspaceMatches(fixture,'Evidence').files[0].locked"),true);
  assert.equal(go("findWorkspaceMatches(fixture,'Hidden').files[0].name"),'Hidden evidence.pdf');
  assert.equal(go("findWorkspaceMatches(fixture,'Hidden').files[0].document"),undefined);
  assert.equal(go("findWorkspaceMatches(fixture,'secret').files.length"),0);
  assert.equal(go("findClientDoc('b','b-1','case')"),null);
  assert.equal(go("locked.security.showLockedCaseFilenames=false; findWorkspaceMatches(fixture,'Hidden').files.length"),0);
});
test('filename index stores only names and is removed on opt-out',()=>{
  const go=make();
  go("unlocked.security={encrypted:true,locked:false,showLockedCaseFilenames:true}; refreshLockedFilenameIndex(unlocked)");
  assert.equal(go("JSON.stringify(unlocked.security.lockedCaseFilenames)"),JSON.stringify(['Intake Notes.pdf','<img src=bad>']));
  go("unlocked.security.showLockedCaseFilenames=false; refreshLockedFilenameIndex(unlocked)");
  assert.equal(go("unlocked.security.lockedCaseFilenames"),undefined);
});
