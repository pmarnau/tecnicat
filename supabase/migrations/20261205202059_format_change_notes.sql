-- Reformat only unchanged migration-generated notes; preserve administrator edits.
update public.events e set cash_change_note=f.pretty
from (select id,
 coalesce((select string_agg(coalesce(nullif(c->>'name',''),'Propietari pendent d’identificar')||': '||((c->>'amount_cents')::numeric/100)::text||' €',E'\n') from jsonb_array_elements(cash_contributions) c),'') as original,
 coalesce((select string_agg(coalesce(nullif(c->>'name',''),'Propietari pendent d’identificar')||': '||replace(to_char((c->>'amount_cents')::numeric/100,'FM9999999990.00'),'.',',')||' €',E'\n') from jsonb_array_elements(cash_contributions) c),'') as pretty
 from public.events) f where e.id=f.id and e.cash_change_note=f.original and f.original<>f.pretty;
