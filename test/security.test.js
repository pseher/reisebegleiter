// Schlüssel für Betreiber-Zugänge: mindestens 16 Zeichen, nur als Header
import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "../src/worker.js";

const call = (path, env, headers = {}, method = "GET", body) => worker.fetch(new Request(`http://x${path}`, { method, headers: { ...headers, ...(body ? { "Content-Type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined }), env, { waitUntil: p => p });

test("Admin: falscher oder zu kurzer Schlüssel → 403", async () => {
  assert.equal((await call("/api/admin/stats", { MOCK: "1", ADMIN_KEY: "kurz" }, { "X-Admin-Key": "kurz" })).status, 403);
  assert.equal((await call("/api/admin/stats", { MOCK: "1", ADMIN_KEY: "a".repeat(20) }, { "X-Admin-Key": "b".repeat(20) })).status, 403);
  assert.equal((await call("/api/admin/stats", { MOCK: "1", ADMIN_KEY: "a".repeat(20) }, { "X-Admin-Key": "a".repeat(20) })).status, 200);
});
test("Ops-Meldung: zu kurzer Schlüssel wird abgelehnt", async () => {
  const r = await call("/api/ops/motis", { MOCK: "1", OPS_KEY: "kurz" }, { "X-Ops-Key": "kurz" }, "POST", { ok: true });
  assert.equal(r.status, 403);
});
test("Diagnose nur per Header, nicht per ?key=", async () => {
  const env = { DIAG_KEY: "d".repeat(20) };
  const q = await (await call(`/api/health?probe=1&key=${"d".repeat(20)}`, env)).json();
  const h = await (await call("/api/health?probe=1", env, { "X-Diag-Key": "d".repeat(20) })).json();
  assert.ok(Object.keys(h).length > Object.keys(q).length, JSON.stringify({ q, h }));
});
