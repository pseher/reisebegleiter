// Admin-Auswertung 22.12.: nach der ersten einzelnen Fahrt „Fährst du das öfter?“ anbieten und messen
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
const worker = readFileSync(new URL("../src/worker.js", import.meta.url), "utf8");
const admin = readFileSync(new URL("../public/admin.html", import.meta.url), "utf8");

test("Karte „Fährst du das öfter?“ nur nach der ersten einzelnen Fahrt", () => {
  assert.match(app, /REGO = newId/);
  assert.match(app, /!\(ROUTINES \|\| \[\]\)\.length && !later\("rego"\)\) REGO = newId/);
  assert.match(app, /regoCard\(t\)/);
  assert.match(app, /askedRep = !!repeatBlock\(\)/);   // nicht doppelt fragen (Testrunde 23.12.)
  assert.match(app, /n === 1 && !askedRep && newId/);
  assert.match(app, /body: \{ tripId: t\.id, name: "", days: REGO_D\.days, holidays: true, land: LAND \}/);
  assert.match(app, /if \(pushState\(\) !== "on"\) askPushSoon\(\)/);
});

test("neue Zähler sind auf dem Server erlaubt und im Admin sichtbar", () => {
  for (const k of ["rego_show", "rego_ok", "rego_no"]) {
    assert.ok(k.length <= 12);
    assert.match(worker, new RegExp(`"${k}"`));
    assert.match(admin, new RegExp(`u_${k}`));
  }
  assert.match(worker, /"ios_home"/);
  assert.match(app, /funnel\("ios_home"\)/);
  assert.match(admin, /\["ios_home"/);
});

test("Nach dem Anlegen immer nur eine Karte: Mitteilungen, dann öfter/Rückfahrt", () => {
  const src = app.match(/const PUSH_LATER = new Set\(\);\nfunction oneCard[\s\S]*?\n\}\n/)[0];
  const run = ({ rego, ret, push = "off", asked = false, skip = false }) => new Function("REGO", "RET", "pushState", "later", "pushOffBox", "regoCard", "retCard",
    `${src} ${skip ? 'PUSH_LATER.add("a");' : ""} return oneCard({ id: "a", phase: "before", status: "OK" }, false, false);`)(
    rego ? "a" : null, ret ? { tripId: "a" } : null, () => push, () => asked, () => (push === "on" ? "" : "push"), () => "rego", () => "ret");
  assert.equal(run({ rego: true, ret: true }), "push");
  assert.equal(run({ rego: true, ret: true, skip: true }), "rego");
  assert.equal(run({ ret: true, asked: true }), "ret");
  assert.equal(run({ ret: true, push: "on" }), "ret");
  assert.equal(run({ push: "off", skip: true }), "push", "nichts mehr zu fragen: Hinweis bleibt");
  assert.equal(run({ push: "on" }), "");
});
