// Restpunkte aus Testrunde und Morgentests 23./24.12.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
const sw = readFileSync(new URL("../public/sw.js", import.meta.url), "utf8");
const pick = re => { const m = app.match(re); assert.ok(m, String(re)); return m[0]; };

test("Plan B: gezählt wird die gezeigte Liste, nicht alle Rohdaten", () => {
  const src = pick(/const shown = cand\.map[\s\S]*?const sum = [^\n]*\n/);
  const run = cand => new Function("cand", "openCmp", "t", `${src} return sum;`)(cand.map(a => ({ a })), null, { id: "x" });
  assert.match(run([{}, {}]), /^2 Ausweichmöglichkeiten gefunden/);
  assert.match(run([{}]), /^1 Ausweichmöglichkeit gefunden/);
  assert.doesNotMatch(run([]), /Ausweich|0/);
});
test("Los-Zeit: überall Abfahrt minus Fußweg minus Reserve", () => {
  const leaveAt = new Function("MIN", "accBuf", `${pick(/const leaveAt = [^\n]*/)} return leaveAt;`)(60e3, () => 2);
  assert.equal(new Date(leaveAt("2026-12-23T06:42:00Z", 3)).toISOString().slice(11, 16), "06:37");
  assert.match(app, /bigDep = wS \? new Date\(leaveAt\(tripDep, wS\)\)/);
});

// Service Worker mit nachgebautem Netz: was bekommt der Browser?
async function visit(path, { net, cached = {} }) {
  const h = {}, ctx = { addEventListener: (k, f) => { h[k] = f; }, location: { origin: "https://x", href: "https://x/" }, skipWaiting() {}, clients: {} };
  const caches = { match: async k => cached[typeof k === "string" ? k : new URL(k.url).pathname], open: async () => ({ put() {} }) };
  new Function("self", "caches", "fetch", "location", "navigator", "clients", sw)(ctx, caches, net, ctx.location, { userAgent: "" }, {});
  let out; h.fetch({ request: { url: `https://x${path}`, method: "GET", mode: "navigate" }, respondWith: p => { out = p; } });
  return out;
}
const off = async () => { throw new TypeError("offline"); };
test("Offline: /hilfe und /datenschutz zeigen einen Hinweis statt der App", async () => {
  for (const p of ["/hilfe", "/datenschutz"]) {
    const r = await visit(p, { net: off, cached: { "/": "APP" } });
    assert.equal(r.status, 503); assert.match(await r.text(), /Keine Internetverbindung/);
  }
});
test("Offline: Startseite kommt weiter aus dem Speicher, besuchte Hilfe auch", async () => {
  assert.equal(await visit("/", { net: off, cached: { "/": "APP" } }), "APP");
  assert.equal(await visit("/hilfe", { net: off, cached: { "/": "APP", "/hilfe": "HILFE" } }), "HILFE");
});
