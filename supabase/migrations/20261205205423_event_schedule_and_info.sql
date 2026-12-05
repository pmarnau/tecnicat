create table public.event_materials(
 event_id uuid primary key references public.events on delete cascade,
 link_url text not null default '' check(length(link_url)<=2000 and (link_url='' or link_url ~ '^https://[^[:space:]]+$')),
 schedule_path text,schedule_name text,
 info_path text,info_name text,
 updated_at timestamptz not null default now()
);
alter table public.event_materials enable row level security;
grant select on public.event_materials to authenticated;
create policy event_materials_read on public.event_materials for select to authenticated using(private.allowed(event_id,array['coach']));
create function private.save_event_material(p_event uuid,p_kind text,p_value text,p_name text) returns void language plpgsql security definer set search_path='' as $$
declare o uuid;
begin
 select org_id into o from public.events where id=p_event for update;
 if o is null or not private.allowed(p_event,array[]::text[]) then raise exception 'Accés denegat';end if;
 if p_kind not in('link','schedule','info') or p_value is null then raise exception 'Material no vàlid';end if;
 if p_kind='link' then
  if length(p_value)>2000 or (p_value<>'' and p_value !~ '^https://[^[:space:]]+$') then raise exception 'Introdueix un enllaç HTTPS vàlid';end if;
 else
  if p_value not like o::text||'/'||p_event::text||'/'||p_kind||'/%' or p_name is null or length(p_name) not between 1 and 200 then raise exception 'Fitxer no vàlid';end if;
 end if;
 insert into public.event_materials(event_id) values(p_event) on conflict do nothing;
 if p_kind='link' then update public.event_materials set link_url=p_value,updated_at=clock_timestamp() where event_id=p_event;
 elsif p_kind='schedule' then update public.event_materials set schedule_path=p_value,schedule_name=p_name,updated_at=clock_timestamp() where event_id=p_event;
 else update public.event_materials set info_path=p_value,info_name=p_name,updated_at=clock_timestamp() where event_id=p_event;end if;
end$$;
create function public.save_event_material(p_event uuid,p_kind text,p_value text,p_name text) returns void language sql security invoker set search_path='' as $$select private.save_event_material(p_event,p_kind,p_value,p_name)$$;
revoke all on function private.save_event_material(uuid,text,text,text),public.save_event_material(uuid,text,text,text) from public,anon;
grant execute on function private.save_event_material(uuid,text,text,text),public.save_event_material(uuid,text,text,text) to authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('event-materials','event-materials',false,10000000,array['application/pdf','image/png','image/jpeg','image/webp']) on conflict(id) do nothing;
create policy event_material_file_read on storage.objects for select to authenticated using(bucket_id='event-materials' and exists(
 select 1 from public.events e left join public.event_materials m on m.event_id=e.id where storage.objects.name like e.org_id::text||'/'||e.id::text||'/%'
 and (private.allowed(e.id,array[]::text[]) or (private.allowed(e.id,array['coach']) and storage.objects.name in(m.schedule_path,m.info_path)))
));
create policy event_material_file_insert on storage.objects for insert to authenticated with check(bucket_id='event-materials' and exists(select 1 from public.events e where storage.objects.name like e.org_id::text||'/'||e.id::text||'/%' and private.allowed(e.id,array[]::text[])));
create policy event_material_file_delete on storage.objects for delete to authenticated using(bucket_id='event-materials' and exists(select 1 from public.events e where storage.objects.name like e.org_id::text||'/'||e.id::text||'/%' and private.allowed(e.id,array[]::text[])));
alter publication supabase_realtime add table public.event_materials;
notify pgrst,'reload schema';
