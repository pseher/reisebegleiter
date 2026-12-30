// Klicktests: die wichtigsten Wege, so wie ein Mensch sie am Handy tippt. Aufruf: npm run klicktest
import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { start, tipp, knopf, ort, vonNach, verbindungen, fahrtAnlegen, festerWeg, wegLoeschen, wegeListe, liveTeilen } from "./hilfe.mjs";

let S; before(async () => { S = await start(); }); after(() => S?.ende());
describe("Wichtige Wege", { concurrency: 3 }, () => {
const weg = (name, fn, opts = {}) => test(name, { timeout: 60e3, ...opts }, async () => { const p = await S.handy(); await fn(p); assert.deepEqual(p.fehler, [], "Programmfehler auf der Seite"); await p.context().close(); });

weg("Haltestelle suchen: Vorschlag antippen füllt das Feld", async p => {
  await tipp(p, '[data-go="add"]'); await ort(p, "Von", "Berlin", "Berlin Hbf");
  await p.locator(".pf", { hasText: "Berlin Hbf" }).waitFor();
});
weg("Fahrt suchen und anlegen: steht danach auf der Startseite, auch nach dem Neuladen", async p => {
  await fahrtAnlegen(p); await p.goto(S.url); await p.getByText("Leipzig Hbf").first().waitFor();
  await p.reload(); await p.getByText("Leipzig Hbf").first().waitFor();
});
weg("Favorit merken: Stern bleibt an und steht unter „Fahrt planen“", async p => {
  await fahrtAnlegen(p); await tipp(p, "[data-favt]"); await p.locator('[data-favt][aria-pressed="true"]').first().waitFor(); await p.waitForTimeout(600);
  await p.goto(S.url); await tipp(p, '[data-go="add"]'); await p.locator(".favs").waitFor();
  assert.match(await p.locator(".favs").innerText(), /Favoriten\s*·\s*1/i);
});
weg("Festen Weg speichern und löschen", async p => {
  const w = p.locator(".rhead", { hasText: "TEST Arbeit" });
  await festerWeg(p); await wegeListe(p); await w.waitFor(); await wegLoeschen(p); await w.waitFor({ state: "detached" });
  await p.waitForTimeout(9000);   // „Rückgängig“ gibt es 7 Sekunden
  await wegeListe(p); assert.equal(await w.count(), 0);
});
weg("Live-Link teilen und beenden: danach sieht der andere nichts mehr", async p => {
  await fahrtAnlegen(p); const link = await liveTeilen(p), url = link.replace("/live?", "/live.html?"), q = await S.handy();
  await q.goto(url); await q.getByText("Leipzig").first().waitFor();
  await tipp(p, "[data-liveoff]"); await tipp(p, ".dlg [data-yes]"); await p.locator("[data-liveoff]").first().waitFor({ state: "detached" });
  await q.goto(url); await q.waitForTimeout(1500);   // der Testserver kennt die Kurzadresse /live nicht, daher .html
  assert.doesNotMatch(await q.locator("body").innerText(), /ICE \d+/); await q.context().close();
});
weg("Ticket einlesen: aus Text wird eine überwachte Fahrt", async p => {
  await tipp(p, '[data-go="add"]'); await tipp(p, "#impOpen"); await tipp(p, "#impTextBtn");
  await p.fill("#impText", "TEST Buchung ICE Berlin Hbf – Leipzig Hbf"); await tipp(p, "#impGo");
  await p.getByText("Passt das so?").first().waitFor(); await tipp(p, "#done"); await tipp(p, knopf(p, /Sparpreis/)); await p.getByText("Fahrt angelegt").first().waitFor();
  await p.reload(); await p.getByText(/München/).first().waitFor();
});
});
