// Thomas 17.12.: Daten sagen „S 42 endet vorher“, die Bahn fährt weiter → „Ich bleibe drin“; „Ab nächstem Halt“ nie ein vergangener Halt
import { test } from "node:test";
import assert from "node:assert/strict";
import { keepStay, stayKey, nextHalt } from "../src/monitor.js";
import { evaluate } from "../src/engine.js";

const MIN = 60e3, T0 = Date.parse("2026-12-17T08:00:00Z"), iso = m => new Date(T0 + m * MIN).toISOString();
const legs = () => [
  { jid: "", tid: "", label: "S 42", mode: "SUBURBAN", walk: 0, minT: 0, from: { eva: "", name: "Sonnenallee (Berlin)", plan: iso(0) }, to: { eva: "", name: "Schönhauser Allee (Berlin)", plan: iso(18) } },
  { jid: "", tid: "", label: "U 2", mode: "SUBWAY", walk: 2, minT: 0, from: { eva: "", name: "S+U Schönhauser Allee (Berlin)", plan: iso(22) }, to: { eva: "", name: "S+U Pankow (Berlin)", plan: iso(26) } }];

test("Ich bleibe drin: gestrichene Ankunft zählt für diesen Zug nicht mehr", () => {
  const t = { legs: legs(), obs: [{ dep: { rt: iso(7), live: true }, arr: { rt: iso(19), c: true, live: true }, end: { t: T0, lines: ["S42"] } }], state: {} };
  assert.equal(evaluate(t, T0 + 10 * MIN).legs[0].arr.cancelled, true);
  assert.equal(keepStay(t), false, "ohne Wahl nichts ändern");
  t.state.stay = { [stayKey(t.legs[0])]: T0 };
  assert.equal(keepStay(t), true);
  const v = evaluate(t, T0 + 10 * MIN);
  assert.equal(v.legs[0].arr.cancelled, false); assert.equal(t.obs[0].end, undefined);
  assert.notEqual(v.transfers[0].status, "LOST");
  // gilt nur für genau diese Fahrt (nach einem Wechsel nicht mehr)
  const t2 = { legs: legs().map((l, i) => i ? l : { ...l, from: { ...l.from, plan: iso(5) } }), obs: [{ arr: { rt: iso(24), c: true } }], state: { stay: t.state.stay } };
  assert.equal(keepStay(t2), false);
});

test("Ab nächstem Halt: Halt, an dem du laut Verspätung schon vorbei bist, zählt nicht", async () => {
  const t = { legs: [{ ...legs()[0], tid: "x" }], obs: [] };
  // Mock-Halte: +4, +8, +22 Min. nach der Abfahrt; Live-Zeit = Plan (hinkt hinterher)
  const env = { MOCK: "1" }, dep = Date.parse(t.legs[0].from.plan) + 30e3;
  const now = dep + 9 * MIN;   // Plan: erster Halt +4 vorbei, zweiter +8 vorbei
  assert.equal((await nextHalt(env, t, 0, now, 0))?.name ?? null, null);   // +22 liegt hinter dem Ausstieg (+18): kein Zwischenhalt mehr
  const n0 = await nextHalt(env, t, 0, dep + 2 * MIN, 0), n7 = await nextHalt(env, t, 0, dep + 2 * MIN + 4 * MIN, 7);
  assert.equal(n0.name, "Adenauerplatz");
  // 7 Min. Verspätung: Adenauerplatz (Plan +4) erst um +11 – um +6 also noch nicht vorbei
  assert.equal(n7.name, "Adenauerplatz");
  // ohne Verspätung um +6 ist Adenauerplatz vorbei → Wilmersdorfer Str.
  assert.equal((await nextHalt(env, t, 0, dep + 6 * MIN, 0)).name, "Wilmersdorfer Str.");
  // mindestens 1 Min. zum Aussteigen: Adenauerplatz um +4 – um +3,5 schon zu knapp
  assert.equal((await nextHalt(env, t, 0, dep + 3.5 * MIN, 0)).name, "Wilmersdorfer Str.");
});
