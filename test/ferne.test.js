// Begleiter aus der Ferne (18.12.): Fahrt Magdeburg → Dresden → Wien, verfolgt von Berlin aus – der Standort in Berlin zählt nicht
import { test } from "node:test";
import assert from "node:assert/strict";
import { farFrom, whereCheck } from "../src/monitor.js";
import { evaluate } from "../src/engine.js";

const MIN = 60e3, T0 = Date.parse("2026-12-18T16:00:00Z"), iso = m => new Date(T0 + m * MIN).toISOString();
const trip = () => ({ legs: [
  { jid: "", tid: "", label: "IC 2441", mode: "LONG_DISTANCE", walk: 0, minT: 0, from: { name: "Magdeburg Hbf", lat: 52.1301, lon: 11.6273, plan: iso(0) }, to: { name: "Dresden Hbf", lat: 51.0405, lon: 13.7320, plan: iso(140) } },
  { jid: "", tid: "", label: "EC 173", mode: "LONG_DISTANCE", walk: 0, minT: 0, from: { name: "Dresden Hbf", lat: 51.0405, lon: 13.7320, plan: iso(160) }, to: { name: "Wien Hbf", lat: 48.1852, lon: 16.3779, plan: iso(560) } }], obs: [] });

test("Berlin ist weit weg von Magdeburg–Dresden–Wien", () => {
  assert.equal(farFrom(trip(), { lat: 52.4797, lon: 13.2907 }), true);
});
test("Mitfahrer zwischen Magdeburg und Dresden (Leipzig, Riesa) sind nicht weit weg", () => {
  assert.equal(farFrom(trip(), { lat: 51.3455, lon: 12.3820 }), false);   // Leipzig Hbf
  assert.equal(farFrom(trip(), { lat: 51.3076, lon: 13.2934 }), false);   // Riesa
  assert.equal(farFrom(trip(), { lat: 50.0755, lon: 14.4378 }), false);   // Praha (auf dem Weg nach Wien)
});
test("Aus der Ferne meldet die Woanders-Prüfung nie „woanders“", async () => {
  const t = trip(), now = T0 + 60 * MIN;
  t.obs = [{ dep: { d: 0 }, arr: { d: 40 } }];
  const v = evaluate(t, now);
  const r = await whereCheck({}, t, v, { lat: 52.4797, lon: 13.2907, acc: 20 }, now);
  assert.equal(r.off, false); assert.equal(r.far, true);
});
