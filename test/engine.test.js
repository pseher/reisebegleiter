import { test } from "node:test";
import assert from "node:assert/strict";
import { evaluate, diff, transferMinutes, growthBuffer } from "../src/engine.js";

const T0 = Date.parse("2026-11-24T12:00:00+01:00");
const iso = min => new Date(T0 + min * 60e3).toISOString();
// Berlin 12:00 → Leipzig 13:10 (Gl. 12) | Leipzig 13:27 (Gl. 10) → München 16:45
const trip = (obs = [], ticket = "spar") => ({
  id: "t1", ticket, obs, legs: [
    { jid: "a", label: "ICE 507", from: { eva: "8011160", name: "Berlin Hbf", plan: iso(0), platform: "14" }, to: { eva: "8010205", name: "Leipzig Hbf", plan: iso(70), platform: "12" } },
    { jid: "b", label: "ICE 1601", from: { eva: "8010205", name: "Leipzig Hbf", plan: iso(87), platform: "10" }, to: { eva: "8000261", name: "München Hbf", plan: iso(285), platform: "19" } },
  ],
});
const arrDelay = (d, extra = {}) => [{ dep: { rt: iso(d), t: 1, live: true }, arr: { rt: iso(70 + d), t: 1, live: true, ...extra } }, {}];

test("Umstiegszeit: Knoten, gleiches Gleis, anderer Bahnhofsteil", () => {
  assert.equal(transferMinutes("8010205", "12", "8010205", "10"), 8);
  assert.equal(transferMinutes("8011160", "8", "8011160", "7"), 4);   // Berlin Hbf tief, gleicher Bahnsteig
  assert.equal(transferMinutes("8000001", "3", "8000001", "4"), 3);
  assert.equal(transferMinutes("8000001", "2", "8000001", "2"), 3);
  assert.equal(transferMinutes("8011160", "1", "8098160", "5"), 10);
  assert.equal(growthBuffer(0), 0); assert.equal(growthBuffer(65, 5), 3); assert.equal(growthBuffer(500, 5), 5); assert.equal(growthBuffer(500, 20), 10); assert.equal(growthBuffer(89), 0); assert.equal(growthBuffer(120), 1);
});

test("pünktlich: alles läuft nach Plan, 17 Min. Umstieg", () => {
  const v = evaluate(trip(), T0 + 30 * 60e3);
  assert.equal(v.status, "OK"); assert.equal(v.transfers[0].gap, 17);
  assert.match(v.sub, /Leipzig Hbf klappt, 17 Min/);
});

test("Verspätung 8 Min. kurz vor Leipzig: knapp", () => {
  const v = evaluate(trip(arrDelay(8)), T0 + 70 * 60e3);
  assert.equal(v.transfers[0].gap, 9); assert.equal(v.status, "WATCH");
});

test("gleiche Verspätung zwei Stunden vorher ist riskanter (Puffer wächst)", () => {
  const near = evaluate(trip(arrDelay(8)), T0 + 70 * 60e3), far = evaluate(trip(arrDelay(8)), T0 - 60 * 60e3);
  assert.equal(near.status, "WATCH"); assert.equal(far.status, "RISK");
});

test("schon unterwegs: mögliche weitere Verspätung über 1 Std. vor der Ankunft nur „knapp“, danach wieder „gefährdet“", () => {
  assert.equal(evaluate(trip(arrDelay(8)), T0 + 10 * 60e3).status, "WATCH");   // im Zug, Ankunft in 68 Min.
  assert.equal(evaluate(trip(arrDelay(8)), T0 + 20 * 60e3).status, "RISK");    // Ankunft in 58 Min., Puffer fehlt
});

test("Teilausfall: losgefahren, Ankunft gestrichen – Überschrift nennt, wo der Zug endet", () => {
  const obs = [{ dep: { rt: iso(0), t: 1, live: true }, arr: { rt: iso(70), t: 1, live: true, c: true } }, {}];
  const v1 = evaluate(trip(obs), T0 + 30 * 60e3);
  assert.equal(v1.status, "LOST"); assert.match(v1.title, /ICE 507 fährt nicht bis Leipzig Hbf/); assert.match(v1.sub, /Möglichkeiten gleich darunter – oder bleib drin/);
  obs[0].end = { name: "Halle (Saale) Hbf", plan: iso(55), rt: iso(58), t: 1 };
  const v2 = evaluate(trip(obs), T0 + 30 * 60e3);
  assert.match(v2.title, /ICE 507 endet schon in Halle \(Saale\) Hbf/); assert.match(v2.sub, /Steig in Halle \(Saale\) Hbf aus \(an ca\. 12:58\)\. Bis Leipzig Hbf fährt ICE 507 nicht/);
});

test("Teilausfall ohne bestätigten Endpunkt (S 2 Buch, Sperrung vor Yorckstr.): „höchstens bis“ den Halt davor; am Bahnsteig „steig ein“", () => {
  const obs = [{ dep: { rt: iso(0), t: 1, live: true }, arr: { rt: iso(70), t: 1, live: true, c: true }, end: { name: "Halle (Saale) Hbf", plan: iso(55), rt: iso(58), t: 1, guess: true } }, {}];
  const riding = evaluate(trip(obs), T0 + 30 * 60e3);
  assert.match(riding.title, /ICE 507 fährt höchstens bis Halle \(Saale\) Hbf/); assert.match(riding.sub, /Steig spätestens in Halle \(Saale\) Hbf aus \(an ca\. 12:58\)/);
  assert.doesNotMatch(riding.sub, /bleib im Zug/);
  const waiting = evaluate(trip(obs), T0 - 5 * 60e3);
  assert.match(waiting.sub, /^Steig ein und steig spätestens in Halle \(Saale\) Hbf aus/);
  delete obs[0].end;
  assert.match(evaluate(trip(obs), T0 - 5 * 60e3).sub, /Nimm am besten eine der Möglichkeiten gleich darunter\.$/);
});

test("Ankunft nach Abfahrt kurz vorher: Anschluss weg, Zugbindung bei Sparpreis", () => {
  const v = evaluate(trip(arrDelay(25)), T0 + 60 * 60e3);
  assert.equal(v.status, "LOST"); assert.equal(v.zbLifted, true); assert.equal(v.finalDelay, null);
  assert.equal(evaluate(trip(arrDelay(25), "flex"), T0 + 60 * 60e3).zbLifted, false);
});

test("Hysterese: Warnung erst nach zwei gleichen Messungen, Entwarnung danach", () => {
  const t = trip(arrDelay(13)), now = T0 + 40 * 60e3;
  const r1 = diff(t, evaluate(t, now), {}, now);
  assert.equal(r1.msgs.filter(m => /Anschluss/.test(m.title)).length, 0);
  const r2 = diff(t, evaluate(t, now + 60e3), r1.state, now + 60e3);
  assert.equal(r2.msgs.filter(m => /gefährdet|wird knapp/.test(m.title)).length, 1);
  const r3 = diff(t, evaluate(t, now + 120e3), r2.state, now + 120e3);
  assert.equal(r3.msgs.filter(m => /Anschluss|Umstieg/.test(m.title)).length, 0, "keine Wiederholung");
  const ok = trip(arrDelay(0));
  const r4 = diff(ok, evaluate(ok, now + 180e3), r3.state, now + 180e3);
  const r5 = diff(ok, evaluate(ok, now + 240e3), r4.state, now + 240e3);
  assert.equal(r5.msgs.filter(m => /klappt wieder/.test(m.title)).length, 1);
});

test("Ausfall des Anschlusszugs: sofort eine Meldung, nicht doppelt", () => {
  const t = trip([{ dep: { rt: iso(0), t: 1 }, arr: { rt: iso(70), t: 1 } }, { dep: { rt: iso(87), c: true, t: 1 } }]);
  const now = T0 + 30 * 60e3, r = diff(t, evaluate(t, now), {}, now);
  assert.equal(evaluate(t, now).status, "LOST");
  assert.equal(r.msgs.filter(m => /fällt aus/.test(m.title)).length, 1);
  assert.equal(r.msgs.filter(m => /klappt nicht/.test(m.title)).length, 0);
});

test("Gleiswechsel beim Einsteigen wird gemeldet, aber nur einmal", () => {
  const t = trip([{ dep: { rt: iso(0), t: 1 }, arr: { rt: iso(70), t: 1 } }, { dep: { rt: iso(87), pl: "11", t: 1 } }]);
  const now = T0 + 20 * 60e3, r1 = diff(t, evaluate(t, now), {}, now);
  assert.equal(r1.msgs.filter(m => /Gleiswechsel/.test(m.title)).length, 1);
  assert.equal(diff(t, evaluate(t, now + 60e3), r1.state, now + 60e3).msgs.filter(m => /Gleiswechsel/.test(m.title)).length, 0);
});

test("Erinnerung ca. 3 Min. vor dem Umstieg: wo aussteigen, dann welcher Zug von welchem Gleis", () => {
  const t = trip(), now = T0 + 67 * 60e3, r = diff(t, evaluate(t, now), {}, now);
  const m = r.msgs.find(x => /^Gleich aussteigen/.test(x.title));
  assert.ok(m); assert.match(m.body, /Dann ICE 1601 .*Gleis 10/);
  assert.equal(diff(t, evaluate(t, T0 + 64 * 60e3), {}, T0 + 64 * 60e3).msgs.filter(x => /^Gleich/.test(x.title)).length, 0, "6 Min. vorher noch nicht");
});

test("vor Reisebeginn: Abfahrt +12 wird einmal gemeldet", () => {
  const t = trip([{ dep: { rt: iso(12), t: 1 }, arr: { rt: iso(82), t: 1 } }, {}], "flex"), now = T0 - 30 * 60e3;
  const r = diff(t, evaluate(t, now), {}, now);
  assert.equal(r.msgs.filter(m => /startet später/.test(m.title)).length, 1);
  assert.equal(diff(t, evaluate(t, now + 60e3), r.state, now + 60e3).msgs.filter(m => /startet/.test(m.title)).length, 0);
});

test("Ziel mit 25 Min. Verspätung: Zugbindung-Meldung einmal", () => {
  const t = trip([{}, { dep: { rt: iso(87 + 25), t: 1 }, arr: { rt: iso(285 + 25), t: 1 } }]), now = T0 + 100 * 60e3;
  const r = diff(t, evaluate(t, now), {}, now);
  assert.equal(r.msgs.filter(m => /Zugbindung/.test(m.title)).length, 1);
  assert.equal(diff(t, evaluate(t, now + 60e3), r.state, now + 60e3).msgs.filter(m => /Zugbindung/.test(m.title)).length, 0);
});

test("Abfahrt +22 ohne Ankunftsprognose: Verspätung wird mitgenommen", () => {
  const t = trip([{ dep: { rt: iso(22), t: 1, live: true }, arr: { t: 1 } }, {}]);
  const v = evaluate(t, T0 - 60 * 60e3);
  assert.equal(v.legs[0].arr.delay, 22); assert.equal(v.legs[0].arr.estimated, true);
  assert.equal(v.transfers[0].gap, -5); assert.equal(v.status, "RISK");
});

test("vom Fahrplan geplanter 2-Min.-Umstieg ist knapp, nicht gefährdet – erst Verspätung macht ihn kritisch", () => {
  const legs = [
    { jid: "a", label: "S 41", from: { eva: "8089021", name: "Heidelberger Platz", plan: iso(0), platform: "1" }, to: { eva: "8089047", name: "Westkreuz", plan: iso(5), platform: "11" } },
    { jid: "b", label: "S 7", from: { eva: "8089047", name: "Westkreuz", plan: iso(7), platform: "1" }, to: { eva: "8012666", name: "Potsdam Hbf", plan: iso(29), platform: "6" } },
  ];
  assert.equal(evaluate({ id: "w", ticket: "flex", legs, obs: [] }, T0 - 10 * 60e3).transfers[0].status, "WATCH");
  const late = [{ dep: { rt: iso(2), t: 1, live: true }, arr: { rt: iso(7), t: 1, live: true } }, {}];
  assert.equal(evaluate({ id: "w", ticket: "flex", legs, obs: late }, T0 - 10 * 60e3).transfers[0].status, "RISK");
});

test("eigene Mindest-Umstiegszeit: 9 Min. geplant, ich brauche 10 → knapp (aber nicht gefährdet)", () => {
  const t = trip([], "flex"); t.legs = t.legs.map(l => ({ ...l, minT: 10 }));
  const v = evaluate({ ...t, legs: t.legs.map((l, i) => i === 1 ? { ...l, from: { ...l.from, plan: iso(79) } } : l) }, T0 + 60 * 60e3);
  assert.equal(v.transfers[0].gap, 9); assert.equal(v.transfers[0].need, 10); assert.equal(v.transfers[0].status, "WATCH");
  const ok = evaluate(t, T0 + 60 * 60e3);   // 17 Min. geplant
  assert.equal(ok.transfers[0].status, "OK");
});

test("8 Min. Umstieg, ich brauche 5, 90 Min. vorher, pünktlich: alles im Plan", () => {
  const legs = [
    { jid: "a", label: "S 7", from: { eva: "1", name: "A", plan: iso(0), platform: "1" }, to: { eva: "8012666", name: "Potsdam Hbf", plan: iso(90), platform: "6" }, minT: 5 },
    { jid: "b", label: "ICE 648", from: { eva: "8012666", name: "Potsdam Hbf", plan: iso(98), platform: "3" }, to: { eva: "8010224", name: "Magdeburg Hbf", plan: iso(160), platform: "8" }, minT: 5 },
  ];
  assert.equal(evaluate({ id: "p", ticket: "flex", legs, obs: [] }, T0).transfers[0].status, "OK");
});

test("3 Min. Verspätung, 14 Min. Umstieg, ich brauche 5: kein Alarm", () => {
  const t = trip([{ dep: { rt: iso(3), t: 1, live: true }, arr: { rt: iso(73), t: 1, live: true } }, {}], "flex");
  t.legs = t.legs.map(l => ({ ...l, minT: 5 }));
  const v = evaluate(t, T0 - 100 * 60e3);
  assert.equal(v.transfers[0].gap, 14); assert.equal(v.transfers[0].status, "OK");
});

test("Pflichtzug: Anschluss weg → eigene Überschrift und Meldung", () => {
  const t = trip(arrDelay(25), "flex"); t.legs[1].must = true;
  const now = T0 + 60 * 60e3, v = evaluate(t, now);
  assert.equal(v.transfers[0].toMust, true); assert.match(v.title, /Fester Zug ICE 1601/);
  const r1 = diff(t, v, {}, now), r2 = diff(t, evaluate(t, now + 60e3), r1.state, now + 60e3);
  assert.ok([...r1.msgs, ...r2.msgs].some(m => /Fester Zug ICE 1601 nicht mehr erreichbar/.test(m.title)));
});

test("Anschluss rechnerisch zu spät (nur geschätzt): ‚wohl nicht zu schaffen‘, Zugbindung absehbar aufgehoben", async () => {
  const { headline } = await import("../src/engine.js");
  const t = trip([{ dep: { rt: iso(22), t: 1, live: true }, arr: { t: 1 } }, {}], "spar");
  const v = evaluate(t, T0 - 60 * 60e3);
  assert.equal(v.status, "RISK");
  assert.equal(v.zbLifted, true);
  assert.match(headline(v, t, T0 - 60 * 60e3).title, /klappt wohl nicht/);
});

test("eigene Umstiegszeit 8, Umstieg genau 8 Min., pünktlich: nicht knapp", () => {
  const t = trip([], "flex"); t.legs = t.legs.map(l => ({ ...l, minT: 8 }));
  const legs = t.legs.map((l, i) => i === 1 ? { ...l, from: { ...l.from, plan: new Date(Date.parse(t.legs[0].to.plan) + 8 * 60e3).toISOString() } } : l);
  const v = evaluate({ ...t, legs }, T0 - 120 * 60e3);
  assert.equal(v.transfers[0].gap, 8); assert.equal(v.transfers[0].status, "OK");
  const legs7 = t.legs.map((l, i) => i === 1 ? { ...l, from: { ...l.from, plan: new Date(Date.parse(t.legs[0].to.plan) + 7 * 60e3).toISOString() } } : l);
  assert.equal(evaluate({ ...t, legs: legs7 }, T0 - 120 * 60e3).transfers[0].status, "WATCH");
  const legs1 = t.legs.map((l, i) => i === 1 ? { ...l, from: { ...l.from, plan: new Date(Date.parse(t.legs[0].to.plan) + 1 * 60e3).toISOString() } } : l);
  assert.equal(evaluate({ ...t, legs: legs1 }, T0 - 120 * 60e3).transfers[0].status, "RISK");
});

test("eigene Umstiegszeit genau erreicht – trotz Verspätung nicht ‚knapp‘", () => {
  const t = trip(arrDelay(9), "flex"); t.legs = t.legs.map(l => ({ ...l, minT: 8 }));   // 17 − 9 = 8 Min. = eigene Zeit
  const v = evaluate(t, T0 - 30 * 60e3);
  assert.equal(v.transfers[0].gap, 8); assert.equal(v.transfers[0].status, "OK");
  const w = evaluate(trip(arrDelay(10), "flex"), T0); const t2 = trip(arrDelay(10), "flex"); t2.legs = t2.legs.map(l => ({ ...l, minT: 8 }));
  assert.notEqual(evaluate(t2, T0).transfers[0].status, "OK"); assert.ok(w);   // 7 < 8 → nicht mehr OK
});

test("Prüfhäufigkeit: pünktlich seltener, bei Verspätung jede Minute, ein Prüfpunkt pro Zug", async () => {
  const { checkEvery, dueChecks } = await import("../src/monitor.js");
  const t = trip();
  assert.equal(checkEvery(t, 0, "dep", 20 * 60e3), 3);                  // pünktlich, 17 Min. Umstieg
  assert.equal(checkEvery(trip(arrDelay(8)), 0, "arr", 20 * 60e3), 1);  // verspätet → jede Minute
  assert.equal(checkEvery(t, 1, "arr", 20 * 60e3), 5);                  // Ziel: grob
  const sides = dueChecks(t, T0 - 20 * 60e3).map(c => `${c.i}${c.side}`);
  assert.deepEqual(sides, ["0dep", "1dep"]);                             // vor der Abfahrt keine Ankunftsabfrage
  assert.equal(checkEvery(t, 0, "dep", 4 * 3600e3), 30);                // 6–3 Std. vorher: alle 30 Min.
  assert.equal(checkEvery(t, 0, "dep", 2.75 * 3600e3), 15);
  // Bus: erst ab 60 Min. vorher, dann im ruhigen Takt
  const T = Date.now(), iso = m => new Date(T + m * 60e3).toISOString();
  const bus = m => ({ id: "b", legs: [{ jid: "", tid: "t1", label: "Bus M29", mode: "BUS", from: { name: "S Halensee", plan: iso(m), lat: 52.49, lon: 13.29 }, to: { name: "Lehniner Platz", plan: iso(m + 4), lat: 52.5, lon: 13.3 } }], obs: [] });
  assert.equal(dueChecks(bus(90), T).length, 0);
  assert.equal(dueChecks(bus(30), T).length, 1);
  const b2 = bus(30); b2.obs = [{ bt: T - 2 * 60e3 }];
  assert.equal(dueChecks(b2, T).length, 0);                               // pünktlich: nicht jede Minute
});

test("Zug ins Ausland: nach der Abfahrt kommt die Ankunft über Transitous (live), vorher nur die Abfahrt bei der DB", async () => {
  const { dueChecks, observe } = await import("../src/monitor.js");
  const T = Date.now(), iso = m => new Date(T + m * 60e3).toISOString();
  const t = { id: "x", legs: [{ jid: "j1", label: "EC 177", from: { eva: "8010089", name: "Dresden-Neustadt", plan: iso(-20), lat: 51.065, lon: 13.74 },
    to: { eva: "", name: "Wien Hbf", plan: iso(40), lat: 48.185, lon: 16.376, abroad: true } }], obs: [{ dep: { rt: iso(-18), live: true, t: T - 20 * 60e3 } }] };
  const c = dueChecks(t, T);
  assert.deepEqual(c.map(x => x.side), ["abroad"]);
  await observe({ MOCK: "1" }, c, T, new Map());
  assert.equal(t.obs[0].arr.live, true); assert.ok(t.legs[0].tid);
  const v = evaluate(t, T); assert.equal(v.legs[0].abroadLive, true);
});

test("„wie geplant“: 5 Min. am selben Bahnhof und 12 Min. mit ca. 10 Min. Fußweg sind entspannt", () => {
  const mk = (gap, walk) => [
    { jid: "a", label: "S 41", from: { eva: "1", name: "A", plan: iso(0), platform: "1" }, to: { eva: "8089047", name: "Westkreuz", plan: iso(10), platform: "11" }, ...(walk ? { walk } : {}) },
    { jid: "b", label: "RE 1", from: { eva: "8089047", name: "Westkreuz", plan: iso(10 + gap), platform: "3" }, to: { eva: "2", name: "B", plan: iso(60), platform: "6" } }];
  assert.equal(evaluate({ id: "g1", ticket: "flex", legs: mk(5), obs: [] }, T0 - 30 * 60e3).transfers[0].status, "OK");
  assert.equal(evaluate({ id: "g2", ticket: "flex", legs: mk(12, 10), obs: [] }, T0 - 30 * 60e3).transfers[0].status, "OK");
  assert.equal(evaluate({ id: "g3", ticket: "flex", legs: mk(8, 10), obs: [] }, T0 - 30 * 60e3).transfers[0].status, "WATCH");
});

test("gleicher Bahnhof mit anderer Kennung (Regional → S-Bahn), +4, noch 10 Min.: nicht knapp", () => {
  const legs = [
    { jid: "a", label: "RE 1", from: { eva: "8010224", name: "Magdeburg Hbf", plan: iso(0), platform: "1" }, to: { eva: "8010403", name: "Berlin-Charlottenburg", plan: iso(96), platform: "1" } },
    { jid: "b", label: "S 3", from: { eva: "8089021", name: "Berlin-Charlottenburg", plan: iso(110), platform: "6" }, to: { eva: "8011306", name: "Berlin-Friedrichstraße", plan: iso(116), platform: "5" } }];
  const obs = [{ dep: { rt: iso(5), t: 1, live: true }, arr: { rt: iso(100), t: 1, live: true } }, {}];
  const v = evaluate({ id: "c", ticket: "flex", legs, obs }, T0 + 25 * 60e3);   // wie im echten Fall: Ankunft in gut 75 Min.
  assert.equal(v.transfers[0].gap, 10); assert.equal(v.transfers[0].need, 5); assert.equal(v.transfers[0].status, "OK");
});
