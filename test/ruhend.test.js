// Ruhende Konten: regelmäßige Fahrten pausieren, wenn niemand mehr erreichbar ist – sonst erst fragen
import { test } from "node:test";
import assert from "node:assert/strict";
import * as db from "../src/db.js";
import { idleRoutines, routineView } from "../src/routines.js";

const env = { MOCK: "1" }, DAY = 864e5, NOW = Date.parse("2026-12-17T11:00:00Z");   // 12 Uhr in Berlin
const ago = d => new Date(NOW - d * DAY).toISOString();
const tpl = [{ jid: "", label: "Bus 248", from: { name: "A" }, to: { name: "B" } }];
const acc = async (devs, name) => { const a = await db.insert(env, "rb_accounts", {});
  for (const d of devs) await db.insert(env, "rb_devices", { account_id: a.id, created_at: ago(90), ...d });
  const r = await db.insert(env, "rb_routines", { account_id: a.id, name, days: [1, 2, 3, 4, 5], dep: "07:40", tpl, paused: false, made: [], skip: [] });
  return r; };

test("ruhende Konten: pausieren, fragen, in Ruhe lassen", async () => {
  const noDev = await acc([], "Ohne Gerät");
  const noPush = await acc([{ push: null, last_seen: ago(20) }], "Ohne Mitteilungen");
  const quiet = await acc([{ push: { endpoint: "x" }, last_seen: ago(5) }], "Pendler");          // öffnet selten, bekommt Mitteilungen
  const gone = await acc([{ push: { endpoint: "x" }, last_seen: ago(40) }], "Lange weg");
  const msgs = await idleRoutines(env, NOW);
  const R = id => db.get(env, "rb_routines", id);
  assert.equal((await R(noDev.id)).paused, true); assert.equal((await R(noDev.id)).auto_pause, "nodev");
  assert.equal((await R(noPush.id)).auto_pause, "nopush");
  assert.equal((await R(quiet.id)).paused, false); assert.equal((await R(quiet.id)).idle_ask ?? null, null);
  assert.equal((await R(gone.id)).paused, false); assert.ok((await R(gone.id)).idle_ask, "gefragt");
  assert.equal(msgs.length, 1); assert.match(msgs[0].title, /Fährst du „Lange weg“ noch\?/);
  assert.equal(routineView(await R(gone.id), NOW).idleAsk != null, true);
  assert.equal(routineView(await R(noDev.id), NOW).auto, "nodev");
  // Nicht zweimal fragen; nach 7 Tagen ohne Lebenszeichen pausieren
  assert.equal((await idleRoutines(env, NOW + DAY)).length, 0);
  await idleRoutines(env, NOW + 8 * DAY);
  assert.equal((await R(gone.id)).auto_pause, "idle");
  // Nachts wird nicht gefragt
  const night = await acc([{ push: { endpoint: "x" }, last_seen: ago(40) }], "Nachts");
  assert.equal((await idleRoutines(env, NOW + 12 * 3600e3)).filter(m => /Nachts/.test(m.title)).length, 0);
  assert.equal((await R(night.id)).idle_ask ?? null, null);
});

test("ruhende Konten: wer nach der Frage die App öffnet, bleibt dabei", async () => {
  const r = await acc([{ push: { endpoint: "x" }, last_seen: ago(40) }], "Zurück");
  await idleRoutines(env, NOW);
  const d = [...(await db.devicesOf(env, [r.account_id]))][0];
  await db.update(env, "rb_devices", d.id, { last_seen: new Date(NOW + DAY).toISOString() });
  await idleRoutines(env, NOW + 8 * DAY);
  const x = await db.get(env, "rb_routines", r.id);
  assert.equal(x.paused, false); assert.equal(x.idle_ask, null);
});
