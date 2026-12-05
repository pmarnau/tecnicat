-- Only ordering metadata is exposed; contact, document and medical data remain private.
create function private.registration_arrival_order(p_event uuid) returns table(id uuid,source_position integer,submitted_at text) language sql stable security definer set search_path='' as $$
 select r.id,case when (s.data->>'source_position') ~ '^[0-9]{1,6}$' then (s.data->>'source_position')::integer else null end,coalesce(s.data->>'submitted_at','')
 from public.registrations r left join public.sensitive s on s.registration_id=r.id
 where r.event_id=p_event and private.allowed(p_event,array['cashier','coach']);
$$;
create function public.registration_arrival_order(p_event uuid) returns table(id uuid,source_position integer,submitted_at text) language sql stable security invoker set search_path='' as $$select * from private.registration_arrival_order(p_event)$$;
revoke all on function private.registration_arrival_order(uuid),public.registration_arrival_order(uuid) from public,anon;
grant execute on function private.registration_arrival_order(uuid),public.registration_arrival_order(uuid) to authenticated;
