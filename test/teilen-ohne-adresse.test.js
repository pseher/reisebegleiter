// Datenschutz (23.12.): Der Teilen-Link enthält weder den eigenen Standort noch die Zieladresse – so steht es in der Datenschutzerklärung
import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "../src/worker.js";

const env = { MOCK: "1" };
const call = async (path, { auth, method = "GET", body } = {}) => {
  const r = await worker.fetch(new Request(`http://x${path}`, { method, headers: { ...(auth ? { Authorization: `Bearer ${auth.id}.${auth.token}` } : {}), ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined }), env, { waitUntil: p => p });
  return { status: r.status, data: await r.json().catch(() => ({})) };
};

test("Fahrt und regelmäßige Fahrt teilen: keine Fußweg-Enden im öffentlichen Link", async () => {
  const A = (await call("/api/register", { method: "POST", body: {} })).data, t = m => new Date(Date.now() + m * 60e3).toISOString();
  const leg = { jid: "", label: "Bus 115", mode: "BUS", from: { eva: "", name: "Start", plan: t(90), lat: 52.479, lon: 13.293 }, to: { eva: "", name: "Ziel", plan: t(110), lat: 52.4943, lon: 13.3248 },
    walkFrom: { name: "Mein Standort", lat: 52.47682, lon: 13.29531, min: 5 }, walkTo: { name: "Musterweg 7", lat: 52.49501, lon: 13.32601, min: 3 } };
  const trip = await call("/api/trips", { auth: A, method: "POST", body: { legs: [leg], ticket: "flex" } });
  assert.ok(trip.status < 300, JSON.stringify(trip.data));
  const own = JSON.stringify((await call("/api/trips", { auth: A })).data);
  assert.match(own, /52\.47682/, "in der eigenen Fahrt bleibt der Fußweg erhalten");
  const reg = await call("/api/routines", { auth: A, method: "POST", body: { tripId: trip.data.id, name: "", days: [1, 2, 3, 4, 5], holidays: true } });
  assert.ok(reg.status < 300, JSON.stringify(reg.data));
  for (const path of [`/api/trips/${trip.data.id}/share`, `/api/routines/${reg.data.id}/share`]) {
    const s = await call(path, { auth: A, method: "POST" });
    const pub = await call(`/api/shared/${new URL(s.data.url).searchParams.get("v")}`), txt = JSON.stringify(pub.data);
    assert.equal(pub.status, 200, path); assert.match(txt, /Bus 115/);
    for (const x of [/walkFrom/, /walkTo/, /Mein Standort/, /Musterweg/, /52\.47682/, /52\.49501/]) assert.doesNotMatch(txt, x, path);
  }
});
