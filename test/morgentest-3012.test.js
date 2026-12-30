// Morgentest 30.12.: „gelöscht“ ist gelöscht (auch beim schnellen Weggehen/Neuladen), Umstieg der nicht klappt heißt oben „klappt nicht“
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const js = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
const css = readFileSync(new URL("../public/style.css", import.meta.url), "utf8");

test("Löschauftrag liegt sofort im Gerät und geht beim Verlassen, Bildschirmwechsel und nächsten Start raus", () => {
  const u = js.match(/function undoable\(text, pend, hide\) \{[\s\S]*?\n\}/);
  assert.ok(u); assert.match(u[0], /pendWrite\(pend\)/);
  assert.match(js, /addEventListener\("pagehide", \(\) => flushUndo\(true\)\)/);
  assert.match(js, /visibilityState === "hidden"\) flushUndo\(true\)/);
  assert.match(js, /keepalive: !!keepalive/);
  assert.match(js, /function render\(\) \{ if \(UNDO && view !== UNDO\.view\) flushUndo\(\);/);
  assert.match(js, /const p0 = pendRead\(\); if \(p0\) pendSend\(p0, false\)/);
  assert.match(js, /\{ kind: "routine", id: r\.id \}/); assert.match(js, /\{ kind: "pkg", id: k\.id \}/);
  assert.match(js, /data-undo\]"\) \|\| !UNDO\) return; clearTimeout\(UNDO\.timer\); UNDO = null; pendWrite\(null\)/, "Rückgängig vergisst den Auftrag");
  assert.ok(js.indexOf("let UNDO = null;") < js.indexOf("function render() {"), "UNDO vor render deklariert");
});

test("gelöschte Wege tauchen beim Nachladen nicht wieder auf", () => {
  const m = js.match(/function pendHide\(list\) \{[^\n]*\}/);
  assert.ok(m);
  const f = new Function("UNDO", "pendRead", `${m[0]}; return pendHide;`);
  const list = [{ id: "a", pkg: "p" }, { id: "b" }];
  assert.deepEqual(f({ pend: { kind: "routine", id: "a" } }, () => null)(list).map(r => r.id), ["b"]);
  assert.deepEqual(f(null, () => ({ kind: "pkg", id: "p" }))(list).map(r => r.id), ["b"]);
  assert.deepEqual(f(null, () => null)(list).map(r => r.id), ["a", "b"]);
});

test("Umstieg, der nicht klappt: oben „klappt nicht“, nie „0 Min. … im Blick“", () => {
  assert.match(js, /const gaps = previewTrip\(W\.legs\)\.transfers/);
  assert.match(js, /klappt nicht:<\/b> Der Anschluss fährt \$\{-broken\.gap\} Min\. vor deiner Ankunft ab/);
  assert.doesNotMatch(js, /Math\.max\(0, tight\.gap\)/);
});

test("Abfahrtstafel beim Umsteigen: Züge vor der Ankunft sind grau und beschriftet", () => {
  const m = js.match(/function legArrMs\(l\) \{[^\n]*\}/);
  assert.ok(m);
  const legArrMs = new Function(`${m[0]}; return legArrMs;`)();
  const l = { from: { plan: "2026-12-30T05:33:00Z", rt: "2026-12-30T05:36:00Z" }, to: { plan: "2026-12-30T05:41:00Z" } };
  assert.equal(new Date(legArrMs(l)).toISOString(), "2026-12-30T05:44:00.000Z", "Abfahrtsverspätung zählt");
  assert.match(js, /trainList\(kindShown\(W\.list\), arrMs\)/);
  assert.match(js, /fährt vor deiner Ankunft \(\$\{hm\(new Date\(arrMs\)\.toISOString\(\)\)\}\) – klappt nicht/);
  assert.match(css, /li\.too-early > button \{ opacity: \.55; \}/);
});
