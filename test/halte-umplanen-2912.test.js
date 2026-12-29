// Peter 29.12.: nach dem Umplanen zeigte der X10 die Halte des alten Busses (06:39) – Zwischenhalte hängen jetzt an der Teilstrecke selbst
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const js = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");

test("Halte-Zwischenspeicher ist an Linie, Start, Abfahrt und Ziel der Teilstrecke gebunden", () => {
  const m = js.match(/const stopsKey = \(t, i\) => \{[^\n]*\};/);
  assert.ok(m, "stopsKey fehlt");
  const stopsKey = new Function(`${m[0]}; return stopsKey;`)();
  const t = { id: "T", legs: [{ label: "Bus 186", from: { name: "Roseneck", plan: "2026-12-29T05:39:00Z" }, to: { name: "Halensee" } }] };
  const k1 = stopsKey(t, 0);
  t.legs[0] = { label: "Bus X10", from: { name: "Roseneck/Teplitzer Str.", plan: "2026-12-29T05:48:00Z" }, to: { name: "Halensee" } };
  assert.notEqual(stopsKey(t, 0), k1);
  assert.doesNotMatch(js, /const k = `\$\{t\.id\}:\$\{i\}`, d = LEGSTOPS/);
  assert.match(js, /const k = stopsKey\(t, i\), ol = `\$\{t\.id\}:\$\{i\}`; let d = LEGSTOPS\.get\(k\);/);
  assert.match(js, /const k = stopsKey\(t, i\), d = LEGSTOPS\.get\(k\), old =/);
});

test("Halte außerhalb von Abfahrt und Ankunft werden nicht gezeigt", () => {
  assert.match(js, /d = d\.filter\(x => x\.noTime \|\| !x\.plan \|\| \(Date\.parse\(x\.plan\) >= d0 && Date\.parse\(x\.plan\) <= a0\)\)/);
});
