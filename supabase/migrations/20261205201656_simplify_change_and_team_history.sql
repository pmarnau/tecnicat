alter table public.events add column cash_change_note text not null default '' check(length(cash_change_note)<=4000);
-- Preserve the existing contributions as notes, independently of all balances.
update public.events e set cash_change_note=coalesce((select string_agg(coalesce(nullif(c->>'name',''),'Propietari pendent d’identificar')||': '||((c->>'amount_cents')::numeric/100)::text||' €',E'\n') from jsonb_array_elements(e.cash_contributions) c),'');
create function private.save_cash_change_note(p_event uuid,p_note text,p_revision integer) returns void language plpgsql security definer set search_path='' as $$
declare ev public.events;
begin
 select * into ev from public.events where id=p_event for update;
 if ev.id is null or not private.allowed(p_event,array[]::text[]) then raise exception 'Accés denegat';end if;
 if ev.cash_change_revision is distinct from p_revision then raise exception 'L’anotació ha canviat en un altre dispositiu. Actualitza la pàgina';end if;
 if p_note is null or length(p_note)>4000 then raise exception 'Anotació no vàlida';end if;
 update public.events set cash_change_note=p_note,cash_change_revision=cash_change_revision+1 where id=p_event;
end$$;
create function public.save_cash_change_note(p_event uuid,p_note text,p_revision integer) returns void language sql security invoker set search_path='' as $$select private.save_cash_change_note(p_event,p_note,p_revision)$$;
revoke all on function private.save_cash_change_note(uuid,text,integer),public.save_cash_change_note(uuid,text,integer) from public,anon;
grant execute on function private.save_cash_change_note(uuid,text,integer),public.save_cash_change_note(uuid,text,integer) to authenticated;

-- Record only meaningful access changes, with a durable identity snapshot.
create function private.log_coach_assignment() returns trigger language plpgsql security definer set search_path='' as $$
declare u uuid;e uuid;o uuid;n text;un text;en text;
begin
 if tg_op='DELETE' then u=old.user_id;e=old.event_id;else u=new.user_id;e=new.event_id;end if;
 select m.org_id,coalesce(l.display_name,a.email::text,'Entrenador'),coalesce(l.username,a.email::text,'') into o,n,un from public.memberships m join auth.users a on a.id=m.user_id left join private.coach_logins l on l.user_id=m.user_id where m.user_id=u and m.role='coach';
 if o is not null then
 select name into en from public.events where id=e;
 insert into public.audit(org_id,event_id,actor,action,entity_id,details) values(o,e,auth.uid(),case when tg_op='DELETE' then 'coach:unassigned' else 'coach:assigned' end,u::text,jsonb_build_object('coach_name',n,'username',un,'event_name',en,'access','Només lectura'));
 end if;
 return null;
end$$;
revoke all on function private.log_coach_assignment() from public,anon,authenticated;
create trigger coach_assignment_history after insert or delete on public.event_staff for each row execute function private.log_coach_assignment();

create function private.log_coach_profile_removal() returns trigger language plpgsql security definer set search_path='' as $$
declare o uuid;
begin
 select org_id into o from public.memberships where user_id=old.user_id and role='coach';
 if o is not null then insert into public.audit(org_id,actor,action,entity_id,details) values(o,auth.uid(),'coach:account_deleted',old.user_id::text,jsonb_build_object('coach_name',old.display_name,'username',old.username));end if;
 return old;
end$$;
revoke all on function private.log_coach_profile_removal() from public,anon,authenticated;
create trigger coach_profile_history before delete on private.coach_logins for each row execute function private.log_coach_profile_removal();

create function private.log_coach_invitation_change() returns trigger language plpgsql security definer set search_path='' as $$
declare names text;who text;
begin
 select string_agg(name,', ' order by name) into names from public.events where id=any(new.event_ids);
 if tg_op='INSERT' then
 insert into public.audit(org_id,actor,action,entity_id,details) values(new.org_id,auth.uid(),'coach:invite_link_created',new.id::text,jsonb_build_object('event_name',names,'access','Només lectura'));
 elsif new.revoked and not old.revoked then
 insert into public.audit(org_id,actor,action,entity_id,details) values(new.org_id,auth.uid(),'coach:invite_link_revoked',new.id::text,jsonb_build_object('event_name',names));
 elsif new.accepted_at is not null and old.accepted_at is null then
 select coalesce(l.display_name,u.email::text,'Entrenador') into who from auth.users u left join private.coach_logins l on l.user_id=u.id where u.id=new.accepted_by;
 insert into public.audit(org_id,actor,action,entity_id,details) values(new.org_id,new.accepted_by,'coach:invite_link_accepted',new.id::text,jsonb_build_object('coach_name',who,'event_name',names,'access','Només lectura'));
 end if;
 return null;
end$$;
revoke all on function private.log_coach_invitation_change() from public,anon,authenticated;
create trigger coach_invitation_history after insert or update on private.coach_invitations for each row execute function private.log_coach_invitation_change();

create unique index coach_visit_once on public.audit(actor,(details->>'visit_id')) where action='coach:visit';
create function private.record_coach_visit(p_visit uuid) returns void language plpgsql security definer set search_path='' as $$
declare o uuid;n text;un text;
begin
 select m.org_id,coalesce(l.display_name,u.email::text,'Entrenador'),coalesce(l.username,u.email::text,'') into o,n,un from public.memberships m join auth.users u on u.id=m.user_id left join private.coach_logins l on l.user_id=m.user_id where m.user_id=auth.uid() and m.role='coach';
 if o is null or p_visit is null then raise exception 'Accés denegat';end if;
 insert into public.audit(org_id,actor,action,entity_id,details) values(o,auth.uid(),'coach:visit',auth.uid()::text,jsonb_build_object('visit_id',p_visit,'coach_name',n,'username',un,'access','Només lectura')) on conflict do nothing;
end$$;
create function public.record_coach_visit(p_visit uuid) returns void language sql security invoker set search_path='' as $$select private.record_coach_visit(p_visit)$$;
revoke all on function private.record_coach_visit(uuid),public.record_coach_visit(uuid) from public,anon;
grant execute on function private.record_coach_visit(uuid),public.record_coach_visit(uuid) to authenticated;

create function private.team_access_history() returns table(id bigint,created_at timestamptz,description text) language plpgsql stable security definer set search_path='' as $$
declare o uuid;
begin
 select org_id into o from public.memberships where user_id=auth.uid() and role='admin';
 if o is null then raise exception 'Accés denegat';end if;
 return query select a.id,a.created_at,
 case a.action
 when 'coach:assigned' then coalesce(a.details->>'coach_name','Entrenador')||' · Accés concedit · Només lectura · '||coalesce(a.details->>'event_name','')
 when 'coach:unassigned' then coalesce(a.details->>'coach_name','Entrenador')||' · Accés retirat · '||coalesce(a.details->>'event_name','')
 when 'coach:visit' then coalesce(a.details->>'coach_name','Entrenador')||' · Ha entrat a la web · Només lectura'
 when 'coach:account_deleted' then coalesce(a.details->>'coach_name','Entrenador')||' · Compte eliminat'
 when 'coach:invite_link_created' then 'Invitació creada · Només lectura · '||coalesce(a.details->>'event_name','')
 when 'coach:invite_link_revoked' then 'Invitació anul·lada · '||coalesce(a.details->>'event_name','')
 when 'coach:invite_link_accepted' then coalesce(a.details->>'coach_name','Entrenador')||' · Invitació acceptada · Només lectura · '||coalesce(a.details->>'event_name','')
 end
 from public.audit a where a.org_id=o and a.action in('coach:assigned','coach:unassigned','coach:visit','coach:account_deleted','coach:invite_link_created','coach:invite_link_revoked','coach:invite_link_accepted') order by a.created_at desc,a.id desc limit 200;
end$$;
create function public.team_access_history() returns table(id bigint,created_at timestamptz,description text) language sql stable security invoker set search_path='' as $$select * from private.team_access_history()$$;
revoke all on function private.team_access_history(),public.team_access_history() from public,anon;
grant execute on function private.team_access_history(),public.team_access_history() to authenticated;
notify pgrst,'reload schema';
