// Verspätung, die die Suche schon kannte, gilt ab dem Anlegen (kein falsches „knapp“ / „erwischt?“ später)
import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "../src/worker.js";

const env = { MOCK: "1" };
const call = async (path, { auth, method = "GET", body } = {}) => {
  const r = await worker.fetch(new Request(`http://x${path}`, { method, headers: { ...(auth ? { Authorization: `Bearer ${auth.id}.${auth.token}` } : {}), ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined }), env, { waitUntil: p => p });
  return { status: r.status, data: await r.json().catch(() => ({})) };
};
const at = m => new Date(Math.ceil(Date.now() / 60e3) * 60e3 + m * 60e3).toISOString();

test("Startverspätung aus der Suche wird übernommen", async () => {
  const A = (await call("/api/register", { method: "POST", body: {} })).data;
  const legs = [
    { jid: "", label: "U 7", mode: "SUBWAY", from: { name: "U Blissestr. (Berlin)", plan: at(90), rt: at(96), lat: 52.4864, lon: 13.3207 }, to: { name: "U Mehringdamm (Berlin)", plan: at(104), rt: at(110), lat: 52.4936, lon: 13.388 } },
    { jid: "", label: "Bus 248", mode: "BUS", from: { name: "U Mehringdamm (Berlin)", plan: at(113), lat: 52.4936, lon: 13.388 }, to: { name: "Marheinekeplatz (Berlin)", plan: at(118), lat: 52.4889, lon: 13.3954 } }];
  const t = (await call("/api/trips", { auth: A, method: "POST", body: { legs, ticket: "dticket", src: "search" } })).data;
  assert.equal(t.legs[0].arr.delay, 6, JSON.stringify(t.legs[0].arr));
  assert.equal(t.transfers[0].gap, 3);
  // Unsinnige Werte (zu früh, viel zu spät) werden nicht übernommen
  const t2 = (await call("/api/trips", { auth: A, method: "POST", body: { legs: [{ ...legs[0], from: { ...legs[0].from, plan: at(200), rt: at(150) }, to: { ...legs[0].to, plan: at(214), rt: at(600) } }], ticket: "dticket", src: "search" } })).data;
  assert.equal(t2.legs[0].arr.delay, 0); assert.equal(t2.legs[0].dep.delay, 0);
});
