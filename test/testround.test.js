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
