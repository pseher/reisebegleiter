import { test } from "node:test";
import assert from "node:assert/strict";
import { budgetStart, budgetEnd, budgetLeft, budgetHit, essential, isLimitError } from "../src/budget.js";

test("Abruf-Budget: externe Quellen stoppen früh, Datenbank und Mitteilungen behalten Reserve", async () => {
  const orig = globalThis.fetch; let net = 0;
  globalThis.fetch = async () => { net++; return new Response("{}"); };
  try {
    const env = { SUBREQ_LIMIT: "40", SUPABASE_URL: "https://db.example" };
    budgetStart(env);   // weich 25, hart 38
    for (let i = 0; i < 25; i++) await fetch("https://vbb.example/x");
    assert.equal(budgetLeft(), 0);
    await assert.rejects(fetch("https://vbb.example/x"), e => isLimitError(e));
    assert.ok(budgetHit(), "abgewiesen = keine Störung der Quelle");
    for (let i = 0; i < 13; i++) await fetch("https://db.example/rest/v1/rb_trips");   // Speichern geht weiter
    await assert.rejects(fetch("https://db.example/rest/v1/rb_trips"));               // bis zur harten Grenze
    const b = budgetEnd();
    assert.equal(b.n, 38); assert.equal(net, 38); assert.equal(b.denied, 2);
    // außerhalb eines Laufs (App-Anfragen) wird nichts begrenzt
    assert.equal(budgetLeft(), Infinity); await fetch("https://vbb.example/x"); assert.equal(net, 39);
    // Mitteilungen dürfen die Reserve nutzen
    budgetStart(env);
    for (let i = 0; i < 25; i++) await fetch("https://vbb.example/x");
    await essential(() => fetch("https://push.example/send"));
    assert.equal(budgetEnd().denied, 0);
  } finally { globalThis.fetch = orig; }
});

test("Abruf-Budget: Grenze der Plattform wird erkannt", () => {
  assert.ok(isLimitError(new Error("Too many subrequests by single Worker invocation.")));
  assert.ok(!isLimitError(new Error("timeout")));
});
