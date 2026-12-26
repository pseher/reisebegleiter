-- Feiertage je Bundesland (26.12.2026): Kürzel des Bundeslands, dessen Feiertage für eine regelmäßige Fahrt gelten.
-- Bestehende Fahrten behalten Berlin (wie bisher). Nur der Server schreibt (RLS bleibt wie bei rb_routines).
-- Vor dem Einspielen speichert der Code ohne diese Spalte (dann gilt Berlin).
alter table public.rb_routines add column if not exists land text not null default 'BE';
alter table public.rb_routines drop constraint if exists rb_routines_land_chk;
alter table public.rb_routines add constraint rb_routines_land_chk
  check (land in ('BW','BY','BE','BB','HB','HH','HE','MV','NI','NW','RP','SL','SN','ST','SH','TH'));
