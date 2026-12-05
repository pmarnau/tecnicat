create schema if not exists private;
create table public.organizations(id uuid primary key default gen_random_uuid(),name text not null,retention_days integer not null default 730 check(retention_days>0));
create table public.memberships(user_id uuid primary key references auth.users(id),org_id uuid not null references public.organizations,role text not null check(role in ('admin','cashier','coach')));
create table public.events(id uuid primary key default gen_random_uuid(),org_id uuid not null references public.organizations,name text not null,date date not null,season text not null default '',time text not null default '',location text not null default '',description text not null default '',coaches text not null default '',poster_url text,capacity integer not null default 100 check(capacity>0),price_cents integer not null check(price_cents>=0),pricing jsonb not null default '{"mode":"fixed"}',status text not null default 'preparacion' check(status in ('preparacion','abiertas','cerradas','en_curso','finalizada','cancelada')),archived boolean not null default false,privacy_locked boolean not null default false,created_at timestamptz not null default now());
create table public.event_staff(event_id uuid references public.events on delete cascade,user_id uuid references public.memberships,primary key(event_id,user_id));
create table public.registrations(id uuid primary key default gen_random_uuid(),event_id uuid not null references public.events,name text not null,club text not null default '',modality text not null default '',source_key text not null,original_cents integer not null check(original_cents>=0),discount_cents integer not null default 0 check(discount_cents>=0),due_cents integer not null check(due_cents>=0),price_reason text not null default '',price_snapshot jsonb not null default '{}',cancelled boolean not null default false,internal_note text not null default '',created_at timestamptz not null default now(),unique(event_id,source_key));
create table public.sensitive(registration_id uuid primary key references public.registrations on delete cascade,data jsonb not null default '{}');
create table public.payments(id uuid primary key default gen_random_uuid(),event_id uuid not null references public.events,registration_id uuid not null references public.registrations,amount_cents integer not null check(amount_cents<>0),method text not null check(method in ('cash','card','transfer')),reason text not null,actor uuid not null references auth.users,request_id uuid not null unique,payload jsonb not null,created_at timestamptz not null default now());
create table public.attendance(event_id uuid not null references public.events,registration_id uuid references public.registrations,session text not null default 'general',status text not null check(status in ('presente','ausente','pendiente')),actor uuid not null references auth.users,updated_at timestamptz not null default now(),primary key(registration_id,session));
create table public.expenses(id uuid primary key default gen_random_uuid(),event_id uuid not null references public.events,concept text not null,category text not null,planned_cents integer not null check(planned_cents>=0),actual_cents integer not null check(actual_cents>=0),paid_cents integer not null check(paid_cents>=0 and paid_cents<=actual_cents),method text not null check(method in ('cash','card','transfer')),date date not null,vendor text not null default '',notes text not null default '',attachment_path text);
create table public.cash_closures(id uuid primary key default gen_random_uuid(),event_id uuid not null unique references public.events,initial_cents integer not null check(initial_cents>=0),expected_cents integer not null,counted_cents integer not null check(counted_cents>=0),difference_cents integer not null,notes text not null,actor uuid not null references auth.users,created_at timestamptz not null default now());
create table public.audit(id bigint generated always as identity primary key,event_id uuid references public.events,org_id uuid not null references public.organizations,actor uuid,action text not null,entity_id text not null,details jsonb not null default '{}',created_at timestamptz not null default now());
create table public.google_links(event_id uuid primary key references public.events,sheet_id text not null,range text not null default 'A1:AZ5001',folder_id text,form_id text,mapping jsonb not null,source_namespace text not null,last_sync timestamptz,last_error text);
create table private.google_tokens(org_id uuid primary key references public.organizations,encrypted text not null,updated_at timestamptz not null default now());
create index on public.events(org_id);create index on public.registrations(event_id);create index on public.payments(registration_id);create index on public.expenses(event_id);create index on public.event_staff(user_id);

create function private.is_admin(o uuid) returns boolean language sql stable security definer set search_path='' as $$select auth.uid() is not null and exists(select 1 from public.memberships where user_id=auth.uid() and org_id=o and role='admin')$$;
create function private.allowed(e uuid,roles text[]) returns boolean language sql stable security definer set search_path='' as $$select auth.uid() is not null and exists(select 1 from public.events ev join public.memberships m on m.org_id=ev.org_id where ev.id=e and m.user_id=auth.uid() and (m.role='admin' or (m.role=any(roles) and exists(select 1 from public.event_staff s where s.event_id=e and s.user_id=auth.uid()))))$$;
create function private.log_change() returns trigger language plpgsql security definer set search_path='' as $$declare v jsonb; e uuid; o uuid;begin v=coalesce(to_jsonb(new),to_jsonb(old));if TG_TABLE_NAME='events' then e=(v->>'id')::uuid;o=(v->>'org_id')::uuid;else e=(v->>'event_id')::uuid;select org_id into o from public.events where id=e;end if;insert into public.audit(event_id,org_id,actor,action,entity_id,details) values(e,o,auth.uid(),TG_TABLE_NAME||':'||TG_OP,coalesce(v->>'id',v->>'registration_id',v->>'user_id',e::text),jsonb_build_object('before_due',to_jsonb(old)->'due_cents','after_due',to_jsonb(new)->'due_cents','before_paid',to_jsonb(old)->'paid_cents','after_paid',to_jsonb(new)->'paid_cents','cancelled',v->'cancelled'));return coalesce(new,old);end$$;

do $$declare t text;begin foreach t in array array['organizations','memberships','events','event_staff','registrations','sensitive','payments','attendance','expenses','cash_closures','audit','google_links'] loop execute format('alter table public.%I enable row level security',t);end loop;foreach t in array array['events','event_staff','registrations','payments','attendance','expenses','cash_closures','google_links'] loop execute format('create trigger audit_change after insert or update or delete on public.%I for each row execute function private.log_change()',t);end loop;end$$;
alter table private.google_tokens enable row level security;
create policy org_read on public.organizations for select to authenticated using(private.is_admin(id));
create policy org_update on public.organizations for update to authenticated using(private.is_admin(id)) with check(private.is_admin(id));
create policy membership_read on public.memberships for select to authenticated using(user_id=auth.uid() or private.is_admin(org_id));
create policy membership_manage on public.memberships for all to authenticated using(private.is_admin(org_id)) with check(private.is_admin(org_id));
create policy event_read on public.events for select to authenticated using(private.allowed(id,array['coach','cashier']));
create policy event_manage on public.events for all to authenticated using(private.is_admin(org_id)) with check(private.is_admin(org_id));
create policy staff_manage on public.event_staff for all to authenticated using(private.allowed(event_id,array[]::text[])) with check(private.allowed(event_id,array[]::text[]));
create policy registration_read on public.registrations for select to authenticated using(private.allowed(event_id,array['cashier']));
create policy sensitive_admin on public.sensitive for all to authenticated using(exists(select 1 from public.registrations r where r.id=registration_id and private.allowed(r.event_id,array[]::text[]))) with check(exists(select 1 from public.registrations r where r.id=registration_id and private.allowed(r.event_id,array[]::text[])));
create policy payments_read on public.payments for select to authenticated using(private.allowed(event_id,array['cashier']));
create policy attendance_read on public.attendance for select to authenticated using(private.allowed(event_id,array['cashier','coach']));
create policy expense_admin on public.expenses for all to authenticated using(private.allowed(event_id,array[]::text[])) with check(private.allowed(event_id,array[]::text[]));
create policy closure_read on public.cash_closures for select to authenticated using(private.allowed(event_id,array[]::text[]));
create policy audit_read on public.audit for select to authenticated using(private.is_admin(org_id));
create policy google_admin on public.google_links for all to authenticated using(private.allowed(event_id,array[]::text[])) with check(private.allowed(event_id,array[]::text[]));
grant usage on schema public,private to authenticated;
grant select on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;
grant usage,select on all sequences in schema public to service_role;
grant insert,update,delete on public.events,public.event_staff,public.expenses,public.google_links to authenticated;
grant update on public.organizations to authenticated;
-- Membership administration must use a controlled server/SQL operation, not arbitrary client writes.
revoke all on public.memberships from authenticated;grant select on public.memberships to authenticated;
revoke all on all tables in schema private from public,anon,authenticated;
grant usage on schema private to service_role;
grant all on private.google_tokens to service_role;

create function private.record_payment(p_registration uuid,p_request uuid,p_amount integer,p_method text,p_reason text,p_attend boolean) returns uuid language plpgsql security definer set search_path='' as $$
declare r public.registrations; prior public.payments; total bigint; amount integer; result uuid; payload jsonb;
begin
 select * into r from public.registrations where id=p_registration;
 perform 1 from public.events where id=r.event_id for update;
 select * into r from public.registrations where id=p_registration for update;
 if r.id is null or not private.allowed(r.event_id,array['cashier']) then raise exception 'Acceso denegado';end if;
 payload=jsonb_build_object('registration',p_registration,'amount',p_amount,'method',p_method,'reason',p_reason,'attend',p_attend);
 select * into prior from public.payments where request_id=p_request;
 if prior.id is not null then if prior.payload<>payload or prior.actor<>auth.uid() then raise exception 'Clave de idempotencia reutilizada';end if;return prior.id;end if;
 perform 1 from public.events where id=r.event_id for update;
 if exists(select 1 from public.cash_closures where event_id=r.event_id) then raise exception 'Caja cerrada';end if;
 select coalesce(sum(amount_cents),0) into total from public.payments where registration_id=r.id;
 amount=coalesce(p_amount,r.due_cents-total);
 if length(trim(p_reason))=0 or p_method not in ('cash','card','transfer') or amount=0 or (amount>0 and (r.cancelled or total+amount>r.due_cents)) or total+amount<0 then raise exception 'Importe inválido o saldo ya cobrado';end if;
 if amount<0 and not private.allowed(r.event_id,array[]::text[]) then raise exception 'Devoluciones: solo administrador';end if;
 insert into public.payments(event_id,registration_id,amount_cents,method,reason,actor,request_id,payload) values(r.event_id,r.id,amount,p_method,p_reason,auth.uid(),p_request,payload) returning id into result;
 if p_attend then insert into public.attendance(event_id,registration_id,session,status,actor) values(r.event_id,r.id,'general','presente',auth.uid()) on conflict(registration_id,session) do update set status='presente',actor=auth.uid(),updated_at=now();end if;
 return result;
end$$;
create function public.record_payment(p_registration uuid,p_request uuid,p_amount integer default null,p_method text default 'cash',p_reason text default 'Cobro',p_attend boolean default false) returns uuid language sql security invoker set search_path='' as $$select private.record_payment(p_registration,p_request,p_amount,p_method,p_reason,p_attend)$$;

create function private.set_attendance(p_registration uuid,p_session text,p_status text) returns void language plpgsql security definer set search_path='' as $$declare r public.registrations;begin select * into r from public.registrations where id=p_registration;if r.id is null or r.cancelled or not private.allowed(r.event_id,array['coach','cashier']) or length(p_session) not between 1 and 100 then raise exception 'Acceso denegado';end if;insert into public.attendance(event_id,registration_id,session,status,actor) values(r.event_id,r.id,p_session,p_status,auth.uid()) on conflict(registration_id,session) do update set status=p_status,actor=auth.uid(),updated_at=now();end$$;
create function public.set_attendance(p_registration uuid,p_session text,p_status text) returns void language sql security invoker set search_path='' as $$select private.set_attendance(p_registration,p_session,p_status)$$;

create function private.import_registrations(p_event uuid,p_rows jsonb) returns integer language plpgsql security definer set search_path='' as $$declare ev public.events;r jsonb;rid uuid;n integer=0;original integer;discount integer;final integer;units integer;mode text;begin
select * into ev from public.events where id=p_event for update;
if ev.id is null or not private.allowed(p_event,array[]::text[]) then raise exception 'Acceso denegado';end if;
if ev.privacy_locked or ev.archived or ev.status in ('cancelada','finalizada') then raise exception 'Evento cerrado para importación';end if;
if jsonb_typeof(p_rows)<>'array' or jsonb_array_length(p_rows)>5000 then raise exception 'Lote inválido';end if;
for r in select * from jsonb_array_elements(p_rows) loop
 if coalesce(r->>'name','')='' or coalesce(r->>'source_key','')='' then raise exception 'Faltan campos';end if;
 if exists(select 1 from public.registrations where event_id=p_event and source_key=r->>'source_key') then
 select id into rid from public.registrations where event_id=p_event and source_key=r->>'source_key';
 update public.registrations set name=r->>'name',club=coalesce(r->>'club',''),modality=coalesce(r->>'modality','') where id=rid and (name,club,modality) is distinct from (r->>'name',coalesce(r->>'club',''),coalesce(r->>'modality',''));
 else
 if (select count(*) from public.registrations where event_id=p_event and not cancelled)>=ev.capacity then raise exception 'Aforo completo';end if;
 mode=coalesce(ev.pricing->>'mode','fixed');units=coalesce((r->>'units')::integer,1);
 if units<1 or units>1000 or mode not in ('fixed','session','day','modality') then raise exception 'Reglas o unidades inválidas';end if;
 original=case when mode='modality' then (ev.pricing->'modalities'->>(r->>'modality'))::integer when mode in ('session','day') then ev.price_cents*units else ev.price_cents end;
 discount=coalesce((ev.pricing->>'specialDiscount')::integer,0)+case when coalesce((r->>'sibling')::boolean,false) then coalesce((ev.pricing->>'siblingDiscount')::integer,0) else 0 end+coalesce((ev.pricing->'clubDiscounts'->>(r->>'club'))::integer,0);
 final=greatest(0,original-discount+coalesce((ev.pricing->>'supplement')::integer,0));
 if original is null or original<0 or discount<0 or coalesce((ev.pricing->>'supplement')::integer,0)<0 then raise exception 'Precios inválidos o modalidad no configurada';end if;
 insert into public.registrations(event_id,name,club,modality,source_key,original_cents,discount_cents,due_cents,price_snapshot) values(p_event,r->>'name',coalesce(r->>'club',''),coalesce(r->>'modality',''),r->>'source_key',original,discount,final,jsonb_build_object('rules',ev.pricing,'units',units,'base',ev.price_cents)) returning id into rid;
 end if;
 insert into public.sensitive(registration_id,data) values(rid,coalesce(r->'sensitive','{}')) on conflict(registration_id) do update set data=excluded.data where public.sensitive.data is distinct from excluded.data;
 n=n+1;
end loop;return n;end$$;
create function public.import_registrations(p_event uuid,p_rows jsonb) returns integer language sql security invoker set search_path='' as $$select private.import_registrations(p_event,p_rows)$$;

create function private.edit_registration(p_id uuid,p_due integer,p_reason text,p_cancelled boolean,p_note text) returns void language plpgsql security definer set search_path='' as $$declare r public.registrations;begin select * into r from public.registrations where id=p_id;perform 1 from public.events where id=r.event_id for update;select * into r from public.registrations where id=p_id for update;if r.id is null or not private.allowed(r.event_id,array[]::text[]) or p_due<0 or length(trim(p_reason))=0 then raise exception 'Cambio no autorizado';end if;if exists(select 1 from public.cash_closures where event_id=r.event_id) then raise exception 'Caja cerrada';end if;if p_due<(select coalesce(sum(amount_cents),0) from public.payments where registration_id=p_id) and not p_cancelled then raise exception 'Devuelve primero el exceso cobrado';end if;update public.registrations set due_cents=p_due,price_reason=p_reason,cancelled=p_cancelled,internal_note=p_note where id=p_id;end$$;
create function public.edit_registration(p_id uuid,p_due integer,p_reason text,p_cancelled boolean,p_note text) returns void language sql security invoker set search_path='' as $$select private.edit_registration(p_id,p_due,p_reason,p_cancelled,p_note)$$;
create function private.close_cash(p_event uuid,p_initial integer,p_counted integer,p_notes text) returns uuid language plpgsql security definer set search_path='' as $$declare result uuid;expected integer;begin perform 1 from public.events where id=p_event for update;if not private.allowed(p_event,array[]::text[]) or p_initial<0 or p_counted<0 then raise exception 'Acceso denegado';end if;expected=p_initial+(select coalesce(sum(amount_cents),0) from public.payments where event_id=p_event and method='cash')-(select coalesce(sum(paid_cents),0) from public.expenses where event_id=p_event and method='cash');insert into public.cash_closures(event_id,initial_cents,expected_cents,counted_cents,difference_cents,notes,actor) values(p_event,p_initial,expected,p_counted,p_counted-expected,p_notes,auth.uid()) returning id into result;return result;end$$;
create function public.close_cash(p_event uuid,p_initial integer,p_counted integer,p_notes text) returns uuid language sql security invoker set search_path='' as $$select private.close_cash(p_event,p_initial,p_counted,p_notes)$$;
create function private.guard_expense() returns trigger language plpgsql set search_path='' as $$begin perform 1 from public.events where id=coalesce(new.event_id,old.event_id) for update;if TG_OP='UPDATE' and new.event_id<>old.event_id then raise exception 'No se puede mover un gasto';end if;if exists(select 1 from public.cash_closures where event_id=coalesce(new.event_id,old.event_id)) then raise exception 'Caja cerrada';end if;return coalesce(new,old);end$$;
create trigger guard_expense before insert or update or delete on public.expenses for each row execute function private.guard_expense();
create function private.anonymize(p_event uuid) returns void language plpgsql security definer set search_path='' as $$begin perform 1 from public.events where id=p_event for update;if not private.allowed(p_event,array[]::text[]) then raise exception 'Acceso denegado';end if;delete from public.sensitive where registration_id in(select id from public.registrations where event_id=p_event);update public.registrations set name='Participante anonimizada',club='',modality='',internal_note='' where event_id=p_event;delete from public.google_links where event_id=p_event;update public.events set privacy_locked=true,archived=true where id=p_event;end$$;
create function public.anonymize(p_event uuid) returns void language sql security invoker set search_path='' as $$select private.anonymize(p_event)$$;
revoke execute on all functions in schema private from public,anon;
revoke execute on all functions in schema public from public,anon;
grant execute on all functions in schema private to authenticated;
grant execute on all functions in schema public to authenticated;
-- Audit triggers carry identifiers only, never raw personal data or OAuth tokens.
-- Realtime includes only tables protected by event-scoped RLS.
alter publication supabase_realtime add table public.registrations,public.payments,public.attendance,public.expenses;
alter table private.google_tokens add column owner_id uuid references auth.users;
create function private.read_google_token(p_org uuid) returns text language sql security definer set search_path='' as $$select encrypted from private.google_tokens where org_id=p_org$$;
create function public.read_google_token(p_org uuid) returns text language sql security invoker set search_path='' as $$select private.read_google_token(p_org)$$;
create function private.save_google_token(p_org uuid,p_owner uuid,p_encrypted text) returns void language plpgsql security definer set search_path='' as $$begin if not exists(select 1 from public.memberships where user_id=p_owner and org_id=p_org and role='admin') then raise exception 'Administrador requerido';end if;insert into private.google_tokens(org_id,owner_id,encrypted) values(p_org,p_owner,p_encrypted) on conflict(org_id) do update set encrypted=excluded.encrypted,owner_id=excluded.owner_id,updated_at=now();end$$;
create function public.save_google_token(p_org uuid,p_owner uuid,p_encrypted text) returns void language sql security invoker set search_path='' as $$select private.save_google_token(p_org,p_owner,p_encrypted)$$;
create function private.delete_google_token(p_org uuid) returns void language sql security definer set search_path='' as $$delete from private.google_tokens where org_id=p_org$$;
create function public.delete_google_token(p_org uuid) returns void language sql security invoker set search_path='' as $$select private.delete_google_token(p_org)$$;
create function private.import_google_job(p_event uuid,p_rows jsonb) returns integer language plpgsql security definer set search_path='' as $$declare owner uuid;org uuid;result integer;begin select org_id into org from public.events where id=p_event;select owner_id into owner from private.google_tokens where org_id=org;if not exists(select 1 from public.memberships where user_id=owner and org_id=org and role='admin') then raise exception 'Conexión sin administrador activo';end if;perform set_config('request.jwt.claim.sub',owner::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',owner,'role','authenticated')::text,true);result=private.import_registrations(p_event,p_rows);insert into public.audit(event_id,org_id,actor,action,entity_id) values(p_event,org,owner,'google:scheduled_sync',p_event::text);return result;end$$;
create function public.import_google_job(p_event uuid,p_rows jsonb) returns integer language sql security invoker set search_path='' as $$select private.import_google_job(p_event,p_rows)$$;
revoke execute on function private.read_google_token(uuid),public.read_google_token(uuid),private.save_google_token(uuid,uuid,text),public.save_google_token(uuid,uuid,text),private.delete_google_token(uuid),public.delete_google_token(uuid),private.import_google_job(uuid,jsonb),public.import_google_job(uuid,jsonb) from public,anon,authenticated;
grant execute on function private.read_google_token(uuid),public.read_google_token(uuid),private.save_google_token(uuid,uuid,text),public.save_google_token(uuid,uuid,text),private.delete_google_token(uuid),public.delete_google_token(uuid),private.import_google_job(uuid,jsonb),public.import_google_job(uuid,jsonb) to service_role;

create function private.protect_privacy_lock() returns trigger language plpgsql set search_path='' as $$begin if old.privacy_locked and not new.privacy_locked then raise exception 'Anonimización irreversible';end if;return new;end$$;
create trigger protect_privacy_lock before update on public.events for each row execute function private.protect_privacy_lock();
revoke execute on function private.protect_privacy_lock() from public,anon,authenticated;

-- Safe operational projection: coaches cannot SELECT the financial/source registration table.
create function private.participant_roster(p_event uuid) returns table(id uuid,event_id uuid,name text,club text,modality text,cancelled boolean) language sql stable security definer set search_path='' as $$select r.id,r.event_id,r.name,r.club,r.modality,r.cancelled from public.registrations r where r.event_id=p_event and private.allowed(p_event,array['coach','cashier'])$$;
create function public.participant_roster(p_event uuid) returns table(id uuid,event_id uuid,name text,club text,modality text,cancelled boolean) language sql stable security invoker set search_path='' as $$select * from private.participant_roster(p_event)$$;
revoke execute on function private.participant_roster(uuid),public.participant_roster(uuid) from public,anon;
grant execute on function private.participant_roster(uuid),public.participant_roster(uuid) to authenticated;

create function private.manage_member(p_user uuid,p_role text) returns void language plpgsql security definer set search_path='' as $$declare org uuid;begin
select org_id into org from public.memberships where user_id=auth.uid() and role='admin';if org is null then raise exception 'Acceso denegado';end if;
perform 1 from public.organizations where id=org for update;
if p_user=auth.uid() and p_role is distinct from 'admin' then raise exception 'No puedes retirar tu propio acceso';end if;
if exists(select 1 from public.memberships where user_id=p_user and org_id<>org) then raise exception 'Usuario de otra organización';end if;
if p_role is null then delete from public.event_staff where user_id=p_user;delete from public.memberships where user_id=p_user and org_id=org;
else if p_role not in ('admin','cashier','coach') then raise exception 'Rol inválido';end if;insert into public.memberships(user_id,org_id,role) values(p_user,org,p_role) on conflict(user_id) do update set role=excluded.role;end if;
insert into public.audit(org_id,actor,action,entity_id,details) values(org,auth.uid(),'membership:change',p_user::text,jsonb_build_object('role',p_role));end$$;
create function public.manage_member(p_user uuid,p_role text) returns void language sql security invoker set search_path='' as $$select private.manage_member(p_user,p_role)$$;
revoke execute on function private.manage_member(uuid,text),public.manage_member(uuid,text) from public,anon;
grant execute on function private.manage_member(uuid,text),public.manage_member(uuid,text) to authenticated;
