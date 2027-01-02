// Klicktests: Fehler aus Kiras Morgentests, die nicht wiederkommen dürfen. Das Datum nennt den Morgentest.
import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { start, tipp, knopf, vonNach, verbindungen, fahrtAnlegen, festerWeg, wegLoeschen, wegeListe, liveTeilen } from "./hilfe.mjs";

let S; before(async () => { S = await start(); }); after(() => S?.ende());
describe("Alte Fehler", { concurrency: 3 }, () => {
const alt = (name, fn, { handy, ...opts } = {}) => test(name, { timeout: 60e3, ...opts }, async () => { const p = await S.handy(handy); await fn(p); await p.context().close(); });

alt("24.12. Startseite ruft ohne Zutun keine fremden Dienste auf (Google, Besucherzähler)", async p => {
  await p.waitForLoadState("networkidle"); assert.deepEqual(p.fremd, []);
});
alt("23.12. Neuladen verliert Start und Ziel nicht", async p => {
  await tipp(p, '[data-go="add"]'); await vonNach(p); await p.waitForTimeout(500); await p.reload();
  await p.locator(".pf", { hasText: "Berlin Hbf" }).waitFor(); await p.locator(".pf", { hasText: "Leipzig Hbf" }).waitFor();
});
alt("23.12. Mitteilungen abgelehnt: Erklärung auf Deutsch, keine rohe Browsermeldung", async p => {
  await fahrtAnlegen(p); await tipp(p, knopf(p, /einschalten/i)); await p.getByText("„Zulassen“ wählen").waitFor();
  const t = await p.locator("body").innerText(); assert.doesNotMatch(t, /permission denied|Registration failed/i);
});
alt("27.12. Leeres Ticket-Feld wird nicht abgeschickt", async p => {
  let n = 0; p.on("request", r => { if (/\/api\/import/.test(r.url())) n++; });
  await tipp(p, '[data-go="add"]'); await tipp(p, "#impOpen"); await tipp(p, "#impTextBtn"); await tipp(p, "#impGo"); await p.waitForTimeout(800);
  assert.equal(n, 0); assert.equal(await p.getByText("Passt das so?").count(), 0);
});
alt("29.12. Live-Link lässt sich auch kurz vor der Abfahrt beenden (kleine Kopfzeile)", async p => {
  await fahrtAnlegen(p, "bald"); await p.locator(".trip-head.slim").waitFor(); await liveTeilen(p);
  await tipp(p, ".trip-head.slim [data-liveoff]"); await tipp(p, ".dlg [data-yes]"); await p.locator("[data-liveoff]").first().waitFor({ state: "detached" });
});
alt("29.12. „Ich bin woanders“ ohne Standort: ehrlicher Hinweis statt Hängenbleiben", async p => {
  await fahrtAnlegen(p, "bald"); await tipp(p, knopf(p, "Ich bin woanders"));
  const d = p.locator(".dlg"); await d.waitFor();
  if (/Dein Standort für die Suche/.test(await d.innerText())) { await tipp(p, ".dlg [data-yes]"); }   // kurze Erklärung vorab
  await d.filter({ hasText: "Ohne Erlaubnis für den Standort" }).waitFor(); await tipp(p, ".dlg [data-yes]"); await d.waitFor({ state: "detached" });
  await knopf(p, "Ich bin woanders").waitFor();
});
alt("30.12. „Gelöscht“ ist gelöscht, auch wenn man sofort neu lädt", async p => {
  // Handynetz nachstellen: Was beim Neuladen noch unterwegs ist, kommt nicht mehr an
  let neu = false; await p.route("**/api/routines/*", r => (r.request().method() === "DELETE" && !neu ? null : r.continue()));
  await festerWeg(p); await wegLoeschen(p); await p.waitForTimeout(500); await p.reload(); neu = true; await p.waitForTimeout(800); await wegeListe(p);
  assert.equal(await p.locator(".rhead", { hasText: "TEST Arbeit" }).count(), 0);
});
alt("31.12. Fester Weg sagt „schon angelegt“ nur, wenn es die Fahrt wirklich gibt", async p => {
  await festerWeg(p);
  // Nächster Fahrtag liegt schon in der Anlegezeit, die Fahrt gibt es aber (noch) nicht – wie im Morgentest nach dem Ticket-Import
  await p.route("**/api/routines", async r => { if (r.request().method() !== "GET") return r.continue(); const res = await r.fetch(); const list = await res.json();
    const at = new Date(Date.now() + 20 * 60e3), date = at.toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" });
    await r.fulfill({ response: res, json: list.map(x => ({ ...x, paused: false, next: { date, at: at.toISOString() } })) }); });
  await p.route("**/api/trips", async r => { if (r.request().method() !== "GET") return r.continue(); const res = await r.fetch(); await r.fulfill({ response: res, json: (await res.json()).filter(t => !t.routine) }); });
  await wegeListe(p); await tipp(p, p.locator(".rhead", { hasText: "TEST Arbeit" }));
  const t = await p.locator(".rrow.open").innerText();
  assert.doesNotMatch(t, /schon angelegt/); assert.match(t, /lege ich in den nächsten Minuten an/);
});
alt("1.1. Start am Bahnhof: große Zeit ist die Zugabfahrt, Liste und Fahrt zeigen dasselbe", async p => {
  // Wie Frankfurt Hbf im Morgentest: die Suche meldet ein paar Minuten Weg bis zum Gleis
  await p.route("**/api/connections?*", async r => { const res = await r.fetch(); const j = await res.json();
    const add = c => ({ ...c, walkStart: 4, legs: c.legs.map((l, i) => i ? l : { ...l, from: { ...l.from, name: "TEST Europaplatz", lat: (l.from.lat || 52.525) + 0.005 } }) }); await r.fulfill({ response: res, json: Array.isArray(j) ? j.map(add) : { ...j, connections: (j.connections || []).map(add) } }); });
  await tipp(p, '[data-go="add"]'); await vonNach(p); await tipp(p, "#go"); await verbindungen(p).first().waitFor();
  const b = verbindungen(p).first(), big = (await b.locator(".t").innerText()).match(/\d\d:\d\d/)[0], row = await b.innerText();
  assert.match(row, new RegExp(`ab [^\\n]*${big}`), `große Zeit ${big} ist nicht die Zugabfahrt: ${row}`);
  assert.doesNotMatch(row, /Min\. zu Fuß/);
  await tipp(p, b); assert.doesNotMatch(await p.locator("main").innerText(), /Los um/);
});
alt("2.1. Abfahrtstafel: ein verspäteter Zug zeigt Sollzeit und heutige Abfahrt – auch nach dem Antippen", async p => {
  // Wie die S 6 in Köln: planmäßig früh, heute 30 Min. später
  await p.route("**/api/departures?*", async r => { const res = await r.fetch(); const l = await res.json();
    if (l[0]) l[0] = { ...l[0], rt: new Date(Date.parse(l[0].plan) + 30 * 60e3).toISOString() };
    await r.fulfill({ response: res, json: l }); });
  await tipp(p, '[data-go="add"]'); await tipp(p, "#byTrain");
  await p.locator("main input").first().fill("Berlin"); await tipp(p, p.locator("main button", { hasText: "Berlin Hbf" }).first());
  const erste = p.locator("[data-j]").first(); await erste.waitFor();
  const zeile = await erste.innerText(), soll = zeile.match(/\d\d:\d\d/)[0];
  assert.match(zeile, /heute \d\d:\d\d/, `Verspätung in der Tafel nicht zu sehen: ${zeile}`);
  await tipp(p, erste);
  const kopf = await p.locator(".picked-train").innerText();
  assert.match(kopf, new RegExp(`planmäßig ${soll}`)); assert.match(kopf, /heute 30 Min\. später, ab \d\d:\d\d/);
});
});
