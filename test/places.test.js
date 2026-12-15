import { test } from "node:test";
import assert from "node:assert/strict";
import { hafasReset } from "../src/vbbhafas.js";
import { searchPlaces } from "../src/routing.js";

const env = { VBB_ACCESS_ID: "k", VBB_HAFAS_URL: "https://vbb.test/api", VBB_HAFAS_LIVE: "1" };
test("Orte wie „Mall of Berlin“ kommen über die VBB-Ortssuche, Transitous-Treffer danach", async () => {
  hafasReset(); const orig = globalThis.fetch, seen = [];
  globalThis.fetch = async url => { const u = new URL(String(url?.url || url)); seen.push(u.pathname);
    if (u.pathname.endsWith("location.name")) {
      assert.equal(u.searchParams.get("type"), "AP"); assert.equal(u.searchParams.get("withProducts"), "0");
      return Response.json({ stopLocationOrCoordLocation: [
        { CoordLocation: { name: "Berlin, Mall of Berlin", type: "POI", lat: 52.5103, lon: 13.3807 } },
        { StopLocation: { name: "S+U Potsdamer Platz", extId: "900100020", lat: 52.509, lon: 13.376 } },
        { CoordLocation: { name: "Berlin - Mitte, Leipziger Platz 12", type: "ADR", lat: 52.5101, lon: 13.3799 } },
        { CoordLocation: { name: "BackBaron, 13125 Berlin-Buch", type: "POI", lat: 52.63, lon: 13.5 } },
        { CoordLocation: { name: "LEGO Store Mall of Berlin, Leipziger Platz 12, 10117 Berlin-Mitte", type: "POI", lat: 52.51, lon: 13.38 } }] }); }
    return Response.json([{ type: "STOP", name: "Leipziger Platz", id: "x", lat: 52.5, lon: 13.37, areas: [{ name: "Berlin", default: true }], modes: ["BUS"] }]); };
  try {
    const r = await searchPlaces(env, "Mall of Berlin");
    assert.deepEqual(r.map(x => [x.name, x.area, !!x.poi, !!x.stop]), [["Mall of Berlin", "Berlin", true, false], ["BackBaron", "Berlin-Buch", true, false], ["LEGO Store Mall of Berlin", "Leipziger Platz 12, Berlin-Mitte", true, false], ["Leipziger Platz", "Berlin", false, true], ["Leipziger Platz 12", "Berlin-Mitte", false, false]]);
    assert.equal(r[0].lat, 52.5103);
  } finally { globalThis.fetch = orig; hafasReset(); }
});
