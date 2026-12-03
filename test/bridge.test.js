// Langer Fußweg zwischen Haltestellen → Bus einsetzen, Fußweg als Hinweis behalten
import { test } from "node:test";
import assert from "node:assert/strict";
import { bridgeWalks } from "../src/routing.js";

const T = m => new Date(Date.UTC(2026, 11, 3, 7, 0) + m * 60e3).toISOString();
const mk = () => [{ legs: [
  { label: "RE 1", mode: "REGIONAL_RAIL", walk: 15, from: { name: "Magdeburg Hbf", plan: T(0), lat: 52.13, lon: 11.63 }, to: { name: "Berlin-Charlottenburg", plan: T(108), lat: 52.5048, lon: 13.3045 } },
  { label: "Bus 310", mode: "BUS", from: { name: "U Adenauerplatz", plan: T(123), lat: 52.4998, lon: 13.3074 }, to: { name: "Elsterplatz", plan: T(132), lat: 52.48, lon: 13.28 } }] }];
const reply = busArr => async () => ({ ok: true, status: 200, json: async () => ({ itineraries: [{ legs: [
  { mode: "WALK", distance: 380, duration: 360 },
  { mode: "BUS", routeShortName: "109", tripId: "b109", from: { name: "Charlottenburg (S)/Gervinusstr.", lat: 52.5055, lon: 13.3030 }, to: { name: "U Adenauerplatz", lat: 52.4999, lon: 13.3072 }, scheduledStartTime: T(114), scheduledEndTime: T(busArr) }] }] }) });

test("Fußweg 15 Min. → Bus 109 eingesetzt, zu Fuß als Hinweis", async () => {
  const orig = globalThis.fetch; globalThis.fetch = reply(116);
  try {
    const l = mk(); await bridgeWalks({}, l, 0);
    assert.deepEqual(l[0].legs.map(x => x.label), ["RE 1", "Bus 109", "Bus 310"]);
    assert.equal(l[0].legs[1].walkAlt, 15);
    assert.equal(l[0].legs[0].walk, 6);
    assert.equal(l[0].transfers, 2);
  } finally { globalThis.fetch = orig; }
});

test("Bus wäre zu knapp für den Anschluss → Fußweg bleibt", async () => {
  const orig = globalThis.fetch; globalThis.fetch = reply(122);
  try {
    const l = mk(); await bridgeWalks({}, l, 0);
    assert.deepEqual(l[0].legs.map(x => x.label), ["RE 1", "Bus 310"]);
  } finally { globalThis.fetch = orig; }
});
