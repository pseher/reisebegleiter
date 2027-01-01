// Morgentest 31.12.: „schon angelegt“ nur, wenn es die Fahrt wirklich gibt; neuer fester Weg legt eine fällige Fahrt sofort an
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const js = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
const worker = readFileSync(new URL("../src/worker.js", import.meta.url), "utf8");

test("routineMade: nur eine aktive Fahrt dieses Wegs am nächsten Fahrtag zählt", () => {
  const m = js.match(/function routineMade\(r\) \{[\s\S]*?\n\}/);
  assert.ok(m);
  const f = trips => new Function("trips", `${m[0]}; return routineMade;`)(trips);
  const r = { id: "w1", next: { date: "2026-12-31", at: "2026-12-31T06:12:00.000Z" } };
  const mon = { routine: "w1", active: true, legs: [{ dep: { plan: "2027-01-04T06:12:00.000Z" } }] };
  const today = { routine: "w1", active: true, legs: [{ dep: { plan: "2026-12-31T06:12:00.000Z" } }] };
  assert.equal(f([mon])(r), false, "nur Montag angelegt → nicht „schon angelegt“");
  assert.equal(f([mon, today])(r), true);
  assert.equal(f([{ ...today, routine: "w2" }])(r), false, "fremder Weg zählt nicht");
  assert.equal(f([{ ...today, active: false }])(r), false, "beendete Fahrt zählt nicht");
  assert.equal(f([today])({ id: "w1", next: null }), false);
  // Mitternacht Berlin: 23:30 UTC am 30.12. ist schon der 31.12.
  assert.equal(f([{ ...today, legs: [{ dep: { plan: "2026-12-30T23:30:00.000Z" } }] }])(r), true);
});

test("Weg-Ansicht: ehrlicher Text, wenn die Fahrt noch nicht angelegt ist", () => {
  assert.match(js, /routineMade\(r\) \? `Die Fahrt \$\{esc\(nextTxt\)\} ist schon angelegt, du findest sie auf der Startseite\.` : `Die Fahrt \$\{esc\(nextTxt\)\} lege ich in den nächsten Minuten an, dann steht sie auf der Startseite\.`/);
  assert.doesNotMatch(js, /leadMs\(r\) <= Date\.now\(\) \? `Die Fahrt/, "nicht mehr nur nach der Uhrzeit");
});

test("Neuer fester Weg aus einer Reise: fällige Fahrt gleich anlegen", () => {
  const n = (worker.match(/Morgentest 31\.12\.[^\n]*\n\s*\{ const \{ makeDue \} = await import\("\.\/routines\.js"\); await makeDue\(env, Date\.now\(\)\)/g) || []).length
    + (worker.match(/\{ const \{ makeDue \} = await import\("\.\/routines\.js"\); await makeDue\(env, Date\.now\(\)\)\.catch\(\(\) => \{\}\); \}   \/\/ Morgentest 31\.12\./g) || []).length;
  assert.equal(n, 2);
});
