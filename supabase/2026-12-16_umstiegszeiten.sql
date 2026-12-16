-- Umstiegszeiten lernen (Herzstück „Unterwegs“, Stufe 5): knappe Umstiege anonym festhalten –
-- je Bahnhof, Linienart und Gleis, ohne Bezug zu Person, Gerät, Konto oder Fahrt. Nur der Tag, keine Uhrzeit.
create table if not exists rb_xfer (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  day date not null,
  st text not null,            -- Bahnhof (vereinfachter Name, z. B. „bornholmerstr“)
  fm text not null,            -- Linienart vorher: S, U, Bus, Tram, RE, FV …
  tm text not null,            -- Linienart nachher
  pl text not null default '', -- Gleise „4>3“ (leer, wenn unbekannt)
  plan_gap smallint not null,  -- Umstiegszeit laut Fahrplan (Min.)
  gap smallint not null,       -- tatsächlich (Min., nach Live-Daten)
  res text not null check (res in ('ok', 'miss'))
);
alter table rb_xfer enable row level security;   -- nur der Server (Secret Key) liest und schreibt
create index if not exists rb_xfer_st on rb_xfer (st, fm, tm);
