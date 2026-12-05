create table private.coach_logins(user_id uuid primary key references auth.users on delete cascade,username text not null unique check(username ~ '^[a-z0-9][a-z0-9._-]{2,63}$'),display_name text not null check(length(display_name) between 2 and 100));
create table private.coach_invitations(id uuid primary key default gen_random_uuid(),org_id uuid not null references public.organizations,token_hash text not null unique check(token_hash ~ '^[0-9a-f]{64}$'),event_ids uuid[] not null,created_by uuid not null references auth.users,created_at timestamptz not null default now(),expires_at timestamptz not null default now()+interval '7 days',revoked boolean not null default false,accepted_by uuid references auth.users on delete set null,accepted_at timestamptz);
create table private.auth_attempts(key text primary key,started_at timestamptz not null default now(),hits integer not null default 1);
alter table private.coach_logins enable row level security;
alter table private.coach_invitations enable row level security;
alter table private.auth_attempts enable row level security;
revoke all on private.coach_logins,private.coach_invitations,private.auth_attempts from public,anon,authenticated;

create function private.create_coach_invitation(p_hash text,p_events uuid[]) returns uuid language plpgsql security definer set search_path='' as $$
declare o uuid;result uuid;
begin
 select org_id into o from public.memberships where user_id=auth.uid() and role='admin';
 if o is null then raise exception 'Accés denegat';end if;
 if p_events is null or cardinality(p_events) not between 1 and 100 or exists(select 1 from unnest(p_events) e where not exists(select 1 from public.events where id=e and org_id=o)) then raise exception 'Selecciona tecnificacions vàlides';end if;
 insert into private.coach_invitations(org_id,token_hash,event_ids,created_by) values(o,p_hash,array(select distinct unnest(p_events)),auth.uid()) returning id into result;
 insert into public.audit(org_id,actor,action,entity_id) values(o,auth.uid(),'coach:invitation_created',result::text);
 return result;
end$$;
create function public.create_coach_invitation(p_hash text,p_events uuid[]) returns uuid language sql security invoker set search_path='' as $$select private.create_coach_invitation(p_hash,p_events)$$;

create function private.list_coach_invitation_links() returns table(id uuid,event_ids uuid[],expires_at timestamptz,revoked boolean,accepted boolean) language sql stable security definer set search_path='' as $$
 select i.id,i.event_ids,i.expires_at,i.revoked,i.accepted_at is not null from private.coach_invitations i where private.is_admin(i.org_id) order by i.created_at desc limit 100;
$$;
create function public.list_coach_invitation_links() returns table(id uuid,event_ids uuid[],expires_at timestamptz,revoked boolean,accepted boolean) language sql stable security invoker set search_path='' as $$select * from private.list_coach_invitation_links()$$;
create function private.revoke_coach_invitation(p_id uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from private.coach_invitations where id=p_id and private.is_admin(org_id)) then raise exception 'Accés denegat';end if;
 update private.coach_invitations set revoked=true where id=p_id;
end$$;
create function public.revoke_coach_invitation(p_id uuid) returns void language sql security invoker set search_path='' as $$select private.revoke_coach_invitation(p_id)$$;

create function private.check_coach_invitation(p_hash text) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from private.coach_invitations where token_hash=p_hash and not revoked and accepted_at is null and expires_at>now());
$$;
create function public.check_coach_invitation(p_hash text) returns boolean language sql stable security invoker set search_path='' as $$select private.check_coach_invitation(p_hash)$$;
create function private.resolve_coach_username(p_username text) returns text language sql stable security definer set search_path='' as $$
 select u.email::text from private.coach_logins l join auth.users u on u.id=l.user_id where l.username=p_username and u.deleted_at is null;
$$;
create function public.resolve_coach_username(p_username text) returns text language sql stable security invoker set search_path='' as $$select private.resolve_coach_username(p_username)$$;

create function private.redeem_coach_invitation(p_hash text,p_user uuid,p_username text,p_name text) returns void language plpgsql security definer set search_path='' as $$
declare i private.coach_invitations;m public.memberships;
begin
 select * into i from private.coach_invitations where token_hash=p_hash for update;
 if i.id is null or i.revoked or i.accepted_at is not null or i.expires_at<=now() then raise exception 'La invitació ha caducat, s’ha anul·lat o ja s’ha utilitzat';end if;
 perform 1 from public.organizations where id=i.org_id for update;
 select * into m from public.memberships where user_id=p_user;
 if m.user_id is not null and (m.org_id<>i.org_id or m.role<>'coach') then raise exception 'Aquest compte no pot acceptar aquesta invitació';end if;
 if exists(select 1 from unnest(i.event_ids) e where not exists(select 1 from public.events where id=e and org_id=i.org_id)) then raise exception 'La invitació ja no és vàlida';end if;
 if exists(select 1 from private.coach_logins where username=p_username and user_id<>p_user) then raise exception 'Aquest nom d’usuari ja està ocupat';end if;
 if exists(select 1 from private.coach_logins where user_id=p_user and username<>p_username) then raise exception 'Usuari no vàlid';end if;
 insert into private.coach_logins(user_id,username,display_name) values(p_user,p_username,p_name) on conflict(user_id) do nothing;
 insert into public.memberships(user_id,org_id,role) values(p_user,i.org_id,'coach') on conflict(user_id) do nothing;
 if not exists(select 1 from public.memberships where user_id=p_user and org_id=i.org_id and role='coach') then raise exception 'Compte no autoritzat';end if;
 insert into public.event_staff(event_id,user_id) select distinct e,p_user from unnest(i.event_ids) e on conflict do nothing;
 update private.coach_invitations set accepted_by=p_user,accepted_at=now() where id=i.id;
 insert into public.audit(org_id,actor,action,entity_id) values(i.org_id,p_user,'coach:invitation_accepted',i.id::text);
end$$;
create function public.redeem_coach_invitation(p_hash text,p_user uuid,p_username text,p_name text) returns void language sql security invoker set search_path='' as $$select private.redeem_coach_invitation(p_hash,p_user,p_username,p_name)$$;

create function private.check_auth_attempt(p_key text,p_limit integer) returns boolean language plpgsql security definer set search_path='' as $$
declare n integer;
begin
 if p_key !~ '^[0-9a-f]{64}$' or p_limit not between 1 and 100 then raise exception 'Petició no vàlida';end if;
 insert into private.auth_attempts as a(key) values(p_key) on conflict(key) do update set hits=case when a.started_at<now()-interval '15 minutes' then 1 else a.hits+1 end,started_at=case when a.started_at<now()-interval '15 minutes' then now() else a.started_at end returning hits into n;
 delete from private.auth_attempts where started_at<now()-interval '1 day';
 return n<=p_limit;
end$$;
create function public.check_auth_attempt(p_key text,p_limit integer) returns boolean language sql security invoker set search_path='' as $$select private.check_auth_attempt(p_key,p_limit)$$;

create function private.list_coach_accounts() returns table(user_id uuid,username text,display_name text,event_ids uuid[]) language sql stable security definer set search_path='' as $$
 select m.user_id,coalesce(l.username,u.email::text),coalesce(l.display_name,u.email::text),coalesce(array_agg(s.event_id) filter(where s.event_id is not null),'{}'::uuid[])
 from public.memberships m join auth.users u on u.id=m.user_id left join private.coach_logins l on l.user_id=m.user_id left join public.event_staff s on s.user_id=m.user_id
 where m.role='coach' and private.is_admin(m.org_id) group by m.user_id,l.username,l.display_name,u.email order by coalesce(l.display_name,u.email::text);
$$;
create function public.list_coach_accounts() returns table(user_id uuid,username text,display_name text,event_ids uuid[]) language sql stable security invoker set search_path='' as $$select * from private.list_coach_accounts()$$;
create function private.save_coach_events(p_user uuid,p_events uuid[]) returns void language plpgsql security definer set search_path='' as $$
declare o uuid;
begin
 select org_id into o from public.memberships where user_id=auth.uid() and role='admin';
 if o is null then raise exception 'Accés denegat';end if;
 perform 1 from public.organizations where id=o for update;
 if not exists(select 1 from public.memberships where user_id=p_user and org_id=o and role='coach') then raise exception 'Entrenador no autoritzat';end if;
 if p_events is null or cardinality(p_events)>100 or exists(select 1 from unnest(p_events) e where not exists(select 1 from public.events where id=e and org_id=o)) then raise exception 'Tecnificació no autoritzada';end if;
 delete from public.event_staff where user_id=p_user and event_id not in(select unnest(p_events));
 insert into public.event_staff(event_id,user_id) select distinct e,p_user from unnest(p_events) e on conflict do nothing;
 insert into public.audit(org_id,actor,action,entity_id) values(o,auth.uid(),'coach:access_saved',p_user::text);
end$$;
create function public.save_coach_events(p_user uuid,p_events uuid[]) returns void language sql security invoker set search_path='' as $$select private.save_coach_events(p_user,p_events)$$;
revoke execute on function private.create_coach_invitation(text,uuid[]),public.create_coach_invitation(text,uuid[]),private.list_coach_invitation_links(),public.list_coach_invitation_links(),private.revoke_coach_invitation(uuid),public.revoke_coach_invitation(uuid),private.list_coach_accounts(),public.list_coach_accounts(),private.save_coach_events(uuid,uuid[]),public.save_coach_events(uuid,uuid[]) from public,anon;
grant execute on function private.create_coach_invitation(text,uuid[]),public.create_coach_invitation(text,uuid[]),private.list_coach_invitation_links(),public.list_coach_invitation_links(),private.revoke_coach_invitation(uuid),public.revoke_coach_invitation(uuid),private.list_coach_accounts(),public.list_coach_accounts(),private.save_coach_events(uuid,uuid[]),public.save_coach_events(uuid,uuid[]) to authenticated;
revoke execute on function private.check_coach_invitation(text),public.check_coach_invitation(text),private.resolve_coach_username(text),public.resolve_coach_username(text),private.redeem_coach_invitation(text,uuid,text,text),public.redeem_coach_invitation(text,uuid,text,text),private.check_auth_attempt(text,integer),public.check_auth_attempt(text,integer) from public,anon,authenticated;
grant execute on function private.check_coach_invitation(text),public.check_coach_invitation(text),private.resolve_coach_username(text),public.resolve_coach_username(text),private.redeem_coach_invitation(text,uuid,text,text),public.redeem_coach_invitation(text,uuid,text,text),private.check_auth_attempt(text,integer),public.check_auth_attempt(text,integer) to service_role;
notify pgrst,'reload schema';
