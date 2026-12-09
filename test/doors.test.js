// Tür zu Tür: Fußweg von der Startadresse und zur Zieladresse
import { test } from "node:test";
import assert from "node:assert/strict";
import { withDoors } from "../src/routing.js";
import { evaluate } from "../src/engine.js";

const now = Date.parse("2026-12-10T07:00:00Z"), at = m => new Date(now + m * 60e3).toISOString();
const legs = [{ label: "Bus 115", mode: "BUS", jid: "", from: { name: "Rathaus Schmargendorf", plan: at(20), lat: 52.479, lon: 13.293 }, to: { name: "U Fehrbelliner Platz", plan: at(32), lat: 52.49, lon: 13.31 } },
  { label: "U 7", mode: "SUBWAY", jid: "", from: { name: "U Fehrbelliner Platz", plan: at(36), lat: 52.49, lon: 13.31 }, to: { name: "U Gneisenaustr.", plan: at(54), lat: 52.491, lon: 13.395 } }];

test("Fußwege werden an der ersten und letzten Teilstrecke gemerkt", () => {
  const out = withDoors(legs, { walkStart: 4, walkEnd: 9 }, { name: "🏠 Zuhause", lat: 52.4805, lon: 13.2965 }, { name: "💼 Arbeit", lat: 52.4872, lon: 13.3985 });
  assert.deepEqual(out[0].walkFrom, { name: "🏠 Zuhause", lat: 52.4805, lon: 13.2965, min: 4 });
  assert.deepEqual(out[1].walkTo, { name: "💼 Arbeit", lat: 52.4872, lon: 13.3985, min: 9 });
  assert.equal(out[1].walk, 9);
  assert.equal(withDoors(legs, { walkStart: 0, walkEnd: 0 }, { name: "A", lat: 1, lon: 2 }, { name: "B", lat: 1, lon: 2 })[0].walkFrom, undefined, "ohne Fußweg nichts merken");
});

test("Los-Zeit, Ankunft an der Haustür und Verspätung inkl. Fußweg", () => {
  const trip = { legs: withDoors(legs, { walkStart: 4, walkEnd: 9 }, { name: "Zuhause", lat: 52.48, lon: 13.29 }, { name: "Arbeit", lat: 52.487, lon: 13.398 }), obs: [] };
  const v = evaluate(trip, now);
  assert.equal(v.next.kind, "board");
  assert.equal(new Date(v.next.leave).toISOString(), at(16), "4 Min. vor der Abfahrt los");
  assert.equal(v.legs[1].walkEnd, 9);
  assert.equal(v.finalDelay, 0, "Plan gilt bis zur Haustür – keine falsche Verspätung");
});

test("Ankunftstext nennt die Haustür, nicht die Haltestelle", () => {
  const roomy = [legs[0], { ...legs[1], from: { ...legs[1].from, plan: at(40) } }];
  const trip = { legs: withDoors(roomy, { walkStart: 4, walkEnd: 9 }, { name: "Zuhause", lat: 52.48, lon: 13.29 }, { name: "Arbeit", lat: 52.487, lon: 13.398 }),
    obs: [{}, { arr: { rt: at(60), live: true, t: now } }] };
  const v = evaluate(trip, now);
  assert.equal(v.finalDelay, 6);
  assert.match(v.sub, /Ankunft Arbeit ca\. \d\d:\d\d statt/);
  const hm = ms => new Date(ms).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" });
  assert.ok(v.sub.includes(`${hm(now + 69 * 60e3)} statt ${hm(now + 63 * 60e3)}`), v.sub);
});

test("gemerkte Buchung an der Haustür: keine Schein-Verspätung nach dem Übernehmen", () => {
  const L = withDoors(legs, { walkStart: 4, walkEnd: 9 }, { name: "Zuhause", lat: 52.48, lon: 13.29 }, { name: "Arbeit", lat: 52.487, lon: 13.398 });
  const v = evaluate({ legs: L, obs: [], state: { origArr: at(63) } }, now);
  assert.equal(v.finalDelay, 0);
});
