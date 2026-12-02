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

test("VBB-Pause wird bei anhaltender Störung länger (10 → 30 → 60 Min.)", async () => {
  const { vbbState } = await import("../src/buslive.js");
  vbbReset();
  const orig = globalThis.fetch, realNow = Date.now; let clock = realNow();
  globalThis.fetch = async () => { throw new Error("timeout"); };
  Date.now = () => clock;
  try {
    const mk = () => { const at = new Date(clock + 30 * 60e3).toISOString(); return { label: "Bus 171", from: { name: "Hermannplatz", lat: 52.487, lon: 13.424, plan: at }, to: { name: "Rathaus Neukölln", lat: 52.481, lon: 13.435, plan: at } }; };
    const pauses = [];
    for (let round = 0; round < 3; round++) {
      for (let i = 0; i < 5; i++) await busLive({}, mk(), clock);
      pauses.push(Math.round((vbbState().pause - clock) / 60e3));
      clock = vbbState().pause + 60e3;
    }
    assert.deepEqual(pauses, [10, 30, 60]);
    clock += 3 * 3600e3;   // lange Ruhe: wieder bei 10 Min. anfangen
    for (let i = 0; i < 5; i++) await busLive({}, mk(), clock);
    assert.equal(Math.round((vbbState().pause - clock) / 60e3), 10);
  } finally { globalThis.fetch = orig; Date.now = realNow; vbbReset(); }
});
