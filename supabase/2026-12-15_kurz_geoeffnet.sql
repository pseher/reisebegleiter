-- Ehrliche Gerätezahl: Geräte, die die Startseite nie fertig geladen haben (kein Browser erfasst, nach < 2 Min. weg)
-- und nichts angelegt haben (keine Fahrt, keine regelmäßige Fahrt), getrennt zählen – meist Link-Vorschauen oder sofort wieder geschlossen.
-- (Korrektur am Abend: ein iPad ohne Browser-Angabe hatte zwei regelmäßige Fahrten angelegt.)
create or replace function public.rb_overview() returns json language sql security definer set search_path = public as $$
  with short as (
    select d.id, d.created_at from rb_devices d join rb_accounts a on a.id = d.account_id
    where d.browser is null and coalesce(d.last_seen, d.created_at) < d.created_at + interval '2 minutes'
      and a.used_at is null
      and not exists (select 1 from rb_routines r where r.account_id = d.account_id)
      and not exists (select 1 from rb_trips t where t.account_id = d.account_id)
  )
  select json_build_object(
    'accounts', (select count(*) from rb_accounts),
    'used', (select count(*) from rb_accounts where used_at is not null),
    'used_7d', (select count(*) from rb_accounts a where used_at is not null and exists (select 1 from rb_devices d where d.account_id = a.id and d.last_seen > now() - interval '7 days')),
    'devices', (select count(*) from rb_devices),
    'devices_used', (select count(*) from rb_devices d join rb_accounts a on a.id = d.account_id where a.used_at is not null),
    'multi', (select count(*) from (select account_id from rb_devices group by account_id having count(*) > 1) m),
    'active_1h', (select count(*) from rb_devices where last_seen > now() - interval '75 minutes'),
    'active_24h', (select count(*) from rb_devices where last_seen > now() - interval '24 hours'),
    'devices_7d', (select count(*) from rb_devices where last_seen > now() - interval '7 days'),
    'active_30d', (select count(*) from rb_devices where last_seen > now() - interval '30 days'),
    'acc_active_7d', (select count(distinct account_id) from rb_devices where last_seen > now() - interval '7 days'),
    'devices_new_7d', (select count(*) from rb_devices where created_at > now() - interval '7 days'),
    'devices_new_30d', (select count(*) from rb_devices where created_at > now() - interval '30 days'),
    'devices_short_7d', (select count(*) from short where created_at > now() - interval '7 days'),
    'devices_short_30d', (select count(*) from short where created_at > now() - interval '30 days'),
    'ret_base', (select count(*) from rb_devices where created_at between now() - interval '14 days' and now() - interval '7 days'),
    'ret_kept', (select count(*) from rb_devices where created_at between now() - interval '14 days' and now() - interval '7 days' and last_seen > created_at + interval '6 days'),
    'app', (select count(*) from rb_devices where app and last_seen > now() - interval '30 days'),
    'push', (select count(*) from rb_devices where push is not null),
    -- grobe Geräteart der in 30 Tagen aktiven Geräte: nur das System aus dem Gerätenamen (der kann seit 30.11. den Browser enthalten)
    'kinds', (select coalesce(json_agg(k), '[]'::json) from (select coalesce(substring(label from '^(iPhone|iPad|Android-Handy|Android-Tablet|Windows-PC|Mac|Computer)'), 'Gerät') os, coalesce(browser, '?') browser, count(*) n,
        count(*) filter (where app) app, count(*) filter (where can_push) can_push, count(*) filter (where push is not null) push
      from rb_devices where last_seen > now() - interval '30 days' group by 1, 2 order by n desc) k),
    'trips_active', (select count(*) from rb_trips where active),
    'trips_all', (select count(*) from rb_trips),
    'routines', (select count(*) from rb_routines),
    'routines_active', (select count(*) from rb_routines where not paused),
    'last_run', (select max(last_at) from rb_stats),
    'guard', (select coalesce(json_agg(g order by g.t desc), '[]'::json) from (select key, n, t from rb_guard where t > now() - interval '24 hours' and n > 5 order by t desc limit 20) g)
  );
$$;
revoke all on function public.rb_overview() from public, anon, authenticated;
grant execute on function public.rb_overview() to service_role;
