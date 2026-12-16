// „Was gerade kommt“: an der Haltestelle die nächsten Abfahrten – bringt dich die hin? (Berliner Testnetz)
import { test } from "node:test";
import assert from "node:assert/strict";

test("Mehringdamm, Bus 248 nach Marheinekeplatz: M41 passt nicht, 248 dein Plan, U 7 geht auch", async () => {
  globalThis.RB_MOCK_BERLIN = true;
  const { comingAt } = await import("../src/worker.js");
  const MIN = 60e3, now = Date.now();
  // nächster Bus 248 ab Mehringdamm (Takt 10, erste Abfahrt :09) mindestens 4 Min. ab jetzt
  const t0 = new Date(now); t0.setSeconds(0, 0); let dep = t0.getTime(); while (new Date(dep).getUTCMinutes() % 10 !== 9 || dep < now + 4 * MIN) dep += MIN;
  const iso = ms => new Date(ms).toISOString();
  const trip = { id: "cm", state: {}, legs: [{ label: "Bus 248", mode: "BUS", from: { name: "U Mehringdamm (Berlin)", plan: iso(dep), platform: "Pos. 5", lat: 52.4936, lon: 13.388 }, to: { name: "Marheinekeplatz (Berlin)", plan: iso(dep + 5 * MIN), lat: 52.4889, lon: 13.3954 } }], obs: [] };
  const r = await comingAt({ MOCK: "1" }, trip, now);
  assert.ok(r && r.rows.length >= 2, "mehrere Abfahrten");
  const mine = r.rows.find(x => x.mine);
  assert.ok(mine && /248/.test(mine.label) && mine.ok, "der eigene Bus");
  assert.ok(r.rows.filter(x => !x.mine && x.ok).every(x => x.idx != null && r.list[x.idx]?.legs?.length), "passende Alternativen sind wählbar");
  assert.ok(r.rows.every(x => x.ok || x.idx == null), "„passt nicht“ ist nicht wählbar");
});
