// VBB-Schutzschalter: bei Ausfall nicht jede Minute weiter anfragen
import { test } from "node:test";
import assert from "node:assert/strict";
import { busLive, vbbReset } from "../src/buslive.js";

test("VBB: nach 5 Fehlern Pause, keine weiteren Abrufe", async () => {
  vbbReset();
  const orig = globalThis.fetch; let calls = 0;
  globalThis.fetch = async () => { calls++; throw new Error("timeout"); };
  try {
    const at = new Date(Date.now() + 30 * 60e3).toISOString();
    const leg = { label: "Bus 171", from: { name: "Hermannplatz", lat: 52.487, lon: 13.424, plan: at }, to: { name: "Rathaus Neukölln", lat: 52.481, lon: 13.435, plan: at } };
    for (let i = 0; i < 6; i++) await busLive({}, leg, Date.now());
    assert.equal(calls, 5, "nach dem 5. Fehler keine Abrufe mehr");
  } finally { globalThis.fetch = orig; vbbReset(); }
});
