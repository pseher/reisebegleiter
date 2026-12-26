// Morgentest: erlaubter Testzugang mit Schlüssel – ohne Schlüssel bleibt die Sperre für automatische Browser
import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "../src/worker.js";

const KEY = "nur-fuer-diesen-test-1234", BOT = "Mozilla/5.0 HeadlessChrome/140.0.0.0";
const reg = (env, headers) => worker.fetch(new Request("http://x/api/register", { method: "POST", headers: { "Content-Type": "application/json", "User-Agent": BOT, ...headers }, body: JSON.stringify({ label: "Computer" }) }), { MOCK: "1", ...env }, { waitUntil: p => p });

test("Automatischer Browser: ohne oder mit falschem Schlüssel gesperrt", async () => {
  assert.equal((await reg({ TEST_KEY: KEY }, {})).status, 403);
  assert.equal((await reg({ TEST_KEY: KEY }, { "X-Test-Key": "falsch-falsch-falsch-1234" })).status, 403);
});
test("Kein oder zu kurzes Geheimnis hinterlegt: keine Ausnahme", async () => {
  assert.equal((await reg({}, { "X-Test-Key": "" })).status, 403);
  assert.equal((await reg({}, { "X-Test-Key": "undefined" })).status, 403);
  assert.equal((await reg({ TEST_KEY: "kurz" }, { "X-Test-Key": "kurz" })).status, 403);
});
test("Richtiger Schlüssel: Testgerät wird angelegt und ist erkennbar", async () => {
  const r = await reg({ TEST_KEY: KEY }, { "X-Test-Key": KEY }); assert.equal(r.status, 200);
  const a = await r.json(), d = await worker.fetch(new Request("http://x/api/devices", { headers: { Authorization: `Bearer ${a.id}.${a.token}` } }), { MOCK: "1" }, { waitUntil: p => p });
  assert.match(JSON.stringify(await d.json()), /TEST Morgentest/);
});

test("Testzugang: Schlüssel auch mit „Bearer “ davor (Claude-Netzwerk-Geheimnis)", async () => {
  assert.equal((await reg({ TEST_KEY: KEY }, { "X-Test-Key": `Bearer ${KEY}` })).status, 200);
  assert.equal((await reg({ TEST_KEY: KEY }, { "X-Test-Key": "Bearer falsch-falsch-falsch-1234" })).status, 403);
  assert.equal((await reg({ TEST_KEY: KEY }, { "X-Test-Key": "Bearer " })).status, 403);
});
