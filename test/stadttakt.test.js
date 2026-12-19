// Peter 19.12.: RE 1 Magdeburg → Berlin-Charlottenburg +12, Umstieg zum Bus M29 (10-Min.-Takt) – „knapp“ statt „gefährdet“.
// Wichtige Züge (ICE, RE …) und seltene Busse bleiben streng.
import { test } from "node:test";
import assert from "node:assert/strict";
import { evaluate, denseCity, isMain } from "../src/engine.js";

const T0 = Date.parse("2026-12-19T10:12:00+01:00");
const iso = m => new Date(T0 + m * 60e3).toISOString();
const trip = (label2, mode2, delay) => ({ id: "x", obs: [{ dep: { rt: iso(0), t: 1, live: true }, arr: { rt: iso(95 + delay), t: 1, live: true } }, {}], legs: [
  { jid: "a", label: "RE 1", mode: "REGIONAL_RAIL", walk: 10, from: { eva: "8010224", name: "Magdeburg Hbf", plan: iso(0) }, to: { eva: "8010403", name: "Berlin-Charlottenburg", plan: iso(95), lat: 52.5048, lon: 13.3046 } },
  { label: label2, mode: mode2, from: { name: "Adenauerplatz", plan: iso(121), lat: 52.4999, lon: 13.3075 }, to: { name: "Roseneck", plan: iso(133) } }] });

test("Art der Linie: wichtig vs. dichter Stadtverkehr", () => {
  assert.ok(isMain({ label: "RE 1" })); assert.ok(isMain({ label: "ICE 843", mode: "HIGHSPEED_RAIL" })); assert.ok(!isMain({ label: "Bus M29", mode: "BUS" }));
  const tag = Date.parse("2026-12-19T12:00:00+01:00"), nacht = Date.parse("2026-12-19T23:30:00+01:00");
  assert.ok(denseCity({ label: "Bus M29", mode: "BUS" }, tag)); assert.ok(denseCity({ label: "S 46", mode: "SUBURBAN" }, tag)); assert.ok(denseCity({ label: "U 9", mode: "SUBWAY" }, tag));
  assert.ok(!denseCity({ label: "Bus 186", mode: "BUS" }, tag), "normaler Bus: Takt unbekannt");
  assert.ok(!denseCity({ label: "Bus M29", mode: "BUS" }, nacht), "nachts nicht");
  assert.ok(!denseCity({ label: "RE 1", mode: "REGIONAL_RAIL" }, tag));
});

test("RE 1 +12 → Bus M29: knapp statt gefährdet, Bus 186: bleibt gefährdet", () => {
  const now = T0 + 60 * 60e3;
  const m29 = evaluate(trip("Bus M29", "BUS", 13), now).transfers[0];
  const b186 = evaluate(trip("Bus 186", "BUS", 13), now).transfers[0];
  assert.equal(b186.status, "RISK", "Vergleich: seltener Bus streng");
  assert.equal(m29.status, "RISK"); assert.equal(m29.easy, true, "App zeigt „knapp“"); assert.equal(b186.easy, false);
});

test("Überschrift: beim dichten Stadtverkehr ruhig „wird knapp“, beim seltenen Bus „gefährdet“", () => {
  const now = T0 + 60 * 60e3;
  assert.match(evaluate(trip("Bus M29", "BUS", 13), now).title, /wird knapp/);
  assert.match(evaluate(trip("Bus 186", "BUS", 13), now).title, /gefährdet/);
});

test("Stadt-Anschluss praktisch nicht zu schaffen: schon vor der Abfahrt still den nächsten gleichen Weg nehmen", async () => {
  const { autoPick } = await import("../src/monitor.js");
  const t = trip("Bus M29", "BUS", 25), now = T0 - 10 * 60e3;   // vor der Abfahrt, RE 1 +25 → nur 1 Min. für 10 Min. Fußweg
  t.obs[0].dep.rt = iso(10);
  const v = evaluate(t, now);
  const alt = { 0: [{ kind: "next", from: 0, dep: iso(131), arr: iso(143), legs: [{ label: "Bus M29", mode: "BUS", from: { name: "Adenauerplatz", plan: iso(131) }, to: { name: "Roseneck", plan: iso(143) } }], watch: { ok: true } },
    { kind: "later", from: "start", dep: iso(6), arr: iso(126), legs: [{ label: "ICE 543", mode: "HIGHSPEED_RAIL", from: { name: "Magdeburg Hbf", plan: iso(6) }, to: { name: "Potsdam", plan: iso(60) } }], watch: { ok: true } }] };
  assert.equal(autoPick(t, v, alt), null, "erste Messung: abwarten");
  t.state = { tr: [{ conf: v.transfers[0].status }] };
  const p = autoPick(t, v, alt);
  assert.ok(p && p.k === 0 && p.idx === 0, JSON.stringify({ p, st: v.transfers[0].status, spare: v.transfers[0].spare }));
});

test("RE 1 +12, Bus M29 nur 4 Min. später bei 10 Min. Fußweg: nicht „knapp“, sondern „klappt wohl nicht“ (Peter 19.12., 10:24)", () => {
  const t = trip("Bus M29", "BUS", 12); t.legs[1].from.plan = iso(111);   // Ankunft 12:59 (+12), Bus 13:03
  const v = evaluate(t, T0 - 20 * 60e3), tr = v.transfers[0];
  assert.equal(tr.gap, 4); assert.equal(tr.status, "RISK"); assert.equal(tr.easy, false);
  assert.match(v.title, /klappt wohl nicht/); assert.match(v.sub, /nur 4 Min\..*10 Min\. zu Fuß/);
});

test("Zubringer davor passt (Tram → RE 1 OK), Stadt-Anschluss danach nicht: trotzdem automatisch umstellen", async () => {
  const { autoPick } = await import("../src/monitor.js");
  const t = trip("Bus M29", "BUS", 25), now = T0 - 30 * 60e3;
  t.legs.unshift({ label: "Tram 1", mode: "TRAM", from: { name: "Arndtstr.", plan: iso(-19) }, to: { name: "Magdeburg Hbf", plan: iso(-15), lat: 52.1302, lon: 11.6274 } });
  t.legs[1].from = { ...t.legs[1].from, lat: 52.1302, lon: 11.6274 };
  t.obs.unshift({});
  const v = evaluate(t, now);
  assert.equal(v.transfers[0].status, "OK");
  const alt = { 1: [{ kind: "next", from: 1, dep: iso(131), arr: iso(143), legs: [{ label: "Bus M29", mode: "BUS", from: { name: "Adenauerplatz", plan: iso(131) }, to: { name: "Roseneck", plan: iso(143) } }], watch: { ok: true } }] };
  t.state = { tr: [{ conf: "OK" }, { conf: v.transfers[1].status }] };
  const p = autoPick(t, v, alt);
  assert.ok(p && p.k === 1, JSON.stringify({ p, tr: v.transfers.map(x => [x.status, x.gap, x.spare]) }));
});
