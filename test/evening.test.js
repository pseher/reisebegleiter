import { test } from "node:test";
import assert from "node:assert/strict";
import { eveningText, eveningCheck } from "../src/evening.js";
import * as db from "../src/db.js";

test("Abend-Mitteilung: Text ohne und mit Störung", () => {
  const r = { name: "Früh (hin)", tpl: [{ label: "Bus 115", from: { name: "Rathaus Schmargendorf (Berlin)" } }] };
  const a = eveningText([{ r, next: { at: "2026-12-14T04:53:00Z" } }]);
  assert.equal(a.title, "🌙 Morgen 05:53 · Früh (hin)");
  assert.match(a.body, /^Bus 115 ab Rathaus Schmargendorf\. Bisher keine Störung/);
  const b = eveningText([{ r, next: { at: "2026-12-14T04:53:00Z" }, dis: { line: "Bus 115", head: "Umleitung" } }, { r, next: { at: "2026-12-14T13:00:00Z" } }]);
  assert.match(b.title, /\(\+1\)$/); assert.match(b.body, /Für morgen gemeldet: Umleitung \(Bus 115\)/);
});

test("Abend-Mitteilung: nur um 20 Uhr, einmal am Tag, nur für Fahrten von morgen, abschaltbar", async () => {
  const env = { MOCK: "1" };
  const acc = await db.insert(env, "rb_accounts", { prefs: {} }), acc2 = await db.insert(env, "rb_accounts", { prefs: { eve: false } });
  const tpl = [{ label: "Bus 115", from: { name: "A", lat: 52.48, lon: 13.29 }, to: { name: "B", lat: 52.49, lon: 13.39 } }];
  await db.insert(env, "rb_routines", { account_id: acc.id, name: "Früh", days: [1, 2, 3, 4, 5], dep: "05:53", tpl, holidays: false, paused: false, skip: [] });
  await db.insert(env, "rb_routines", { account_id: acc2.id, name: "Früh", days: [1, 2, 3, 4, 5], dep: "05:53", tpl, holidays: false, paused: false, skip: [] });
  const sun20 = Date.parse("2026-12-13T19:02:00Z");   // So 20:02 Berlin → morgen Montag
  assert.equal((await eveningCheck(env, Date.parse("2026-12-13T18:02:00Z"))).length, 0);   // 19 Uhr: noch nicht
  const m = await eveningCheck(env, sun20);
  assert.equal(m.length, 1); assert.equal(m[0].acc, acc.id); assert.match(m[0].title, /Morgen 05:53/);
  assert.equal((await eveningCheck(env, sun20 + 60e3)).length, 0);   // nur einmal
});
