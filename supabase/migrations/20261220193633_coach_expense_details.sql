-- A narrow, event-scoped projection: no receipt paths, vendors or write permissions.
create function private.coach_event_expenses(p_event uuid)
returns table(id uuid,event_id uuid,concept text,category text,actual_cents integer)
language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not private.allowed(p_event,array['coach']) then raise exception 'Accés denegat';end if;
 return query select e.id,e.event_id,e.concept,e.category,e.actual_cents from public.expenses e where e.event_id=p_event order by e.date,e.id;
end$$;
create function public.coach_event_expenses(p_event uuid)
returns table(id uuid,event_id uuid,concept text,category text,actual_cents integer)
language sql stable security invoker set search_path='' as $$select * from private.coach_event_expenses(p_event)$$;
revoke all on function private.coach_event_expenses(uuid),public.coach_event_expenses(uuid) from public,anon;
grant execute on function private.coach_event_expenses(uuid),public.coach_event_expenses(uuid) to authenticated;
notify pgrst,'reload schema';
