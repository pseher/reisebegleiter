-- Auswertung der gemessenen Umstiege (rb_xfer) – NUR LESEN, im Supabase-SQL-Editor ausführen.
-- Vergleicht je Bahnhof und Linienart die geplante und die tatsächliche Umstiegszeit mit dem Ergebnis (ok/verpasst).
-- Ziel: Faustregeln in engine.js transferMinutes() mit echten Werten abgleichen, sobald genug Messungen da sind (≥ 5 je Gruppe).
select st as bahnhof, fm || '>' || tm as wechsel,
       count(*) as anzahl,
       count(*) filter (where res = 'miss') as verpasst,
       count(*) filter (where pl = '') as ohne_gleis,
       min(gap) filter (where res = 'ok') as kleinste_geschaffte_luecke,
       max(gap) filter (where res = 'miss') as groesste_verpasste_luecke,
       round(avg(plan_gap), 1) as plan_schnitt,
       round(avg(gap), 1) as echt_schnitt
from rb_xfer
where day >= current_date - 60
group by st, fm, tm
order by anzahl desc, bahnhof;

-- Gesamtbild je Linienart-Wechsel
select fm || '>' || tm as wechsel, count(*) as anzahl, count(*) filter (where res = 'miss') as verpasst,
       min(gap) filter (where res = 'ok') as kleinste_geschaffte_luecke
from rb_xfer where day >= current_date - 60
group by fm, tm order by anzahl desc;
