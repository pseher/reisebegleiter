// Testrunde 23.12. (Bastian): App ohne Netz neu gestartet, Fahrt gespeichert → „Keine Verbindung“ statt „Live“
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
const pick = re => { const m = app.match(re); assert.ok(m, `nicht gefunden: ${re}`); return m[0]; };

// Echter Code aus app.js: gespeicherten Stand zeigen und laden – mit einer Schnittstelle, die nicht antwortet
function start({ onLine, at, ok = false }) {
  const code = `let trips = [], loadedAt = 0, OFFLINE = null, ROUTINES = [], view = "home", openId = null;
    const render = () => shots.push(OFFLINE);
    ${pick(/async function loadTrips\(\) \{[\s\S]*?\n\}\n/)}
    ${pick(/try \{ const c = JSON\.parse\(localStorage\.getItem\("rb_trips_cache"\)[^\n]*12 \* 3600e3[^\n]*/)}
    return loadTrips().then(() => ({ OFFLINE, loadedAt, trips }));`;
  const trips = [{ id: "a", legs: [{ dep: { plan: "2026-12-23T08:00:00Z" } }] }], shots = [];
  const localStorage = { getItem: k => (k === "rb_trips_cache" && at ? JSON.stringify({ at, trips }) : null), setItem() {} };
  const api = async p => { if (!ok) throw new Error("Keine Verbindung"); return p === "/api/trips" ? trips : []; };
  return new Function("localStorage", "navigator", "api", "shots", code)(localStorage, { onLine }, api, shots).then(r => ({ ...r, shots }));
}

test("Neustart ohne Netz: Stand der gespeicherten Fahrt gilt als offline, mit der richtigen Uhrzeit", async () => {
  const at = Date.now() - 4 * 60e3, r = await start({ onLine: false, at });
  assert.equal(r.OFFLINE, at);
  assert.equal(r.trips.length, 1);
  assert.equal(r.shots[0], at, "schon das erste Bild zeigt den Hinweis");
});
test("Handy meldet Netz, der Server ist aber nicht erreichbar: ebenfalls offline", async () => {
  const at = Date.now() - 4 * 60e3, r = await start({ onLine: true, at });
  assert.equal(r.OFFLINE, at);
});
test("Netz da: frischer Stand, kein Hinweis", async () => {
  const r = await start({ onLine: true, at: Date.now() - 4 * 60e3, ok: true });
  assert.equal(r.OFFLINE, null);
  assert.ok(Date.now() - r.loadedAt < 5000);
});
