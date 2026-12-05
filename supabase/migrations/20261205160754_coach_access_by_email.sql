create function private.lookup_coach_email(p_email text) returns uuid language plpgsql security definer set search_path='' as $$
declare o uuid;u uuid; m public.memberships;
begin
 select org_id into o from public.memberships where user_id=auth.uid() and role='admin';
 if o is null then raise exception 'Accés denegat';end if;
 if length(p_email)>254 or p_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then raise exception 'Escriu un correu electrònic vàlid';end if;
 select id into u from auth.users where lower(email)=lower(trim(p_email)) and deleted_at is null;
 select * into m from public.memberships where user_id=u;
 if m.user_id is not null and (m.org_id<>o or m.role<>'coach') then raise exception 'Aquest compte no es pot gestionar com a entrenador';end if;
 return u;
end$$;
create function public.lookup_coach_email(p_email text) returns uuid language sql security invoker set search_path='' as $$select private.lookup_coach_email(p_email)$$;
create function private.save_coach_access(p_email text,p_events uuid[]) returns uuid language plpgsql security definer set search_path='' as $$
declare o uuid;u uuid;
begin
 select org_id into o from public.memberships where user_id=auth.uid() and role='admin';
 if o is null then raise exception 'Accés denegat';end if;
 perform 1 from public.organizations where id=o for update;
 u=private.lookup_coach_email(p_email);
 if u is null then raise exception 'Cal preparar primer la invitació';end if;
 if p_events is null or array_length(p_events,1)>100 or exists(select 1 from unnest(p_events) e where not exists(select 1 from public.events where id=e and org_id=o)) then raise exception 'Tecnificació no autoritzada';end if;
 insert into public.memberships(user_id,org_id,role) values(u,o,'coach') on conflict(user_id) do nothing;
 if not exists(select 1 from public.memberships where user_id=u and org_id=o and role='coach') then raise exception 'Compte no autoritzat';end if;
 delete from public.event_staff where user_id=u and event_id not in(select unnest(p_events));
 insert into public.event_staff(event_id,user_id) select distinct e,u from unnest(p_events) e on conflict do nothing;
 insert into public.audit(org_id,actor,action,entity_id) values(o,auth.uid(),'coach:access_saved',u::text);
 return u;
end$$;
create function public.save_coach_access(p_email text,p_events uuid[]) returns uuid language sql security invoker set search_path='' as $$select private.save_coach_access(p_email,p_events)$$;
create function private.list_coach_access() returns table(user_id uuid,email text,event_ids uuid[]) language sql stable security definer set search_path='' as $$
 select m.user_id,u.email::text,coalesce(array_agg(s.event_id) filter(where s.event_id is not null),'{}'::uuid[])
 from public.memberships m join auth.users u on u.id=m.user_id left join public.event_staff s on s.user_id=m.user_id
 where m.role='coach' and private.is_admin(m.org_id) group by m.user_id,u.email order by u.email;
$$;
create function public.list_coach_access() returns table(user_id uuid,email text,event_ids uuid[]) language sql stable security invoker set search_path='' as $$select * from private.list_coach_access()$$;
revoke execute on function private.lookup_coach_email(text),public.lookup_coach_email(text),private.save_coach_access(text,uuid[]),public.save_coach_access(text,uuid[]),private.list_coach_access(),public.list_coach_access() from public,anon;
grant execute on function private.lookup_coach_email(text),public.lookup_coach_email(text),private.save_coach_access(text,uuid[]),public.save_coach_access(text,uuid[]),private.list_coach_access(),public.list_coach_access() to authenticated;
notify pgrst,'reload schema';
