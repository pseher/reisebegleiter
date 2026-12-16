// Peter, 16.12.: Halensee → Wedding mit der S 41 – falsche Ankunft (Zug davor), 11 Min. Fußweg für 110 m, „S 41 in 1 Min. – passt nicht“
import { test } from "node:test";
import assert from "node:assert/strict";
import { findJourney } from "../src/openboards.js";
import { fixWalk } from "../src/routing.js";
import { ringDir } from "../src/engine.js";

const MIN = 60e3;
const at = hm => Date.parse(`2026-12-16T${hm}:00+01:00`);
const iso = ms => new Date(ms).toISOString();

test("Ankunft ohne eigene Zugkennung: nicht die erste S 41 nach der Abfahrt, sondern die zur erwarteten Zeit", async () => {
  // In Wedding kommen S 41 alle 5 Min. an; die eigene (ab Halensee 12:27) ist um 12:42 da – ihre Kennung steht dort nicht
  const list = ["12:32", "12:37", "12:42", "12:47"].map((t, i) => ({ jid: `andere-${i}`, label: "S 41", plan: iso(at(t)), rt: iso(at(t)), platform: "1" }));
  const cache = { has: () => true, get: () => Promise.resolve(list), set() {} };
  const alt = await findJourney({}, "arr", "8089131", "meine", at("12:42"), { cache, label: "S 41", after: at("12:27") });
  assert.equal(alt.plan, iso(at("12:32")), "ohne Erwartung: wie bisher der erste nach der Abfahrt");
  const neu = await findJourney({}, "arr", "8089131", "meine", at("12:42"), { cache, label: "S 41", after: at("12:27"), expect: at("12:42") });
  assert.equal(neu.plan, iso(at("12:42")), "mit Erwartung aus der Verbindungssuche: der richtige Zug");
  const keiner = await findJourney({}, "arr", "8089131", "meine", at("12:42"), { cache, label: "S 41", after: at("12:27"), expect: at("12:52") });
  assert.equal(keiner, null, "nichts in der Nähe der Erwartung → lieber die Zeit der Verbindungssuche behalten");
});

test("Fußweg zum Bahnhof: 110 m Luftlinie, aber 766 m / 11 Min. geroutet → Schätzung mit Reserve", () => {
  const start = { lat: 52.49642, lon: 13.28916 }, halensee = { lat: 52.49604, lon: 13.2906 };
  const c = { walkStart: 11, walkStartM: 766, dep: iso(at("12:16")), legs: [{ from: halensee }] };
  const cut = fixWalk(c, start);
  assert.equal(c.walkStart, 5, "statt 11 Min.");
  assert.equal(cut, 6);
  assert.equal(c.dep, iso(at("12:22")), "Losgehen entsprechend später");
  // plausibler Weg bleibt
  const ok = { walkStart: 4, walkStartM: 250, legs: [{ from: halensee }] };
  assert.equal(fixWalk(ok, start), 0); assert.equal(ok.walkStart, 4);
  // Start weiter weg (ca. 700 m): nichts anfassen
  const weit = { walkStart: 14, walkStartM: 1500, legs: [{ from: halensee }] };
  assert.equal(fixWalk(weit, { lat: 52.5023, lon: 13.2906 }), 0); assert.equal(weit.walkStart, 14);
  // Umweg nur knapp über der Schätzung: nichts anfassen
  const knapp = { walkStart: 6, walkStartM: 500, legs: [{ from: halensee }] };
  assert.equal(fixWalk(knapp, start), 0);
});

test("Ringbahn: Richtung als Uhrzeigersinn statt „Ringbahn S 41“", () => {
  assert.equal(ringDir({ label: "S 41" }, "Ringbahn S 41"), "Ring im Uhrzeigersinn");
  assert.equal(ringDir({ label: "S42" }, "Ring S42"), "Ring gegen den Uhrzeigersinn");
  assert.equal(ringDir({ label: "S 41" }, ""), "Ring im Uhrzeigersinn");
  assert.equal(ringDir({ label: "S 46" }, "Königs Wusterhausen"), "");
  assert.equal(ringDir({ label: "S 41" }, "Südkreuz"), "", "echte Zielangabe bleibt");
});

test("Was gerade kommt: frühere Bahn deiner Linie zählt (über ihren Fahrtverlauf), auch wenn die Suche sie nicht liefert", async () => {
  globalThis.RB_MOCK_BERLIN = true;
  const { comingAt } = await import("../src/worker.js");
  const now = Date.now(), t0 = new Date(now); t0.setSeconds(0, 0);
  // eigene U 7 ab Wilmersdorfer Str. (Takt 5, :01) mindestens 8 Min. ab jetzt; die davor fährt also in 3–7 Min.
  let dep = t0.getTime(); while (new Date(dep).getUTCMinutes() % 5 !== 1 || dep < now + 8 * MIN) dep += MIN;
  const far = { name: "Weit weg", lat: 52.62, lon: 13.52, min: 4 };   // Ziel ohne Testhalt in der Nähe: die Verbindungssuche liefert hier nichts Passendes
  const one = { id: "h1", state: {}, obs: [], legs: [{ label: "U 7", mode: "SUBWAY", walk: 4, walkTo: far,
    from: { name: "U Wilmersdorfer Str. (Berlin)", plan: iso(dep), platform: "2", lat: 52.5066, lon: 13.3069 },
    to: { name: "U Bayerischer Platz (Berlin)", plan: iso(dep + 14 * MIN), lat: 52.4884, lon: 13.3402 } }] };
  const r = await comingAt({ MOCK: "1" }, one, now);
  const early = r.rows.find(x => !x.mine && /U ?7/.test(x.label) && Date.parse(x.rt) < dep);
  assert.ok(early, "frühere U 7 steht in der Liste");
  assert.ok(early.ok && early.idx != null, "✓ und wählbar");
  const a = r.list[early.idx];
  assert.equal(a.early, true, "über den Fahrtverlauf erkannt (nicht über die Suche)");
  assert.equal(a.legs.length, 1); assert.equal(a.walkEnd, 4, "Fußweg zum Ziel bleibt");
  assert.equal(Date.parse(a.arr), Date.parse(early.rt) + 14 * MIN + 4 * MIN, "Ankunft am Ziel entsprechend früher");

  // mit Umstieg danach: Rest des Plans bleibt, Anzeige „✓ Möckernbrücke HH:MM“
  const two = { id: "h2", state: {}, obs: [], legs: [
    { label: "U 7", mode: "SUBWAY", from: { name: "U Wilmersdorfer Str. (Berlin)", plan: iso(dep), platform: "2", lat: 52.5066, lon: 13.3069 }, to: { name: "U Möckernbrücke (Berlin)", plan: iso(dep + 22 * MIN), lat: 52.4987, lon: 13.3827 } },
    { label: "U 3", mode: "SUBWAY", walk: 4, walkTo: far, from: { name: "U Möckernbrücke (Berlin)", plan: iso(dep + 30 * MIN), platform: "1", lat: 52.4987, lon: 13.3827 }, to: { name: "U Hallesches Tor (Berlin)", plan: iso(dep + 32 * MIN), lat: 52.4977, lon: 13.3911 } }] };
  const r2 = await comingAt({ MOCK: "1" }, two, now);
  const e2 = r2.rows.find(x => !x.mine && /U ?7/.test(x.label) && Date.parse(x.rt) < dep);
  assert.ok(e2 && e2.ok && e2.via, "✓ mit Ankunft am Umstieg");
  assert.match(e2.via.name, /Möckernbrücke/);
  assert.equal(r2.list[e2.idx].until, 1, "danach geht es mit der U 3 wie geplant weiter");
});

test("Zug ohne Linienangabe (Transitous „?“): „Zug“ statt „?“", async () => {
  const { legLabel } = await import("../src/routing.js");
  assert.equal(legLabel({ mode: "OTHER", displayName: "?" }), "Zug");
  assert.equal(legLabel({ mode: "OTHER" }), "Zug");
  assert.equal(legLabel({ mode: "BUS", displayName: "?" }), "Bus");
  assert.equal(legLabel({ mode: "SUBURBAN", displayName: "S8" }), "S 8");
});

test("Bus laut Live-Position noch nicht da: weiter „Einsteigen“ statt schon „Aussteigen“", async () => {
  const { evaluate } = await import("../src/engine.js");
  const now = Date.now(), iso = ms => new Date(ms).toISOString();
  const trip = { legs: [{ label: "Bus M43", mode: "BUS", from: { name: "S Ostkreuz Bhf (Berlin)", plan: iso(now - 3 * MIN) }, to: { name: "Wildenbruchplatz (Berlin)", plan: iso(now + 9 * MIN) } }],
    obs: [{ dep: { rt: iso(now - 3 * MIN), live: true, t: now }, pos: { away: 2, cur: "Tunnelstr.", est: false, t: now } }], state: {} };
  const v = evaluate(trip, now);
  assert.equal(v.next.kind, "board"); assert.equal(v.next.overdue, true);
  trip.obs[0].pos.est = true;   // nur geschätzt: wie bisher nach Fahrplan
  assert.equal(evaluate(trip, now).next.kind, "ride-arrive");
});

test("VBB „Kontingent erschöpft“: sofort Pause, keine weiteren Abfragen", async () => {
  const { hafasGet, hafasReset } = await import("../src/vbbhafas.js");
  hafasReset(); let calls = 0; const orig = globalThis.fetch;
  globalThis.fetch = async () => { calls++; return new Response(JSON.stringify({ errorCode: "API_QUOTA", errorText: "quota" }), { status: 429, headers: { "content-type": "application/json" } }); };
  try {
    const env = { VBB_ACCESS_ID: "test" };
    assert.equal(await hafasGet(env, "departureBoard", { id: "900100001", x: 1 }), null);
    assert.equal(await hafasGet(env, "departureBoard", { id: "900100001", x: 2 }), null);
    assert.equal(calls, 1, "zweite Abfrage gar nicht erst gestellt");
  } finally { globalThis.fetch = orig; hafasReset(); }
});
