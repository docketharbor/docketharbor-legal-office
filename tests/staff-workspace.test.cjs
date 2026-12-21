const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const sql=fs.readFileSync('supabase/migrations/20261221_staff_workspace.sql','utf8');
const page=fs.readFileSync('staff.html','utf8');
const js=fs.readFileSync('staff.js','utf8');
test('staff portal is linked from the existing workspace and has no local role assignment',()=>{
 assert.match(fs.readFileSync('index.html','utf8'),/href="staff.html"/);
 assert.match(page,/Pilot workspace/);
 assert.doesNotMatch(js,/localStorage|innerHTML|service_role/);
 assert.match(js,/dh_accept_invite/);
});
test('migration keeps tables private and revokes anonymous RPC grants',()=>{
 for(const table of ['firms','members','invites','tasks','audit'])assert.match(sql,new RegExp('alter table dh_private\\.'+table+' enable row level security'));
 assert.match(sql,/revoke all on all tables in schema dh_private from public, anon, authenticated/);
 assert.match(sql,/revoke all on function %s from public, anon, authenticated/);
 assert.match(sql,/grant execute on function %s to authenticated/);
});
test('sensitive RPC operations require partner role and verified email is read from auth.users',()=>{
 assert.match(sql,/from auth.users u where u.id=auth.uid\(\) and u.email_confirmed_at is not null/);
 for(const fn of ['dh_invite','dh_set_member_active','dh_cancel_invite','dh_audit','dh_pending_invites']){
 const body=sql.split('function public.'+fn+'(')[1].split('end $$;')[0];
 assert.match(body,/dh_private.require_member\(f,true\)/);
 }
 assert.match(sql,/where id=invite_id and email=e and expires_at>now\(\) for update/);
 assert.match(sql,/role<>'Managing Partner'/);
});
