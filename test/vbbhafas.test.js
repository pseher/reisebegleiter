// Offizielle VBB-Schnittstelle (HAFAS ReST): Zeitumrechnung und Auswertung der Abfahrtstafel
import { test } from "node:test";
import assert from "node:assert/strict";
import { berlinMs, berlinParts, hafasOne, hafasReset } from "../src/vbbhafas.js";

test("Berliner Ortszeit ↔ UTC (Winter und Sommer)", () => {
  assert.equal(new Date(berlinMs("2026-12-08", "08:54:00")).toISOString(), "2026-12-08T07:54:00.000Z");
  assert.equal(new Date(berlinMs("2026-07-01", "08:54")).toISOString(), "2026-07-01T06:54:00.000Z");
  assert.deepEqual(berlinParts(Date.parse("2026-12-08T07:49:00Z")), { date: "2026-12-08", time: "08:49" });
});

test("Bus 109: Echtzeit aus der Abfahrtstafel, passender Haltepunkt zuerst", async () => {
  hafasReset();
  const seen = [];
  const orig = globalThis.fetch;
  globalThis.fetch = async url => { const u = new URL(url); seen.push(u.pathname.split("/").pop() + "?" + u.searchParams.get("id"));
    assert.equal(u.searchParams.get("accessId"), "test-key"); assert.equal(u.searchParams.get("format"), "json");
    if (u.pathname.endsWith("location.nearbystops")) return Response.json({ stopLocationOrCoordLocation: [
      { StopLocation: { extId: "900023999", name: "Anderer Platz (Berlin)", lat: 52.505, lon: 13.303 } },
      { StopLocation: { extId: "900023201", name: "S Charlottenburg/Gervinusstr. (Berlin)", lat: 52.5055, lon: 13.303 } }] });
    return Response.json({ Departure: [
      { name: "Bus M45", ProductAtStop: { line: "M45" }, date: "2026-12-08", time: "08:54:00", direction: "Spandau" },
      { name: "Bus 109", ProductAtStop: { line: "109" }, date: "2026-12-08", time: "08:54:00", rtDate: "2026-12-08", rtTime: "08:57:00", direction: "Zoologischer Garten", rtTrack: "2" }] });
  };
  try {
    const r = await hafasOne({ VBB_ACCESS_ID: "test-key" }, { name: "Charlottenburg (S)/Gervinusstr.", lat: 52.5055, lon: 13.3030, plan: "2026-12-08T07:54:00Z" }, "Bus 109", "dep", new Map());
    assert.equal(r.rt, "2026-12-08T07:57:00.000Z");
    assert.equal(r.live, true); assert.equal(r.track, "2");
    assert.match(seen[1], /\?900023201$/, "Haltepunkt mit passendem Namen zuerst");
  } finally { globalThis.fetch = orig; }
});

test("ohne Zugangsschlüssel bleibt die offizielle Schnittstelle aus", async () => {
  const r = await hafasOne({}, { name: "X", lat: 52.5, lon: 13.3, plan: "2026-12-08T07:54:00Z" }, "Bus 109", "dep");
  assert.equal(r, null);
});

test("Selbsttest nennt den Grund bei abgelehntem Schlüssel (XML-Fehler)", async () => {
  const { hafasSelfTest, hafasReset } = await import("../src/vbbhafas.js");
  hafasReset();
  const orig = globalThis.fetch;
  globalThis.fetch = async () => new Response('<?xml version="1.0"?><Error errorCode="API_AUTH" errorText="access denied for SECRETKEY123"/>', { status: 401, headers: { "content-type": "application/xml" } });
  try {
    const r = await hafasSelfTest({ VBB_ACCESS_ID: " SECRETKEY123 " });
    assert.equal(r.ok, false);
    assert.match(r.why, /401/);
    assert.equal(r.detail.code, "API_AUTH");
    assert.ok(!JSON.stringify(r).includes("SECRETKEY123"));
    assert.equal(r.keyLen, 12);
  } finally { globalThis.fetch = orig; }
});
