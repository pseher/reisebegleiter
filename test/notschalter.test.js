// Notschalter: Funktionen per Variable NOTSCHALTER abschalten, ohne Code zu ändern
import { test } from "node:test";
import assert from "node:assert/strict";
import worker, { notAus, notKey } from "../src/worker.js";

const call = (path, env, method = "GET", body) => worker.fetch(new Request(`http://x${path}`, { method, headers: body ? { "Content-Type": "application/json" } : {}, body: body ? JSON.stringify(body) : undefined }), env, { waitUntil: p => p });

test("Notschalter: Bereiche werden richtig zugeordnet", () => {
  assert.equal(notKey("/api/register", "POST"), "registrierung");
  assert.equal(notKey("/api/help/ask", "POST"), "hilfe");
  assert.equal(notKey("/api/trips/00000000-0000-0000-0000-000000000000/share", "POST"), "teilen");
  assert.equal(notKey("/api/packages/00000000-0000-0000-0000-000000000000/share", "POST"), "teilen");
  assert.equal(notKey("/api/shared/abcdefgh", "GET"), "teilen");
  assert.equal(notKey("/api/link/join", "POST"), "koppeln");
  assert.equal(notKey("/api/recovery/restore", "POST"), "koppeln");
  assert.equal(notKey("/api/recovery", "GET"), "");
  assert.equal(notKey("/api/import", "POST"), "import");
  assert.equal(notKey("/api/connections", "GET"), "suche");
  assert.equal(notKey("/api/stations/near", "GET"), "suche");
  assert.equal(notKey("/api/trips", "GET"), "");
  assert.equal(notKey("/api/config", "GET"), null);
});

test("Notschalter: unbekannte Wörter und Leerzeichen", () => {
  assert.deepEqual([...notAus({ NOTSCHALTER: " Registrierung, hilfe ;quatsch" })], ["registrierung", "hilfe"]);
  assert.equal(notAus({}).size, 0);
});

test("Notschalter aus: Registrierung geht", async () => {
  assert.equal((await call("/api/register", { MOCK: "1" }, "POST", {})).status, 200);
});

test("Notschalter registrierung: 503 mit verständlichem Text, Rest läuft", async () => {
  const env = { MOCK: "1", NOTSCHALTER: "registrierung" };
  const r = await call("/api/register", env, "POST", {});
  assert.equal(r.status, 503);
  assert.match((await r.json()).error, /später/);
  assert.equal((await call("/api/config", env)).status, 200);
  assert.equal((await call("/api/connections?from=1&to=2", env)).status, 401);   // nicht gesperrt, nur ohne Gerät
});

test("Notschalter alles: alles außer config/health gesperrt", async () => {
  const env = { MOCK: "1", NOTSCHALTER: "alles" };
  assert.equal((await call("/api/register", env, "POST", {})).status, 503);
  assert.equal((await call("/api/trips", env)).status, 503);
  assert.equal((await call("/api/config", env)).status, 200);
  assert.equal((await call("/api/health", env)).status, 200);
});

test("Notschalter ueberwachung: Cron-Lauf fällt aus", async () => {
  const seen = [];
  await worker.scheduled({}, { MOCK: "1", NOTSCHALTER: "ueberwachung" }, { waitUntil: p => seen.push(p) });
  assert.equal(seen.length, 0);
});
