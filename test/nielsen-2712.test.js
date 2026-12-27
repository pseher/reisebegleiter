// Prüfung nach Nielsens 10 Regeln (27.12.): Live-Link folgt der neuen Fahrt, lässt sich zurückziehen; klare Texte; Rückgängig
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import worker from "../src/worker.js";

const env = { MOCK: "1" };
const call = async (path, { auth, method = "GET", body } = {}) => {
  const r = await worker.fetch(new Request(`http://x${path}`, { method, headers: { ...(auth ? { Authorization: `Bearer ${auth.id}.${auth.token}` } : {}), ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined }), env, { waitUntil: p => p });
  return { status: r.status, data: await r.json().catch(() => ({})) };
};
const at = m => new Date(Math.floor(Date.now() / 60e3) * 60e3 + m * 60e3).toISOString();
const leg = (label, a, b, from, to, lat, lon) => ({ jid: "", label, mode: "SUBURBAN", from: { name: from, plan: at(a), lat: 52.47, lon: 13.45 }, to: { name: to, plan: at(b), lat, lon } });
const js = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");

test("Zweite Fahrt zum selben Ziel: Live-Link zeigt die neue, App erfährt es", async () => {
  const A = (await call("/api/register", { method: "POST", body: {} })).data;
  const old = (await call("/api/trips", { auth: A, method: "POST", body: { legs: [leg("S 42", -10, 20, "Sonnenallee (Berlin)", "Berlin-Buch", 52.6358, 13.4917)], ticket: "dticket" } })).data;
  const { id } = (await call(`/api/trips/${old.id}/live`, { auth: A, method: "POST" })).data;
  const neu = await call("/api/trips", { auth: A, method: "POST", body: { legs: [leg("S 2", 5, 22, "Berlin Gesundbrunnen", "S Buch (Berlin)", 52.6359, 13.4916)], ticket: "dticket" } });
  assert.equal(neu.status, 201); assert.equal(neu.data.replaced, 1);
  const g = await call(`/api/live/${id}`);
  assert.equal(g.status, 200); assert.equal(g.data.ended, false, "Link folgt der neuen, aktiven Fahrt");
  assert.equal(g.data.legs[0].label, "S 2");
  const L = (await call("/api/trips", { auth: A })).data;
  assert.equal(L.find(t => t.id === neu.data.id).liveOn, true);
});

test("Live-Link zurückziehen: danach nicht mehr zu sehen, fremde Fahrt nicht", async () => {
  const A = (await call("/api/register", { method: "POST", body: {} })).data, B = (await call("/api/register", { method: "POST", body: {} })).data;
  const t = (await call("/api/trips", { auth: A, method: "POST", body: { legs: [leg("S 41", 5, 25, "Sonnenallee (Berlin)", "Berlin Südkreuz", 52.4753, 13.3655)], ticket: "dticket" } })).data;
  const { id } = (await call(`/api/trips/${t.id}/live`, { auth: A, method: "POST" })).data;
  assert.equal((await call(`/api/trips/${t.id}/live`, { auth: B, method: "DELETE" })).status, 404);
  assert.equal((await call(`/api/live/${id}`)).status, 200);
  assert.equal((await call(`/api/trips/${t.id}/live`, { auth: A, method: "DELETE" })).status, 200);
  assert.equal((await call(`/api/live/${id}`)).status, 404);
  assert.equal((await call("/api/trips", { auth: A })).data.find(x => x.id === t.id).liveOn, false);
});

test("Oberfläche: Meldungen sichtbar, Zurück verliert nichts, ehrliche Texte", () => {
  const css = readFileSync(new URL("../public/style.css", import.meta.url), "utf8");
  const z = re => +(css.match(re) || [])[1];
  assert.ok(z(/\.dlg-wrap \{[^}]*z-index: (\d+)/) > z(/\.picker \{[^}]*z-index: (\d+)/), "Rückfragen liegen über dem Suchfenster");
  assert.match(js, /if \(document\.querySelector\("\.picker"\)\)/);
  assert.match(js, /W\.geoNote = err\?\.code === 1/);
  assert.match(js, /t\._sw\.lost \? "Neuer Weg" : "Knapp"/);
  assert.match(js, /\(W\.pushAsk && !denied\)/);
  assert.match(js, /\["rsAt", "rsFrom", "rsTo", "rsHol"\]\.forEach/);
  assert.match(js, /function undoable\(/); assert.match(js, /data-undo/);
  assert.match(js, /data-regoff/); assert.match(js, /data-liveoff/);
  assert.doesNotMatch(js, /`Fehler \$\{r\.status\}`/);
  assert.doesNotMatch(js, /nicht fahren\?\\n/);
  const w = readFileSync(new URL("../src/worker.js", import.meta.url), "utf8");
  assert.doesNotMatch(w, /von diesem Anschluss/); assert.doesNotMatch(w, /Schau unten in die Themen/); assert.doesNotMatch(w, /als automatischer Zugriff erkannt/);
  const live = readFileSync(new URL("../public/live.html", import.meta.url), "utf8");
  assert.match(live, /Diese Fahrt wird nicht mehr verfolgt/); assert.match(live, /Gerade keine Internetverbindung/);
  const h = readFileSync(new URL("../public/hilfe.html", import.meta.url), "utf8");
  assert.match(h, /id="noHit"/);
});
