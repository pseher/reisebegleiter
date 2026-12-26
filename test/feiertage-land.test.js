// Feiertage je Bundesland (Morgentest 25.12.: Pendler Mainz–Wiesbaden)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { holidayName, offReason, landOf, routineView } from "../src/routines.js";
import * as db from "../src/db.js";

test("Bundesweite Feiertage gelten überall", () => {
  for (const l of ["BE", "HE", "RP", "BY", "SN"]) {
    assert.equal(holidayName("2026-12-25", l), "1. Weihnachtstag");
    assert.equal(holidayName("2027-03-26", l), "Karfreitag");
    assert.equal(holidayName("2026-10-03", l), "Tag der Deutschen Einheit");
  }
});
test("Landesfeiertage nur im jeweiligen Land", () => {
  assert.equal(holidayName("2027-03-08", "BE"), "Frauentag");
  assert.equal(holidayName("2027-03-08", "HE"), null);
  assert.equal(holidayName("2027-05-27", "HE"), "Fronleichnam");     // Ostern 2027 = 28.3.
  assert.equal(holidayName("2027-05-27", "BE"), null);
  assert.equal(holidayName("2026-11-01", "RP"), "Allerheiligen");
  assert.equal(holidayName("2026-11-01", "HE"), null);
  assert.equal(holidayName("2026-10-31", "NI"), "Reformationstag");
  assert.equal(holidayName("2026-10-31", "BE"), null);
  assert.equal(holidayName("2026-11-18", "SN"), "Buß- und Bettag");  // Mittwoch vor dem 23.11.
  assert.equal(holidayName("2027-11-17", "SN"), "Buß- und Bettag");
  assert.equal(holidayName("2026-11-18", "BY"), null);
  assert.equal(holidayName("2027-01-06", "BY"), "Heilige Drei Könige");
  assert.equal(holidayName("2026-09-20", "TH"), "Weltkindertag");
  assert.equal(holidayName("2026-08-15", "SL"), "Mariä Himmelfahrt");
  assert.equal(holidayName("2026-08-15", "BY"), null);                 // in Bayern nur in Teilen – zählt nicht
});
test("Ohne oder mit unbekanntem Land: Berlin (wie bisher)", () => {
  assert.equal(landOf(undefined), "BE"); assert.equal(landOf("xx"), "BE"); assert.equal(landOf("he"), "HE");
  assert.equal(holidayName("2027-03-08"), "Frauentag");
  const r = { days: [1, 2, 3, 4, 5, 6, 7], holidays: true };
  assert.equal(offReason(r, "2027-03-08"), "Frauentag");
  assert.equal(offReason({ ...r, land: "HE" }, "2027-03-08"), null);
  assert.equal(offReason({ ...r, land: "HE" }, "2027-05-27"), "Fronleichnam");
  assert.equal(offReason({ ...r, land: "HE", holidays: false }, "2027-05-27"), null);
});
test("App bekommt das Land mit", () => {
  const v = routineView({ id: "r", name: "Arbeit", days: [1], dep: "07:40", tpl: [{ label: "S 8", from: { name: "Mainz Hbf" }, to: { name: "Wiesbaden Hbf" } }], land: "RP" });
  assert.equal(v.land, "RP");
});
test("Spalte noch nicht eingespielt: speichern ohne „land“", async () => {
  const env = { SUPABASE_URL: "https://x", SUPABASE_SERVICE_KEY: "k" }, sent = [];
  const orig = globalThis.fetch;
  globalThis.fetch = async (_u, init) => { const b = JSON.parse(init.body); sent.push(b);
    if ("land" in b) return new Response(JSON.stringify({ code: "PGRST204", message: "Could not find the 'land' column of 'rb_routines' in the schema cache" }), { status: 400 });
    return new Response(JSON.stringify([{ id: "1", ...b }]), { status: 201 }); };
  try {
    const r = await db.insert(env, "rb_routines", { name: "A", land: "HE" });
    assert.equal(r.name, "A"); assert.equal(sent.length, 2); assert.ok(!("land" in sent[1]));
    await assert.rejects(db.insert(env, "rb_trips", { land: "HE" }));   // andere Tabellen: Fehler bleibt Fehler
  } finally { globalThis.fetch = orig; }
});
test("Oberfläche: kein „(Berlin)“ mehr fest im Text, Land wird mitgeschickt", () => {
  const js = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
  assert.ok(!js.includes("Feiertagen (Berlin)"));
  assert.ok((js.match(/land: LAND/g) || []).length >= 7);
  assert.match(js, /data-rland=/);
});
