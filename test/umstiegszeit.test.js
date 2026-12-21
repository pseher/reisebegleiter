import { test } from "node:test";
import assert from "node:assert/strict";
import { transferMinutes, trackNo, hubName } from "../src/engine.js";

test("Gleisangaben mit Abschnitt werden erkannt", () => {
  assert.equal(trackNo("5"), 5); assert.equal(trackNo("5a"), 5); assert.equal(trackNo("13 D-G"), 13);
  assert.equal(trackNo("13D-G"), 13); assert.equal(trackNo("Gl. 7"), 7); assert.equal(trackNo("Gleis 12"), 12);
  assert.equal(trackNo(""), null); assert.equal(trackNo("A"), null); assert.equal(trackNo("Bstg 3/4"), null);
  // U-Bahn-Steige mit Linie (rb_xfer: „2 (U3)>2 (U7)“ in Fehrbelliner Platz) und Bus-Positionen bleiben unbekannt – kein falsches „gleiches Gleis“
  assert.equal(trackNo("2 (U3)"), null); assert.equal(trackNo("Pos. 10"), null);
});

test("Umstiegszeit: Abschnitte am selben Gleis/Bahnsteig", () => {
  assert.equal(transferMinutes("8000001", "5a", "8000001", "5"), 3, "gleiches Gleis, anderer Abschnitt");
  assert.equal(transferMinutes("8000001", "5a", "8000001", "6"), 3, "Gleis 5/6 gleicher Bahnsteig – früher pauschal 5");
  assert.equal(transferMinutes("8000001", "13 D-G", "8000001", "14"), 3, "früher pauschal 5");
  assert.equal(transferMinutes("8000001", "13 D-G", "8000001", "2"), 5);
});

test("Umstiegszeit: Hbf außerhalb der festen Liste gilt als großer Knoten", () => {
  assert.ok(hubName("Erfurt Hbf")); assert.ok(hubName("Hamburg Hauptbahnhof")); assert.ok(!hubName("Hbfstraße")); assert.ok(!hubName("Bornholmer Str."));
  assert.equal(transferMinutes("8099998", "1", "8099998", "9", false, true), 6, "Hbf ohne feste Liste: Mittelwert");
  assert.equal(transferMinutes("8011160", "1", "8011160", "9"), 8, "große Knoten wie bisher");
  assert.equal(transferMinutes("8099999", "1", "8099999", "9"), 5, "ohne Hinweis wie bisher");
  assert.equal(transferMinutes("8099999", "3", "8099999", "4", false, true), 3, "gleicher Bahnsteig bleibt 3");
});
