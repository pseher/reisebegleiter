// Umgeleiteter Zug: „Halt entfällt“ und Zusatzhalt am selben Bahnhof – der stattfindende Halt zählt (Peter 19.12., ICE 843 Berlin Hbf)
import test from "node:test";
import assert from "node:assert/strict";
import { findJourney, isoBerlin } from "../src/openboards.js";

const at = "2026-12-19T11:30:00+01:00", ms = Date.parse(at);
const entry = (plan, cancelled) => ({ jid: "J843", plan, rt: plan, cancelled, label: "ICE 843", platform: "" });
const withList = list => { const cache = new Map(); for (let i = -3; i < 30; i++) { const s = isoBerlin(ms - 10 * 60e3 + i * 5 * 60e3, 15); for (const k of ["arr"]) cache.set(`${k}|8011160|${s}|3`, Promise.resolve(list)); } return cache; };

test("entfallener Halt + Zusatzhalt: nicht ausgefallen", async () => {
  const cache = withList([entry("2026-12-19T11:17:00+01:00", true), entry("2026-12-19T11:30:00+01:00", false)]);
  const hit = await findJourney({}, "arr", "8011160", "J843", ms, { cache });
  assert.equal(hit.cancelled, false); assert.equal(hit.plan, "2026-12-19T11:30:00+01:00");
});
test("nur entfallener Halt: bleibt ausgefallen", async () => {
  const cache = withList([entry("2026-12-19T11:30:00+01:00", true)]);
  const hit = await findJourney({}, "arr", "8011160", "J843", ms, { cache });
  assert.equal(hit.cancelled, true);
});
