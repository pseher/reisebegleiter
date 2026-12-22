-- „Dein Anschluss in Zahlen“ (22.12.2026): Ergebnis der letzten Fahrten je regelmäßiger Strecke.
-- Einträge { d: "2026-12-22", w: 1..7, dep: "07:42", r: "ok"|"spaet"|"knapp"|"weg", late: Minuten, at?: Umsteigebahnhof }, höchstens 20.
-- Nur der Server schreibt (RLS bleibt wie bei rb_routines). Vor dem Einspielen läuft der Code einfach ohne Verlauf weiter.
alter table public.rb_routines add column if not exists hist jsonb not null default '[]';
