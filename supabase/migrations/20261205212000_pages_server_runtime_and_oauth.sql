-- Server-only configuration is encrypted in Supabase Vault, never in the Pages bundle.
create function private.tecnicat_runtime_config() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 execute 'select coalesce(jsonb_object_agg(substring(name from 10),decrypted_secret),''{}''::jsonb) from vault.decrypted_secrets where name like ''tecnicat_%''' into result;
 return result;
end$$;
create function public.tecnicat_runtime_config() returns jsonb language sql stable security invoker set search_path='' as $$select private.tecnicat_runtime_config()$$;
revoke all on function private.tecnicat_runtime_config(),public.tecnicat_runtime_config() from public,anon,authenticated;
grant execute on function private.tecnicat_runtime_config(),public.tecnicat_runtime_config() to service_role;
create table private.tecnicat_oauth_states(state_hash text primary key check(state_hash ~ '^[0-9a-f]{64}$'),user_id uuid not null references auth.users,org_id uuid not null references public.organizations,verifier text not null,expires_at timestamptz not null default now()+interval '10 minutes');
alter table private.tecnicat_oauth_states enable row level security;
revoke all on private.tecnicat_oauth_states from public,anon,authenticated;
create function private.tecnicat_oauth_start(p_hash text,p_user uuid,p_org uuid,p_verifier text) returns void language plpgsql security definer set search_path='' as $$
begin
 if p_hash !~ '^[0-9a-f]{64}$' or length(p_verifier) not between 43 and 128 or not exists(select 1 from public.memberships where user_id=p_user and org_id=p_org and role='admin') then raise exception 'Accés denegat';end if;
 delete from private.tecnicat_oauth_states where expires_at<now();
 insert into private.tecnicat_oauth_states(state_hash,user_id,org_id,verifier) values(p_hash,p_user,p_org,p_verifier);
end$$;
create function public.tecnicat_oauth_start(p_hash text,p_user uuid,p_org uuid,p_verifier text) returns void language sql security invoker set search_path='' as $$select private.tecnicat_oauth_start(p_hash,p_user,p_org,p_verifier)$$;
create function private.tecnicat_oauth_finish(p_hash text) returns jsonb language plpgsql security definer set search_path='' as $$
declare s private.tecnicat_oauth_states;
begin
 delete from private.tecnicat_oauth_states where state_hash=p_hash returning * into s;
 if s.state_hash is null or s.expires_at<now() or not exists(select 1 from public.memberships where user_id=s.user_id and org_id=s.org_id and role='admin') then raise exception 'Autorització no vàlida o caducada';end if;
 return jsonb_build_object('uid',s.user_id,'org',s.org_id,'verifier',s.verifier);
end$$;
create function public.tecnicat_oauth_finish(p_hash text) returns jsonb language sql security invoker set search_path='' as $$select private.tecnicat_oauth_finish(p_hash)$$;
revoke all on function private.tecnicat_oauth_start(text,uuid,uuid,text),public.tecnicat_oauth_start(text,uuid,uuid,text),private.tecnicat_oauth_finish(text),public.tecnicat_oauth_finish(text) from public,anon,authenticated;
grant execute on function private.tecnicat_oauth_start(text,uuid,uuid,text),public.tecnicat_oauth_start(text,uuid,uuid,text),private.tecnicat_oauth_finish(text),public.tecnicat_oauth_finish(text) to service_role;
notify pgrst,'reload schema';
