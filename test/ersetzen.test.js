// Neue Fahrt zum selben Ziel beendet die ältere, die schon läuft (Thomas 17.12.)
import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "../src/worker.js";

const env = { MOCK: "1" };
const call = async (path, { auth, method = "GET", body } = {}) => {
  const r = await worker.fetch(new Request(`http://x${path}`, { method, headers: { ...(auth ? { Authorization: `Bearer ${auth.id}.${auth.token}` } : {}), ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined }), env, { waitUntil: p => p });
  return { status: r.status, data: await r.json().catch(() => ({})) };
};
const at = m => new Date(Math.floor(Date.now() / 60e3) * 60e3 + m * 60e3).toISOString();
const leg = (label, a, b, from, to, lat, lon) => ({ jid: "", label, mode: "SUBURBAN", from: { name: from, plan: at(a), lat: 52.47, lon: 13.45 }, to: { name: to, plan: at(b), lat, lon } });

test("neue Fahrt zum selben Ziel beendet die laufende alte – andere Ziele und spätere Fahrten bleiben", async () => {
  const A = (await call("/api/register", { method: "POST", body: {} })).data;
  const old = (await call("/api/trips", { auth: A, method: "POST", body: { legs: [leg("S 42", -10, 20, "Sonnenallee (Berlin)", "Berlin-Buch", 52.6358, 13.4917)], ticket: "dticket" } })).data;
  const other = (await call("/api/trips", { auth: A, method: "POST", body: { legs: [leg("S 41", -5, 25, "Sonnenallee (Berlin)", "Berlin Südkreuz", 52.4753, 13.3655)], ticket: "dticket" } })).data;
  const later = (await call("/api/trips", { auth: A, method: "POST", body: { legs: [leg("S 2", 300, 330, "Berlin Gesundbrunnen", "S Buch (Berlin)", 52.6359, 13.4916)], ticket: "dticket" } })).data;
  // „later“ (in 5 Std.) beendet die alte nicht
  let L = (await call("/api/trips", { auth: A })).data, act = id => !!L.find(t => t.id === id);
  assert.equal(act(old.id), true);
  const neu = (await call("/api/trips", { auth: A, method: "POST", body: { legs: [leg("S 2", 5, 22, "Berlin Gesundbrunnen", "S Buch (Berlin)", 52.6359, 13.4916)], ticket: "dticket" } })).data;
  L = (await call("/api/trips", { auth: A })).data;
  assert.equal(act(old.id), false, "alte Fahrt nach Buch beendet");
  assert.equal(act(other.id), true, "anderes Ziel bleibt");
  assert.equal(act(later.id), true, "spätere Fahrt nach Buch (noch nicht begonnen) bleibt");
  assert.equal(act(neu.id), true);
});
