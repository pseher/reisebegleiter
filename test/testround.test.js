// Testrunde „Berlin, 2 Umstiege, Plan B“: Fußweg am Ende, Stadtverkehr ohne Wachstumspuffer, Überschrift beim schlimmsten Umstieg
import { test } from "node:test";
import assert from "node:assert/strict";
import { simplify } from "../src/routing.js";
import { simplifyTrips } from "../src/vbbhafas.js";
import { evaluate, headline } from "../src/engine.js";

test("Fußweg nach der letzten Fahrt wird mitgezählt (MOTIS und VBB)", () => {
  const P = (n, t) => ({ name: n, lat: 52.5, lon: 13.4, scheduledDeparture: t, scheduledArrival: t });
  const [c] = simplify({ itineraries: [{ startTime: "2026-12-09T21:00:00Z", endTime: "2026-12-09T21:20:00Z", duration: 1200, legs: [
    { mode: "SUBWAY", routeShortName: "U7", from: P("A", "2026-12-09T21:00:00Z"), to: P("U Gneisenaustr.", "2026-12-09T21:20:00Z"), scheduledStartTime: "2026-12-09T21:00:00Z", scheduledEndTime: "2026-12-09T21:20:00Z", startTime: "2026-12-09T21:00:00Z", endTime: "2026-12-09T21:20:00Z" },
    { mode: "WALK", duration: 540, distance: 610 }] }] });
  assert.equal(c.walkEnd, 9);
  const [v] = simplifyTrips({ Trip: [{ LegList: { Leg: [
    { type: "JNY", Product: [{ line: "U7", cls: "2" }], Origin: { name: "A", date: "2026-12-09", time: "22:00:00" }, Destination: { name: "U Gneisenaustr.", date: "2026-12-09", time: "22:20:00" } },
    { type: "WALK", duration: "PT9M", dist: 610 }] } }] });
  assert.equal(v.walkEnd, 9);
});

test("Stadtverkehr: 5 Min. Umstieg mit verspäteter U-Bahn ist knapp, aber nicht gefährdet", () => {
  const now = Date.parse("2026-12-09T21:00:00Z"), at = m => new Date(now + m * 60e3).toISOString();
  const leg = (label, mode, a, b, ma, mb) => ({ label, mode, jid: "", from: { name: a, plan: at(ma), lat: 52.5, lon: 13.3 }, to: { name: b, plan: at(mb), lat: 52.5, lon: 13.3 } });
  const trip = { legs: [leg("U 7", "SUBWAY", "Blissestr.", "Mehringdamm", 20, 34), leg("Bus 248", "BUS", "Mehringdamm", "Marheinekeplatz", 43, 48)],
    obs: [{ dep: { rt: at(24), live: true, t: now }, arr: { rt: at(38), live: true, t: now } }, { dep: { rt: at(43), live: true, t: now } }] };
  const v = evaluate(trip, now);
  assert.equal(v.transfers[0].gap, 5);
  assert.notEqual(v.transfers[0].status, "RISK");
});

test("Überschrift nennt bei zwei gefährdeten Umstiegen den knapperen", () => {
  const now = Date.parse("2026-12-09T21:00:00Z"), at = m => new Date(now + m * 60e3).toISOString();
  const leg = (label, mode, a, b, ma, mb) => ({ label, mode, jid: "", from: { name: a, plan: at(ma), lat: 52.5, lon: 13.3 }, to: { name: b, plan: at(mb), lat: 52.5, lon: 13.3 } });
  const trip = { legs: [leg("Bus 115", "BUS", "Schmargendorf", "Fehrbelliner Platz", 10, 22), leg("U 7", "SUBWAY", "Fehrbelliner Platz", "Mehringdamm", 26, 42), leg("Bus 248", "BUS", "Mehringdamm", "Marheinekeplatz", 46, 51)],
    obs: [{ dep: { rt: at(13), live: true, t: now }, arr: { rt: at(25), live: true, t: now } }, { dep: { rt: at(26), live: true, t: now }, arr: { rt: at(46), live: true, t: now } }, { dep: { rt: at(46), live: true, t: now } }] };
  const v = evaluate(trip, now);
  assert.ok(v.transfers.every(t => t.status === "RISK"), JSON.stringify(v.transfers.map(t => [t.gap, t.status])));
  assert.match(headline(v, trip, now).title, /Mehringdamm/);
});

test("Meldung schlägt dasselbe vor wie die App: nichts Abgefahrenes, nichts, was nicht besser ist", async () => {
  const { pickAlt, altText } = await import("../src/engine.js");
  const now = Date.parse("2026-12-09T21:30:00Z"), at = m => new Date(now + m * 60e3).toISOString(), planArr = now + 40 * 60e3;
  const tr = { gap: 1, status: "RISK" };
  const alts = [
    { kind: "faster", dep: at(-3), arr: at(30), label: "Bus 249 → U 7", at: "X", legs: [{}, {}], minGap: 6, watch: { ok: true } },     // schon weg
    { kind: "later", dep: at(5), arr: at(55), label: "Bus M19", at: "X", legs: [{ label: "Bus M19" }], minGap: null, watch: { ok: true } },
    { kind: "safer", dep: at(4), arr: at(38), label: "Bus 115 → U 7", at: "X", legs: [{}, {}], minGap: 8, watch: { ok: true } },
  ];
  assert.equal(pickAlt(alts, tr, planArr, now).kind, "safer");
  const txt = altText(alts, planArr, false, "Bus M19", tr, now);
  assert.match(txt, /mit Bus 115 → U 7/); assert.doesNotMatch(txt, /sitzen bleiben/);
});

test("Bus ↔ Bus an derselben Haltestelle: 5 Min. sind entspannt, 4 Min. (1 Min. Verspätung) nicht gefährdet", () => {
  const now = Date.parse("2026-12-09T22:00:00Z"), at = m => new Date(now + m * 60e3).toISOString();
  const leg = (label, a, b, ma, mb) => ({ label, mode: "BUS", jid: "", from: { name: a, plan: at(ma), lat: 52.47, lon: 13.29 }, to: { name: b, plan: at(mb), lat: 52.47, lon: 13.29 } });
  const trip = { legs: [leg("Bus 115", "Mansfelder Str.", "Elsterplatz (Berlin)", 15, 22), leg("Bus 110", "Elsterplatz (Berlin)", "Berkaer Str./Breite Str.", 27, 29), leg("Bus 186", "Berkaer Str./Breite Str.", "Sulzaer Str.", 34, 35)],
    obs: [{}, { dep: { rt: at(27), live: true, t: now }, arr: { rt: at(30), live: true, t: now } }, { dep: { rt: at(34), live: true, t: now } }] };
  const v = evaluate(trip, now);
  assert.deepEqual(v.transfers.map(t => [t.gap, t.status]), [[5, "OK"], [4, "OK"]]);
});
