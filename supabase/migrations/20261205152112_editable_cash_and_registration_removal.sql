-- Editable cash keeps earlier close records for audit; saving reopens movements.
alter table public.events add column cash_initial_cents integer not null default 0 check(cash_initial_cents>=0);
update public.events e set cash_initial_cents=c.initial_cents from public.cash_closures c where c.event_id=e.id;
create table private.cash_closure_history (like public.cash_closures including defaults including constraints);
alter table private.cash_closure_history enable row level security;
revoke all on private.cash_closure_history from public,anon,authenticated;
create function private.save_cash_initial(p_event uuid,p_initial integer) returns void language plpgsql security definer set search_path='' as $$
begin
 perform 1 from public.events where id=p_event for update;
 if not private.allowed(p_event,array[]::text[]) or p_initial is null or p_initial<0 then raise exception 'Import inicial no vàlid o accés denegat';end if;
 insert into private.cash_closure_history select * from public.cash_closures where event_id=p_event;
 delete from public.cash_closures where event_id=p_event;
 update public.events set cash_initial_cents=p_initial where id=p_event;
end$$;
create function public.save_cash_initial(p_event uuid,p_initial integer) returns void language sql security invoker set search_path='' as $$select private.save_cash_initial(p_event,p_initial)$$;

alter table public.registrations add column app_deleted boolean not null default false,
 add column source_removed boolean not null default false,
 add column import_namespace text,
 add column before_source_cancelled boolean not null default false;
update public.registrations r set import_namespace=l.source_namespace from public.google_links l where l.event_id=r.event_id;
create table private.registration_exclusions(event_id uuid not null references public.events,source_key text not null,primary key(event_id,source_key));
alter table private.registration_exclusions enable row level security;
revoke all on private.registration_exclusions from public,anon,authenticated;

create function private.delete_registration(p_id uuid) returns void language plpgsql security definer set search_path='' as $$
declare r public.registrations;
begin
 select * into r from public.registrations where id=p_id;
 perform 1 from public.events where id=r.event_id for update;
 select * into r from public.registrations where id=p_id for update;
 if r.id is null or not private.allowed(r.event_id,array[]::text[]) then raise exception 'Accés denegat';end if;
 insert into private.registration_exclusions values(r.event_id,r.source_key) on conflict do nothing;
 delete from public.sensitive where registration_id=p_id;
 delete from public.attendance where registration_id=p_id;
 if exists(select 1 from public.payments where registration_id=p_id) then
  update public.registrations set name='Inscripció eliminada',club='',modality='',internal_note='',app_deleted=true,cancelled=true where id=p_id;
 else delete from public.registrations where id=p_id;end if;
end$$;
create function public.delete_registration(p_id uuid) returns void language sql security invoker set search_path='' as $$select private.delete_registration(p_id)$$;

-- Keep the existing atomic pricing and ledger-preserving upsert behind a guarded wrapper.
alter function private.import_registrations(uuid,jsonb) rename to import_registrations_upsert;
revoke execute on function private.import_registrations_upsert(uuid,jsonb) from public,anon,authenticated;
create function private.import_registrations(p_event uuid,p_rows jsonb) returns integer language plpgsql security definer set search_path='' as $$
declare filtered jsonb;
begin
 perform 1 from public.events where id=p_event for update;
 if not private.allowed(p_event,array[]::text[]) then raise exception 'Accés denegat';end if;
 if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows)>5000 then raise exception 'Lot no vàlid';end if;
 select coalesce(jsonb_agg(r),'[]') into filtered from jsonb_array_elements(p_rows) r
 where not exists(select 1 from private.registration_exclusions x where x.event_id=p_event and x.source_key=r->>'source_key');
 return private.import_registrations_upsert(p_event,filtered);
end$$;
create function private.sync_registration_snapshot(p_event uuid,p_rows jsonb,p_namespace text) returns integer language plpgsql security definer set search_path='' as $$
declare n integer;
begin
 perform 1 from public.events where id=p_event for update;
 if not private.allowed(p_event,array[]::text[]) or not exists(select 1 from public.google_links where event_id=p_event and source_namespace=p_namespace) then raise exception 'Origen no autoritzat';end if;
 -- A complete successful read is required; API failures never reach this transaction.
 n=private.import_registrations(p_event,p_rows);
 update public.registrations r set cancelled=r.before_source_cancelled,source_removed=false
 where event_id=p_event and source_removed and not app_deleted and exists(select 1 from jsonb_array_elements(p_rows) x where x->>'source_key'=r.source_key);
 update public.registrations r set import_namespace=p_namespace where event_id=p_event and exists(select 1 from jsonb_array_elements(p_rows) x where x->>'source_key'=r.source_key) and import_namespace is distinct from p_namespace;
 update public.registrations r set before_source_cancelled=cancelled,cancelled=true,source_removed=true
 where event_id=p_event and import_namespace=p_namespace and not app_deleted and not source_removed and not exists(select 1 from jsonb_array_elements(p_rows) x where x->>'source_key'=r.source_key);
 return n;
end$$;
create function public.sync_registration_snapshot(p_event uuid,p_rows jsonb,p_namespace text) returns integer language sql security invoker set search_path='' as $$select private.sync_registration_snapshot(p_event,p_rows,p_namespace)$$;
create or replace function private.participant_roster(p_event uuid) returns table(id uuid,event_id uuid,name text,club text,modality text,cancelled boolean) language sql stable security definer set search_path='' as $$select r.id,r.event_id,r.name,r.club,r.modality,r.cancelled from public.registrations r where r.event_id=p_event and not r.app_deleted and not r.source_removed and private.allowed(p_event,array['coach','cashier'])$$;
revoke execute on function private.save_cash_initial(uuid,integer),public.save_cash_initial(uuid,integer),private.delete_registration(uuid),public.delete_registration(uuid),private.import_registrations(uuid,jsonb),private.sync_registration_snapshot(uuid,jsonb,text),public.sync_registration_snapshot(uuid,jsonb,text) from public,anon;
grant execute on function private.save_cash_initial(uuid,integer),public.save_cash_initial(uuid,integer),private.delete_registration(uuid),public.delete_registration(uuid),private.import_registrations(uuid,jsonb),private.sync_registration_snapshot(uuid,jsonb,text),public.sync_registration_snapshot(uuid,jsonb,text) to authenticated;
notify pgrst,'reload schema';

create or replace function private.import_google_job(p_event uuid,p_rows jsonb) returns integer language plpgsql security definer set search_path='' as $$
declare owner uuid;org uuid;ns text;result integer;
begin
 select org_id into org from public.events where id=p_event;
 select owner_id into owner from private.google_tokens where org_id=org;
 if not exists(select 1 from public.memberships where user_id=owner and org_id=org and role='admin') then raise exception 'Conexió sense administrador actiu';end if;
 perform set_config('request.jwt.claim.sub',owner::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',owner,'role','authenticated')::text,true);
 select source_namespace into ns from public.google_links where event_id=p_event;
 result=private.sync_registration_snapshot(p_event,p_rows,ns);
 return result;
end$$;
