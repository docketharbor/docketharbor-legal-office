begin;
create schema dh_staff_private;
revoke all on schema dh_staff_private from public, anon, authenticated, service_role;

-- The first pilot is intentionally limited to owner IDs approved in SQL by
-- the project administrator. Staff do not need an owner approval row.
create table dh_staff_private.pilot_owners(
  user_id uuid primary key references auth.users(id) on delete cascade
);
create table dh_staff_private.firms(
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 100),
  owner_id uuid not null unique references auth.users(id)
);
create table dh_staff_private.members(
  firm_id uuid not null references dh_staff_private.firms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner','manager','attorney','paralegal','staff')),
  primary key(firm_id,user_id)
);
create table dh_staff_private.cases(
  firm_id uuid not null references dh_staff_private.firms(id) on delete cascade,
  id uuid not null default gen_random_uuid(),
  reference text not null check (char_length(reference) between 1 and 60),
  title text not null check (char_length(title) between 1 and 150),
  status text not null check(status in ('Open','On hold','Closed')),
  primary key(firm_id,id),
  unique(firm_id,reference)
);
create table dh_staff_private.assignments(
  firm_id uuid not null,
  case_id uuid not null,
  staff_id uuid not null,
  primary key(firm_id,case_id,staff_id),
  foreign key(firm_id,case_id) references dh_staff_private.cases(firm_id,id) on delete cascade,
  foreign key(firm_id,staff_id) references dh_staff_private.members(firm_id,user_id) on delete cascade
);
create index dh_staff_assignments_by_user on dh_staff_private.assignments(firm_id,staff_id);
create index dh_staff_members_by_user on dh_staff_private.members(user_id);
create table dh_staff_private.invites(
  id uuid primary key default gen_random_uuid(),
  firm_id uuid not null references dh_staff_private.firms(id) on delete cascade,
  email text not null check(char_length(email) between 3 and 254),
  role text not null check(role in ('manager','attorney','paralegal','staff')),
  code_hash bytea not null unique,
  expires_at timestamptz not null default now() + interval '24 hours',
  used_at timestamptz,
  canceled_at timestamptz
);
alter table dh_staff_private.pilot_owners enable row level security;
alter table dh_staff_private.firms enable row level security;
alter table dh_staff_private.members enable row level security;
alter table dh_staff_private.cases enable row level security;
alter table dh_staff_private.assignments enable row level security;
alter table dh_staff_private.invites enable row level security;
revoke all on all tables in schema dh_staff_private from public, anon, authenticated, service_role;

-- Private data is never exposed as a REST table. This RPC checks the verified
-- account and server-side membership before reading or changing any case.
create function public.dh_staff_portal_v1(p_action text, p_data jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = ''
as $fn$
declare
  me uuid := auth.uid();
  email_me text;
  fid uuid;
  cid uuid;
  uid uuid;
  rid uuid;
  display_name text;
  case_ref text;
  case_title text;
  case_status text;
  dest_email text;
  new_role text;
  member_role text;
  target_role text;
  token text;
  managers boolean;
  invite dh_staff_private.invites%rowtype;
  answer jsonb;
begin
  select lower(trim(u.email)) into email_me from auth.users u
    where u.id=me and u.email_confirmed_at is not null;
  if email_me is null or email_me='' then raise exception 'Verified sign-in required' using errcode='42501'; end if;
  if p_action='list' and p_data->>'firm_id' is null then
    select coalesce(jsonb_agg(jsonb_build_object('id',f.id,'name',f.name,'role',m.role) order by f.name,f.id),'[]'::jsonb)
      into answer from dh_staff_private.members m join dh_staff_private.firms f on f.id=m.firm_id where m.user_id=me;
    return jsonb_build_object('firms',answer);
  elsif p_action='create_firm' then
    if not exists(select 1 from dh_staff_private.pilot_owners o where o.user_id=me) then raise exception 'Firm owner approval required' using errcode='42501'; end if;
    display_name := trim(p_data->>'name');
    if display_name is null or char_length(display_name) not between 1 and 100 then raise exception 'Enter a firm name'; end if;
    insert into dh_staff_private.firms(name,owner_id) values(display_name,me) returning id into fid;
    insert into dh_staff_private.members values(fid,me,'owner');
    return jsonb_build_object('id',fid);
  elsif p_action='accept' then
    token := lower(trim(p_data->>'code'));
    if token is null or token !~ '^[a-f0-9]{64}$' then raise exception 'This invite cannot be used'; end if;
    select * into invite from dh_staff_private.invites i
      where i.code_hash=sha256(convert_to(token,'UTF8')) and i.email=email_me and i.expires_at>now()
        and i.used_at is null and i.canceled_at is null for update;
    if not found then raise exception 'This invite cannot be used'; end if;
    insert into dh_staff_private.members values(invite.firm_id,me,invite.role) on conflict do nothing;
    update dh_staff_private.invites set used_at=now() where id=invite.id;
    return jsonb_build_object('id',invite.firm_id);
  end if;

  fid := (p_data->>'firm_id')::uuid;
  select m.role into member_role from dh_staff_private.members m where m.firm_id=fid and m.user_id=me for share;
  if member_role is null then raise exception 'Firm access denied' using errcode='42501'; end if;
  managers := member_role in ('owner','manager');

  if p_action='open_case' then
    cid := (p_data->>'case_id')::uuid;
    select jsonb_build_object('id',c.id,'reference',c.reference,'title',c.title,'status',c.status) into answer
      from dh_staff_private.cases c where c.firm_id=fid and c.id=cid and
      (managers or exists(select 1 from dh_staff_private.assignments a where a.firm_id=fid and a.case_id=c.id and a.staff_id=me));
    if not found then raise exception 'Case not found'; end if;
    return answer;
  elsif p_action='list' then
    return jsonb_build_object(
      'id',fid,'role',member_role,
      'cases',(select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'reference',c.reference,'title',c.title,'status',c.status)
          order by c.reference),'[]'::jsonb) from dh_staff_private.cases c where c.firm_id=fid and
          (managers or exists(select 1 from dh_staff_private.assignments a where a.firm_id=fid and a.case_id=c.id and a.staff_id=me))),
      'staff',case when managers then (select coalesce(jsonb_agg(jsonb_build_object('id',m.user_id,'email',u.email,'role',m.role)
          order by u.email),'[]'::jsonb) from dh_staff_private.members m join auth.users u on u.id=m.user_id where m.firm_id=fid) else '[]'::jsonb end,
      'assignments',case when managers then (select coalesce(jsonb_agg(jsonb_build_object('case_id',a.case_id,'staff_id',a.staff_id)),
          '[]'::jsonb) from dh_staff_private.assignments a where a.firm_id=fid) else '[]'::jsonb end,
      'invites',case when managers then (select coalesce(jsonb_agg(jsonb_build_object('id',i.id,'email',i.email,'role',i.role,'expires_at',i.expires_at)
          order by i.expires_at),'[]'::jsonb) from dh_staff_private.invites i where i.firm_id=fid and
          i.used_at is null and i.canceled_at is null and i.expires_at>now()) else '[]'::jsonb end
    );
  end if;

  -- Hold a lock on the calling membership during changes so revocation and
  -- writes serialize. Repeat the authorization check after taking the lock.
  member_role := null;
  select m.role into member_role from dh_staff_private.members m where m.firm_id=fid and m.user_id=me for share;
  if member_role is null or member_role not in ('owner','manager') then raise exception 'Firm access denied' using errcode='42501'; end if;

  if p_action='save_case' then
    cid := (p_data->>'case_id')::uuid;
    case_ref := trim(p_data->>'reference'); case_title := trim(p_data->>'title'); case_status := p_data->>'status';
    if cid is null then
      insert into dh_staff_private.cases(firm_id,reference,title,status) values(fid,case_ref,case_title,case_status) returning id into cid;
    else
      update dh_staff_private.cases set reference=case_ref,title=case_title,status=case_status where firm_id=fid and id=cid;
      if not found then raise exception 'Case not found'; end if;
    end if;
    return jsonb_build_object('id',cid);
  elsif p_action='invite' then
    dest_email := lower(trim(p_data->>'email'));
    new_role := p_data->>'role';
    if new_role is null or new_role not in ('manager','attorney','paralegal','staff') or
      (new_role='manager' and member_role<>'owner') then raise exception 'Firm access denied' using errcode='42501'; end if;
    if dest_email is null or char_length(dest_email)>254 or dest_email !~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$'
      then raise exception 'Enter a staff email'; end if;
    token := replace(gen_random_uuid()::text,'-','') || replace(gen_random_uuid()::text,'-','');
    insert into dh_staff_private.invites(firm_id,email,role,code_hash) values(fid,dest_email,new_role,sha256(convert_to(token,'UTF8')))
      returning id into rid;
    return jsonb_build_object('id',rid,'code',token);
  elsif p_action='cancel_invite' then
    rid := (p_data->>'invite_id')::uuid;
    update dh_staff_private.invites set canceled_at=now()
      where firm_id=fid and id=rid and used_at is null and canceled_at is null and (role<>'manager' or member_role='owner');
    if not found then raise exception 'Invite not found'; end if;
  elsif p_action='assign' then
    cid := (p_data->>'case_id')::uuid; uid := (p_data->>'staff_id')::uuid;
    if not exists(select 1 from dh_staff_private.cases c where c.firm_id=fid and c.id=cid) or
       not exists(select 1 from dh_staff_private.members m where m.firm_id=fid and m.user_id=uid and m.role not in ('owner','manager'))
      then raise exception 'Case or staff member not found'; end if;
    if p_data->'enabled'='true'::jsonb then
      insert into dh_staff_private.assignments values(fid,cid,uid) on conflict do nothing;
    elsif p_data->'enabled'='false'::jsonb then
      delete from dh_staff_private.assignments where firm_id=fid and case_id=cid and staff_id=uid;
    else raise exception 'Select an assignment action'; end if;
  elsif p_action='revoke' then
    uid := (p_data->>'staff_id')::uuid;
    select m.role,lower(trim(u.email)) into target_role,dest_email from dh_staff_private.members m join auth.users u on u.id=m.user_id
      where m.firm_id=fid and m.user_id=uid;
    if uid=me or target_role is null or target_role='owner' or (target_role='manager' and member_role<>'owner')
      then raise exception 'Firm access denied' using errcode='42501'; end if;
    -- Cancel existing invites for the same email before removing membership.
    update dh_staff_private.invites set canceled_at=now()
      where firm_id=fid and email=dest_email and canceled_at is null and used_at is null;
    delete from dh_staff_private.members where firm_id=fid and user_id=uid;
  else raise exception 'Unknown action';
  end if;
  return jsonb_build_object('ok',true);
end;
$fn$;
revoke all on function public.dh_staff_portal_v1(text,jsonb) from public, anon, authenticated, service_role;
grant execute on function public.dh_staff_portal_v1(text,jsonb) to authenticated;
commit;
