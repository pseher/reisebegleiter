// Design-Testrunde 27.12. (6 Testpersonen): Kopfleiste, Texte der Startseite, Computer-Ansicht
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
const read = p => readFileSync(new URL("../public/" + p, import.meta.url), "utf8");
const css = read("style.css"), js = read("app.js"), idx = read("index.html");

test("Keine ungültige font-Kurzform mit „inherit“ (Name und Zurück waren deshalb dünn)", () => {
  assert.doesNotMatch(css, /font:\s*\d{3}[^;]*\binherit;/);
  assert.match(css, /^\.brand \{[^}]*font-weight: 700/m);
});
test("Kopfleiste: Logo ohne dunkle Kachel, Zahnrad mittig", () => {
  assert.ok(existsSync(new URL("../public/logo-mark.svg", import.meta.url)));
  assert.match(idx, /class="brand"[\s\S]*?src="\/logo-mark\.svg"/);
  assert.match(css, /\.gear \{ display: grid; place-items: center;/);
  assert.match(read("sw.js"), /"\/logo-mark\.svg"/);
});
test("Startseite: worum es geht, Kostenlos oben, Plan B erklärt, Beispiel ohne Video-Versprechen", () => {
  assert.match(js, /Anschluss-Wächter für Bus und Bahn/);
  assert.match(js, /class="trust-row"/);
  assert.match(js, /Plan B: der besten anderen Verbindung/);
  assert.match(js, /Beispiel in 4 Bildern/);
  assert.doesNotMatch(js, /Ausprobieren \(30 Sek\.\)|· 30 Sek\./);
  assert.doesNotMatch(js, /dm-play" aria-hidden="true">▶/);
});
test("Unverständliche Sätze ersetzt", () => {
  assert.doesNotMatch(js, /oder Code gesichert\? Hier eingeben/);
  assert.match(js, /Code von einem anderen Gerät eingeben/);
  assert.doesNotMatch(js, /Was bedeutet die grüne Kachel\?/);
  assert.match(js, /Wer steckt dahinter\?/);
  assert.match(idx, /<a href="\/ueber">Über uns<\/a>/);
  assert.doesNotMatch(idx, /Unabhängiges Projekt, kein Angebot/);
});
test("Computer: Startseite zweispaltig, Kopfleiste auf Inhaltsbreite", () => {
  assert.match(js, /\$app\.classList\.toggle\("home-wide", hero\)/);
  assert.match(js, /\$app\.classList\.remove\("home-wide"\)/);
  assert.match(css, /main\.home-wide \{ max-width: 1040px; \}/);
  assert.match(css, /\.fh \{ display: grid; grid-template-columns:/);
});
test("Einheitliche Rundungen: keine 10/14/18 px mehr", () => {
  assert.doesNotMatch(css, /border-radius: (10|14|18)px/);
});
