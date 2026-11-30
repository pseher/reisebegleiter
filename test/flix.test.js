// Flixtrain: standardmäßig nicht vorschlagen, nur markiert für die Suche in der App
import { test } from "node:test";
import assert from "node:assert/strict";
import { connections, isFlixLeg, isFlixConn } from "../src/routing.js";

test("Flixtrain erkennen", () => {
  assert.ok(isFlixLeg({ label: "FLX 1332" }));
  assert.ok(isFlixLeg({ label: "FLX1244" }));
  assert.ok(!isFlixLeg({ label: "ICE 1001" }));
  assert.ok(!isFlixLeg({ label: "RE 20" }));
  assert.ok(isFlixConn({ legs: [{ label: "RE 20" }, { label: "FLX 1332" }] }));
});

test("Automatische Suchen ohne Flixtrain, App-Suche mit Markierung", async () => {
  globalThis.RB_MOCK_FLIX = true;
  try {
    const env = { MOCK: "1" }, t = Date.now() + 60 * 60e3;
    const plain = await connections(env, "8011160", "8000261", t);
    const withF = await connections(env, "8011160", "8000261", t, 0, false, { flix: true });
    assert.ok(plain.length > 0);
    assert.ok(!plain.some(isFlixConn), "ohne opts.flix kein Flixtrain");
    const fx = withF.filter(c => c.flix);
    assert.ok(fx.length >= 1, "mit opts.flix markiert dabei");
    assert.ok(fx.every(isFlixConn));
    assert.equal(withF.filter(c => !c.flix).length, plain.length, "DB-Verbindungen werden nicht verdrängt");
  } finally { delete globalThis.RB_MOCK_FLIX; }
});

test("Ticket gekauft: aus Import vorbelegt, per PATCH setzbar", async () => {
  const { default: worker } = await import("../src/worker.js");
  const env = { MOCK: "1" }, J = { "Content-Type": "application/json" };
  const call = (path, method = "GET", body, h = {}) => worker.fetch(new Request(`http://x${path}`, { method, headers: { ...J, ...h }, body: body ? JSON.stringify(body) : undefined }), env, { waitUntil: p => p });
  const A = await (await call("/api/register", "POST", {})).json(), H = { Authorization: `Bearer ${A.id}.${A.token}` };
  const at = m => new Date(Date.now() + m * 60e3).toISOString();
  const legs = k => [{ jid: "", label: `ICE ${k}`, mode: "HIGHSPEED_RAIL", from: { name: "Berlin Hbf", eva: "8011160", plan: at(300 + k) }, to: { name: "Leipzig Hbf", eva: "8010205", plan: at(370 + k) } }];
  const a = await (await call("/api/trips", "POST", { legs: legs(1), ticket: "spar", src: "search" }, H)).json();
  const b = await (await call("/api/trips", "POST", { legs: legs(2), ticket: "spar", src: "import" }, H)).json();
  assert.equal(a.bought, false); assert.equal(b.bought, true);
  await call(`/api/trips/${a.id}`, "PATCH", { bought: true }, H);
  const list = await (await call("/api/trips", "GET", null, H)).json();
  assert.equal(list.find(x => x.id === a.id).bought, true);
});
