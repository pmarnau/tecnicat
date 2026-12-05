alter table public.events add column cash_contributions jsonb not null default '[]'::jsonb,
 add column cash_change_revision integer not null default 0;
-- Preserve existing amounts. Ownership must be supplied by the administrator.
update public.events set cash_contributions=jsonb_build_array(jsonb_build_object('id','legacy','name','','amount_cents',cash_initial_cents)) where cash_initial_cents>0;
create function private.save_cash_contributions(p_event uuid,p_rows jsonb,p_revision integer) returns void language plpgsql security definer set search_path='' as $$
declare ev public.events;r jsonb;total bigint=0;clean jsonb='[]'::jsonb;amount bigint;
begin
 select * into ev from public.events where id=p_event for update;
 if ev.id is null or not private.allowed(p_event,array[]::text[]) then raise exception 'Accés denegat';end if;
 if ev.cash_change_revision is distinct from p_revision then raise exception 'El canvi s’ha modificat des d’un altre dispositiu. Actualitza la pàgina abans de tornar a desar';end if;
 if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows)>50 then raise exception 'Aportacions no vàlides';end if;
 if (select count(distinct value->>'id') from jsonb_array_elements(p_rows))<>jsonb_array_length(p_rows) then raise exception 'Aportacions duplicades';end if;
 for r in select * from jsonb_array_elements(p_rows) loop
  if length(coalesce(r->>'id','')) not between 1 and 80 or length(trim(coalesce(r->>'name',''))) not between 1 and 100 or coalesce(r->>'amount_cents','') !~ '^[0-9]+$' then raise exception 'Indica qui aporta el canvi i l’import';end if;
  amount=(r->>'amount_cents')::bigint;
  if amount<=0 or amount>2147483647 then raise exception 'L’import del canvi no és vàlid';end if;
  total=total+amount;
  clean=clean||jsonb_build_array(jsonb_build_object('id',r->>'id','name',trim(r->>'name'),'amount_cents',amount));
 end loop;
 if total>2147483647 then raise exception 'L’import total del canvi no és vàlid';end if;
 perform private.save_cash_initial(p_event,total::integer);
 update public.events set cash_contributions=clean,cash_change_revision=cash_change_revision+1 where id=p_event;
 insert into public.audit(org_id,event_id,actor,action,entity_id,details) values(ev.org_id,p_event,auth.uid(),'cash:contributions_saved',p_event::text,jsonb_build_object('before_total',ev.cash_initial_cents,'after_total',total));
end$$;
create function public.save_cash_contributions(p_event uuid,p_rows jsonb,p_revision integer) returns void language sql security invoker set search_path='' as $$select private.save_cash_contributions(p_event,p_rows,p_revision)$$;
revoke execute on function private.save_cash_contributions(uuid,jsonb,integer),public.save_cash_contributions(uuid,jsonb,integer) from public,anon;
grant execute on function private.save_cash_contributions(uuid,jsonb,integer),public.save_cash_contributions(uuid,jsonb,integer) to authenticated;

create or replace function private.coach_event_balance(p_event uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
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
 select jsonb_build_object('expected',r.expected,'outstanding',r.outstanding,'collected',p.collected,'planned',e.planned,'actual',e.actual,'spent',e.spent,'expensePending',e.actual-e.spent,'forecast',r.expected-e.planned,'cashResult',p.collected-e.spent,'economic',p.collected-e.actual,'margin',case when p.collected>0 then (p.collected-e.actual)*100.0/p.collected else null end,'average',case when r.n>0 then p.collected*1.0/r.n else 0 end,'cost',case when r.n>0 then e.actual*1.0/r.n else 0 end,'breakEven',case when r.expected>0 and r.n>0 then ceil(e.actual*r.n*1.0/r.expected) else null end,'cash',p.cash-e.cash) into result from r cross join p cross join e;
 return result;
end$$;

notify pgrst,'reload schema';
