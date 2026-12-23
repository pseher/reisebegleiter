// Testrunde 23.12.: kleine Punkte – gleicher Start/Ziel, kaputter Link, Verspätung in der Nachricht, drei Schritte bei blockierten Mitteilungen
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import worker from "../src/worker.js";

const app = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
const pick = re => { const m = app.match(re); assert.ok(m, String(re)); return m[0]; };

test("Teilen-Link mit falscher Länge: „Diesen Link gibt es nicht (mehr)“ statt „Gerät unbekannt“", async () => {
  for (const code of ["falsch", "x", "a".repeat(17), "ab%20cd%20ef"]) {
    const r = await worker.fetch(new Request(`http://x/api/shared/${code}`), { MOCK: "1" }, { waitUntil: p => p });
    assert.equal(r.status, 404, code); assert.match((await r.json()).error, /Diesen Link gibt es nicht/);
  }
});
test("Verspätung steht in „Verbindung zum Übernehmen“", () => {
  const f = new Function("MIN", "hm", `${pick(/function shareLate\(t\) \{[\s\S]*?\n\}\n/)} return shareLate;`)(60e3, s => new Date(s).toISOString().slice(11, 16));
  const s = (plan, rt, x = {}) => ({ plan: `2026-12-23T${plan}:00Z`, rt: `2026-12-23T${rt}:00Z`, ...x });
  assert.match(f({ legs: [{ label: "ICE 519", dep: s("08:05", "08:27"), arr: s("09:10", "09:32") }] }), /ab 08:27 \(\+22 Min\.\), an 09:32 \(\+22 Min\.\)$/);
  assert.equal(f({ legs: [{ label: "ICE 519", dep: s("08:05", "08:06"), arr: s("09:10", "09:10") }] }), "");
  assert.match(f({ legs: [{ label: "ICE 519", dep: s("08:05", "08:05", { cancelled: true }), arr: s("09:10", "09:10") }] }), /ICE 519 fällt laut Live-Daten aus/);
});
test("Start = Ziel wird vor der Suche abgefangen", () => {
  const same = new Function("W", "pkPlaceKey", `${pick(/const sameEnds = [^\n]*/)} return sameEnds();`), key = x => (x ? x.name : "");
  assert.equal(same({ rFrom: { name: "Berlin Hbf" }, rTo: { name: "Berlin Hbf" } }, key), true);
  assert.equal(same({ rFrom: { name: "Berlin Hbf" }, rTo: { name: "Leipzig Hbf" } }, key), false);
  assert.equal(same({ rFrom: null, rTo: null }, key), false);
});
test("Blockierte Mitteilungen: in jedem Browser ein Bild und genau drei Schritte", () => {
  const src = pick(/function unblockSteps\(\) \{[\s\S]*?\n\}\n/);
  for (const [ios, sa, and, br] of [[true, true, false, "Safari"], [false, true, true, "Chrome"], [false, false, true, "Samsung Internet"], [false, false, true, "Firefox"], [false, false, true, "Chrome"], [false, false, false, "Edge"]]) {
    const s = new Function("isIOS", "standalone", "isAndroid", "BROWSER", `${src} return unblockSteps();`)(ios, sa, and, br);
    assert.equal(s.length, 4, br); assert.match(s[0], /^(app|menu|bar)$/);
  }
});
test("app.js lässt sich laden (keine doppelten Namen, keine Syntaxfehler)", async () => {
  const { spawnSync } = await import("node:child_process");
  const r = spawnSync(process.execPath, ["--input-type=module", "--check"], { input: app, encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
});
