// Testrunde 21.12. (Dennis): „Alle meine Daten löschen“ – alles vom eigenen Konto weg, fremde Konten unberührt
import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "../src/worker.js";
import * as db from "../src/db.js";

const env = { MOCK: "1" };
const UA = { "User-Agent": "Mozilla/5.0 (Linux; Android 14; Pixel 8) Mobile Safari/537.36" };
const call = (path, auth, method = "GET", body) => worker.fetch(new Request(`http://x${path}`, { method, headers: { ...UA, ...(auth ? { Authorization: `Bearer ${auth.id}.${auth.token}` } : {}), ...(body ? { "Content-Type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined }), env, { waitUntil() {} });
const reg = async () => (await call("/api/register", null, "POST", {})).json();

test("Konto löschen: eigene Daten weg, andere bleiben", async () => {
  const a = await reg(), b = await reg();
  const devA = await db.get(env, "rb_devices", a.id), devB = await db.get(env, "rb_devices", b.id);
  const accA = devA.account_id || devA.id, accB = devB.account_id || devB.id;
  if (!devA.account_id) { await db.insert(env, "rb_accounts", { id: accA }).catch(() => {}); await db.update(env, "rb_devices", devA.id, { account_id: accA }); }
  if (!devB.account_id) { await db.insert(env, "rb_accounts", { id: accB }).catch(() => {}); await db.update(env, "rb_devices", devB.id, { account_id: accB }); }
  const tA = await db.insert(env, "rb_trips", { account_id: accA, legs: [], active: true });
  const tB = await db.insert(env, "rb_trips", { account_id: accB, legs: [], active: true });
  await db.insert(env, "rb_shares", { id: "liveA12345", trip_id: tA.id, legs: [] });
  await db.insert(env, "rb_shares", { id: "liveB12345", trip_id: tB.id, legs: [] });
  await db.insert(env, "rb_routines", { account_id: accA, name: "TEST A" });
  await db.insert(env, "rb_routines", { account_id: accB, name: "TEST B" });
  await db.insert(env, "rb_help", { account_id: accA, q: "TEST" });
  await db.insert(env, "rb_feedback", { account_id: accA, kind: "free", text: "TEST" });

  assert.equal((await call("/api/account", a, "DELETE", {})).status, 400, "ohne Bestätigung nicht");
  assert.equal((await call("/api/account", a, "DELETE", { sure: true })).status, 200);

  assert.equal(await db.get(env, "rb_trips", tA.id), null);
  assert.equal(await db.get(env, "rb_shares", "liveA12345"), null);
  assert.equal(await db.get(env, "rb_devices", devA.id), null);
  assert.equal(await db.get(env, "rb_accounts", accA), null);
  assert.equal((await db.routinesOf(env, accA)).length, 0);
  // fremdes Konto unberührt
  assert.ok(await db.get(env, "rb_trips", tB.id));
  assert.ok(await db.get(env, "rb_shares", "liveB12345"));
  assert.ok(await db.get(env, "rb_devices", devB.id));
  assert.equal((await db.routinesOf(env, accB)).length, 1);
  // altes Gerät kommt nicht mehr an fremde Daten (wird als unbekannt abgewiesen)
  assert.equal((await call("/api/trips", a)).status, 401);
});
