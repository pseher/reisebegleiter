// Adresssuche: eingetippte Straße zuerst, Nähe vor weit weg (Hinweis einer Nutzerin, 16.12.)
import { test } from "node:test";
import assert from "node:assert/strict";
import { rankPlaces } from "../src/routing.js";

const B = { lat: 52.52, lon: 13.405 };
test("genau die eingetippte Straße mit Hausnummer zuerst, Berlin vor anderen Städten", () => {
  const list = [
    { name: "Hauptstraße 5", area: "Potsdam", lat: 52.39, lon: 13.06, addr: true },
    { name: "Hauptbahnhof", area: "Berlin", lat: 52.525, lon: 13.369, stop: true },
    { name: "Hauptstraße 5", area: "Hamburg", lat: 53.55, lon: 9.99, addr: true },
    { name: "Hauptstraße 15", area: "Berlin", lat: 52.48, lon: 13.35, addr: true },
    { name: "Hauptstraße 5", area: "Berlin", lat: 52.481, lon: 13.351, addr: true },
  ];
  const r = rankPlaces(list, "Hauptstr. 5", B);
  assert.equal(`${r[0].name}|${r[0].area}`, "Hauptstraße 5|Berlin");
  assert.equal(r[r.length - 1].area === "Hamburg" || r[r.length - 2].area === "Hamburg", true, "Hamburg weit hinten");
});
test("anderer Ort ausdrücklich genannt: dann der", () => {
  const list = [{ name: "Hauptstraße 5", area: "Berlin", lat: 52.48, lon: 13.35 }, { name: "Hauptstraße 5", area: "Hamburg", lat: 53.55, lon: 9.99 }];
  assert.equal(rankPlaces(list, "Hauptstraße 5 Hamburg", B)[0].area, "Hamburg");
});

test("Haltestellen: nur Treffer, die zur Eingabe passen", async () => {
  const { matchesName } = await import("../src/routing.js");
  for (const n of ["Meppen Schumannstraße", "D-Schönaustraße", "D-Schadowstraße U", "Schumannstraße", "Fulda Schumannstraße"]) assert.equal(matchesName(n, "Schudomastrase 49,"), false, n);
  assert.ok(matchesName("Schudomastr. (Berlin)", "Schudomastrase 49"));
  assert.ok(matchesName("S+U Alexanderplatz Bhf (Berlin)", "Alexanderplaz"), "Tippfehler hinten");
  assert.ok(matchesName("S+U Zoologischer Garten Bhf (Berlin)", "Bhf Zoo"));
  assert.ok(matchesName("Leipzig Hbf", "Hbf Leipzig"));
  assert.ok(matchesName("Berlin Hbf", "Hbf"));
});
