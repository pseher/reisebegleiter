// Testrunde 23.12. (Wilfried, Charlotte): beim Übernehmen nach dem Ticket fragen, „Weiß ich nicht“ zuerst
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
const TICKETS = new Function(`${app.match(/const TICKETS = \[\[[\s\S]*?\]\];/)[0]} return TICKETS;`)();

test("„Weiß ich nicht“ steht oben, jede Antwort ist ein Wert, den der Server kennt", () => {
  assert.equal(TICKETS[0][1], "Weiß ich nicht");
  for (const [k] of TICKETS) assert.ok(["spar", "flex", "dticket", "bc100"].includes(k), k);
  assert.ok(TICKETS.some(([k]) => k === "spar"));
});
test("Geteilte Fahrt: gewähltes Ticket wird gespeichert, nicht fest „flex“", () => {
  const fn = app.match(/async function takeSharedTrip\(code\) \{[\s\S]*?\n\}\n/)[0];
  assert.match(fn, /const ticket = await askTicket\(sh\.legs\)/);
  assert.doesNotMatch(fn, /ticket: "flex"/);
});
test("Nur Nahverkehr: keine Frage", async () => {
  const src = app.match(/async function askTicket\(legs\) \{[\s\S]*?\n\}\n/)[0];
  const ask = new Function("isDBFV", `${src} return askTicket;`)(() => false);
  assert.equal(await ask([{ label: "RE 1" }]), "flex");
});
