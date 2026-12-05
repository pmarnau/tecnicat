create or replace function private.set_attendance(p_registration uuid,p_session text,p_status text) returns void language plpgsql security definer set search_path='' as $$declare r public.registrations;begin select * into r from public.registrations where id=p_registration;if r.id is null or r.cancelled or not private.allowed(r.event_id,array['cashier']) or length(p_session) not between 1 and 100 then raise exception 'Acceso denegado';end if;insert into public.attendance(event_id,registration_id,session,status,actor) values(r.event_id,r.id,p_session,p_status,auth.uid()) on conflict(registration_id,session) do update set status=p_status,actor=auth.uid(),updated_at=now();end$$;
create or replace function private.manage_member(p_user uuid,p_role text) returns void language plpgsql security definer set search_path='' as $$declare org uuid;begin
select org_id into org from public.memberships where user_id=auth.uid() and role='admin';if org is null then raise exception 'Acceso denegado';end if;
perform 1 from public.organizations where id=org for update;
if p_user=auth.uid() and p_role is distinct from 'admin' then raise exception 'No puedes retirar tu propio acceso';end if;
if exists(select 1 from public.memberships where user_id=p_user and org_id<>org) then raise exception 'Usuario de otra organización';end if;
if p_role is null then delete from public.event_staff where user_id=p_user;delete from public.memberships where user_id=p_user and org_id=org;
else if p_role not in ('admin','coach') then raise exception 'Rol inválido';end if;insert into public.memberships(user_id,org_id,role) values(p_user,org,p_role) on conflict(user_id) do update set role=excluded.role;end if;
insert into public.audit(org_id,actor,action,entity_id,details) values(org,auth.uid(),'membership:change',p_user::text,jsonb_build_object('role',p_role));end$$;

-- Read-only RPCs return only data from explicitly assigned events. No direct table grants.
create function private.coach_registration_data(p_event uuid) returns table(registration_id uuid,data jsonb) language sql stable security definer set search_path='' as $$
 select s.registration_id,s.data from public.sensitive s join public.registrations r on r.id=s.registration_id
 where r.event_id=p_event and not r.app_deleted and not r.source_removed and private.allowed(p_event,array['coach']);
$$;
create function public.coach_registration_data(p_event uuid) returns table(registration_id uuid,data jsonb) language sql stable security invoker set search_path='' as $$select * from private.coach_registration_data(p_event)$$;
create function private.coach_event_balance(p_event uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if not private.allowed(p_event,array['coach']) then raise exception 'Accés denegat';end if;
 with paid as (select registration_id,sum(amount_cents) as total from public.payments where event_id=p_event group by registration_id),
 r as (select coalesce(sum(case when not r.cancelled then r.due_cents when r.app_deleted or r.source_removed then coalesce(p.total,0) else 0 end),0) as expected,
 coalesce(sum(case when not r.cancelled then greatest(0,r.due_cents-coalesce(p.total,0)) else 0 end),0) as outstanding,
 count(*) filter(where not r.cancelled) as n
 from public.registrations r left join paid p on p.registration_id=r.id where r.event_id=p_event),
 p as (select coalesce(sum(amount_cents),0) as collected,coalesce(sum(amount_cents) filter(where method='cash'),0) as cash from public.payments where event_id=p_event),
 e as (select coalesce(sum(planned_cents),0) as planned,coalesce(sum(actual_cents),0) as actual,coalesce(sum(paid_cents),0) as spent,coalesce(sum(paid_cents) filter(where method='cash'),0) as cash from public.expenses where event_id=p_event)
 select jsonb_build_object('expected',r.expected,'outstanding',r.outstanding,'collected',p.collected,'planned',e.planned,'actual',e.actual,'spent',e.spent,'expensePending',e.actual-e.spent,'forecast',r.expected-e.planned,'cashResult',p.collected-e.spent,'economic',r.expected-e.actual,'margin',case when r.expected>0 then (r.expected-e.actual)*100.0/r.expected else null end,'average',case when r.n>0 then p.collected*1.0/r.n else 0 end,'cost',case when r.n>0 then e.actual*1.0/r.n else 0 end,'breakEven',case when r.expected>0 and r.n>0 then ceil(e.actual*r.n*1.0/r.expected) else null end,'cash',p.cash-e.cash) into result from r cross join p cross join e;
 return result;
end$$;
create function public.coach_event_balance(p_event uuid) returns jsonb language sql stable security invoker set search_path='' as $$select private.coach_event_balance(p_event)$$;
revoke execute on function private.coach_registration_data(uuid),public.coach_registration_data(uuid),private.coach_event_balance(uuid),public.coach_event_balance(uuid) from public,anon;
grant execute on function private.coach_registration_data(uuid),public.coach_registration_data(uuid),private.coach_event_balance(uuid),public.coach_event_balance(uuid) to authenticated;
notify pgrst,'reload schema';

do $$begin if to_regprocedure('public.rls_auto_enable()') is not null then execute 'revoke execute on function public.rls_auto_enable() from public,anon,authenticated';end if;end$$;
