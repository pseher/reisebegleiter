// KI-Limit beim Ticket-Import: je Konto, vor der Anfrage gezählt, getrennt von den Hilfe-Fragen (Tiefencheck KW 52)
import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "../src/worker.js";
import { guard, get } from "../src/db.js";
import { importTrip } from "../src/importer.js";
import { count, flush } from "../src/stats.js";

const E = { MOCK: "1" }, day = () => new Date().toISOString().slice(0, 10);
const call = async (path, { auth, method = "POST", body = {}, ip = "10.2.0.1", env = E } = {}) => {
  const r = await worker.fetch(new Request(`http://x${path}`, { method, headers: { "CF-Connecting-IP": ip, "Content-Type": "application/json", ...(auth ? { Authorization: `Bearer ${auth.id}.${auth.token}` } : {}) }, body: JSON.stringify(body) }), env, { waitUntil: p => p });
  return { status: r.status, data: await r.json().catch(() => ({})) };
};
const reg = async ip => (await call("/api/register", { ip })).data;
const imp = (auth, ip, env) => call("/api/import", { auth, ip, env, body: { text: "ICE 500 Berlin Hbf nach Leipzig Hbf" } });

test("30 gleichzeitige Importe: genau 10 kommen durch", async () => {
  const A = await reg("10.2.0.2"), st = (await Promise.all(Array.from({ length: 30 }, () => imp(A, "10.2.0.2")))).map(r => r.status);
  assert.equal(st.filter(s => s === 200).length, 10); assert.equal(st.filter(s => s === 429).length, 20);
});
test("Limit gilt je Konto: ein verbundenes zweites Gerät bringt kein neues Kontingent", async () => {
  const A = await reg("10.2.0.3"), B = await reg("10.2.0.3");
  const { code } = (await call("/api/link/start", { auth: A })).data;
  assert.equal((await call("/api/link/join", { auth: B, body: { code }, ip: "10.2.0.3" })).status, 200);
  assert.equal((await get(E, "rb_devices", A.id)).account_id, (await get(E, "rb_devices", B.id)).account_id);
  for (let i = 0; i < 10; i++) assert.equal((await imp(i % 2 ? A : B, "10.2.0.3")).status, 200);
  assert.equal((await imp(A, "10.2.0.3")).status, 429); assert.equal((await imp(B, "10.2.0.3")).status, 429);
});
test("Immer neue Geräte vom selben Anschluss werden gebremst", async () => {
  const env = { ...E, IMPORT_IP_LIMIT: "3" }, st = [];
  for (let i = 0; i < 4; i++) st.push((await imp(await reg("10.2.0.4"), "10.2.0.4", env)).status);
  assert.deepEqual(st, [200, 200, 200, 429]);
});
test("Viele KI-Anfragen der Hilfe sperren den Import nicht", async () => {
  count("ai", 500); await flush(E);
  assert.equal((await imp(await reg("10.2.0.5"), "10.2.0.5")).status, 200);
});
test("Zu große Dateien zusammen werden abgelehnt, ohne das Kontingent zu verbrauchen", async () => {
  const A = await reg("10.2.0.6"), f = { type: "application/pdf", data: "A".repeat(5e6) };
  assert.equal((await call("/api/import", { auth: A, ip: "10.2.0.6", body: { files: [f, f] } })).status, 413);
  const acc = (await get(E, "rb_devices", A.id)).account_id;
  assert.equal(await guard(E, `imp:${acc}:${day()}`, 172800, 1), true);
});
test("Zweiter KI-Versuch nur, wenn der Gesamt-Deckel noch Platz hat", async () => {
  const real = globalThis.fetch; let n = 0;
  globalThis.fetch = async () => { n++; return new Response(JSON.stringify({ content: [{ type: "tool_use", input: { trips: [] } }] }), { status: 200 }); };
  try {
    await importTrip({ ANTHROPIC_KEY: "test" }, { text: "ohne Verbindung", reserve: async () => false }); assert.equal(n, 1);
    await importTrip({ ANTHROPIC_KEY: "test" }, { text: "ohne Verbindung", reserve: async () => true }); assert.equal(n, 3);
  } finally { globalThis.fetch = real; }
});
test("Gesamt-Deckel: ist er voll, geht für alle nichts mehr – mit Hinweis auf die Suche", async () => {
  const A = await reg("10.2.0.7"); for (let i = 0; i < 150; i++) await guard(E, `imp-all:${day()}`, 172800, 150);
  const r = await imp(A, "10.2.0.7"); assert.equal(r.status, 429); assert.match(r.data.error, /Von \/ Nach/);
});
