import test from "node:test";
import assert from "node:assert/strict";
import { mergeNear } from "../src/worker.js";

test("Haltestellen in der Nähe: gleiche Namen zusammengefasst, namenlose weg", () => {
  const r = mergeNear([{ eva: "8000001", name: "Berlin-Seeweg", dist: 70 }, { id: "a", name: "Seeweg", dist: 70, stop: true, lat: 52.5, lon: 13.3 },
    { id: "b", name: "S Seeweg", dist: 80, stop: true }, { id: "c", name: "", dist: 140 }, { id: "d", name: "Lindenplatz", dist: 160, stop: true },
    { eva: "8000002", name: "Berlin-Nordkreuz", dist: 590 }]);
  assert.deepEqual(r.map(x => x.name), ["Seeweg", "Lindenplatz", "Berlin-Nordkreuz"]);
  assert.deepEqual(r[0].ids, ["a", "b"]);
  assert.equal(r[0].eva, "8000001");
  assert.equal(r[0].id, "a");
});
