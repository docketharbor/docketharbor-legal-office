-- New isolated cloud workspace. Does not migrate existing local client records.
begin;
create schema if not exists dh_private;
revoke all on schema dh_private from public, anon, authenticated;
create table dh_private.firms (
 id uuid primary key default gen_random_uuid(),
 name text not null check (length(trim(name)) between 1 and 120),
 created_at timestamptz not null default now()
);
create table dh_private.members (
 firm_id uuid not null references dh_private.firms(id),
 user_id uuid not null references auth.users(id),
 email text not null,
 display_name text not null,
 role text not null check (role in ('Managing Partner','Attorney','Paralegal','Billing & Clerical')),
 active boolean not null default true,
 primary key(firm_id,user_id)
);
create table dh_private.invites (
 id uuid primary key default gen_random_uuid(),
 firm_id uuid not null references dh_private.firms(id),
 email text not null check (length(email) between 3 and 254),
 role text not null check (role in ('Attorney','Paralegal','Billing & Clerical')),
 expires_at timestamptz not null default now()+interval '7 days',
 unique(firm_id,email)
);
create table dh_private.tasks (
 id uuid primary key default gen_random_uuid(),
 firm_id uuid not null references dh_private.firms(id),
 title text not null check(length(trim(title)) between 1 and 160),
 matter_ref text not null default '' check(length(matter_ref)<=80),
 due_date date,
 assignee uuid,
 done boolean not null default false,
 created_by uuid not null,
 foreign key(firm_id,assignee) references dh_private.members(firm_id,user_id)
);
create table dh_private.audit (
 id bigint generated always as identity primary key,
 firm_id uuid not null references dh_private.firms(id),
 actor uuid not null,
 action text not null,
 target text not null,
 occurred_at timestamptz not null default now()
);
alter table dh_private.firms enable row level security;
alter table dh_private.members enable row level security;
alter table dh_private.invites enable row level security;
alter table dh_private.tasks enable row level security;
alter table dh_private.audit enable row level security;
revoke all on all tables in schema dh_private from public, anon, authenticated;
create function dh_private.verified_email() returns text language sql stable security definer set search_path='' as $$
 select lower(u.email) from auth.users u where u.id=auth.uid() and u.email_confirmed_at is not null
$$;
create function dh_private.actor_role(f uuid) returns text language sql stable security definer set search_path='' as $$
 select m.role from dh_private.members m where m.firm_id=f and m.user_id=auth.uid() and m.active and dh_private.verified_email() is not null
$$;
create function dh_private.require_member(f uuid, manager boolean default false) returns text language plpgsql security definer set search_path='' as $$
declare r text;
begin
 r:=dh_private.actor_role(f);
 if r is null or (manager and r<>'Managing Partner') then raise exception 'Access denied' using errcode='42501'; end if;
 return r;
end $$;
create function public.dh_list_firms() returns table(id uuid,name text,role text) language sql stable security definer set search_path='' as $$
 select f.id,f.name,m.role from dh_private.firms f join dh_private.members m on m.firm_id=f.id
 where m.user_id=auth.uid() and m.active and dh_private.verified_email() is not null order by f.name
$$;
create function public.dh_create_firm(firm_name text, owner_name text) returns uuid language plpgsql security definer set search_path='' as $$
declare f uuid; e text:=dh_private.verified_email();
begin
 if e is null then raise exception 'Verified account required' using errcode='42501'; end if;
 if length(trim(owner_name)) not between 1 and 120 then raise exception 'Invalid name'; end if;
 insert into dh_private.firms(name) values(trim(firm_name)) returning id into f;
 insert into dh_private.members values(f,auth.uid(),e,trim(owner_name),'Managing Partner',true);
 insert into dh_private.audit(firm_id,actor,action,target) values(f,auth.uid(),'firm_created',f::text);
 return f;
end $$;
create function public.dh_invite(f uuid, staff_email text, staff_role text) returns void language plpgsql security definer set search_path='' as $$
declare e text:=lower(trim(staff_email));
begin
 perform dh_private.require_member(f,true);
 if e !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' or staff_role not in ('Attorney','Paralegal','Billing & Clerical') then raise exception 'Invalid invitation'; end if;
 if exists(select 1 from dh_private.members m where m.firm_id=f and m.email=e) then raise exception 'Existing member; manage their account instead'; end if;
 insert into dh_private.invites(firm_id,email,role) values(f,e,staff_role)
 on conflict(firm_id,email) do update set role=excluded.role, expires_at=now()+interval '7 days';
 insert into dh_private.audit(firm_id,actor,action,target) values(f,auth.uid(),'staff_invited',e);
end $$;
create function public.dh_my_invites() returns table(id uuid,firm_name text,role text,expires_at timestamptz) language sql stable security definer set search_path='' as $$
 select i.id,f.name,i.role,i.expires_at from dh_private.invites i join dh_private.firms f on f.id=i.firm_id
 where i.email=dh_private.verified_email() and i.expires_at>now()
$$;
create function public.dh_accept_invite(invite_id uuid, staff_name text) returns uuid language plpgsql security definer set search_path='' as $$
declare i dh_private.invites; e text:=dh_private.verified_email();
begin
 if e is null or length(trim(staff_name)) not between 1 and 120 then raise exception 'Verified account and name required'; end if;
 select * into i from dh_private.invites where id=invite_id and email=e and expires_at>now() for update;
 if not found then raise exception 'Invalid or expired invitation' using errcode='42501'; end if;
 insert into dh_private.members values(i.firm_id,auth.uid(),e,trim(staff_name),i.role,true);
 delete from dh_private.invites where id=i.id;
 insert into dh_private.audit(firm_id,actor,action,target) values(i.firm_id,auth.uid(),'staff_joined',auth.uid()::text);
 return i.firm_id;
end $$;
create function public.dh_team(f uuid) returns table(user_id uuid,display_name text,role text,active boolean) language plpgsql stable security definer set search_path='' as $$
begin
 perform dh_private.require_member(f);
 return query select m.user_id,m.display_name,m.role,m.active from dh_private.members m where m.firm_id=f order by m.display_name;
end $$;
create function public.dh_pending_invites(f uuid) returns table(id uuid,email text,role text,expires_at timestamptz) language plpgsql stable security definer set search_path='' as $$
begin
 perform dh_private.require_member(f,true);
 return query select i.id,i.email,i.role,i.expires_at from dh_private.invites i where i.firm_id=f order by i.email;
end $$;
create function public.dh_cancel_invite(f uuid, invite_id uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 perform dh_private.require_member(f,true);
 delete from dh_private.invites where firm_id=f and id=invite_id;
 insert into dh_private.audit(firm_id,actor,action,target) values(f,auth.uid(),'invite_cancelled',invite_id::text);
end $$;
create function public.dh_set_member_active(f uuid, member_id uuid, enabled boolean) returns void language plpgsql security definer set search_path='' as $$
begin
 perform dh_private.require_member(f,true);
 update dh_private.members set active=enabled where firm_id=f and user_id=member_id and role<>'Managing Partner';
 if not found then raise exception 'Member cannot be modified'; end if;
 insert into dh_private.audit(firm_id,actor,action,target) values(f,auth.uid(),case when enabled then 'staff_enabled' else 'staff_disabled' end,member_id::text);
end $$;
create function public.dh_tasks(f uuid) returns table(id uuid,title text,matter_ref text,due_date date,assignee uuid,done boolean) language plpgsql stable security definer set search_path='' as $$
begin
 perform dh_private.require_member(f);
 return query select t.id,t.title,t.matter_ref,t.due_date,t.assignee,t.done from dh_private.tasks t where t.firm_id=f order by t.done,t.due_date nulls last,t.title;
end $$;
create function public.dh_add_task(f uuid,task_title text, matter text, due date, assigned uuid) returns void language plpgsql security definer set search_path='' as $$
declare task_id uuid;
begin
 perform dh_private.require_member(f);
 if assigned is not null and not exists(select 1 from dh_private.members m where m.firm_id=f and m.user_id=assigned and m.active) then raise exception 'Invalid assignee'; end if;
 insert into dh_private.tasks(firm_id,title,matter_ref,due_date,assignee,created_by) values(f,trim(task_title),coalesce(trim(matter),''),due,assigned,auth.uid()) returning id into task_id;
 insert into dh_private.audit(firm_id,actor,action,target) values(f,auth.uid(),'task_created',task_id::text);
end $$;
create function public.dh_set_task_done(f uuid,task_id uuid, completed boolean) returns void language plpgsql security definer set search_path='' as $$
declare r text;
begin
 r:=dh_private.require_member(f);
 update dh_private.tasks set done=completed where firm_id=f and id=task_id and (r in ('Managing Partner','Attorney') or assignee=auth.uid() or created_by=auth.uid());
 if not found then raise exception 'Task access denied' using errcode='42501'; end if;
 insert into dh_private.audit(firm_id,actor,action,target) values(f,auth.uid(),'task_status_changed',task_id::text);
end $$;
create function public.dh_audit(f uuid) returns table(actor uuid,action text,target text,occurred_at timestamptz) language plpgsql stable security definer set search_path='' as $$
begin
 perform dh_private.require_member(f,true);
 return query select a.actor,a.action,a.target,a.occurred_at from dh_private.audit a where a.firm_id=f order by a.id desc limit 100;
end $$;
revoke execute on all functions in schema dh_private from public,anon,authenticated;
-- Explicitly grant only the authenticated RPC entry points (no direct table access).
do $$
declare fn regprocedure;
begin
 for fn in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('dh_list_firms','dh_create_firm','dh_invite','dh_my_invites','dh_accept_invite','dh_team','dh_pending_invites','dh_cancel_invite','dh_set_member_active','dh_tasks','dh_add_task','dh_set_task_done','dh_audit')
 loop
 execute format('revoke all on function %s from public, anon, authenticated',fn);
 execute format('grant execute on function %s to authenticated',fn);
 end loop;
end $$;
commit;
