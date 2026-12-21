'use strict';
const $ = id => document.getElementById(id);
const show = (id, yes) => { $(id).hidden = !yes; };
const client = window.supabase?.createClient('https://prndizpgwslbziscqzkr.supabase.co','sb_publishable_BGqmDsnhruRSKSS3ahnT2A_HnKheJUT');
let firm = null, actor = null, generation = 0, recovering = false, busy = false;
const redirect = new URL('staff.html',location.href).href;
function status(msg,error=false){$('status').textContent=msg;$('status').classList.toggle('error',error);}
function element(tag,txt){const el=document.createElement(tag);el.textContent=txt;return el;}
function action(label,fn){const b=element('button',label);b.type='button';b.onclick=()=>run(fn);return b;}
function rows(id, items, build, empty='Nothing here yet.'){
 const target=$(id);target.replaceChildren();
 if(!items.length){target.append(element('p',empty));return;}
 for(const item of items){const row=element('div','');row.className='record';row.append(...build(item));target.append(row);}
}
async function rpc(name,args={}){const {data,error}=await client.rpc(name,args);if(error)throw error;return data;}
function clear(){generation++;firm=null;actor=null;for(const id of ['workspace','management','auditPanel','account'])show(id,false);for(const id of ['team','pending','tasks','audit','invites','firms','identity','assignee'])$(id).replaceChildren();}
async function run(fn){if(busy)return;busy=true;try{await fn();}catch(e){status(e?.message||'Request failed. Try again.',true);}finally{busy=false;}}
function fields(ev){ev.preventDefault();return Object.fromEntries(new FormData(ev.currentTarget));}
async function refresh(preferred){
 clear();const gen=generation; const {data,error}=await client.auth.getUser();
 if(gen!==generation)return;
 if(error||!data?.user){show('logout',false);show('auth',true);status('Sign in with your verified email.');return;}
 actor=data.user;show('logout',true);show('auth',false);
 if(!actor.email_confirmed_at){status('Verify your email before accessing a firm.',true);return;}
 if(recovering){show('recovery',true);return;}
 const [firms,invites]=await Promise.all([rpc('dh_list_firms'),rpc('dh_my_invites')]);if(gen!==generation)return;
 show('account',true);$('identity').textContent='Signed in as '+actor.email;
 for(const f of firms){const option=element('option',f.name+' — '+f.role);option.value=f.id;$('firms').append(option);}
 firm=firms.find(f=>f.id===preferred)||firms[0]||null;
 if(firm)$('firms').value=firm.id;
 rows('invites',invites,i=>[element('span',i.firm_name+' — '+i.role),action('Accept invitation',async()=>{
  const name=prompt('Your display name');if(!name?.trim())return;
  const id=await rpc('dh_accept_invite',{invite_id:i.id,staff_name:name.trim()});await refresh(id);
 })],'No invitations for this verified email.');
 if(!firm){status('Join an invitation or create a new firm.');return;}
 await loadWorkspace(gen,firm);
}
async function loadWorkspace(gen,f){
 const manager=f.role==='Managing Partner';
 const [team,tasks,pending,audit]=await Promise.all([rpc('dh_team',{f:f.id}),rpc('dh_tasks',{f:f.id}),manager?rpc('dh_pending_invites',{f:f.id}):[],manager?rpc('dh_audit',{f:f.id}):[]]);
 if(gen!==generation||firm?.id!==f.id)return;
 $('firmTitle').textContent=f.name;$('role').textContent='Your role: '+f.role;
 rows('team',team,m=>[element('span',m.display_name+' — '+m.role+(m.active?'':' (disabled)')),...(manager&&m.role!=='Managing Partner'?[action(m.active?'Disable':'Enable',async()=>{await rpc('dh_set_member_active',{f:f.id,member_id:m.user_id,enabled:!m.active});await refresh(f.id);})]:[])]);
 rows('pending',pending,i=>[element('span',i.email+' — '+i.role+' · expires '+new Date(i.expires_at).toLocaleDateString()),action('Cancel',async()=>{await rpc('dh_cancel_invite',{f:f.id,invite_id:i.id});await refresh(f.id);})]);
 const options=$('assignee');options.replaceChildren();const none=element('option','Unassigned');none.value='';options.append(none);
 for(const m of team.filter(m=>m.active)){const o=element('option',m.display_name);o.value=m.user_id;options.append(o);}
 rows('tasks',tasks,t=>[element('span',(t.done?'Completed: ':'')+t.title+(t.matter_ref?' · '+t.matter_ref:'')+(t.due_date?' · Due '+t.due_date:'')+(t.assignee?' · '+(team.find(m=>m.user_id===t.assignee)?.display_name||'Staff'):'')),action(t.done?'Reopen':'Complete',async()=>{await rpc('dh_set_task_done',{f:f.id,task_id:t.id,completed:!t.done});await refresh(f.id);})]);
 rows('audit',audit,a=>[element('span',new Date(a.occurred_at).toLocaleString()+' · '+(team.find(m=>m.user_id===a.actor)?.display_name||a.actor)+' · '+a.action+' · '+a.target)]);
 show('workspace',true);show('management',manager);show('auditPanel',manager);status('Connected to shared firm workspace.');
}
if(!client){status('Authentication could not load. Check your connection.',true);}else{
 $('authForm').onsubmit=ev=>{const v=fields(ev), signup=ev.submitter?.value==='signup';run(async()=>{
 if(signup&&v.password.length<12)throw Error('Use at least 12 characters.');
 const result=signup?await client.auth.signUp({email:v.email,password:v.password,options:{emailRedirectTo:redirect}}):await client.auth.signInWithPassword(v);
 if(result.error)throw result.error;$('authForm').reset();if(signup&&!result.data.session){status('Check your email to confirm your account, then sign in.');return;}await refresh();
 });};
 for(const provider of ['google','github'])$(provider).onclick=()=>run(async()=>{const {error}=await client.auth.signInWithOAuth({provider,options:{redirectTo:redirect}});if(error)throw error;});
 $('resetPassword').onclick=()=>run(async()=>{const email=$('authForm').elements.email.value;if(!email)throw Error('Enter your email first.');const {error}=await client.auth.resetPasswordForEmail(email,{redirectTo:redirect});if(error)throw error;status('If eligible, check your email for reset instructions.');});
 $('recoveryForm').onsubmit=ev=>{const v=fields(ev);run(async()=>{const {error}=await client.auth.updateUser({password:v.password});if(error)throw error;recovering=false;show('recovery',false);await refresh();});};
 $('logout').onclick=()=>run(async()=>{clear();show('recovery',false);recovering=false;const {error}=await client.auth.signOut();if(error)throw error;await refresh();});
 $('refresh').onclick=()=>run(()=>refresh(firm?.id));
 $('firms').onchange=()=>run(()=>refresh($('firms').value));
 $('createFirm').onsubmit=ev=>{const v=fields(ev);run(async()=>{const id=await rpc('dh_create_firm',{firm_name:v.firm,owner_name:v.name});$('createFirm').reset();await refresh(id);});};
 $('inviteForm').onsubmit=ev=>{const v=fields(ev),f=firm?.id;run(async()=>{if(!f)return;await rpc('dh_invite',{f,staff_email:v.email,staff_role:v.role});$('inviteForm').reset();await refresh(f);});};
 $('taskForm').onsubmit=ev=>{const v=fields(ev),f=firm?.id;run(async()=>{if(!f)return;await rpc('dh_add_task',{f,task_title:v.title,matter:v.matter,due:v.due||null,assigned:v.assigned||null});$('taskForm').reset();await refresh(f);});};
 client.auth.onAuthStateChange(event=>{if(event==='PASSWORD_RECOVERY'){recovering=true;clear();show('auth',false);show('recovery',true);show('logout',true);status('Set a new password.');}if(event==='SIGNED_OUT'){clear();show('logout',false);show('recovery',false);show('auth',true);status('Signed out.');}});
 run(()=>refresh());
}
