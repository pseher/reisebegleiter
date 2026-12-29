// Morgentest 29.12.: Live-Link auch kurz vor der Abfahrt beendbar, kein Besucherzähler, „Ich bin woanders“ ohne Standort ehrlich, eigene Ortsnamen, Sparpreis nur bei Fernzügen
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const js = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
const hdr = readFileSync(new URL("../public/_headers", import.meta.url), "utf8");

test("kleine Kopfzeile hat einen Knopf „Live beenden“", () => {
  const m = js.match(/function slimHead\(t\) \{[\s\S]*?\n\}/);
  assert.ok(m);
  assert.match(m[0], /t\.liveOn && t\.phase !== "done" && t\.follow !== true \? `<button class="chip live-off" data-liveoff="\$\{t\.id\}"/);
});

test("Seiten verbieten Cloudflare das Einbauen (kein Web-Analytics-Zähler)", () => {
  const block = hdr.slice(hdr.indexOf("\n/*\n") + 1).split("\n\n")[0];
  assert.match(block, /^\s+Cache-Control: [^\n]*no-transform/m);
  assert.doesNotMatch(block, /^\s+#/m, "keine eingerückten Kommentare im Regelblock");
});

test("„Ich bin woanders“: Fehler beim Standort schließt den Vorschlag, vorher kurze Erklärung", () => {
  assert.match(js, /err => \{ hereBusy = null; if \(b\.dataset\.woanders\) OPT_OPEN = null; render\(\);/);
  assert.match(js, /navigator\.permissions\?\.query\(\{ name: "geolocation" \}\)/);
  assert.match(js, /Ich nutze ihn nur für diese Suche/);
});

test("eigene Ortsnamen bleiben an der Fahrt", () => {
  const m = js.match(/function withOwnNames\(legs\) \{[\s\S]*?\n\}/);
  assert.ok(m);
  const f = new Function("W", `${m[0]}; return withOwnNames;`);
  const legs = [{ from: { name: "Zoo" }, to: { name: "A" } }, { from: { name: "A" }, to: { name: "Westend" } }];
  const out = f({ rFrom: { myPlace: true, name: "👵 TEST Oma", lat: 52.5, lon: 13.3 }, rTo: { myPlace: true, name: "🏸 TEST Sport", lat: 52.51, lon: 13.28 } })(legs);
  assert.equal(out[0].walkFrom.name, "👵 TEST Oma");
  assert.equal(out[1].walkTo.name, "🏸 TEST Sport");
  assert.equal(legs[0].walkFrom, undefined, "Eingabe bleibt unverändert");
  const keep = f({ rFrom: { myPlace: true, name: "X" } })([{ walkFrom: { name: "Musterstr. 1", min: 4 }, from: {}, to: {} }]);
  assert.equal(keep[0].walkFrom.name, "Musterstr. 1");
  assert.deepEqual(f({ mode: "import", rFrom: { myPlace: true, name: "X" } })(legs), legs);
  assert.match(js, /const legs = withOwnNames\(legs0\);/);
});

test("Sparpreis wird nur angeboten, wenn ein Fernzug der Bahn dabei ist", () => {
  assert.match(js, /\.filter\(\(\[k\]\) => k !== "spar" \|\| t\.ticket === "spar" \|\| t\.legs\.some\(isDBFV\)\)/);
});
