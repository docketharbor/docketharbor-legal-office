const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
test('only verified members can see cases assigned to them; managers control staff', async()=>{
  const migration=fs.readFileSync(path.join(__dirname,'../supabase/migrations/20261214235000_staff_portal.sql'),'utf8');
  const {PGlite}=require(process.env.DH_PGLITE || '@electric-sql/pglite');
  const db=new PGlite(); try {
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth;
    create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);
    create function auth.uid() returns uuid language sql stable as
      $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    alter default privileges grant execute on functions to anon, authenticated, service_role;
    alter default privileges grant all on tables to anon, authenticated, service_role;
  `);
  await db.exec(migration);
  const ids=Array.from({length:6},(_,i)=>'10000000-0000-0000-0000-00000000000'+i);
  for(const [i,id] of ids.entries()) await db.query('insert into auth.users values($1,$2,$3)',[id,'u'+i+'@example.invalid',i===5?null:new Date()]);
  async function as(i,action,payload={},role='authenticated'){
    await db.exec('reset role');
    await db.query("select set_config('request.jwt.claim.sub',$1,false)",[ids[i]]);
    await db.exec('set role '+role);
    try{return (await db.query('select public.dh_staff_portal_v1($1,$2) as v',[action,JSON.stringify(payload)])).rows[0].v;}
    finally{await db.exec('reset role');}
  }
  await assert.rejects(as(0,'list',{},'anon'),/permission denied/i);
  await assert.rejects(as(5,'create_firm',{name:'Unverified'}),/verified sign-in/i);
  await assert.rejects(as(2,'create_firm',{name:'Unapproved'}),/owner approval/i);
  for (const uid of ids.slice(0,2)) await db.query('insert into dh_staff_private.pilot_owners values ($1)',[uid]);
  const a=(await as(0,'create_firm',{name:'Firm A'})).id;
  const b=(await as(1,'create_firm',{name:'Firm B'})).id;
  const ca=(await as(0,'save_case',{firm_id:a,reference:'A-1',title:'Example A',status:'Open'})).id;
  const ca2=(await as(0,'save_case',{firm_id:a,reference:'A-2',title:'Example A2',status:'Open'})).id;
  const cb=(await as(1,'save_case',{firm_id:b,reference:'B-1',title:'Example B',status:'Open'})).id;
  const issue=await as(0,'invite',{firm_id:a,email:'u2@example.invalid',role:'paralegal'});
  assert.match(issue.code,/^[a-f0-9]{64}$/);
  await assert.rejects(as(3,'accept',{code:issue.code}),/invite/i);
  await as(2,'accept',{code:issue.code});
  await assert.rejects(as(2,'accept',{code:issue.code}),/invite/i);
  assert.deepEqual((await as(2,'list',{firm_id:a})).cases,[]);
  await as(0,'assign',{firm_id:a,case_id:ca,staff_id:ids[2],enabled:true});
  assert.deepEqual((await as(2,'list',{firm_id:a})).cases.map(x=>x.id),[ca]);
  assert.equal((await as(2,'open_case',{firm_id:a,case_id:ca})).title,'Example A');
  await assert.rejects(as(2,'open_case',{firm_id:a,case_id:ca2}),/not found/i);
  await assert.rejects(as(2,'open_case',{firm_id:a,case_id:cb}),/not found/i);
  await assert.rejects(as(2,'list',{firm_id:b}),/access denied/i);
  await assert.rejects(as(0,'assign',{firm_id:a,case_id:cb,staff_id:ids[2],enabled:true}),/not found/i);
  await assert.rejects(as(2,'save_case',{firm_id:a,case_id:ca2,reference:'A-2',title:'Unauthorized',status:'Open'}),/access denied/i);
  await assert.rejects(as(2,'invite',{firm_id:a,email:'u3@example.invalid',role:'manager'}),/access denied/i);
  const mi=await as(0,'invite',{firm_id:a,email:'u3@example.invalid',role:'manager'});
  await as(3,'accept',{code:mi.code});
  await assert.rejects(as(3,'invite',{firm_id:a,email:'u4@example.invalid',role:'manager'}),/access denied/i);
  await as(3,'assign',{firm_id:a,case_id:ca,staff_id:ids[2],enabled:false});
  assert.deepEqual((await as(2,'list',{firm_id:a})).cases,[]);
  await as(3,'revoke',{firm_id:a,staff_id:ids[2]});
  await assert.rejects(as(2,'list',{firm_id:a}),/access denied/i);
  await assert.rejects(as(2,'open_case',{firm_id:a,case_id:ca}),/access denied/i);
  const exp=await as(0,'invite',{firm_id:a,email:'u4@example.invalid',role:'staff'});
  await db.exec("update dh_staff_private.invites set expires_at=now()-interval '1 minute' where email='u4@example.invalid'");
  await assert.rejects(as(4,'accept',{code:exp.code}),/invite/i);
  await db.exec('set role authenticated');
  await assert.rejects(db.query('select * from dh_staff_private.cases'),/permission denied/i);
  await db.exec('reset role');
  } finally {await db.close();}
});
