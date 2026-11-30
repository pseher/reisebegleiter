// Pakete: „Früh“/„Spät“ mit Hin- und Rückweg, einem Tag können mehrere Pakete zugeordnet sein
import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "../src/worker.js";

const env = { MOCK: "1" };
const call = async (path, { auth, method = "GET", body } = {}) => {
  const r = await worker.fetch(new Request(`http://x${path}`, { method, headers: { ...(auth ? { Authorization: `Bearer ${auth.id}.${auth.token}` } : {}), ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined }), env, { waitUntil: p => p });
  return { status: r.status, data: await r.json().catch(() => ({})) };
};
const home = { name: "🏠 Zuhause", lat: 52.52, lon: 13.40 }, work = { name: "💼 Arbeit", eva: "8012666" }, gym = { name: "🏃 Sport", lat: 52.40, lon: 13.06 };

test("Paket anlegen, Tage zuordnen, mehrere pro Tag, ändern, löschen", async () => {
  const A = (await call("/api/register", { method: "POST", body: {} })).data;
  const f = await call("/api/packages", { auth: A, method: "POST", body: { name: "Früh", days: [1, 2],
    ways: [{ from: home, to: work, kind: "win", a: "06:35", b: "06:55" }, { from: work, to: home, kind: "win", a: "16:20", b: "16:50" }] } });
  assert.equal(f.status, 201, JSON.stringify(f.data));
  assert.equal(f.data.length, 2); assert.equal(f.data[0].name, "Früh (hin)"); assert.equal(f.data[1].name, "Früh (zurück)");
  assert.equal(f.data[0].pkg, f.data[1].pkg); assert.deepEqual(f.data[0].win, ["06:35", "06:55"]);
  const pkgF = f.data[0].pkg;
  // zweites Paket ohne Tage, mit Ankunftszeit und nur einem Weg
  const t = await call("/api/packages", { auth: A, method: "POST", body: { name: "Training", days: [], ways: [{ from: work, to: gym, kind: "arr", a: "17:30" }] } });
  assert.equal(t.status, 201, JSON.stringify(t.data));
  assert.equal(t.data[0].name, "Training"); assert.equal(t.data[0].week.mode, "arr"); assert.equal(t.data[0].next, null);
  // Training an Mo und Mi – Montag hat jetzt zwei Pakete
  const p = await call(`/api/packages/${t.data[0].pkg}`, { auth: A, method: "PATCH", body: { days: [1, 3] } });
  assert.equal(p.status, 200, JSON.stringify(p.data));
  assert.deepEqual(p.data[0].days, [1, 3]); assert.deepEqual(p.data[0].week.t, { 1: "17:30", 3: "17:30" });
  // Früh: Mo raus
  const q = await call(`/api/packages/${pkgF}`, { auth: A, method: "PATCH", body: { days: [2] } });
  assert.deepEqual(q.data.map(r => r.days), [[2], [2]]);
  // umbenennen
  const n = await call(`/api/packages/${pkgF}`, { auth: A, method: "PATCH", body: { name: "Frühdienst" } });
  assert.deepEqual(n.data.map(r => r.name), ["Frühdienst (hin)", "Frühdienst (zurück)"]);
  // ändern (ersetzen): Tage bleiben wie geschickt, alte Fahrten weg
  const e = await call("/api/packages", { auth: A, method: "POST", body: { name: "Frühdienst", days: [2, 4], replace: pkgF, ways: [{ from: home, to: work, kind: "dep", a: "06:30" }] } });
  assert.equal(e.status, 201, JSON.stringify(e.data));
  let all = (await call("/api/routines", { auth: A })).data;
  assert.equal(all.length, 2); assert.ok(!all.some(r => r.pkg === pkgF));
  // Fehler: ohne Namen, falsches Zeitfenster
  assert.equal((await call("/api/packages", { auth: A, method: "POST", body: { name: "", ways: [{ from: home, to: work, kind: "dep", a: "06:30" }] } })).status, 400);
  assert.equal((await call("/api/packages", { auth: A, method: "POST", body: { name: "X", ways: [{ from: home, to: work, kind: "win", a: "07:00", b: "06:00" }] } })).status, 400);
  // löschen
  assert.equal((await call(`/api/packages/${t.data[0].pkg}`, { auth: A, method: "DELETE" })).status, 200);
  all = (await call("/api/routines", { auth: A })).data; assert.equal(all.length, 1);
  // fremdes Konto sieht das Paket nicht
  const B = (await call("/api/register", { method: "POST", body: {} })).data;
  assert.equal((await call(`/api/packages/${e.data[0].pkg}`, { auth: B, method: "DELETE" })).status, 404);
});

test("Orte: ohne Kennung bekommt der Ort eine und wird gespeichert", async () => {
  const A = (await call("/api/register", { method: "POST", body: {} })).data;
  const r = await call("/api/places", { auth: A, method: "PUT", body: [{ icon: "🏠", name: "Zuhause", place: { name: "Musterweg 1", lat: 52.5, lon: 13.4 } }] });
  assert.equal(r.status, 200); assert.equal(r.data.length, 1); assert.equal(r.data[0].name, "Zuhause"); assert.ok(r.data[0].id);
});

test("Paket: Rückweg am nächsten Tag (Nachtdienst), doppelte Namen, unbekanntes replace", async () => {
  const A = (await call("/api/register", { method: "POST", body: {} })).data;
  const n = await call("/api/packages", { auth: A, method: "POST", body: { name: "Nacht", days: [1, 7],
    ways: [{ from: home, to: work, kind: "arr", a: "21:45" }, { from: work, to: home, kind: "dep", a: "06:20", next: true }] } });
  assert.equal(n.status, 201, JSON.stringify(n.data));
  assert.deepEqual(n.data[0].days, [1, 7]); assert.deepEqual(n.data[1].days, [1, 2]); assert.equal(n.data[1].pkgShift, 1);
  const p = await call(`/api/packages/${n.data[0].pkg}`, { auth: A, method: "PATCH", body: { days: [3] } });
  const ps = [...p.data].sort((a, b) => a.pkgShift - b.pkgShift);
  assert.deepEqual(ps.map(r => r.days), [[3], [4]]); assert.deepEqual(ps[1].week.t, { 4: "06:20" });
  assert.equal((await call("/api/packages", { auth: A, method: "POST", body: { name: "nacht", ways: [{ from: home, to: work, kind: "dep", a: "06:30" }] } })).status, 409);
  assert.equal((await call("/api/packages", { auth: A, method: "POST", body: { name: "X", replace: "00000000-0000-0000-0000-000000000000", ways: [{ from: home, to: work, kind: "dep", a: "06:30" }] } })).status, 404);
});

test("Paket: einzelne Fahrt nicht getrennt ändern, Pausieren fürs ganze Paket, Tage nur als Liste", async () => {
  const A = (await call("/api/register", { method: "POST", body: {} })).data;
  const f = await call("/api/packages", { auth: A, method: "POST", body: { name: "Früh (zurück)", days: [1], ways: [{ from: home, to: work, kind: "dep", a: "06:30" }, { from: work, to: home, kind: "dep", a: "15:00" }] } });
  assert.equal(f.data[0].pkgName, "Früh");
  assert.equal((await call(`/api/routines/${f.data[0].id}`, { auth: A, method: "PATCH", body: { days: [2] } })).status, 400);
  assert.equal((await call(`/api/packages/${f.data[0].pkg}`, { auth: A, method: "PATCH", body: { days: "Mo" } })).status, 400);
  const p = await call(`/api/packages/${f.data[0].pkg}`, { auth: A, method: "PATCH", body: { paused: true } });
  assert.deepEqual(p.data.map(r => r.paused), [true, true]);
  assert.equal((await call("/api/packages", { auth: A, method: "POST", body: { name: "Y", ways: [{ from: home, to: home, kind: "dep", a: "06:30" }] } })).status, 400);
});

test("Paket teilen und beim Empfänger übernehmen (inkl. Nachtdienst-Rückweg)", async () => {
  const A = (await call("/api/register", { method: "POST", body: {} })).data, B = (await call("/api/register", { method: "POST", body: {} })).data;
  const n = await call("/api/packages", { auth: A, method: "POST", body: { name: "Nacht", days: [1, 3],
    ways: [{ from: home, to: work, kind: "arr", a: "21:45" }, { from: work, to: home, kind: "dep", a: "06:20", next: true }] } });
  const sh = await call(`/api/packages/${n.data[0].pkg}/share`, { auth: A, method: "POST" });
  assert.equal(sh.status, 200); const code = sh.data.id;
  const g = await call(`/api/shared/${code}`);
  assert.equal(g.data.kind, "package"); assert.equal(g.data.pkg.name, "Nacht"); assert.deepEqual(g.data.pkg.days, [1, 3]); assert.equal(g.data.pkg.ways.length, 2);
  const t = await call("/api/packages", { auth: B, method: "POST", body: { share: code } });
  assert.equal(t.status, 201, JSON.stringify(t.data));
  const ts = [...t.data].sort((a, b) => a.pkgShift - b.pkgShift);
  assert.deepEqual(ts.map(r => r.days), [[1, 3], [2, 4]]); assert.equal(ts[1].pkgShift, 1);
  assert.equal((await call(`/api/packages/${n.data[0].pkg}/share`, { auth: B, method: "POST" })).status, 404);   // fremdes Paket
});

test("Paket mit Deutschlandticket: Ticket wird gespeichert", async () => {
  const A = (await call("/api/register", { method: "POST", body: {} })).data;
  const f = await call("/api/packages", { auth: A, method: "POST", body: { name: "Schule", days: [1], ticket: "dticket", ways: [{ from: home, to: work, kind: "arr", a: "07:50" }] } });
  assert.equal(f.data[0].ticket, "dticket");
});
