-- Remove only the app membership and username. Keep Auth identity and historical
-- accounting actor references; active sessions lose access through membership checks.
create function private.remove_unassigned_coach(p_user uuid) returns void language plpgsql security definer set search_path='' as $$
declare o uuid;
begin
 select org_id into o from public.memberships where user_id=auth.uid() and role='admin';
 if o is null then raise exception 'Accés denegat';end if;
 -- Same organization lock as assignment changes and invitation acceptance.
 perform 1 from public.organizations where id=o for update;
 if p_user=auth.uid() or not exists(select 1 from public.memberships where user_id=p_user and org_id=o and role='coach') then raise exception 'Entrenador no autoritzat';end if;
 if exists(select 1 from public.event_staff where user_id=p_user) then raise exception 'Retira primer totes les tecnificacions assignades';end if;
 delete from private.coach_logins where user_id=p_user;
 delete from public.memberships where user_id=p_user and org_id=o and role='coach';
 insert into public.audit(org_id,actor,action,entity_id) values(o,auth.uid(),'coach:removed',p_user::text);
end$$;
create function public.remove_unassigned_coach(p_user uuid) returns void language sql security invoker set search_path='' as $$select private.remove_unassigned_coach(p_user)$$;
revoke execute on function private.remove_unassigned_coach(uuid),public.remove_unassigned_coach(uuid) from public,anon;
grant execute on function private.remove_unassigned_coach(uuid),public.remove_unassigned_coach(uuid) to authenticated;
notify pgrst,'reload schema';
