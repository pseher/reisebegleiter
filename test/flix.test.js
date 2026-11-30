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
