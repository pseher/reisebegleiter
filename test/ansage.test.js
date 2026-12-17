// Herzstück unterwegs (Thomas, 16.12.: S 85 Treptower Park → Bornholmer Str., dann S 2 Richtung Bernau nach Buch):
// verpasster Anschluss, der nächste Zug fährt denselben Weg → still umstellen statt „Die nehme ich?“
import { test } from "node:test";
import assert from "node:assert/strict";
import { sameWay, autoPick, undoAdopt, femLine } from "../src/monitor.js";
import { evaluate } from "../src/engine.js";

const MIN = 60e3, at = hhmm => `2026-12-16T${hhmm}:00+01:00`;
const thomas = (s85Delay = 0) => ({ id: "th", state: {}, legs: [
  { label: "S 85", mode: "SUBURBAN", dir: "S Waidmannslust (Berlin)", from: { name: "Treptower Park (Berlin)", plan: at("08:36"), platform: "4" }, to: { name: "Bornholmer Straße (Berlin)", plan: at("08:53"), platform: "4" } },
  { label: "S 2", mode: "SUBURBAN", dir: "S Bernau Bhf", from: { name: "Bornholmer Straße (Berlin)", plan: at("08:58"), platform: "3" }, to: { name: "Berlin-Buch", plan: at("09:13"), platform: "1" } }],
  obs: [{ dep: { rt: new Date(Date.parse(at("08:36")) + s85Delay * MIN).toISOString(), live: true, c: false }, arr: { rt: new Date(Date.parse(at("08:53")) + s85Delay * MIN).toISOString(), live: true, c: false } },
    { dep: { rt: at("08:58"), live: true, c: false }, arr: { rt: at("09:13"), live: true, c: false } }] });
const alt = (label, from, dep, arr, extra = {}) => ({ kind: "next", from: 0, at: "Bornholmer Straße (Berlin)", label, dep: at(dep), depPlan: at(dep), arr: at(arr), depPl: "3",
  legs: [{ label, from: { name: from, plan: at(dep), track: "3" }, to: { name: "Berlin-Buch", plan: at(arr) } }], watch: { ok: true }, ...extra });

test("Gleicher Weg: dieselbe Linie ab demselben Halt, nur später", () => {
  const t = thomas();
  assert.ok(sameWay(t, 0, alt("S 2", "S Bornholmer Straße (Berlin)", "09:08", "09:23")), "S 2 um 9:08 ist derselbe Weg");
  assert.ok(!sameWay(t, 0, alt("S 8", "S Bornholmer Straße (Berlin)", "09:02", "09:20")), "andere Linie = anderer Weg");
  assert.ok(!sameWay(t, 0, alt("S 2", "S Gesundbrunnen (Berlin)", "09:05", "09:23")), "anderer Halt = anderer Weg");
  assert.ok(!sameWay(t, 0, alt("S 2", "S Bornholmer Straße (Berlin)", "08:58", "09:13")), "nicht der geplante Zug selbst");
  assert.ok(!sameWay(t, 0, alt("S 2", "S Bornholmer Straße (Berlin)", "09:08", "09:23", { from: "start" })), "Suche ab Start ist kein Umstieg");
  assert.ok(!sameWay(t, 0, alt("S 2", "S Bornholmer Straße (Berlin)", "09:08", "09:23", { watch: { ok: false } })), "selbst gefährdet");
});

test("Anschluss sicher weg + gleicher Weg → still umstellen", () => {
  const t = thomas(7), now = Date.parse(at("08:45")), v = evaluate(t, now);
  assert.equal(v.transfers[0].status, "LOST", "S 85 +7: 8:58 nicht zu schaffen");
  const list = [alt("S 8", "S Bornholmer Straße (Berlin)", "09:03", "09:22"), alt("S 2", "S Bornholmer Straße (Berlin)", "09:08", "09:23")];
  assert.equal(autoPick(t, v, { 0: list }), null, "erste Messung: noch abwarten (kein Hin und Her)");
  t.state = { tr: [{ conf: "OK", pend: "LOST", pn: 1 }] };
  assert.deepEqual(autoPick(t, v, { 0: list }), { k: 0, idx: 1 }, "zweite Messung: umstellen");
  // ein anderer Weg ist deutlich schneller → echte Entscheidung, nicht still umstellen
  assert.equal(autoPick(t, v, { 0: [alt("S 8", "S Bornholmer Straße (Berlin)", "09:01", "09:15"), list[1]] }), null);
  // wer selbst zurückgegangen ist, entscheidet selbst
  assert.equal(autoPick({ ...t, state: { ...t.state, noAuto: true } }, v, { 0: list }), null);
  // nur knapp (noch zu schaffen): nichts umstellen
  const t2 = { ...thomas(3), state: t.state }, v2 = evaluate(t2, now);
  assert.notEqual(v2.transfers[0].status, "LOST");
  assert.equal(autoPick(t2, v2, { 0: list }), null);
  // eigener Zug fällt aus: anderer Fall (Plan B), nicht still umstellen
  const t3 = { ...thomas(7), state: t.state }; t3.obs[0].arr.c = true;
  assert.equal(autoPick(t3, evaluate(t3, now), { 0: list }), null);
});

test("Zurück zum alten Plan: danach nicht wieder still umstellen", () => {
  const t = thomas(7); t.state = { undo: { legs: thomas().legs, obs: [], at: Date.now() }, auto: { at: Date.now(), was: "08:58" } };
  undoAdopt(t);
  assert.equal(t.state.noAuto, true);
  assert.equal(t.state.auto, null);
});

test("Artikel in der Meldung: die S 2, der Bus", () => {
  assert.ok(femLine({ label: "S 2" }) && femLine({ label: "U 7" }) && femLine({ label: "Tram M10", mode: "TRAM" }));
  assert.ok(!femLine({ label: "Bus 248", mode: "BUS" }) && !femLine({ label: "RE 1", mode: "REGIONAL_RAIL" }));
});

test("Meldung bei knappem Umstieg mit gleichem Weg: was passiert, wenn es nicht klappt – ohne Ton", async () => {
  const { diff } = await import("../src/engine.js");
  const t = thomas(3), now = Date.parse(at("08:45")), v = evaluate(t, now);
  const alts = { 0: [alt("S 2", "S Bornholmer Straße (Berlin)", "09:08", "09:23")] };
  let st = { alt: alts, tr: [] }, msgs = [];
  for (let k = 0; k < 2; k++) { const r = diff(t, v, st, now + k * MIN); msgs.push(...r.msgs); st = { ...r.state, alt: alts }; }
  const m = msgs.find(x => /wird knapp/.test(x.title));
  if (v.transfers[0].status === "RISK") {
    assert.ok(m, "knapp gemeldet");
    assert.match(m.body, /Klappt's nicht: 09:08, gleiches Gleis – 10 Min\. später da\. Du musst nichts tun\./);
    assert.equal(m.silent, true);
  }
});

test("Woanders? Standort weit weg von dem Ort, an dem man laut Plan sein müsste", async () => {
  const { whereCheck } = await import("../src/monitor.js");
  const t = thomas(5);
  Object.assign(t.legs[0].from, { lat: 52.4935, lon: 13.4613 }); Object.assign(t.legs[0].to, { lat: 52.5546, lon: 13.3976 });
  Object.assign(t.legs[1].from, { lat: 52.5546, lon: 13.3976 }); Object.assign(t.legs[1].to, { lat: 52.6311, lon: 13.4977 });
  // 9:02: S 85 (+5) ist um 8:58 in Bornholmer Str. angekommen, Plan schon auf die S 2 um 9:08 umgestellt – man wartet dort
  t.legs[1].from.plan = at("09:08"); t.legs[1].to.plan = at("09:23"); t.obs[1] = { dep: { rt: at("09:08"), live: true }, arr: { rt: at("09:23"), live: true } };
  const wait = Date.parse(at("09:02")), vW = evaluate(t, wait);
  assert.equal((await whereCheck({}, t, vW, { lat: 52.5546, lon: 13.3977, acc: 30 }, wait)).off, false, "am Bahnsteig Bornholmer Str.");
  assert.equal((await whereCheck({}, t, vW, { lat: 52.5487, lon: 13.3885, acc: 30 }, wait)).off, true, "in Gesundbrunnen (Thomas)");
  // 8:45 in der S 85 (ohne Zwischenhalte: grobe Linie Treptower Park – Bornholmer Str.)
  const ride = Date.parse(at("08:45")), vR = evaluate(t, ride);
  assert.equal((await whereCheck({}, t, vR, { lat: 52.5030, lon: 13.4690, acc: 50 }, ride)).off, false, "bei Ostkreuz: auf der Strecke");
  assert.equal((await whereCheck({}, t, vR, { lat: 52.5096, lon: 13.3759, acc: 50 }, ride)).off, true, "Potsdamer Platz: ganz woanders");
});

test("Umstiegszeiten: S-Bahn ↔ S-Bahn am selben Bahnsteig 2 Min., knappe Umstiege anonym festhalten", async () => {
  const { transferMinutes } = await import("../src/engine.js");
  const { xfLog } = await import("../src/monitor.js");
  assert.equal(transferMinutes("", "4", "", "3", true), 2, "Bornholmer Str. Gleis 4 → 3, S → S");
  assert.equal(transferMinutes("", "4", "", "3", false), 3, "sonst wie bisher");
  const t = thomas(3), v = evaluate(t, Date.parse(at("09:10")));   // S 85 +3 → 8:56, S 2 8:58 geschafft (2 Min.)
  assert.equal(v.transfers[0].status, "DONE");
  const env = { MOCK: "1" };
  const xf = await xfLog(env, t, v, {}, Date.parse(at("09:10")));
  assert.deepEqual(xf, { 0: 1 });
  assert.equal(await xfLog(env, t, v, { xf }, Date.parse(at("09:11"))), null, "nur einmal");
  assert.equal(await xfLog(env, t, v, {}, Date.parse(at("09:00"))), null, "erst 10 Min. nach der Abfahrt");
  assert.deepEqual(await xfLog(env, t, v, { missed: { i: 1 } }, Date.parse(at("09:00"))), { 0: 1 }, "verpasst: sofort");
});

test("Live-Wert einer anderen Fahrt (47 Min. „zu früh“) wird nicht angezeigt", () => {
  const t = thomas(); t.obs[0].dep.rt = new Date(Date.parse(at("08:36")) - 47 * MIN).toISOString();
  const v = evaluate(t, Date.parse(at("08:00")));
  assert.equal(v.legs[0].dep.delay, 0);
  assert.equal(v.legs[0].dep.rt, Date.parse(at("08:36")));
});

test("Angebotene Möglichkeit ist nach dem Übernehmen grün – sonst nicht anbieten (Peter, 16.12.: Grunewald)", async () => {
  const { altStatus } = await import("../src/monitor.js");
  const t = thomas(3), now = Date.parse(at("08:45"));
  assert.notEqual(evaluate(t, now).status, "OK", "Plan wackelt: S 85 +3, 2 Min. Umstieg");
  assert.equal(altStatus(t, 0, alt("S 2", "S Bornholmer Straße (Berlin)", "09:08", "09:23"), now), "OK", "S 2 um 9:08: 12 Min. Zeit → grün");
  const same = alt("S 2", "S Bornholmer Straße (Berlin)", "08:58", "09:13");
  assert.notEqual(altStatus(t, 0, same, now), "OK", "derselbe knappe Umstieg bleibt gelb/rot");
});

test("Woanders? In der U 7 bei Yorckstr. (verspätet, Tunnel) ist man auf der eigenen Linie", async () => {
  const { whereCheck } = await import("../src/monitor.js");
  const T0 = Date.parse("2026-12-17T23:00:00Z"), iso = m => new Date(T0 + m * MIN).toISOString();
  const t = { id: "u7", ticket: "dticket", active: true, state: {}, obs: [{ dep: { rt: iso(8), live: true }, arr: { rt: iso(22), live: true } }], legs: [
    { jid: "", label: "U 7", mode: "SUBWAY", walk: 0, minT: 2, from: { eva: "", name: "U Blissestr. (Berlin)", plan: iso(0), lat: 52.4864, lon: 13.3207 }, to: { eva: "", name: "U Mehringdamm (Berlin)", plan: iso(14), lat: 52.4936, lon: 13.388 } },
    { jid: "", label: "Bus 248", mode: "BUS", walk: 0, minT: 2, from: { eva: "", name: "U Mehringdamm (Berlin)", plan: iso(29), lat: 52.4936, lon: 13.388 }, to: { eva: "", name: "Marheinekeplatz (Berlin)", plan: iso(34), lat: 52.4889, lon: 13.3954 } }] };
  const now = T0 + 12 * MIN, v = evaluate(t, now);
  assert.equal((await whereCheck({}, t, v, { lat: 52.4925, lon: 13.37, acc: 40 }, now)).off, false, "Yorckstr.");
  assert.equal((await whereCheck({}, t, v, { lat: 52.5487, lon: 13.3885, acc: 100 }, now)).off, false, "U-Bahn, grobe Position: nichts melden");
  assert.equal((await whereCheck({}, t, v, { lat: 52.5487, lon: 13.3885, acc: 20 }, now)).off, true, "genau und weit weg");
});
