-- Existing password accounts are not made accessible through already-used links.
alter table private.coach_invitations add column passwordless boolean not null default false;
create function private.coach_link_entry(p_hash text) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare i private.coach_invitations;l private.coach_logins;email text;
begin
 select * into i from private.coach_invitations where token_hash=p_hash;
 if i.id is null or i.revoked or i.expires_at<=now() then raise exception 'L’enllaç ha caducat o s’ha anul·lat. Demana una nova invitació';end if;
 if i.accepted_at is null then return jsonb_build_object('accepted',false);end if;
 if not i.passwordless then raise exception 'Aquesta invitació ja s’ha utilitzat. Demana un enllaç nou';end if;
 select * into l from private.coach_logins where user_id=i.accepted_by;
 select u.email::text into email from auth.users u join public.memberships m on m.user_id=u.id where u.id=i.accepted_by and u.deleted_at is null and m.org_id=i.org_id and m.role='coach'
 and exists(select 1 from public.event_staff s join public.events e on e.id=s.event_id where s.user_id=u.id and e.org_id=i.org_id);
 if l.user_id is null or email is null then raise exception 'Aquest entrenador ja no té accés. Demana una nova invitació';end if;
 return jsonb_build_object('accepted',true,'user_id',l.user_id,'username',l.username,'name',l.display_name,'email',email);
end$$;
create function public.coach_link_entry(p_hash text) returns jsonb language sql stable security invoker set search_path='' as $$select private.coach_link_entry(p_hash)$$;
create function private.claim_passwordless_coach_link(p_hash text,p_user uuid,p_username text,p_name text) returns void language plpgsql security definer set search_path='' as $$
begin
 perform private.redeem_coach_invitation(p_hash,p_user,p_username,p_name);
 update private.coach_invitations set passwordless=true where token_hash=p_hash and accepted_by=p_user;
end$$;
create function public.claim_passwordless_coach_link(p_hash text,p_user uuid,p_username text,p_name text) returns void language sql security invoker set search_path='' as $$select private.claim_passwordless_coach_link(p_hash,p_user,p_username,p_name)$$;
revoke all on function private.coach_link_entry(text),public.coach_link_entry(text),private.claim_passwordless_coach_link(text,uuid,text,text),public.claim_passwordless_coach_link(text,uuid,text,text) from public,anon,authenticated;
grant execute on function private.coach_link_entry(text),public.coach_link_entry(text),private.claim_passwordless_coach_link(text,uuid,text,text),public.claim_passwordless_coach_link(text,uuid,text,text) to service_role;
notify pgrst,'reload schema';
