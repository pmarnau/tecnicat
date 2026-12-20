create table public.event_timetables(
 event_id uuid primary key references public.events on delete cascade,
 content jsonb not null check(content ?& array['version','groups','slots','lessons'] and jsonb_typeof(content)='object' and content->>'version'='1' and jsonb_typeof(content->'groups')='array' and jsonb_typeof(content->'slots')='array' and jsonb_typeof(content->'lessons')='array' and octet_length(content::text)<=1000000),
 revision integer not null default 1 check(revision>0),
 updated_at timestamptz not null default now()
);
alter table public.event_timetables enable row level security;
revoke all on public.event_timetables from public,anon,authenticated;
grant select,insert,update on public.event_timetables to authenticated;
create policy timetable_read on public.event_timetables for select to authenticated using(private.allowed(event_id,array['coach']));
create policy timetable_insert on public.event_timetables for insert to authenticated with check(private.allowed(event_id,array[]::text[]));
create policy timetable_update on public.event_timetables for update to authenticated using(private.allowed(event_id,array[]::text[])) with check(private.allowed(event_id,array[]::text[]));
create function public.save_event_timetable(p_event uuid,p_content jsonb,p_revision integer) returns integer language plpgsql security invoker set search_path='' as $$
declare result integer;
begin
 if not private.allowed(p_event,array[]::text[]) then raise exception 'Accés denegat';end if;
 if p_revision is null or p_revision<0 then raise exception 'Versió de l’horari no vàlida';end if;
 if p_revision=0 then
  insert into public.event_timetables(event_id,content) values(p_event,p_content) on conflict do nothing returning revision into result;
 else
  update public.event_timetables set content=p_content,revision=revision+1,updated_at=clock_timestamp() where event_id=p_event and revision=p_revision returning revision into result;
 end if;
 if result is null then raise exception 'L’horari ha canviat en un altre dispositiu. Recarrega’l abans de desar.';end if;
 return result;
end$$;
revoke all on function public.save_event_timetable(uuid,jsonb,integer) from public,anon;
grant execute on function public.save_event_timetable(uuid,jsonb,integer) to authenticated;
alter publication supabase_realtime add table public.event_timetables;
notify pgrst,'reload schema';
