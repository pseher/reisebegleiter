import { test } from "node:test";
import assert from "node:assert/strict";
import { hafasGet, hafasReset, vbbBusy } from "../src/vbbhafas.js";
import { checkEvery, setBusy } from "../src/monitor.js";

const env = { VBB_ACCESS_ID: "k", VBB_HAFAS_URL: "https://x.test/api" };
const withFetch = async (fn, body = { Departure: [] }) => {
  const orig = globalThis.fetch; let n = 0;
  globalThis.fetch = async () => { n++; return new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } }); };
  try { await fn(); } finally { globalThis.fetch = orig; }
  return n;
};

test("gleiche Tafel-Abfrage wird geteilt, andere nicht", async () => {
  hafasReset();
  const n = await withFetch(async () => {
    await hafasGet(env, "departureBoard", { id: "900023201", date: "2026-12-10", time: "08:00" });
    await hafasGet(env, "departureBoard", { time: "08:00", date: "2026-12-10", id: "900023201" });   // andere Reihenfolge, gleiche Abfrage
    await hafasGet(env, "departureBoard", { id: "900023202", date: "2026-12-10", time: "08:00" });
    await hafasGet(env, "trip", { originId: "1", destId: "2" });   // Suchen nicht zwischenspeichern
    await hafasGet(env, "trip", { originId: "1", destId: "2" });
  });
  assert.equal(n, 4);
});

test("Bremse: über der Minutengrenze wird ausgelassen und die Überwachung langsamer", async () => {
  hafasReset();
  const e = { ...env, VBB_BUDGET_MIN: "10" };
  let got = 0;
  const n = await withFetch(async () => { for (let i = 0; i < 14; i++) if (await hafasGet(e, "trip", { originId: String(i) })) got++; });
  assert.equal(n, 10); assert.equal(got, 10);
  assert.equal(vbbBusy(e), true);
  hafasReset();
});

test("ruhige Fahrt bei Bremse doppelt so selten, knappe unverändert", () => {
  const at = m => new Date(Date.now() + m * 60e3).toISOString();
  const calm = { legs: [{ from: { plan: at(20) }, to: { plan: at(30) } }, { from: { plan: at(45) }, to: { plan: at(60) } }], obs: [] };
  const tight = { legs: [{ from: { plan: at(20) }, to: { plan: at(30) } }, { from: { plan: at(33) }, to: { plan: at(60) } }], obs: [] };
  setBusy(false); const a = checkEvery(calm, 0, "dep", 20 * 60e3), t1 = checkEvery(tight, 0, "arr", 20 * 60e3);
  setBusy(true); const b = checkEvery(calm, 0, "dep", 20 * 60e3), t2 = checkEvery(tight, 0, "arr", 20 * 60e3);
  setBusy(false);
  assert.equal(b, a * 2); assert.equal(t2, t1);
});
