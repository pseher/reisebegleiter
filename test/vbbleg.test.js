// VBB: Fahrtverlauf (Position des Busses, Haltepunkt) und Störungen auf der Strecke – mit nachgebauten VBB-Antworten
import { test } from "node:test";
import assert from "node:assert/strict";
import { hafasLeg, position, hafasReset } from "../src/vbbhafas.js";
import { himCheck, activeIn, touches } from "../src/vbbhim.js";
import { evaluate } from "../src/engine.js";

const env = { VBB_ACCESS_ID: "test-key", VBB_HAFAS_LIVE: "1" };
// Bus 249 Roseneck → Zoo, Halte im Abstand von 2 Min. ab 16:35 Berliner Zeit (= 15:35Z im Dezember)
const names = ["Roseneck (Berlin)", "Hagenplatz (Berlin)", "Bismarckplatz (Berlin)", "Rathenauplatz (Berlin)", "Friedrich-Hollaender-Platz (Berlin)", "S+U Zoologischer Garten Bhf (Berlin)"];
const hhmm = m => `${String(16 + Math.floor((35 + m) / 60)).padStart(2, "0")}:${String((35 + m) % 60).padStart(2, "0")}:00`;
const jdStop = (j, rtShift = 1) => ({ name: names[j], extId: `30000${j}`, altId: [`A×de:11000:90002${3350 + j}::1`], lat: 52.47 + j * 0.006, lon: 13.28 + j * 0.01,
  ...(j > 0 ? { arrTime: hhmm(j * 2), arrDate: "2026-12-09", rtArrTime: hhmm(j * 2 + rtShift), rtArrDate: "2026-12-09" } : {}),
  ...(j < 5 ? { depTime: hhmm(j * 2), depDate: "2026-12-09", rtDepTime: hhmm(j * 2 + rtShift), rtDepDate: "2026-12-09", depTrack: `Pos. ${j + 1}` } : {}),
  Occupancy: [{ name: "FIRST", s: "H" }, { name: "SECOND", s: j === 2 ? "H" : "L" }],
  Notes: { Note: [{ key: "Nd", value: `Bushalt ${names[j].split(" ")[0]} Position ${j + 1}` }] } });
const leg = { label: "Bus 249", mode: "BUS", from: { name: "Bismarckplatz", lat: 52.482, lon: 13.30, plan: "2026-12-09T15:39:00Z" }, to: { name: "Zoologischer Garten", lat: 52.5, lon: 13.33, plan: "2026-12-09T15:45:00Z" } };

function mockFetch(calls) {
  return async url => { const u = new URL(url), svc = u.pathname.split("/").pop(); calls.push(svc);
    if (svc === "location.nearbystops") return Response.json({ stopLocationOrCoordLocation: [{ StopLocation: { extId: "900023352", name: "Bismarckplatz (Berlin)", lat: 52.482, lon: 13.30 } }] });
    if (svc === "departureBoard") return Response.json({ Departure: [{ name: "249", ProductAtStop: { line: "249" }, date: "2026-12-09", time: "16:39:00", rtTime: "16:40:00", rtDate: "2026-12-09",
      direction: "S+U Zoologischer Garten", stopExtId: "300002", stop: "Bismarckplatz (Berlin)", lat: 52.4821, lon: 13.3001, track: "Pos. 3", JourneyDetailRef: { ref: "1|51427|8|86|9122026" },
      Notes: { Note: [{ key: "Nd", value: "Bushalt Bismarckplatz vor Hubertusallee Position 3" }] } },
      { name: "249", ProductAtStop: { line: "249" }, date: "2026-12-09", time: "16:49:00", direction: "S+U Zoologischer Garten", stopExtId: "300002", Occupancy: [{ name: "SECOND", s: "L" }] }] });
    if (svc === "journeyDetail") return Response.json({ Stops: { Stop: names.map((_, j) => jdStop(j)) } });
    if (svc === "himsearch") return Response.json({ Message: [
      { id: "HIM_1", act: true, head: "Haltestelle verlegt", text: "Bus 249: Verlegung der Haltestelle Friedrich-Hollaender-Platz <br>um die Ecke.", sDate: "2025-11-12", sTime: "06:00:00", eDate: "2027-01-31", eTime: "23:59:00",
        messageCategory: [{ id: 1, name: "Baustelle" }], affectedStops: { StopLocation: [{ extId: "900023355", name: "S+U Zoologischer Garten (Berlin)", lat: 52.6, lon: 13.6 }] } },
      { id: "HIM_4", act: true, head: "Aufzug außer Betrieb", text: "Aufzug am Rathenauplatz", sDate: "2026-12-01", sTime: "00:00:00", eDate: "2026-12-31", eTime: "23:59:00",
        affectedStops: { StopLocation: [{ extId: "900023353", name: "Rathenauplatz (Berlin)", lat: 52.6, lon: 13.6 }] } },
      { id: "HIM_2", act: true, head: "Bauarbeiten in Spandau", text: "Umleitung", sDate: "2026-12-01", sTime: "00:00:00", eDate: "2026-12-20", eTime: "23:59:00",
        affectedStops: { StopLocation: [{ extId: "900029999", name: "Rathaus Spandau (Berlin)", lat: 52.535, lon: 13.199 }] } },
      { id: "HIM_3", act: true, head: "Nachtbaustelle", text: "nachts", sDate: "2026-12-01", sTime: "00:00:00", eDate: "2026-12-31", eTime: "23:59:00", dailyStartingAt: "22:00:00", dailyDuration: "PT7H0M" }] });
    return new Response("?", { status: 404 }); };
}

test("Fahrtverlauf: Abfahrt/Ankunft live, genauer Haltepunkt, Bus ist noch 1 Halt entfernt", async () => {
  hafasReset(); const orig = globalThis.fetch, calls = []; globalThis.fetch = mockFetch(calls);
  try {
    const now = Date.parse("2026-12-09T15:38:30Z");   // Bus hat Hagenplatz (16:38 live) verlassen, Bismarckplatz 16:40
    const r = await hafasLeg(env, leg, {}, now, new Map());
    assert.equal(r.dep.rt, "2026-12-09T15:40:00.000Z"); assert.equal(r.dep.live, true);
    assert.equal(r.arr.rt, "2026-12-09T15:46:00.000Z");
    assert.equal(r.dep.sp.id, "300002"); assert.match(r.dep.sp.d, /Bismarckplatz Position 3/);
    assert.equal(r.pos.away, 1); assert.equal(r.pos.cur, "Hagenplatz (Berlin)"); assert.equal(r.pos.est, false);
    assert.deepEqual(r.mm, ["900023352", "900023353", "900023354", "900023355"]);
    assert.equal(r.ref, "1|51427|8|86|9122026");
    assert.deepEqual(r.dep.occ, { s: "H", rt: false }, "Auslastung am Einstieg (2. Klasse)");
    assert.deepEqual(r.dep.next, { rt: "2026-12-09T15:49:00.000Z", occ: "L" }, "voll → nächster Bus derselben Richtung ist leerer");
    // nächster Lauf: Fahrt-Kennung ist bekannt → nur noch der Fahrtverlauf, keine Abfahrtstafel
    calls.length = 0; hafasReset();   // eine Minute später: gemeinsamer Zwischenspeicher abgelaufen
    const r2 = await hafasLeg(env, leg, { ref: r.ref, refPlan: r.refPlan, dep: { sp: r.dep.sp } }, Date.parse("2026-12-09T15:41:30Z"), new Map());
    assert.deepEqual(calls, ["journeyDetail"]);
    assert.equal(r2.pos.toGo, 3, "unterwegs: noch 3 Halte bis zum Aussteigen");
  } finally { globalThis.fetch = orig; }
});

test("Position: noch nicht losgefahren, unterwegs, angekommen", () => {
  const st = [0, 1, 2, 3].map(j => ({ name: `H${j}`, depPlan: 1000 + j * 100, depRt: null }));
  assert.deepEqual(position(st, 2, 3, 900), { away: 2, cur: "", nxt: "H0", start: { name: "H0", at: 1000 }, est: true });
  assert.equal(position(st, 2, 3, 1150).away, 1);
  assert.equal(position(st, 2, 3, 1250).toGo, 1);
  assert.equal(position(st, 2, 3, 1350).done, true);
});

test("Störungen: nur Meldungen zu Halten der eigenen Strecke und zur Fahrtzeit, Mitteilung nur einmal", async () => {
  hafasReset(); const orig = globalThis.fetch, calls = []; globalThis.fetch = mockFetch(calls);
  try {
    const now = Date.parse("2026-12-09T14:30:00Z");
    const trip = { id: "t1", legs: [leg], obs: [{ mm: ["900023352", "900023353", "900023354", "900023355"] }], state: {} };
    const m = await himCheck(env, trip, now);
    assert.deepEqual(trip.state.him.list.map(x => x.id), ["HIM_1"], "Spandau, Nachtbaustelle und der Aufzug unterwegs (nicht am Ein-/Ausstieg) passen nicht");
    assert.equal(trip.state.him.list[0].text, "Bus 249: Verlegung der Haltestelle Friedrich-Hollaender-Platz um die Ecke.");
    assert.match(m.title, /^🚧 Haltestelle verlegt – Bus 249/);
    // 25 Min. später: erneut geprüft, aber keine zweite Mitteilung
    const m2 = await himCheck(env, trip, now + 25 * 60e3);
    assert.equal(m2, null); assert.equal(trip.state.him.list.length, 1);
    // ohne VBB_HAFAS_LIVE: gar nichts
    assert.equal(await himCheck({ VBB_ACCESS_ID: "x" }, { ...trip, state: {} }, now), null);
  } finally { globalThis.fetch = orig; }
});

test("Störungen: tägliches Zeitfenster und Halte ohne Fahrtverlauf", () => {
  const night = { sDate: "2026-12-01", sTime: "00:00:00", eDate: "2026-12-31", eTime: "23:59:00", dailyStartingAt: "22:00:00", dailyDuration: "PT7H0M" };
  assert.equal(activeIn(night, Date.parse("2026-12-09T15:00:00Z"), Date.parse("2026-12-09T15:30:00Z")), false);
  assert.equal(activeIn(night, Date.parse("2026-12-09T22:30:00Z"), Date.parse("2026-12-09T23:00:00Z")), true);
  assert.equal(activeIn(night, Date.parse("2026-12-10T04:00:00Z"), Date.parse("2026-12-10T04:30:00Z")), true, "über Mitternacht");
  const m = { affectedStops: { StopLocation: [{ extId: "900023352", lat: 52.4821, lon: 13.3001 }] } };
  assert.equal(touches(m, new Set(), leg), true, "Start in der Nähe");
  assert.equal(touches({ affectedStops: { StopLocation: [{ extId: "9", lat: 52.6, lon: 13.5 }] } }, new Set(), leg), false);
  assert.equal(touches({}, new Set(), leg), true, "ganze Linie");
});

test("Anzeige: Position und Haltepunkt landen im nächsten Schritt", () => {
  const now = Date.parse("2026-12-09T15:38:30Z");
  const trip = { legs: [leg], obs: [{ dep: { rt: "2026-12-09T15:40:00Z", live: true, t: now, sp: { id: "300002", lat: 52.4821, lon: 13.3001, d: "Bushalt Bismarckplatz Position 3" } },
    pos: { away: 1, cur: "Hagenplatz (Berlin)", t: now } }] };
  const v = evaluate(trip, now);
  assert.equal(v.next.kind, "board"); assert.equal(v.next.pos.away, 1); assert.equal(v.next.sp.d, "Bushalt Bismarckplatz Position 3");
  // veraltete Position (älter als 6 Min.) wird nicht angezeigt
  assert.equal(evaluate(trip, now + 7 * 60e3).next.pos, undefined);
});

test("Große Haltestelle: Tafel über die Haltestellen-Nummer aus der Fahrt, richtige Richtung", async () => {
  hafasReset(); const orig = globalThis.fetch, calls = [];
  globalThis.fetch = async url => { const u = new URL(url), svc = u.pathname.split("/").pop(); calls.push(`${svc}?${u.searchParams.get("id") || ""}`);
    return Response.json({ Departure: [
      { name: "U5", ProductAtStop: { line: "U5" }, date: "2026-12-09", time: "17:58:00", direction: "U Hauptbahnhof (Berlin)", stopExtId: "300003201", JourneyDetailRef: { ref: "falsch" } },
      { name: "U5", ProductAtStop: { line: "U5" }, date: "2026-12-09", time: "17:58:00", rtTime: "17:59:00", rtDate: "2026-12-09", direction: "U Hönow (Berlin)", stopExtId: "300003202", track: "2 (U5)", JourneyDetailRef: { ref: "richtig" } }] }); };
  try {
    const { hafasOne } = await import("../src/vbbhafas.js");
    const r = await hafasOne(env, { name: "S+U Berlin Hauptbahnhof", lat: 52.5252, lon: 13.37, plan: "2026-12-09T16:58:00Z", stopId: "de-VBB_de:11000:900003201::10" }, "U 5", "dep", new Map(), "U Hönow (Berlin)");
    assert.deepEqual(calls, ["departureBoard?900003201"], "keine Umgebungssuche nötig");
    assert.equal(r.ref, "richtig"); assert.equal(r.rt, "2026-12-09T16:59:00.000Z");
  } finally { globalThis.fetch = orig; }
});

test("VBB-Verbindungssuche: Antwort im Format der Suche (Fußwege, Linien, Bahnsteig-Kennung)", async () => {
  const { simplifyTrips } = await import("../src/vbbhafas.js");
  const P = (name, ext, mm, time, rt, extra = {}) => ({ name, extId: ext, mainMastExtId: mm, altId: [`A×de:11000:${mm}:1:1`], lat: 52.5, lon: 13.3, date: "2026-12-09", time, ...(rt ? { rtTime: rt, rtDate: "2026-12-09" } : {}), ...extra });
  const d = { Trip: [{ LegList: { Leg: [
    { type: "WALK", duration: "PT9M", dist: 605, Origin: { name: "Adresse" }, Destination: { name: "S Westkreuz" } },
    { type: "JNY", Product: [{ name: "S41", line: "S41", catOut: "S", cls: "1", num: "41123" }], direction: "Ringbahn S 41", JourneyDetailRef: { ref: "r1" },
      Origin: P("S Westkreuz (Berlin)", "300175039", "900024102", "18:13:00", "18:14:00", { track: "3" }), Destination: P("S Gesundbrunnen Bhf (Berlin)", "300007102", "900007102", "18:31:00") },
    { type: "TRSF", duration: "PT4M", Origin: {}, Destination: {} },
    { type: "JNY", Product: [{ name: "Bus M27", line: "M27", catOut: "Bus", cls: "8" }], direction: "Jungfernheide",
      Origin: P("Gesundbrunnen", "300007150", "900007102", "18:37:00"), Destination: P("Pankstr.", "300009150", "900009150", "18:41:00") }] } }] };
  const [c] = simplifyTrips(d);
  assert.equal(c.walkStart, 9); assert.equal(c.transfers, 1);
  assert.deepEqual(c.legs.map(l => [l.label, l.mode, l.rail, l.walk || 0]), [["S 41", "SUBURBAN", true, 4], ["Bus M27", "BUS", false, 0]]);
  assert.equal(c.legs[0].from.rt, "2026-12-09T17:14:00.000Z"); assert.equal(c.legs[0].from.track, "3");
  assert.equal(c.legs[0].from.stopId, "de:11000:900024102:1:1"); assert.equal(c.legs[0].headsign, "Ringbahn S 41");
  assert.equal(c.dep, "2026-12-09T17:14:00.000Z"); assert.equal(c.arr, "2026-12-09T17:41:00.000Z");
});

test("abgelaufene Fahrt-Kennung (SVC_PARAM) → neue Kennung über die Abfahrtstafel", async () => {
  hafasReset(); const orig = globalThis.fetch, calls = [], inner = mockFetch(calls);
  globalThis.fetch = async (url, o) => { const u = new URL(url);
    if (u.pathname.endsWith("journeyDetail") && u.searchParams.get("id") === "ALT") { calls.push("journeyDetail(alt)"); return Response.json({ errorCode: "SVC_PARAM", errorText: "invalid ref" }, { status: 400 }); }
    return inner(url, o); };
  try {
    const r = await hafasLeg(env, leg, { ref: "ALT", refPlan: leg.from.plan, dep: { sp: { id: "300002" } } }, Date.parse("2026-12-09T15:38:30Z"), new Map());
    assert.equal(r.ref, "1|51427|8|86|9122026");
    assert.equal(r.dep.rt, "2026-12-09T15:40:00.000Z");
    assert.ok(calls.includes("journeyDetail(alt)") && calls.includes("departureBoard"));
  } finally { globalThis.fetch = orig; }
});
