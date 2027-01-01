// Morgentest 1.1.2027 (Peter: Ja): Start am Bahnhof → große Zeit = Zugabfahrt; Liste und Fahrt zeigen dieselben Zeiten
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { withDoors } from "../src/routing.js";
const js = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");

const legs = [{ from: { name: "Frankfurt (Main) Hauptbahnhof tief", lat: 50.1069, lon: 8.6625, plan: "2027-01-01T05:50:00Z" }, to: { name: "Darmstadt Hbf", lat: 49.873, lon: 8.629, plan: "2027-01-01T06:29:00Z" } }];
const hbf = { eva: "8000105", name: "Frankfurt (Main) Hbf", lat: 50.1070, lon: 8.6700 };   // ca. 500 m vom Tiefbahnhof

test("Server: Start am Bahnhof mit 4 Min. Weg → kein vorgezogener Fußweg", () => {
  const out = withDoors(legs, { walkStart: 4 }, hbf, null);
  assert.equal(out[0].walkFrom, undefined);
});
test("Server: Adresse als Start → Fußweg bleibt", () => {
  const out = withDoors(legs, { walkStart: 4 }, { name: "TEST Musterstraße 1", addr: true, lat: 50.11, lon: 8.67 }, null);
  assert.equal(out[0].walkFrom.min, 4);
});
test("Server: Bahnhof, aber langer Weg (12 Min.) → Fußweg bleibt", () => {
  const out = withDoors(legs, { walkStart: 12 }, hbf, null);
  assert.equal(out[0].walkFrom.min, 12);
});
test("Server: Ziel ist ein Bahnhof → kein Fußweg danach", () => {
  const out = withDoors(legs, { walkEnd: 3 }, null, { eva: "8000068", name: "Darmstadt Hbf", lat: 49.8725, lon: 8.6313 });
  assert.equal(out[0].walkTo, undefined);
});
test("Client: Trefferliste nutzt dieselbe Regel wie die Fahrt", () => {
  assert.match(js, /const atDoor = \(p, st, w\) => isDoorStop\(p, st\) \|\| \(isStationPlace\(p\) && \(\+w \|\| 0\) <= 5\);/);
  assert.match(js, /const inSt = c\.walkStart >= 1 && atDoor\(W\?\.rFrom, first\.from, c\.walkStart\)/);
  assert.match(js, /!atDoor\(from, out\[0\]\.from, c\.walkStart\)/);
  assert.match(js, /const isStationPlace = p => !!p && !p\.here && !p\.addr && !p\.myPlace && !p\.poi && !!\(p\.eva \|\| p\.stop\);/);
});
