// Morgentest 2.1.2027: verspäteter Zug in der Abfahrtstafel – Sollzeit und heutige Abfahrt klar zeigen
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const js = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");

test("pickedTrain: Sollzeit + heutige Zeit bei Verspätung, sonst wie bisher", () => {
  const src = ["const MIN = 60e3;", js.match(/const lateMin = .*\n/)[0], js.match(/const pickedTrain = .*\n/)[0]].join("\n");
  const hm = iso => new Date(iso).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" });
  const esc = s => String(s);
  const f = new Function("hm", "esc", `${src}; return { lateMin, pickedTrain };`)(hm, esc);
  const late = { label: "S 6", plan: "2027-01-02T05:38:00Z", rt: "2027-01-02T06:08:00Z" };
  assert.equal(f.lateMin(late), 30);
  assert.match(f.pickedTrain(late), /S 6 · planmäßig 06:38 – <span class="late">heute 30 Min\. später, ab 07:08<\/span>/);
  assert.equal(f.pickedTrain({ label: "S 6", plan: late.plan, rt: late.plan }), "S 6 ab 06:38");
});

test("Tafel und beide „Wo steigst du aus?“-Köpfe nutzen die Bestätigung", () => {
  assert.match(js, /lateMin\(e\) >= 5 && !e\.cancelled \? `<br><small class="late">heute \$\{hm\(e\.rt\)\}<\/small>`/);
  assert.equal((js.match(/<p class="muted picked-train">\$\{pickedTrain\(tr\)\}/g) || []).length, 2);
});
