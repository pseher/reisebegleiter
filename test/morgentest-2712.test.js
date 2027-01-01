// Morgentest 27.12. (erster Lauf mit Testzugang): anderer Zug beim Einlesen, Suche hakt, Neuladen, Live-Link-Zeile, Mitternacht, leeres Feld, Fußweg zum Zielbahnhof
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolveExtracted, otherTrain } from "../src/importer.js";
import { withDoors, atStop } from "../src/routing.js";

const js = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
const css = readFileSync(new URL("../public/style.css", import.meta.url), "utf8");

test("Einlesen: anderer Zug als auf dem Ticket wird markiert, gleicher nicht", async () => {
  assert.equal(otherTrain("ICE 618", "123"), true);
  assert.equal(otherTrain("ICE 123", "123"), false);
  assert.equal(otherTrain("RE 10 (4011)", "4011"), false);
  assert.equal(otherTrain("RE 10 (4011)", "10"), false);
  const d = new Date(Date.now() + 3600e3), day = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" }).format(d),
    hh = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Berlin", hour: "2-digit", hourCycle: "h23" }).format(d);
  const leg = train => ({ train, from: "Berlin Hbf", dep_date: day, dep_time: `${hh}:05`, to: "Leipzig Hbf" });
  const ok = await resolveExtracted({ MOCK: "1" }, leg(`ICE ${500 + d.getUTCHours()}`), new Map());
  assert.equal(ok.asked, undefined);
  const wrong = await resolveExtracted({ MOCK: "1" }, leg("ICE 9999"), new Map());
  assert.equal(wrong.asked, "ICE 9999");
  assert.notEqual(wrong.label, "ICE 9999");
  assert.match(js, /habe ich nicht gefunden – meintest du/);
  assert.match(js, /askedNote\(W\.legs\)/);
});

test("Fußweg: Ziel ist der Ankunftsbahnhof selbst → kein „2 Min. zu Fuß zu Düsseldorf Hbf“", () => {
  const st = { name: "Düsseldorf Hbf", lat: 51.2199, lon: 6.7944 };
  assert.equal(atStop({ name: "Düsseldorf Hauptbahnhof", lat: 51.25, lon: 6.8 }, st), true);
  assert.equal(atStop({ name: "Ziel", lat: 51.2205, lon: 6.7950 }, st), true);
  assert.equal(atStop({ name: "Königsallee 1", lat: 51.2260, lon: 6.7790 }, st), false);
  const legs = [{ label: "ICE 1", from: { name: "Köln Hbf", plan: "x" }, to: st }];
  assert.equal(withDoors(legs, { walkEnd: 2 }, null, { name: "Düsseldorf Hbf", lat: 51.2199, lon: 6.7944 })[0].walkTo, undefined);
  assert.ok(withDoors(legs, { walkEnd: 9 }, null, { name: "Königsallee 1", lat: 51.2260, lon: 6.7790 })[0].walkTo);
  assert.match(js, /!atDoor\(to, out\[z\]\.to, c\.walkEnd\)/);   // seit 1.1.: isDoorStop in atDoor
  assert.match(js, /z\.walkTo && !sameStation\(z\.walkTo\.name, z\.arr\.name\)/);
});

test("Suche hakt kurz: einmal selbst nachfassen, mit Hinweis", () => {
  assert.match(js, /function retryOnce\(/);
  assert.match(js, /retryOnce\(ph === "pre"/);
  assert.match(js, /\{ status: r\.status \}/);
  assert.match(js, /Ich versuche es in/);
});

test("Neuladen: Stand bleibt auch während „wird vorbereitet“, alte Entwürfe nach 1 Std. verworfen", () => {
  assert.match(js, /if \(!W\.busy\) \{ sessionStorage\.setItem\("rb_w"/);
  assert.match(js, /Date\.now\(\) - at < 3600e3/);
});

test("Live-Link-Knopf bricht um, Dialog bleibt im Bild", () => {
  assert.match(css, /\.th-act2 \{ display: flex; flex-wrap: wrap;/);
  assert.match(css, /\[data-liveoff\] \{ order: 10; \}/);
  assert.match(css, /\.dlg \{[^}]*overflow-wrap: anywhere/);
});

test("Mitternacht: stehengebliebene Zeit wird wieder „jetzt“", () => {
  assert.match(js, /W\.when < Date\.now\(\) - 2 \* MIN\) \{ W\.when = Date\.now\(\)/);
  assert.match(js, /else if \(!W\.byArr && !W\.regIntent && W\.when && W\.when < Date\.now\(\)\) W\.when = Date\.now\(\)/);
});

test("Leeres Ticket-Feld wird nicht abgeschickt", () => {
  assert.match(js, /\(W\.impText \|\| ""\)\.trim\(\)\.length < 10\) \{ W\.impErr =/);
  assert.match(js, /id="impErr"/);
});
