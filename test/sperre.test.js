// Strecke gesperrt, Zug kommt nicht bis zum Umstieg (Fall 15.12.: S 2 Buch → Yorckstr., Sperrung Anhalter Bf – Yorckstr.)
// und Befunde der Testrunde (Bernd, Erika, Jule, Lena, Max, Aylin) im Berliner Testnetz (U 7, Sperre vor Mehringdamm)
import { test } from "node:test";
import assert from "node:assert/strict";
import { stopKey, readBlock, blockedLeg, findEnds, planB, planFromHere, adopt, assess, undoAdopt } from "../src/monitor.js";
import { evaluate, nextStep } from "../src/engine.js";
import { connections } from "../src/routing.js";
import { busLive } from "../src/buslive.js";

const MIN = 60e3;

test("Haltenamen in allen Schreibweisen gleich", () => {
  assert.equal(stopKey("S Anhalter Bahnhof (Berlin)"), stopKey("Berlin Anhalter Bahnhof"));
  assert.equal(stopKey("S+U Yorckstr. (Berlin)"), stopKey("Yorckstraße (Berlin)"));
  assert.equal(stopKey("Yorckstrasse"), stopKey("Yorckstraße"));
  assert.equal(stopKey("S Südkreuz Bhf (Berlin)"), stopKey("Berlin Südkreuz"));
  assert.equal(stopKey("Berlin Hbf (tief)"), "hbf");
  assert.notEqual(stopKey("Berlin Hbf"), stopKey("Berlin Bhf"));
});

test("Meldung lesen: Abschnitt und Linien", () => {
  const b = readBlock(["Wegen unbefugter Personen im Gleis im Bereich Yorckstr. ist der Zugverkehr auf den Linien S1, S2 , S25 und S26 derzeit zwischen Anhalter Bahnhof und Yorckstr. unterbrochen. Wir bitten um Verständnis. "]);
  assert.deepEqual(b.section.map(stopKey), ["anhalter", "yorckstr"]);
  assert.deepEqual(b.lines, ["S1", "S2", "S25", "S26"]);
  assert.deepEqual(readBlock(["Bauarbeiten."]), { section: null, lines: [] });
});

// Fahrt wie die von Thomas, mit Beobachtung „Ankunft Yorckstr. gestrichen“ und Endpunkt Anhalter Bahnhof
const s2trip = () => ({ id: "s2", state: {}, legs: [
  { tid: "s2|1513", label: "S 2", mode: "SUBURBAN", from: { name: "Berlin-Buch", plan: "2026-12-15T14:13:00Z" }, to: { name: "Yorckstraße (Berlin)", plan: "2026-12-15T14:46:00Z" } },
  { label: "U 7", mode: "SUBWAY", from: { name: "S+U Yorckstr. (Berlin)", plan: "2026-12-15T14:57:00Z" }, to: { name: "U Rathaus Neukölln (Berlin)", plan: "2026-12-15T15:08:00Z" } }],
  obs: [{ dep: { rt: "2026-12-15T14:13:00Z", c: false }, arr: { rt: "2026-12-15T14:50:00Z", c: true },
    end: { name: "S Anhalter Bahnhof (Berlin)", plan: "2026-12-15T14:44:00Z", rt: "2026-12-15T14:47:00Z", upto: ["Berlin-Buch", "Gesundbrunnen", "Friedrichstraße", "Potsdamer Platz", "Anhalter Bahnhof"].map(stopKey), lines: ["S1", "S2", "S25", "S26"] } }, {}] });
const L = (label, from, to, extra = {}) => ({ label, from: { name: from, plan: "2026-12-15T14:50:00Z" }, to: { name: to, plan: "2026-12-15T15:00:00Z" }, ...extra });

test("Sperre: welche Fahrten keine Möglichkeit sind – und welche schon", () => {
  const bad = blockedLeg(s2trip(), 0);
  assert.ok(bad(L("S 2", "Berlin Anhalter Bahnhof", "S+U Yorckstr. (Berlin)")), "später S 2 durch die Sperrung");
  assert.ok(bad(L("S 25", "S Potsdamer Platz (Berlin)", "S Südkreuz (Berlin)")), "Parallellinie aus der Meldung");
  assert.ok(bad(L("S 2", "Berlin-Buch", "Yorckstraße")), "nächste S 2 in den gestrichenen Halt");
  assert.ok(!bad(L("S 2", "Berlin-Buch", "S Anhalter Bahnhof (Berlin)")), "nächste S 2 bis vor die Sperrung ist richtig");
  assert.ok(!bad(L("S 2", "Berlin-Buch", "Anhalter Bahnhof", { tripId: "s2|1513" })), "im eigenen Zug sitzen bleiben bis zum Endpunkt");
  assert.ok(bad(L("S 2", "Gesundbrunnen", "Südkreuz", { tripId: "s2|1513" })), "eigener Zug über den Endpunkt hinaus");
  assert.ok(!bad(L("U 7", "U Möckernbrücke (Berlin)", "U Rathaus Neukölln (Berlin)")), "andere Linie");
  assert.ok(!bad(L("S 2", "S Südkreuz (Berlin)", "S Priesterweg (Berlin)")), "dieselbe Linie hinter der Sperrung");
});

test("Sperre ohne Halt davor (Bus mit nur einem Halt): dieselbe Linie zum gestrichenen Halt nicht anbieten", () => {
  const t = { state: {}, legs: [{ label: "Bus 248", from: { name: "U Mehringdamm (Berlin)" }, to: { name: "Marheinekeplatz (Berlin)" } }], obs: [{ dep: { c: false }, arr: { c: true }, end: { t: 1, lines: [] } }] };
  const bad = blockedLeg(t, 0);
  assert.ok(bad(L("Bus 248", "U Mehringdamm (Berlin)", "Marheinekeplatz (Berlin)")));
  assert.ok(!bad(L("Bus M41", "U Mehringdamm (Berlin)", "Marheinekeplatz (Berlin)")));
});

test("Unterwegs bei Teilausfall: „Nächster Halt“ ist der Endpunkt, nicht der gestrichene Umstieg", () => {
  const t = s2trip(), now = Date.parse("2026-12-15T14:30:00Z");
  const n = nextStep(evaluate(t, now), now);
  assert.equal(n.kind, "ride-end"); assert.match(n.station, /Anhalter Bahnhof/); assert.equal(n.boarded, true);
});

// Berliner Testnetz: U 7 Wilmersdorfer Str. → Mehringdamm, Bus 248 → Marheinekeplatz; Sperre „U 7:Mehringdamm“
async function berlinTrip() {
  globalThis.RB_MOCK_BERLIN = true; globalThis.RB_MOCK_CUT = "";
  // feste Uhrzeit (morgen 12:00 Berlin), damit der Test nicht von der Tageszeit abhängt; „jetzt“ = 10 Min. nach Abfahrt der U 7
  const env = { MOCK: "1" }, d = new Date(Date.now() + 24 * 3600e3), t0 = Date.parse(`${d.toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" })}T12:00:00+01:00`);   // morgen 12:00
  const cs = await connections(env, { lat: 52.5066, lon: 13.3069 }, { lat: 52.4889, lon: 13.3954 }, t0, 0);
  const c = cs.find(c => c.legs.length === 2 && /U ?7/.test(c.legs[0].label));
  assert.ok(c, "Testverbindung U 7 → Bus 248 gefunden");
  const now = Date.parse(c.legs[0].from.plan) + 10 * MIN;
  const trip = { id: "b", ticket: "dticket", state: {}, legs: c.legs.map(l => ({ jid: "", tid: l.tripId, label: l.label, mode: l.mode, from: l.from, to: l.to })) };
  globalThis.RB_MOCK_CUT = "U 7:Mehringdamm";
  trip.obs = await Promise.all(trip.legs.map(l => busLive(env, l, now)));
  await findEnds(env, trip, now);
  return { env, trip, now };
}

test("Testnetz: Endpunkt aus der Meldung, Plan B ohne U 7, nach dem Wechsel bleibt die Sperre bekannt", async () => {
  const { env, trip, now } = await berlinTrip();
  assert.match(trip.obs[0].end.name, /Möckernbrücke/); assert.equal(trip.obs[0].end.guess, undefined, "aus der Meldung, nicht geraten");
  const v = evaluate(trip, now);
  assert.match(v.title, /^U 7 endet schon in Möckernbrücke$/);
  const alts = await planB(env, trip, v, 0, now);
  assert.ok(alts.length, "Möglichkeiten ab Möckernbrücke (ohne die gesperrte U 7 gesucht)");
  assert.ok(alts.every(a => !a.legs.some(l => /U ?7/.test(l.label))), alts.map(a => a.label).join(" ; "));
  trip.state = { alt: { 0: alts } };
  await adopt(env, trip, 0, 0);
  assert.match(trip.legs[0].to.name, /Möckernbrücke/);
  assert.ok(trip.state.block?.lines.includes("U7"), "Sperre gemerkt");
  assert.ok(blockedLeg(trip, 1)({ label: "U 7", from: { name: "U Möckernbrücke (Berlin)" }, to: { name: "U Gneisenaustr. (Berlin)" } }), "auch nach dem Wechsel keine U 7 durch die Sperre");
  globalThis.RB_MOCK_CUT = "";
});

test("Testnetz: „Ab nächstem Halt“ zeigt Möglichkeiten (U-Bahn/Bus galten vorher alle als „wie geplant“ und verschwanden)", async () => {
  const { env, trip, now } = await berlinTrip();
  const v = evaluate(trip, now), e = trip.obs[0].end;
  const list = await planFromHere(env, trip, v, { lat: e.lat, lon: e.lon }, now, "next", 0, { at: Date.parse(e.rt), stayAt: Date.parse(e.plan), cut: { name: e.name, plan: e.plan, lat: e.lat, lon: e.lon } });
  assert.ok(list.length, "nicht leer");
  assert.ok(list.every(a => a.kind !== "asplanned"), list.map(a => a.kind).join());
  assert.ok(list.every(a => !a.legs.some(l => /U ?7/.test(l.label) && /Mehringdamm|Gneisenau/.test(l.to.name))), "nichts durch die Sperre");
  globalThis.RB_MOCK_CUT = "";
});

test("Strecke wieder frei: nur Bescheid, wenn der alte Weg noch zu schaffen und spürbar schneller ist – dann zurück mit einem Tipp", async () => {
  const { env, trip, now } = await berlinTrip();
  const alts = await planB(env, trip, evaluate(trip, now), 0, now);
  trip.state = { alt: { 0: alts } };
  await adopt(env, trip, 0, 0);
  trip.state.block.t = now;   // Testzeit (morgen): Merkzeit der Sperre wie im echten Ablauf
  // Sperre noch da: still
  let r = await assess(env, trip, now + 30e3);
  assert.ok(!r.msgs.some(m => /wieder frei/.test(m.title)));
  // Sperre vorbei, noch in der U 7 vor Möckernbrücke: Bescheid mit Ankunftszeiten
  globalThis.RB_MOCK_CUT = ""; trip.state.backChk = 0;
  r = await assess(env, trip, now + 60e3);
  const m = r.msgs.find(m => /wieder frei/.test(m.title));
  assert.ok(m, r.msgs.map(m => m.title).join(" | "));
  assert.match(m.body, /Über U? ?Mehringdamm bist du ca\. \d\d:\d\d da statt \d\d:\d\d/);
  // nur einmal
  trip.state.backChk = 0; r = await assess(env, trip, now + 90e3);
  assert.ok(!r.msgs.some(m => /wieder frei/.test(m.title)), "nicht doppelt");
  // zurück: alter Weg mit frischer Beobachtung, keine Sperre mehr
  undoAdopt(trip, true);
  assert.match(trip.legs[0].to.name, /Mehringdamm/); assert.equal(trip.obs[0].arr.c, false);
  assert.equal(trip.state.block, undefined); assert.equal(trip.state.back, undefined);
  assert.notEqual(evaluate(trip, now + 90e3).status, "LOST");
});

test("Strecke wieder frei, aber schon ausgestiegen: kein Hinweis", async () => {
  const { env, trip, now } = await berlinTrip();
  const alts = await planB(env, trip, evaluate(trip, now), 0, now);
  trip.state = { alt: { 0: alts } };
  await adopt(env, trip, 0, 0);
  globalThis.RB_MOCK_CUT = "";
  const off = Date.parse(trip.legs[0].to.plan) + 2 * MIN;   // schon in Möckernbrücke raus
  const r = await assess(env, trip, off);
  assert.ok(!r.msgs.some(m => /wieder frei/.test(m.title)));
});
