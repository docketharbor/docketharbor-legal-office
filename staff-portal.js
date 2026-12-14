'use strict';
// Browser credential only. The database controls access to every case.
const endpoint='https://prndizpgwslbziscqzkr.supabase.co';
const publicAnonKey="sb_publishable_BGqmDsnhruRSKSS3ahnT2A_HnKheJUT";
const el=id=>document.getElementById(id);
const out=(id,value)=>{el(id).textContent=value;};
const roles={owner:'Firm owner',manager:'Office Manager',paralegal:'Paralegal',attorney:'Attorney',staff:'Staff'};
const safeRole=key=>roles[key]||'Staff';
const returnHere=new URL('staff-portal.html',location.href).href;
let api=null, user=null, firm=null, model=null, request=0, busy=false, hydrated=false;
const clearCode=()=>{out('code','');el('codePanel').hidden=true;};
function closeDetail(){el('caseDetail').hidden=true;out('detailTitle','');out('detailText','');}
function resetViews(){
  closeDetail();
  ++request;
  model=null;
  for(const id of ['staff','cases','assignments','pending','editCases','assignCases','assignPeople']) el(id).replaceChildren();
  el('management').hidden=true;
  el('ready').hidden=true;
  clearCode();
}
function options(id,items,label){
  const select=el(id);
  select.replaceChildren();
  if(label)select.add(new Option(label,''));
  for(const [name,id] of items)select.add(new Option(name,id));
}
function list(id,rows,empty){
  const list=el(id); list.replaceChildren();
  if(!rows.length){const row=document.createElement('li'); row.textContent=empty;list.append(row);return;}
  for(const entry of rows){
    const [text,button,action]=entry;
    const row=document.createElement('li'); row.textContent=text; list.append(row);
    if(button){
      const b=document.createElement('button'); b.type='button'; b.textContent=button;
      b.setAttribute('aria-label',button+': '+text);
      b.addEventListener('click',()=>run(action)); row.append(' ',b);
    }
  }
}
async function rpc(action,data={}){
  const {data:result,error}=await api.rpc('dh_staff_portal_v1',{p_action:action,p_data:data});
  if(error)throw error;
  return result;
}
function readable(error){
  const code=error?.code;
  if(code==='PGRST202'||code==='42883')return 'Shared staff access is not enabled on this server yet.';
  if(error?.message==='Firm owner approval required')return 'This pilot requires a project administrator to approve the firm owner first.';
  if(code==='42501'||code==='PGRST301')return 'You do not have access. Check your work email or ask your firm manager.';
  if(code==='23505')return 'That case reference or owner workspace already exists.';
  if(code==='23514'||code==='23502')return 'Check the required fields and try again.';
  const allowed=['This invite cannot be used','Invite not found','Case not found','Case or staff member not found','Enter a firm name','Enter a staff email'];
  if(allowed.includes(error?.message))return error.message+'.';
  return 'The request did not complete. Check your connection and sign-in, then try again.';
}
async function run(fn){
  if(busy)return;
  busy=true;
  try{await fn();}
  catch(error){out('message',readable(error));}
  finally{busy=false;}
}
async function syncUser(next){
  const identity=next?.user?.id||null;
  if(hydrated && identity===(user?.id||null))return;
  hydrated=true; user=next?.user??null; firm=null; resetViews();
  options('firms',[]);
  el('signin').hidden=!!user; el('workspace').hidden=!user;
  out('account',user?.email||'');
  if(!user){out('message','Sign in with your verified staff email.');return;}
  try{await refresh();}
  catch(error){out('message',readable(error));}
}
async function refresh(keepCode=false){
  const generation=++request, identity=user?.id;
  if(!identity)return;
  const f=await rpc('list');
  if(generation!==request||identity!==user?.id)return;
  const home=f.firms.find(item=>item.id===firm)||f.firms[0];
  options('firms',f.firms.map(item=>[item.name,item.id]));
  if(!home){
    firm=null;resetViews();
    out('message','No shared firm yet. Enter an invite from your manager, or set up a new shared firm.');
    return;
  }
  firm=home.id; el('firms').value=firm;
  const current=await rpc('list',{firm_id:firm});
  if(generation!==request||identity!==user?.id||current.id!==firm)return;
  model=current;
  if(!keepCode)clearCode();
  render();
  out('message','Viewing '+home.name+'.');
}
function render(){
  const m=model;
  const managers=['owner','manager'].includes(m.role);
  out('role',safeRole(m.role)+(managers?' · All shared cases':' · Assigned cases only'));
  closeDetail();
  list('cases',m.cases.map(c=>[c.reference+' · '+c.title+' · '+c.status,'Open case',async()=>{
    const active=firm;
    closeDetail();
    try {
      const current=await rpc('open_case',{firm_id:active,case_id:c.id});
      if(firm!==active||model!==m)return;
      out('detailTitle',current.title);
      out('detailText',current.reference+' · '+current.status);
      el('caseDetail').hidden=false;
      el('detailTitle').focus();
    } catch(error) {
      resetViews();
      try {await refresh();} catch {}
      throw error;
    }
  }]),'No shared cases are visible to you yet.');
  el('ready').hidden=false;
  el('management').hidden=!managers;
  if(!managers)return;
  const cases=m.cases.map(c=>[c.reference+' · '+c.title,c.id]);
  const people=m.staff.filter(s=>!['owner','manager'].includes(s.role));
  options('editCases',cases,'New shared case');
  el('caseForm').reset();
  options('assignCases',cases,'Select a case');
  options('assignPeople',people.map(s=>[s.email+' · '+safeRole(s.role),s.id]),'Select a staff member');
  el('staffRole').querySelector('option[value="manager"]').disabled=m.role!=='owner';
  el('staffRole').value='paralegal';
  const currentFirm=firm;
  const change=(action,data)=>async()=>{
    if(firm!==currentFirm||model!==m)return;
    await rpc(action,{firm_id:currentFirm,...data});
    await refresh();
  };
  list('pending',m.invites.map(i=>[i.email+' · '+safeRole(i.role),
    i.role!=='manager'||m.role==='owner'?'Cancel invite':null,
    change('cancel_invite',{invite_id:i.id})]),'No pending invites.');
  list('staff',m.staff.map(s=>[s.email+' · '+safeRole(s.role),
    s.id!==user.id&&s.role!=='owner'&&(s.role!=='manager'||m.role==='owner')?'Remove access':null,
    async()=>{if(confirm('Remove this person’s access and case assignments?'))await change('revoke',{staff_id:s.id})();}]),'No staff.');
  list('assignments',m.assignments.map(a=>[(cases.find(c=>c[1]===a.case_id)?.[0]||'Case')+' → '+(people.find(s=>s.id===a.staff_id)?.email||'Staff'),
    'Unassign',change('assign',{case_id:a.case_id,staff_id:a.staff_id,enabled:false})]),'No case assignments.');
}
function form(id,handler){
  el(id).addEventListener('submit',event=>{
    event.preventDefault();
    if(!api)return;
    const values=Object.fromEntries(new FormData(event.currentTarget));
    run(()=>handler(values,event.target));
  });
}
form('login',async (values,node)=>{
  const {error}=await api.auth.signInWithPassword(values); node.reset();
  if(error){out('message','Sign-in did not complete. Check your email, password, and email verification.');return;}
});
form('signup',async (values,node)=>{
  const {error}=await api.auth.signUp({...values,options:{emailRedirectTo:returnHere}}); node.reset();
  if(error){out('message','Could not create the account. Check the work email or use your existing sign-in.');return;}
  out('message','Check your work email to verify the account, then return to the Staff Case Portal.');
});
for(const provider of ['google','github'])el(provider).addEventListener('click',()=>run(async()=>{
  const {error}=await api.auth.signInWithOAuth({provider,options:{redirectTo:returnHere}});
  if(error)throw error;
}));
el('logout').addEventListener('click',()=>run(async()=>{
  resetViews();
  user=null; firm=null; out('account',''); options('firms',[]);
  el('workspace').hidden=true; el('signin').hidden=true;
  const {error}=await api.auth.signOut({scope:'local'});
  if(error){out('message','The screen is cleared, but sign-out did not complete. Close this tab on a shared device.');return;}
  await syncUser(null);
  el('signin').hidden=false;
  out('message','Signed out of the Staff Case Portal.');
}));
el('firms').addEventListener('change',()=>{
  if(busy){el('firms').value=firm||'';return;}
  const value=el('firms').value;
  resetViews(); firm=value;
  run(()=>refresh());
});
el('clearCode').addEventListener('click',clearCode);
el('closeDetail').addEventListener('click',()=>{closeDetail();el('case-heading').focus();});
document.addEventListener('visibilitychange',()=>{
  if(document.visibilityState==='visible' && user && !busy)run(async()=>{
    resetViews();
    await refresh();
  });
});
el('editCases').addEventListener('change',()=>{
  const value=el('editCases').value;
  const c=model?.cases.find(item=>item.id===value);
  const form=el('caseForm');
  form.elements.reference.value=c?.reference||'';
  form.elements.title.value=c?.title||'';
  form.elements.status.value=c?.status||'Open';
});
form('createFirm',async ({name},node)=>{
  if(!confirm('Create an empty shared firm with this account as owner?'))return;
  firm=(await rpc('create_firm',{name})).id; node.reset(); el('create').open=false; await refresh();
});
form('accept',async ({code},node)=>{
  firm=(await rpc('accept',{code})).id; node.reset(); await refresh();
});
form('caseForm',async ({case_id,reference,title,status})=>{
  await rpc('save_case',{firm_id:firm,case_id:case_id||null,reference,title,status}); await refresh();
});
form('invite',async ({email,role},node)=>{
  const currentFirm=firm;
  const {code}=await rpc('invite',{firm_id:currentFirm,email,role});
  node.reset();
  if(firm!==currentFirm||!user)return;
  out('code',code); el('codePanel').hidden=false; await refresh(true);
});
form('assign',async ({case_id,staff_id})=>{
  await rpc('assign',{firm_id:firm,case_id,staff_id,enabled:true}); await refresh();
});
if(!window.supabase?.createClient){out('message','Could not load staff sign-in. Refresh to try again.');}
else {
  api=window.supabase.createClient(endpoint,publicAnonKey,{auth:{
    storageKey:'docketharbor_staff_portal_session_v1',flowType:'pkce'}
  });
  // Defer other Supabase calls until after the auth client's callback returns.
  api.auth.onAuthStateChange((event,session)=>setTimeout(()=>syncUser(session),0));
}
