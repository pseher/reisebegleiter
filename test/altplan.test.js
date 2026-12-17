// „Zurück zum alten Plan“ nur, solange der alte Plan noch erreichbar ist
import { test } from "node:test";
import assert from "node:assert/strict";
import { view } from "../src/worker.js";

const MIN = 60e3, T0 = Date.parse("2026-12-17T10:00:00Z"), iso = m => new Date(T0 + m * MIN).toISOString();
const leg = (label, a, b, from = "A", to = "B") => ({ jid: "", label, mode: "BUS", walk: 0, minT: 2, from: { eva: "", name: from, plan: iso(a), platform: "" }, to: { eva: "", name: to, plan: iso(b), platform: "" } });
const trip = (legs, undo) => ({ id: "x", ticket: "dticket", legs, obs: [], active: true, state: { undo: { legs: undo, at: T0 - 5 * MIN } } });

test("alter Plan: erreichbar, schon weg, oder schon in der neuen Fahrt", () => {
  const neu = [leg("Bus 1", 0, 10, "A", "M"), leg("Bus 3", 14, 20, "M", "Z")];
  const alt = [leg("Bus 1", 0, 10, "A", "M"), leg("Bus 2", 12, 22, "M", "Z")];
  assert.equal(view(trip(neu, alt), T0 + 5 * MIN).canUndo, true);           // Bus 2 fährt erst um 12
  assert.equal(view(trip(neu, alt), T0 + 15 * MIN).canUndo, false);         // Bus 2 ist weg
  const alt2 = [leg("Bus 1", 0, 10, "A", "M"), leg("Bus 2", 16, 22, "M", "Z")];
  assert.equal(view(trip(neu, alt2), T0 + 15 * MIN).canUndo, false);        // schon im Bus 3 unterwegs
});
