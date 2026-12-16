// Warnungen unterwegs nur aufs Handy (Peter, 16.12.: Laptop zu Hause bekommt sonst alles mit – und holt abends alles nach)
import { test } from "node:test";
import assert from "node:assert/strict";
import { getsWarn } from "../src/monitor.js";

const P = { endpoint: "x" };
test("Handy + Laptop: nur das Handy bekommt Warnungen", () => {
  const devs = [{ id: "h", push: P, mobile: true }, { id: "l", push: P, mobile: false }];
  assert.equal(getsWarn(devs[0], devs), true);
  assert.equal(getsWarn(devs[1], devs), false);
});
test("nur Laptop: bekommt sie", () => {
  const devs = [{ id: "l", push: P, mobile: false }, { id: "h", push: null, mobile: true }];
  assert.equal(getsWarn(devs[0], devs), true);
});
test("eigene Wahl je Gerät", () => {
  const devs = [{ id: "h", push: P, mobile: true, warn: "off" }, { id: "l", push: P, mobile: false }];
  assert.equal(getsWarn(devs[0], devs), false, "Handy ausgeschaltet");
  assert.equal(getsWarn(devs[1], devs), true, "dann bekommt der Laptop sie");
  const d2 = [{ id: "h", push: P, mobile: true }, { id: "l", push: P, mobile: false, warn: "on" }];
  assert.equal(getsWarn(d2[1], d2), true, "Laptop ausdrücklich an");
});
test("Gerätetyp noch unbekannt (ältere Geräte): wie bisher", () => {
  const devs = [{ id: "a", push: P }, { id: "b", push: P }];
  assert.ok(devs.every(d => getsWarn(d, devs)));
});
