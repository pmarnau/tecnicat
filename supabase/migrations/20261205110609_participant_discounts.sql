-- Absolute discount amounts: retries never add the same discount twice.
alter table public.registrations add column discount_breakdown jsonb not null default '{}';
create function private.set_registration_discount(p_id uuid,p_sibling integer,p_club integer,p_other integer,p_club_name text,p_reason text) returns void language plpgsql security definer set search_path='' as $$
declare r public.registrations; total bigint; base bigint; final integer; breakdown jsonb;
begin
 select * into r from public.registrations where id=p_id;
 if r.id is null then raise exception 'Inscripcio no trobada'; end if;
 perform 1 from public.events where id=r.event_id for update;
 select * into r from public.registrations where id=p_id for update;
 if not private.allowed(r.event_id,array[]::text[]) then raise exception 'Acces denegat';end if;
 if exists(select 1 from public.cash_closures where event_id=r.event_id) then raise exception 'La caixa esta tancada';end if;
 if r.cancelled then raise exception 'La inscripcio esta cancellada';end if;
 if p_sibling is null or p_club is null or p_other is null or p_sibling<0 or p_club<0 or p_other<0 or length(trim(coalesce(p_reason,''))) not between 1 and 500 or length(coalesce(p_club_name,''))>200 or (p_club>0 and trim(coalesce(p_club_name,''))='') then raise exception 'Descompte o motiu no valid';end if;
 total=p_sibling::bigint+p_club::bigint+p_other::bigint;
 base=r.original_cents::bigint+coalesce((r.price_snapshot->'rules'->>'supplement')::integer,0);
 if total>base then raise exception 'El descompte no pot superar el preu de la inscripcio';end if;
 final=(base-total)::integer;
 if final<(select coalesce(sum(amount_cents),0) from public.payments where registration_id=p_id) then raise exception 'Retorna primer la diferencia ja cobrada abans daplicar aquest descompte';end if;
 breakdown=jsonb_build_object('sibling',p_sibling,'club',p_club,'other',p_other,'club_name',coalesce(p_club_name,''));
 if (r.discount_cents,r.due_cents,r.discount_breakdown,r.price_reason) is not distinct from (total::integer,final,breakdown,p_reason) then return;end if;
 update public.registrations set discount_cents=total::integer,due_cents=final,discount_breakdown=breakdown,price_reason=p_reason where id=p_id;
 insert into public.audit(event_id,org_id,actor,action,entity_id,details)
 select r.event_id,e.org_id,auth.uid(),'registration:discount',p_id::text,jsonb_build_object('before_discount',r.discount_cents,'after_discount',total,'before_due',r.due_cents,'after_due',final,'breakdown',breakdown,'reason',p_reason) from public.events e where e.id=r.event_id;
end$$;
create function public.set_registration_discount(p_id uuid,p_sibling integer,p_club integer,p_other integer,p_club_name text,p_reason text) returns void language sql security invoker set search_path='' as $$ select private.set_registration_discount(p_id,p_sibling,p_club,p_other,p_club_name,p_reason) $$;
revoke all on function private.set_registration_discount(uuid,integer,integer,integer,text,text),public.set_registration_discount(uuid,integer,integer,integer,text,text) from public,anon;
grant execute on function private.set_registration_discount(uuid,integer,integer,integer,text,text),public.set_registration_discount(uuid,integer,integer,integer,text,text) to authenticated;
