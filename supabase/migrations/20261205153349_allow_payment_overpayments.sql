-- Allow positive overpayments while preserving locking, idempotency, authorisation and refund bounds.
create or replace function private.record_payment(p_registration uuid,p_request uuid,p_amount integer,p_method text,p_reason text,p_attend boolean) returns uuid language plpgsql security definer set search_path='' as $$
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
 if length(trim(p_reason))=0 or p_method not in ('cash','card','transfer') or amount=0 or (amount>0 and r.cancelled) or total+amount<0 then raise exception 'Import no vàlid: revisa l’import, la devolució o l’estat de la inscripció';end if;
 if amount<0 and not private.allowed(r.event_id,array[]::text[]) then raise exception 'Devoluciones: solo administrador';end if;
 insert into public.payments(event_id,registration_id,amount_cents,method,reason,actor,request_id,payload) values(r.event_id,r.id,amount,p_method,p_reason,auth.uid(),p_request,payload) returning id into result;
 if p_attend then insert into public.attendance(event_id,registration_id,session,status,actor) values(r.event_id,r.id,'general','presente',auth.uid()) on conflict(registration_id,session) do update set status='presente',actor=auth.uid(),updated_at=now();end if;
 return result;
end$$;
