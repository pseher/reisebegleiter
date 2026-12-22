// „Dein Anschluss in Zahlen“ und Schonbetrieb (22.12.2026)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { histEntry, histSummary, routineView, HIST_MAX } from "../src/routines.js";
import { motisStrained } from "../src/routing.js";

const leg = (from, to, dep, arr, extra = {}) => ({ label: "S 7", from: { name: from, plan: dep }, to: { name: to, plan: arr }, ...extra });
const trip = (state, obs) => ({ legs: [leg("Halensee", "Westkreuz", "2026-12-21T06:42:00Z", "2026-12-21T06:46:00Z"), leg("Westkreuz", "Potsdam Hbf", "2026-12-21T06:52:00Z", "2026-12-21T07:20:00Z")],
  obs: obs ?? [{ dep: { rt: "2026-12-21T06:42:00Z", live: true } }, { arr: { rt: "2026-12-21T07:20:00Z", live: true } }], state: { routine: "r1", day: "2026-12-21", ...state } });

test("Ergebnis einer Fahrt: pünktlich, später, knapp, Anschluss weg", () => {
  assert.equal(histEntry(trip({})).r, "ok");
  assert.equal(histEntry(trip({})).w, 1);                 // 21.12.2026 ist ein Montag
  assert.equal(histEntry(trip({})).dep, "07:42");
  const late = histEntry(trip({}, [{ dep: { rt: "2026-12-21T06:42:00Z", live: true } }, { arr: { rt: "2026-12-21T07:29:00Z", live: true } }]));
  assert.equal(late.r, "spaet"); assert.equal(late.late, 9);
  const tight = histEntry(trip({ wst: 2, wstAt: "Westkreuz" }));
  assert.equal(tight.r, "knapp"); assert.equal(tight.at, "Westkreuz");
  assert.equal(histEntry(trip({ wst: 3, wstAt: "Westkreuz" })).r, "weg");
  assert.equal(histEntry(trip({ undo: { legs: [] }, origArr: "2026-12-21T07:20:00Z" })).r, "weg");   // Plan B übernommen
  assert.equal(histEntry(trip({}, [])), null);           // nie Echtzeit gesehen
  // nur Abfahrtsprognose der letzten Fahrt (+10), keine Ankunft: Verspätung mitnehmen, nicht „pünktlich“
  const carry = histEntry(trip({}, [{ dep: { rt: "2026-12-21T06:42:00Z", live: true } }, { dep: { rt: "2026-12-21T07:02:00Z", live: true } }]));
  assert.equal(carry.late, 10); assert.equal(carry.r, "spaet");
});

test("Zusammenfassung: letzte 10 zur aktuellen Abfahrtszeit, kritischer Wochentag und Ort", () => {
  const mk = (r, w, at, dep = "07:42") => ({ d: `2026-12-${10 + w}`, w, dep, r, late: 0, ...(at ? { at } : {}) });
  const hist = [mk("ok", 2), mk("weg", 1, "Westkreuz"), mk("ok", 3), mk("knapp", 1, "Westkreuz"), mk("ok", 4), mk("spaet", 5), mk("weg", 1, "Westkreuz"), mk("ok", 2), mk("weg", 3, "Westkreuz", "06:30")];
  const s = histSummary({ dep: "07:42", hist });
  assert.equal(s.n, 8);                                    // Eintrag zur alten Abfahrt 06:30 zählt nicht
  assert.deepEqual([s.ok, s.spaet, s.knapp, s.weg], [4, 1, 1, 2]);
  assert.equal(s.badDow, "montags");
  assert.equal(s.badAt, "Westkreuz");
  assert.equal(s.tip, true);
  assert.equal(histSummary({ dep: "07:42", hist: [] }), null);
  assert.equal(histSummary({ dep: "07:42" }), null);       // Spalte noch nicht da
  assert.ok(HIST_MAX >= 10);
});

test("routineView liefert die Zusammenfassung mit", () => {
  const r = { id: "r1", name: "Arbeit", days: [1, 2, 3, 4, 5], dep: "07:42", tpl: [leg("Halensee", "Westkreuz", "2026-12-21T06:42:00Z", "2026-12-21T06:46:00Z")], skip: [],
    hist: [{ d: "2026-12-21", w: 1, dep: "07:42", r: "ok", late: 0 }] };
  assert.equal(routineView(r).hist.n, 1);
});

test("Schonbetrieb: Plan-B-Suchen seltener, eigene Züge unverändert", () => {
  const mon = readFileSync(new URL("../src/monitor.js", import.meta.url), "utf8");
  assert.match(mon, /if \(SAVE && t\.status !== "LOST"\) every \*= 2;/);
  assert.match(mon, /const spare = SAVE && calm && has && !woke && !changed && alt\[k\]\.some\(a => Date\.parse\(a\.depPlan \|\| a\.dep\) > now \+ 2 \* MIN\);/);
  assert.match(mon, /if \(!trip\.active && trip\.state\.routine && !trip\.state\.hst\)/);   // in assess, gilt auch für Prüfungen aus der App
  assert.match(mon, /SAVE = BUSY \|\| motisStrained\(now\) \|\| await vbbStrained\(now\)/);
  assert.match(mon, /firstDep - now > 2 \* 3600e3 \? 30 : 20/);
  assert.equal(motisStrained(), false);
  const wk = readFileSync(new URL("../src/worker.js", import.meta.url), "utf8");
  for (const k of ["run_save", "pb_save"]) assert.ok(k.length <= 16);
  assert.ok(wk.length > 0);
});

test("histLog schreibt in die regelmäßige Fahrt, ersetzt denselben Tag und hält höchstens 20", async () => {
  const db = await import("../src/db.js");
  const { histLog } = await import("../src/routines.js");
  const env = { MOCK: "1" };
  const r = await db.insert(env, "rb_routines", { account_id: "a1", name: "Arbeit", days: [1], dep: "07:40", tpl: [], hist: Array.from({ length: 20 }, (_, i) => ({ d: `2026-11-${String(i + 1).padStart(2, "0")}`, w: 1, dep: "07:40", r: "ok", late: 0 })) });
  const t = trip({ wst: 2, wstAt: "Westkreuz" }); t.state.routine = r.id;
  const e = await histLog(env, t);
  assert.equal(e.r, "knapp");
  const after = await db.get(env, "rb_routines", r.id);
  assert.equal(after.hist.length, 20);
  assert.equal(after.hist.at(-1).d, "2026-12-21");
  assert.equal(after.hist.at(-1).dep, "07:40");            // eingestellte Abfahrt, nicht der Zug des Tages (07:42)
  await histLog(env, trip({}, undefined) && Object.assign(trip({}), { state: { routine: r.id, day: "2026-12-21" } }));
  const again = await db.get(env, "rb_routines", r.id);
  assert.equal(again.hist.filter(x => x.d === "2026-12-21").length, 1);
  assert.equal(again.hist.at(-1).r, "ok");
});
