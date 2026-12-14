// Abruf-Budget je Cron-Lauf. Cloudflare begrenzt die Abrufe (subrequests) je Aufruf; ist die Grenze erreicht,
// scheitern ALLE weiteren – auch Speichern, Mitteilungen und Statistik. Deshalb zählen wir selbst mit:
// externe Quellen (VBB, DB, Transitous …) bekommen nur das „weiche“ Budget, die Datenbank und Mitteilungen
// behalten eine feste Reserve. Abgewiesene Abrufe gehen gar nicht erst ins Netz.
const B = { on: false, n: 0, soft: Infinity, max: Infinity, denied: 0, db: "", ess: 0 };
let real = null;

export class BudgetError extends Error {
  constructor() { super("Abruf-Budget dieses Laufs erschöpft"); this.budget = true; }
}
const urlOf = input => (typeof input === "string" ? input : input?.url || String(input || ""));
// Grenze der Plattform selbst (falls unsere Zählung danebenliegt)
export const isLimitError = e => !!e && (e.budget || /too many subrequests/i.test(e.message || ""));

export function budgetStart(env) {
  const limit = Math.max(40, Math.floor(+env.SUBREQ_LIMIT || 1000));   // Workers Paid: 10.000 – wir bleiben bewusst darunter
  const reserve = Math.max(15, Math.round(limit * 0.1));
  Object.assign(B, { on: true, n: 0, max: limit - 2, soft: limit - reserve, denied: 0, ess: 0, db: env.SUPABASE_URL || "" });
  if (globalThis.fetch !== wrapper) { real = globalThis.fetch; globalThis.fetch = wrapper; }
}
function wrapper(input, init) {
  if (B.on) {
    const url = urlOf(input), sure = B.ess > 0 || (B.db && url.startsWith(B.db));
    if (B.n >= (sure ? B.max : B.soft)) { B.denied++; return Promise.reject(new BudgetError()); }
    B.n++;
  }
  return real(input, init).catch(e => { if (isLimitError(e)) B.denied++; throw e; });
}
export function budgetEnd() { const r = { n: B.n, denied: B.denied }; B.on = false; return r; }
// noch frei für externe Quellen (Infinity außerhalb eines Laufs, z. B. bei App-Anfragen)
export const budgetLeft = () => (B.on ? B.soft - B.n : Infinity);
// In diesem Lauf schon etwas abgewiesen? Dann sind Fehlschläge kein Zeichen für eine Störung der Quelle.
export const budgetHit = () => B.on && B.denied > 0;
// Unverzichtbares (Mitteilungen zustellen): darf die Reserve nutzen
export async function essential(fn) { B.ess++; try { return await fn(); } finally { B.ess--; } }
