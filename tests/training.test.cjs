'use strict';
const assert = require('node:assert/strict');
const {readFileSync}=require('node:fs');
const path=require('node:path');
const {createHash}=require('node:crypto');
const {test}=require('node:test');
const vm=require('node:vm');
const root=path.join(__dirname,'..');
const read=file=>readFileSync(path.join(root,file),'utf8');

test('demo-only link is gated by demo state and signed-in ownership',()=>{
  const app=read('index.html');
  assert.match(app,/<a id="demoTrainingLink" href="training.html" hidden/);
  assert.match(app,/const trainingLink = document.getElementById\('demoTrainingLink'\);/);
  assert.match(app,/trainingLink\.hidden = !isDemoTrainingAvailable\(state, getCurrentUser\(\)\)/);
  const source=app.match(/function isDemoTrainingAvailable\(workspace, user\) \{[\s\S]*?\n    \}/)?.[0];
  assert.ok(source);
  const visible=vm.runInNewContext(source+'; isDemoTrainingAvailable');
  assert.equal(visible({firmId:'firm_demo_default'},{lastAuthMethod:'Demo'}),true);
  assert.equal(visible({firmId:'firm_demo_default'},{lastAuthMethod:'Live Google'}),false);
  assert.equal(visible({firmId:'firm_demo_default'},{lastAuthMethod:'Live GitHub'}),false);
  assert.equal(visible({firmId:'firm_new'},{lastAuthMethod:'Email & Password (PBKDF2)'}),false);
  assert.equal(visible(null,null),false);
});

test('instructions precede a separate scored quiz, review and retake', () => {
  const html=read('training.html');
  assert.match(html,/No account required/);
  assert.match(html,/connect-src 'none'/);
  assert.doesNotMatch(html,/localStorage|sessionStorage|indexedDB|fetch\(/);
  function element() {
    return {textContent:'',hidden:false,disabled:false,events:{},children:[],attrs:{},
      append(el){this.children.push(el)},replaceChildren(...items){this.children=items},
      addEventListener(event,fn){this.events[event]=fn},focus(){},
      setAttribute(k,v){this.attrs[k]=v}
    };
  }
  const ids=Object.fromEntries([...html.matchAll(/ id="([^"]+)"/g)].map(([_,id])=>[id,element()]));
  const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
  assert.ok(html.includes("'sha256-"+createHash('sha256').update(script).digest('base64')+"'"));
  vm.runInNewContext(script,{document:{getElementById:id=>ids[id],createElement:element}});
  for(let i=1;i<=5;i++) {
    assert.equal(ids.progress.textContent,'Lesson '+i+' of 5');
    assert.ok(ids.steps.children.length>=3);
    assert.match(ids.outcome.textContent,/What you should see/);
    assert.equal(ids.answers.children.length,0);
    assert.equal(ids.next.textContent,i===5?'Start quiz':'Next lesson');
    ids.next.events.click();
  }
  assert.equal(ids.progress.textContent,'Quiz question 1 of 5');
  assert.equal(ids.next.disabled,true);
  ids.next.events.click();
  assert.equal(ids.progress.textContent,'Quiz question 1 of 5');
  [0,2,0,1,2].forEach((choice,i)=>{
    assert.equal(ids.progress.textContent,'Quiz question '+(i+1)+' of 5');
    assert.equal(ids.steps.children.length,0);
    ids.answers.children[choice].events.click();
    assert.equal(ids.feedback.textContent,'');
    assert.equal(ids.next.disabled,false);
    ids.next.events.click();
  });
  assert.equal(ids.progress.textContent,'Quiz complete · 4 of 5 correct');
  assert.equal(ids.review.children.length,5);
  assert.match(ids.review.children[0].children[0].textContent,/Review/);
  ids.retake.events.click();
  assert.equal(ids.progress.textContent,'Quiz question 1 of 5');
  assert.equal(ids.next.disabled,true);
  ids.restart.events.click();
  assert.equal(ids.progress.textContent,'Lesson 1 of 5');
});
