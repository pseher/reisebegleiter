// Limits für Fahrplan-Abfragen und Geräte-Anmeldung (Tiefencheck KW 52)
import { test } from "node:test";
import assert from "node:assert/strict";
import worker, { LIMITS, limitKey } from "../src/worker.js";
import { guard } from "../src/db.js";

const env = { MOCK: "1" };
const call = async (path, { auth, method = "GET", body, ip = "10.1.0.1", headers = {} } = {}) => {
  const r = await worker.fetch(new Request(`http://x${path}`, { method, headers: { "CF-Connecting-IP": ip, ...headers, ...(auth ? { Authorization: `Bearer ${auth.id}.${auth.token}` } : {}), ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined }), { ...env, TEST_KEY: "nur-fuer-diesen-test-1234" }, { waitUntil: p => p });
  return { status: r.status, data: await r.json().catch(() => ({})) };
};
const reg = async ip => (await call("/api/register", { method: "POST", body: {}, ip })).data;
const accOf = async (auth, ip) => { const d = await import("../src/db.js"); return (await d.get(env, "rb_devices", auth.id)).account_id; };
const fill = async (key, n) => { for (let i = 0; i < n; i++) await guard(env, key, 3600, n); };
const leg = (h, label) => { const d = new Date(Date.now() + h * 3600e3), a = new Date(d.getTime() + 1800e3);
  return { jid: "", label, mode: "REGIONAL_RAIL", from: { name: "Berlin Hbf", eva: "8011160", plan: d.toISOString() }, to: { name: "Potsdam Hbf", eva: "8012666", plan: a.toISOString() } }; };

test("Zuordnung: was abfragt, wird gezählt – Lesen, Löschen und Teilen nicht", () => {
  const id = "11111111-1111-1111-1111-111111111111";
  assert.equal(limitKey("/api/stations", "GET"), "tippen");
  assert.equal(limitKey("/api/connections", "GET"), "suche");
  assert.equal(limitKey(`/api/trips/${id}/sos`, "POST"), "fahrt");
  assert.equal(limitKey(`/api/trips/${id}/coming`, "GET"), "fahrt");
  for (const [p, m] of [["/api/trips", "GET"], [`/api/trips/${id}`, "DELETE"], [`/api/trips/${id}/share`, "POST"], ["/api/help/ask", "POST"], ["/api/prefs", "PUT"]]) assert.equal(limitKey(p, m), "", p);
});
test("Suche: ab der Grenze je Konto 429 mit freundlicher Meldung, andere Konten und die eigene Fahrt gehen weiter", async () => {
  const A = await reg("10.1.0.2"), B = await reg("10.1.0.3");
  await fill(`q-suche:${await accOf(A)}`, LIMITS.suche[0] - 1);
  assert.equal((await call("/api/departures?eva=8011160", { auth: A, ip: "10.1.0.2" })).status, 200);
  const r = await call("/api/departures?eva=8011160", { auth: A, ip: "10.1.0.2" });
  assert.equal(r.status, 429); assert.match(r.data.error, /weiter überwacht/);
  assert.equal((await call("/api/departures?eva=8011160", { auth: B, ip: "10.1.0.3" })).status, 200);
  assert.equal((await call("/api/trips", { auth: A, ip: "10.1.0.2", method: "POST", body: { legs: [leg(3, "RE 1")] } })).status, 201);
});
test("Suche: immer neue Konten vom selben Anschluss werden ebenfalls gebremst", async () => {
  const { createHash } = await import("node:crypto"), ip = "10.1.0.4", A = await reg(ip);
  await fill(`q-suche-ip:${createHash("sha256").update(`rb-ip|${ip}`).digest("base64url").slice(0, 12)}`, LIMITS.suche[1]);
  assert.equal((await call("/api/departures?eva=8011160", { auth: A, ip })).status, 429);
});
test("Verbindung mit mehr als 8 Teilstrecken wird abgelehnt", async () => {
  const A = await reg("10.1.0.7");
  assert.equal((await call("/api/resolve", { auth: A, ip: "10.1.0.7", method: "POST", body: { legs: Array(9).fill(leg(2, "RE 1")) } })).status, 400);
});
test("Suche: Gesamtgrenze bremst alle, die Überwachung läuft weiter", async () => {
  const A = await reg("10.1.0.5");
  await fill("q-suche-all", LIMITS.suche[2]);
  const r = await call("/api/departures?eva=8011160", { auth: A, ip: "10.1.0.5" });
  assert.equal(r.status, 429); assert.match(r.data.error, /sehr viel los/);
  assert.equal((await call("/api/mock/tick")).status, 200);
});
test("Höchstens 20 laufende Fahrten je Konto; doppelte Fahrt bleibt möglich", async () => {
  const A = await reg("10.1.0.6"), add = i => call("/api/trips", { auth: A, ip: "10.1.0.6", method: "POST", body: { legs: [leg(2 + i, `RE ${i + 1}`)] } });
  for (let i = 0; i < 20; i++) assert.equal((await add(i)).status, 201, `Fahrt ${i + 1}`);
  const r = await add(20); assert.equal(r.status, 429); assert.match(r.data.error, /20 laufende Fahrten/);
});
test("Anmeldung: Gesamtgrenze 500 je Stunde, Morgentest mit Schlüssel darf weiter", async () => {
  await fill("reg-all", 500);
  const r = await call("/api/register", { method: "POST", body: {}, ip: "10.1.0.8" });
  assert.equal(r.status, 429); assert.match(r.data.error, /später noch einmal/);
  assert.equal((await call("/api/register", { method: "POST", body: {}, ip: "10.1.0.8", headers: { "X-Test-Key": "nur-fuer-diesen-test-1234" } })).status, 200);
});
