// Nachspiel: Thomas' Fahrt am 16.12.2026 (Bus M43 Wildenbruchplatz → S Treptower Park, S 85 → Bornholmer Str., S 2 → Berlin-Buch)
// Jede Station seiner Rückmeldung als Prüfpunkt: Was sagt die App in diesem Moment als Erstes?
import { test } from "node:test";
import assert from "node:assert/strict";
import { evaluate, diff } from "../src/engine.js";
import { autoPick, whereCheck, sameWay } from "../src/monitor.js";

const MIN = 60e3, at = hhmm => `2026-12-16T${hhmm}:00+01:00`, ms = hhmm => Date.parse(at(hhmm));
const iso = (hhmm, plus = 0) => new Date(ms(hhmm) + plus * MIN).toISOString();
const P = { wild: [52.4783, 13.4498], trep: [52.4935, 13.4613], born: [52.5546, 13.3976], buch: [52.6311, 13.4977], gesund: [52.5487, 13.3885] };
const st = (name, k, plan, platform = "") => ({ name, plan: at(plan), platform, lat: P[k][0], lon: P[k][1] });
const trip = (s85 = 0, s2 = "08:58") => ({ id: "thomas", ticket: "dticket", state: {}, legs: [
  { label: "Bus M43", mode: "BUS", dir: "Stralau, Tunnelstr.", from: st("Wildenbruchplatz (Berlin)", "wild", "08:24"), to: st("S Treptower Park (Berlin)", "trep", "08:31", "Pos. 4"), walk: 2 },
  { label: "S 85", mode: "SUBURBAN", dir: "S Waidmannslust (Berlin)", from: st("Treptower Park (Berlin)", "trep", "08:36", "4"), to: st("Bornholmer Straße (Berlin)", "born", "08:53", "4"), walk: 2 },
  { label: "S 2", mode: "SUBURBAN", dir: "S Bernau Bhf", from: st("Bornholmer Straße (Berlin)", "born", s2, "3"), to: st("Berlin-Buch", "buch", s2 === "08:58" ? "09:13" : "09:23", "1") }],
  obs: [{ dep: { rt: iso("08:24"), live: true }, arr: { rt: iso("08:31"), live: true } },
    { dep: { rt: iso("08:36", s85), live: true }, arr: { rt: iso("08:53", s85), live: true } },
    { dep: { rt: at(s2), live: true }, arr: { rt: s2 === "08:58" ? at("09:13") : at("09:23"), live: true } }] });
const s2later = { kind: "next", from: 1, at: "Bornholmer Straße (Berlin)", label: "S 2", dep: at("09:08"), depPlan: at("09:08"), arr: at("09:23"), depPl: "3", watch: { ok: true },
  legs: [{ label: "S 2", from: { name: "S Bornholmer Straße (Berlin)", plan: at("09:08"), track: "3" }, to: { name: "Berlin-Buch", plan: at("09:23") } }] };

test("08:28 im Bus: zuerst „Aussteigen Treptower Park“, dann S 85 – nicht der Umstieg in Bornholmer", () => {
  const n = evaluate(trip(), ms("08:28")).next;
  assert.equal(n.kind, "ride-change");
  assert.match(n.station, /Treptower Park/);
  assert.equal(n.then.label, "S 85");
  assert.equal(n.then.platform, "4");
});

test("08:34 am Bahnsteig: „Einsteigen S 85“, Gleis 4, Zuglauf Waidmannslust", () => {
  const v = evaluate(trip(), ms("08:34"));
  assert.equal(v.next.kind, "change");
  assert.equal(v.next.label, "S 85");
  assert.equal(v.next.platform, "4");
  assert.match(v.legs[1].dir, /Waidmannslust/);
});

test("08:45 S 85 +3: knapp, gleicher Weg 10 Min. später – kein Knopf, eine ruhige Meldung", () => {
  const t = trip(3), now = ms("08:45"), v = evaluate(t, now);
  assert.equal(v.next.kind, "ride-change");
  assert.match(v.next.station, /Bornholmer/);
  assert.equal(v.transfers[1].status, "RISK");
  assert.ok(sameWay(t, 1, s2later), "S 2 um 9:08 ist derselbe Weg");
  let state = { alt: { 1: [s2later] }, tr: [] }; const msgs = [];
  for (let k = 0; k < 2; k++) { const r = diff(t, v, state, now + k * MIN); msgs.push(...r.msgs); state = { ...r.state, alt: { 1: [s2later] } }; }
  const m = msgs.find(x => /wird knapp/.test(x.title));
  assert.ok(m, "knapp gemeldet");
  assert.match(m.body, /Klappt's nicht: 09:08, gleiches Gleis – 10 Min\. später da\. Du musst nichts tun\./);
  assert.ok(m.silent, "ohne Ton");
  assert.ok(!msgs.some(x => /Vorschlag/.test(x.body)), "kein „Vorschlag … nehmen?“");
});

test("08:52 S 85 +7: 8:58 nicht zu schaffen – nach der zweiten Messung still auf 9:08 umstellen", () => {
  const t = trip(7), now = ms("08:52"), v = evaluate(t, now);
  assert.equal(v.transfers[1].status, "LOST");
  assert.equal(autoPick(t, v, { 1: [s2later] }), null, "erste Messung: abwarten");
  t.state = { tr: [{ conf: "DONE" }, { conf: "RISK", pend: "LOST", pn: 1 }] };
  assert.deepEqual(autoPick(t, v, { 1: [s2later] }), { k: 1, idx: 0 });
});

test("08:57 nach dem Umstellen: „Gleich aussteigen: Bornholmer Straße – Dann S 2 Bernau · Gleis 3 · 09:08“", () => {
  const t = trip(7, "09:08"), now = ms("08:57"), v = evaluate(t, now);
  assert.equal(v.transfers[1].status, "OK");
  const m = diff(t, v, {}, now).msgs.find(x => /^Gleich aussteigen/.test(x.title));
  assert.ok(m);
  assert.equal(m.title, "Gleich aussteigen: Bornholmer Straße");
  assert.match(m.body, /^An 09:00\. Dann S 2 Bernau · Gleis 3 · 09:08 \(8 Min\. Zeit\)\.$/);
  assert.ok(!/Gleis 4/.test(m.body), "Ankunftsgleis ist egal");
});

test("09:02 in Gesundbrunnen statt Bornholmer Str. (Ringbahn): die App merkt es", async () => {
  const t = trip(7, "09:08"), now = ms("09:02"), v = evaluate(t, now);
  assert.equal((await whereCheck({}, t, v, { lat: P.gesund[0], lon: P.gesund[1], acc: 40 }, now)).off, true);
  assert.equal((await whereCheck({}, t, v, { lat: P.born[0], lon: P.born[1], acc: 40 }, now)).off, false);
});
