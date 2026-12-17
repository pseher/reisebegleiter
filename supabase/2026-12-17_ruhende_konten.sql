-- Ruhende Konten: regelmäßige Fahrten automatisch pausieren (Grund) bzw. einmal nachfragen (Zeitpunkt)
alter table public.rb_routines add column if not exists auto_pause text;
alter table public.rb_routines add column if not exists idle_ask timestamptz;
