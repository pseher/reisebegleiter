import { flush, count } from "./stats.js";
import { budgetStart, budgetEnd, budgetLeft, essential } from "./budget.js";
// Überwachung: Echtzeit für laufende Reisen holen, bewerten, Plan B vorbereiten, Meldungen schicken.
import { evaluate, diff, transferMinutes, changesFV, overnight, platWord, isStreet, stopKey, sameStopKey, lineKey, femLine, shortName, sameWay, lineKind, denseCity, isMain } from "./engine.js";
export { stopKey, femLine, sameWay };
import { findJourney } from "./openboards.js";
import { connections, resolveConnection, resolveLeg, rideOn, tripStops, motisStrained } from "./routing.js";
import { search as searchStationsSync, byEva } from "./stations.js";
import * as db from "./db.js";
import { sendPush } from "./push.js";
import { busLive, abroadLive } from "./buslive.js";
import { himCheck } from "./vbbhim.js";
import { vbbBusy, vbbStrained } from "./vbbhafas.js";
import { makeDue, refreshWindow, histLog } from "./routines.js";
import { eveningCheck } from "./evening.js";

const MIN = 60e3;
// Wie oft ein Halt geprüft wird – je näher, desto öfter (Minuten)
// Grundtakt nach Abstand. 6–3 Std. vorher: alle 30 Min. – die Züge sind dann meist noch gar nicht losgefahren (keine Prognose),
// nur Ausfälle/Gleiswechsel stehen schon drin.
export const intervalFor = dist => (dist <= 45 * MIN ? 1 : dist <= 150 * MIN ? 4 : dist <= 3 * 3600e3 ? 15 : dist <= 6 * 3600e3 ? 30 : null);

// Wie oft prüfen? Jede Minute nur, wenn es darauf ankommt (Verspätung oder knapper Umstieg) – sonst seltener.
// Ankunft am Ziel ohne weiteren Anschluss: nur grob (dort entscheidet nichts mehr).
const delayOf = (s, o) => (o?.rt ? Math.round((Date.parse(o.rt) - Date.parse(s.plan)) / MIN) : 0);
// Bremse: VBB in der letzten Minute nahe der eigenen Grenze → ruhige Fahrten doppelt so selten prüfen
let BUSY = false;
export const setBusy = b => { BUSY = !!b; };
// Schonbetrieb (22.12.: VBB-Kontingent leer, Transitous 383 Fehler am Morgen): Die eigenen Züge werden weiter normal geprüft,
// nur die Suche nach Ausweichverbindungen für ruhige oder nur „gefährdete“ Umstiege wird seltener. Geplatzte Anschlüsse: unverändert.
let SAVE = false;
export const setSave = b => { SAVE = !!b; };
export function checkEvery(trip, i, side, dist) {
  const base = intervalFor(dist); if (!base) return null;
  const legs = trip.legs, leg = legs[i], ob = trip.obs?.[i] || {}, own = +leg.minT || 0;
  const late = Math.max(delayOf(leg.from, ob.dep), delayOf(leg.to, ob.arr));
  // Umstieg, um den es bei diesem Prüfpunkt geht: nach dieser Fahrt (Ankunft) bzw. davor (Abfahrt einer Anschlussfahrt)
  const k = side === "arr" ? i : i - 1;
  const gapOf = j => { if (j < 0 || j >= legs.length - 1) return null;
    const a = legs[j].to, d = legs[j + 1].from, oa = trip.obs?.[j]?.arr || trip.obs?.[j]?.dep, od = trip.obs?.[j + 1]?.dep;
    return Math.round((Date.parse(d.plan) - Date.parse(a.plan)) / MIN) - Math.max(0, delayOf(a, oa)) + delayOf(d, od); };
  const gap = gapOf(k), tight = gap != null && gap < Math.max(own, 5) + 5;
  const hot = late >= 3 || tight || (ob.dep?.c || ob.arr?.c);
  if (side === "arr" && i === legs.length - 1) return Math.max(base, dist <= 45 * MIN ? 5 : 15);   // Ziel
  if (hot) return base;
  if (BUSY) return Math.max(base, dist <= 45 * MIN ? 3 : dist <= 150 * MIN ? 8 : 15) * 2;
  // regelmäßige Fahrt mit Fernzug (3 Std. vorher angelegt): bis 1 Std. vorher nur alle 30 Min. – Ausfälle fallen trotzdem auf
  if (trip.state?.routine && dist > 60 * MIN) return Math.max(base, 30);
  return Math.max(base, dist <= 45 * MIN ? 3 : dist <= 150 * MIN ? 8 : 15);
}

// Fällige Abfragen einer Reise
export function dueChecks(trip, now, force = false) {
  const out = [];
  trip.legs.forEach((leg, i) => {
    if (!leg.jid) {
      // Bus/Tram/U-Bahn: über Transitous (tid) bzw. in Berlin/Brandenburg über die VBB-Auskunft, ab 60 Min. vorher
      // (Live-Positionen gibt es meist erst, wenn das Fahrzeug losfährt). Takt wie bei Zügen: jede Minute nur, wenn es darauf ankommt.
      const inVBB = s => s?.lat != null && s.lat > 51.3 && s.lat < 53.6 && s.lon > 11.2 && s.lon < 14.8;
      if (!leg.tid && !inVBB(leg.from)) return;
      const o = trip.obs?.[i] || {}, effOf = (s, ob) => (ob?.rt ? Date.parse(ob.rt) : Date.parse(s.plan));
      const dEff = effOf(leg.from, o.dep), aEff = effOf(leg.to, o.arr);
      if (aEff < now - 3 * MIN) return;
      const dist = Math.max(0, (dEff > now ? dEff : aEff) - now);
      if (dist > 60 * MIN) return;
      const iv = checkEvery(trip, i, dEff > now ? "dep" : "arr", dist) || 15;
      if (!force && o.bt && now - o.bt < iv * MIN - 20e3) return;
      out.push({ trip, i, side: "bus", leg, dist });
      return;
    }
    if (!leg.from.eva) return;
    // Ein Prüfpunkt pro Zug: vor der Abfahrt die Abfahrt (Gleis, Verspätung, Ausfall), danach die Ankunft.
    // Die Ankunftsprognose vor der Abfahrt ergibt sich aus der Abfahrtsverspätung.
    const ob = trip.obs?.[i] || {}, depEff = ob.dep?.rt ? Date.parse(ob.dep.rt) : Date.parse(leg.from.plan);
    const side = now < depEff - MIN ? "dep" : "arr";
    if (side === "arr" && !leg.to.eva) {   // Ziel im Ausland: Ankunft über Transitous (offene Feeds der Nachbarländer)
      const o = ob.arr || {}, eff = o.rt ? Date.parse(o.rt) : Date.parse(leg.to.plan);
      if (eff < now - 3 * MIN || o.miss >= 6) return;                       // vorbei oder dort keine Daten
      const iv = checkEvery(trip, i, "arr", eff - now);
      if (!iv || (!force && o.t && now - o.t < iv * MIN - 20e3)) return;
      out.push({ trip, i, side: "abroad", leg, dist: eff - now });
      return;
    }
    const s = side === "dep" ? leg.from : leg.to, o = ob[side] || {};
    const plan = Date.parse(s.plan), eff = o.rt ? Date.parse(o.rt) : plan;
    if (eff < now - 3 * MIN) return;                                       // schon vorbei
    const iv = checkEvery(trip, i, side, eff - now);
    if (!iv || (!force && o.t && now - o.t < iv * MIN - 20e3)) return;
    out.push({ trip, i, side, eva: s.eva, jid: leg.jid, eff, plan, dist: eff - now });
  });
  return out;
}

async function inBatches(items, size, fn) { for (let k = 0; k < items.length; k += size) await Promise.all(items.slice(k, k + size).map(fn)); }

// Echtzeit holen und in trip.obs eintragen
export async function observe(env, checks, now, cache) {
  await inBatches(checks, 6, async c => {
    if (c.side === "bus") {
      const obs = (c.trip.obs ||= []), o = (obs[c.i] ||= {});
      const r = await busLive(env, c.leg, now, cache, o).catch(e => { console.log("Bus-Echtzeit:", e.message); return {}; });
      if (r.dep) o.dep = r.dep.sp || !o.dep?.sp || o.refPlan !== c.leg.from.plan ? r.dep : { ...r.dep, sp: o.dep.sp };
      if (r.arr) o.arr = r.arr;
      if (r.ref) { o.ref = r.ref; o.refPlan = r.refPlan; }
      if (r.pos) o.pos = r.pos; else delete o.pos;
      if (r.mm) o.mm = r.mm;
      o.bt = now; c.trip._dirty = true;
      return;
    }
    if (c.side === "abroad") {
      const r = await abroadLive(env, c.leg, now).catch(e => { console.log("Ausland-Echtzeit:", e.message); return {}; });
      const obs = (c.trip.obs ||= []), o = (obs[c.i] ||= {}), prev = o.arr || {};
      if (r.tid && !c.trip.legs[c.i].tid) { c.trip.legs[c.i] = { ...c.trip.legs[c.i], tid: r.tid }; c.trip._legsDirty = true; }
      o.arr = r.arr?.live ? r.arr : { ...prev, t: now, miss: (prev.miss || 0) + 1 };
      c.trip._dirty = true;
      return;
    }
    const kind = c.side === "dep" ? "dep" : "arr";
    let hit = null;
    try { hit = await findJourney(env, kind, c.eva, c.jid, c.eff, { planMs: c.plan, windows: 1, cache }); } catch (e) { console.log("OpenBoards:", e.message); return; }
    const obs = (c.trip.obs ||= []), o = (obs[c.i] ||= {}), prev = o[c.side] || {};
    o[c.side] = hit
      ? { rt: hit.rt, pl: hit.platform, c: hit.cancelled, live: hit.realtime, msgs: hit.messages.slice(0, 3), t: now }
      : { ...prev, t: now, miss: (prev.miss || 0) + 1 };
    c.trip._dirty = true;
  });
}

// Plan B: die Restreise bis zum Ziel neu suchen (MOTIS), mit der eigenen Umstiegszeit.
// Vor der Abfahrt ab dem Startbahnhof, unterwegs ab dem gefährdeten Umsteigebahnhof.
// Kleinster geplanter Umstieg einer Verbindung (Minuten)
const minGapOf = legs => legs.slice(1).reduce((m, l, i) => Math.min(m, Math.round((Date.parse(l.from.plan) - Date.parse(legs[i].to.plan)) / MIN)), Infinity);

// Vor der Abfahrt mit gefährdetem späterem Umstieg: zusätzlich „wie geplant bis zum Umstieg, dann die nächste Möglichkeit“
// (z. B. den nächsten Bus 248 nehmen) – oft die naheliegendste und beste Lösung, die eine Suche ab der Haustür nicht findet
export async function planB(env, trip, v, k, now) {
  const res = await planB0(env, trip, v, k, now);
  const t = v.transfers[k], before = now < v.legs[0].dep.rt - MIN;
  if (!before || !t || budgetLeft() < 60 || !["RISK", "LOST"].includes(t.status) || trip.legs.findIndex(l => l.must) > k) return res;
  const tail = await planB0(env, trip, v, k, now, true).catch(e => { console.log("Plan B ab Umstieg:", e.message); return []; });
  const best = tail.filter(a => a.kind !== "stay" && a.kind !== "rejoin").sort((a, b) => Date.parse(a.arr) - Date.parse(b.arr))[0];
  if (!best) return res;
  const key = a => (a.legs || []).map(l => `${l.label}@${l.from?.plan}`).join("|");
  return [{ ...best, kind: "next" }, ...res.filter(a => key(a) !== key(best))].slice(0, 4);
}
async function planB0(env, trip, v, k, now, after = false) {
  const t = v.transfers[k], last = trip.legs[trip.legs.length - 1], own = +trip.legs[0]?.minT || 0;
  // Pflichtzug hinter dem gefährdeten Umstieg? Dann gezielt rechtzeitig dorthin.
  const mi = trip.legs.findIndex(l => l.must);
  if (mi > k && trip.legs[mi].from.eva) return planToMust(env, trip, v, k, mi, now, own);
  // Start/Ziel als Ort: DB-Bahnhof oder – z. B. bei Bus-Haltestellen ohne DB-Nummer – über die Koordinaten
  // Tür zu Tür: Ziel ist die Haustür (Zieladresse), vor der Abfahrt startet die Suche an der Startadresse
  const finalEva = (last.walkTo?.lat != null ? placeOf(last.walkTo) : null) || placeOf(last.to) || nearestEvaByName(last.to.name);
  if (!finalEva) return [];
  const before = !after && now < v.legs[0].dep.rt - MIN, home = trip.legs[0].walkFrom;
  // Zug endet vorzeitig (Teilausfall)? Dann ab dem letzten Halt weiter, nicht ab dem gestrichenen Umsteigebahnhof
  const endK = !before && trip.obs?.[k]?.arr?.c && trip.obs[k].end?.name ? trip.obs[k].end : null;
  const fromEva = before ? (home?.lat != null ? placeOf(home) : placeOf(trip.legs[0].from)) : endK ? placeOf(endK) : placeOf(trip.legs[k].to);
  if (!fromEva) return [];
  // Vor der Abfahrt auch frühere Abfahrten zulassen (bis 75 Min. vor Plan) – „ein paar Minuten eher los“
  const nb = Date.parse(trip.state?.notBefore || "") || 0;   // frühestens los (deine Suchzeit)
  // eigener erster Zug laut Plan schon „weg“, fährt aber verspätet noch? Dann ab seiner Planzeit suchen, sonst fehlt er (und alles mit ihm) in den Treffern
  const fromMs = before ? Math.max(Math.min(now + 2 * MIN, v.legs[0].dep.plan - MIN), v.legs[0].dep.plan - 75 * MIN, nb) : Math.max(now, (endK ? Date.parse(endK.rt) : t.arrRt) + Math.max(own, 3) * MIN);
  // Vergleich mit dem eigenen Plan: Linie ohne Zugnummer in Klammern („RE 61 (4877)“ = „RE 61“), Abfahrt minutengenau
  const legKey = l => `${String(l.label || "").replace(/\s|\(.*\)/g, "").toUpperCase()}@${Math.round(Date.parse(l.from.plan) / MIN)}`;
  const mineLegs = trip.legs.slice(before ? 0 : k + 1), current = mineLegs.map(legKey).join("|");
  const isMine = c => c.legs.length === mineLegs.length && c.legs.every((l, i) => legKey(l) === legKey(mineLegs[i]) || (l.tripId && l.tripId === mineLegs[i].tid));
  const curArr = v.legs[v.legs.length - 1].arr.rt + (last.walkTo ? (+last.walk || 0) * MIN : 0);   // an der Haustür
  const curMin = v.transfers.filter(x => x.status !== "DONE").reduce((m, x) => Math.min(m, x.gap), Infinity);
  // Zwei Anfragen: normal und „mit mehr Luft“ – der Planer liefert sonst bei gleicher Ankunft nur die späteste (knappste) Abfahrt
  // Unterwegs zusätzlich: fährt der eigene Zug selbst weiter Richtung Ziel? („Sitzen bleiben“)
  const curLeg = trip.legs[k], curV = v.legs[k];
  const [normal, roomy, stayList] = await Promise.all([
    connections(env, fromEva, finalEva, fromMs, own).catch(() => []),
    connections(env, fromEva, finalEva, fromMs, Math.max(own, 5) + 7).catch(() => []),
    before || !curLeg || endK ? [] : connections(env, fromEva, finalEva, curV.arr.plan - MIN, 0).catch(() => []),
  ]);
  // derselbe Zug/Bus: bei bekannter Fahrt-ID nur genau diese Fahrt (nicht die nächste derselben Linie), sonst Zugnummer bzw. Linie + gleiche Ankunftszeit
  const sameTrain = l => { const n = s => String(s || "").replace(/\D/g, "");
    if (l.tripId && curLeg.tid) return l.tripId === curLeg.tid;
    if (n(l.num) && n(l.num) === n(curLeg.label)) return true;
    return l.label.replace(/\s/g, "") === curLeg.label.replace(/\s/g, "") && Math.abs(Date.parse(l.from.plan) - curV.arr.plan) <= 3 * MIN; };
  // Teilstrecken: nur bis zu einem späteren Zug deines Plans anders fahren und dort wieder einsteigen
  // (z. B. einen Zug früher zum Umsteigebahnhof oder den knappen Umstieg mit einem Regionalzug umgehen)
  const rejoins = await rejoinAlts(env, trip, v, fromEva, fromMs, before ? 1 : k + 2, own, before).catch(e => { console.log("Teilstrecken:", e.message); return []; });
  // Wenige Treffer? Dann im nächsten Zeitfenster weitersuchen
  if (normal.length && normal.length < 4) {
    const lastDep = Math.max(...normal.map(c => Date.parse(c.legs[0].from.plan)));
    normal.push(...await connections(env, fromEva, finalEva, lastDep + MIN, own).catch(() => []));
  }
  const stay = stayList.find(c => c.legs.length && sameTrain(c.legs[0]) && !c.legs.some(l => l.cancelled));
  // Teilausfall: der eigene Zug endet am Endpunkt – Verbindungen, die mit ihm weiterfahren (der Fahrplan weiß es oft noch nicht), gibt es nicht
  const ownOn = before ? () => false : blockedLeg(trip, k);
  const seen = new Set(), all = [];
  for (const c of [...roomy, ...normal]) {
    const key = c.legs.map(legKey).join("|");
    if (key === current || isMine(c) || seen.has(key) || c.legs.some(l => l.cancelled) || c.legs.some(ownOn)) continue;
    if (stay && sameTrain(c.legs[0])) continue;
    if (before && rtOf(c.legs[0].from) - (c.walkStart || 0) * MIN < now) continue;   // zu Fuß zur Haltestelle nicht mehr zu schaffen
    seen.add(key); all.push({ c, arr: rtOf(c.legs[c.legs.length - 1].to) + (c.walkEnd || 0) * MIN, minGap: minGapOf(c.legs) });
  }
  // Teilausfall: bleibt nach dem Aussortieren (alles über die Sperrung) kaum etwas übrig, gezielt ohne die gesperrte Linie suchen
  if (!before && trip.obs?.[k]?.arr?.c && all.length < 2) {
    const more = await connections(env, fromEva, finalEva, fromMs, own, false, { avoid: { label: curLeg.label, mode: curLeg.mode } }).catch(() => []);
    for (const c of more) { const key = c.legs.map(legKey).join("|");
      if (seen.has(key) || c.legs.some(l => l.cancelled) || c.legs.some(ownOn)) continue;
      seen.add(key); all.push({ c, arr: rtOf(c.legs[c.legs.length - 1].to) + (c.walkEnd || 0) * MIN, minGap: minGapOf(c.legs) }); }
  }
  // Gleicher Zug fährt auch direkt durch? Dann ist die Teilstrecke nur beim Sparpreis interessant (dein gebuchter Fernzug bleibt)
  // „ab da wie geplant“ nur, wenn dein restlicher Plan danach auch klappt (kein späterer Umstieg gefährdet/verpasst)
  const tailBad = x => v.transfers.some(t => t.i >= x.until && t.status !== "DONE" && SEV2[t.status] >= 2);
  // Teilstrecke = genau deine Züge bis zum Wiedereinstieg? Dann ist es keine Alternative, sondern dein Plan
  const samePrefix = x => { const mine = trip.legs.slice(before ? 0 : k + 1, x.until); return mine.length === x.c.legs.length && mine.every((l, i) => legKey(l) === legKey(x.c.legs[i])); };
  for (const x of rejoins.filter(x => !tailBad(x) && !samePrefix(x) && !x.c.legs.some(ownOn))) { const key = x.c.legs.map(legKey).join("|"); if (key === current) continue;
    if (before && rtOf(x.c.legs[0].from) - (x.c.walkStart || 0) * MIN < now) continue;   // zu Fuß nicht mehr zu schaffen
    if (!seen.has(key) || trip.ticket === "spar") { seen.add(key); all.push(x); } }
  // Gleiche Fahrten doppelt (Teilstrecke + Wiedereinstieg = dieselbe volle Verbindung)? Nur einmal, die volle Verbindung zuerst
  const effKey = x => [...x.c.legs, ...(x.reach ? trip.legs.slice(x.until) : [])].map(legKey).join("|"), effSeen = new Set();
  for (const x of [...all].sort((a, b) => (a.reach ? 1 : 0) - (b.reach ? 1 : 0))) { const e = effKey(x); if (effSeen.has(e)) all.splice(all.indexOf(x), 1); else effSeen.add(e); }
  // Zeiten mit Echtzeit (falls bekannt), damit der Vergleich mit „Dein Plan“ fair ist
  const mk = (x, kind) => ({ kind, from: before ? "start" : k, at: before ? v.legs[0].dep.name : endK ? endK.name : t.at, label: x.c.legs.map(l => l.label).join(" → ") + (x.until != null ? ` → ${x.joinLabel}` : ""), transfers: x.c.transfers,
    dep: new Date(rtOf(x.c.legs[0].from)).toISOString(), depPlan: x.c.legs[0].from.plan, depPl: x.c.legs[0].from.track || "",
    arr: new Date(x.arr).toISOString(), arrPlan: x.arrPlan || x.c.legs[x.c.legs.length - 1].to.plan, minGap: Number.isFinite(x.minGap) ? x.minGap : null,
    toName: (last.to.name || "").replace(/\s*\(tief\)$/i, ""), legs: x.c.legs, ...(x.c.walkEnd ? { walkEnd: x.c.walkEnd } : {}), ...(x.c.walkStart && before ? { walkStart: x.c.walkStart } : {}), ...(x.reach ? { reach: x.reach, until: x.until, joinLabel: x.joinLabel } : {}) });
  const out = [];
  // Sitzen bleiben: Ankunft mindestens mit der aktuellen Verspätung des eigenen Zugs
  if (stay) {
    const lastL = stay.legs[stay.legs.length - 1].to, arr = Math.max(rtOf(lastL), Date.parse(lastL.plan) + Math.max(0, curV.arr.delay) * MIN);
    out.push(mk({ c: stay, arr, minGap: minGapOf(stay.legs) }, "stay"));
  }
  // Plan geht nicht mehr (Ausfall/Anschluss weg): einfach die nächsten Möglichkeiten nach Ankunft – ein Vergleich mit dem kaputten Plan wäre irreführend
  if (t.status === "LOST") {
    for (const x of all.filter(x => x.minGap >= Math.max(own, 2) || x.minGap === Infinity).sort((a, b) => a.arr - b.arr).slice(0, 4 - out.length)) out.push(mk(x, x.reach ? "rejoin" : "next"));
    const res0 = out.slice(0, 4), replaced0 = before ? trip.legs : trip.legs.slice(k + 1);
    for (const a of res0) a.zb = a.kind === "stay" ? replaced0.some(l => l.label !== curLeg.label && isFVLeg(l)) : changesFV(replaced0, a.legs);
    await watchAlts(env, res0, now, own).catch(e => console.log("Alternativen beobachten:", e.message));
    markGreen(trip, k, res0, now);
    return res0;
  }
  // Sicherer: gleiche (oder frühere) Ankunft, deutlich mehr Umstiegszeit – möglichst spät los
  const safer = all.filter(x => x.arr <= curArr + 2 * MIN && x.minGap >= Math.max(curMin + 4, own + 3)).sort((a, b) => Date.parse(b.c.dep) - Date.parse(a.c.dep))[0];
  if (safer) out.push(mk(safer, "safer"));
  // Schneller: früher am Ziel
  const faster = all.filter(x => x !== safer && x.arr < curArr - 2 * MIN && (x.minGap >= own || x.minGap === Infinity)).sort((a, b) => a.arr - b.arr)[0];
  if (faster) out.push(mk(faster, "faster"));
  // Später: nächste entspannte Möglichkeit, falls der Plan kippt
  const later = all.filter(x => x !== safer && x !== faster && x.arr > curArr + 2 * MIN).sort((a, b) => a.arr - b.arr)[0];
  if (later) out.push(mk(later, "later"));
  // Teilstrecke zurück in deinen Plan: gleiche Ankunft, aber der knappe Umstieg fällt weg – immer mit anbieten
  const rj = all.filter(x => x.reach && !out.some(o => o.legs === x.c.legs) && x.arr <= curArr + 2 * MIN).sort((a, b) => b.minGap - a.minGap)[0];
  if (rj) out.splice(Math.min(out.length, 1), 0, mk(rj, "rejoin"));
  // Noch Platz? Die übrigen Möglichkeiten nach Ankunft auffüllen, statt nichts zu zeigen
  for (const x of all.filter(x => !out.some(o => o.legs === x.c.legs) && (x.minGap >= Math.max(own, 2) || x.minGap === Infinity)).sort((a, b) => a.arr - b.arr)) { if (out.length >= 4) break; out.push(mk(x, x.arr < curArr - 2 * MIN ? "faster" : "later")); }
  const res = out.slice(0, 4);
  const replaced = before ? trip.legs : trip.legs.slice(k + 1);
  for (const a of res) a.zb = a.kind === "stay" ? replaced.some(l => l.label !== curLeg.label && isFVLeg(l)) : changesFV(replaced, a.legs);
  // Live mitbeobachten kostet Abfragen – nur, wenn es wirklich eng wird (gelb/rot)
  if (t.status !== "OK" || v.status === "RISK" || v.status === "LOST") await watchAlts(env, res, now, own).catch(e => console.log("Alternativen beobachten:", e.message));
  else for (const a of res) a.watch = null;
  markGreen(trip, k, res, now);
  return res;
}

// Alternativen gleichzeitig beobachten: jede Teilstrecke den DB-Echtzeitdaten zuordnen (ab 3 Std. vor Abfahrt)
// und festhalten, ob sie pünktlich ist und ob ihre Umstiege mit Echtzeit noch klappen.
export async function watchAlts(env, alts, now, own = 0, cache = new Map()) {
  // alle Möglichkeiten gleichzeitig prüfen (nacheinander dauert es bei mehreren Bussen schnell eine halbe Minute)
  await Promise.all(alts.map(async a => {
    if (!a.legs?.length || Date.parse(a.depPlan || a.dep) - now > 3 * 3600e3) { a.watch = null; return; }
    const legs = [];
    for (const l of a.legs) {
      const dPlan = Date.parse(l.from.plan), aPlan = Date.parse(l.to.plan);
      let r = l.rail ? await resolveLeg(env, l, cache).catch(() => null) : null;
      // Bus, Tram, U-Bahn: eigene Echtzeit (Transitous bzw. VBB), ab 2 Std. vor der Abfahrt
      if (!r?.jid && !l.rail && dPlan - now < 2 * 3600e3 && Date.parse(l.to.plan) > now - 3 * MIN) {
        const b = await busLive(env, { ...l, tid: l.tid || l.tripId }, now, cache).catch(() => null);
        if (b?.dep || b?.arr) r = { live: { dep: b.dep && { rt: b.dep.rt, c: b.dep.c, rtKnown: b.dep.live }, arr: b.arr && { rt: b.arr.rt, c: b.arr.c, rtKnown: b.arr.live } } };
      }
      const dRt = Date.parse(r?.live?.dep?.rt || l.from.rt || l.from.plan);
      // „live“ nur mit echter Prognose – sonst wäre „pünktlich“ geraten
      const live = !!(r?.live?.dep?.rtKnown || r?.live?.arr?.rtKnown) || (!r && !!l.live);
      const dDelay = Math.round((dRt - dPlan) / MIN);
      // Ankunft: echte Prognose, sonst die bekannte Abfahrtsverspätung mitnehmen (nie die reine Fahrplanzeit als „pünktlich“ werten)
      const aRt = r?.live?.arr?.rtKnown ? Date.parse(r.live.arr.rt) : Math.max(Date.parse(l.to.rt || l.to.plan), aPlan + Math.max(0, dDelay) * MIN);
      legs.push({ label: l.label, live, liveArr: !!r?.live?.arr?.rtKnown || (!r && !!l.live), dep: dRt, arr: aRt, delay: dDelay, arrDelay: Math.round((aRt - aPlan) / MIN),
        pl: r?.live?.dep?.pl || l.from.track || "", c: !!(l.cancelled || r?.live?.dep?.c || r?.live?.arr?.c),
        msgs: [...new Set([...(r?.live?.dep?.msgs || []), ...(r?.live?.arr?.msgs || [])])].slice(0, 2) });   // Grund der Störung (DB-Meldungen), z. B. „Unfall …“
    }
    const gaps = legs.slice(1).map((l, i) => Math.round((l.dep - legs[i].arr) / MIN));
    const gi = gaps.length ? gaps.indexOf(Math.min(...gaps)) : -1;
    const point = gi < 0 ? null : { at: String(a.legs[gi].to.name || "").replace(/\s*\(tief\)$/i, ""), arr: new Date(legs[gi].arr).toISOString(), dep: new Date(legs[gi + 1].dep).toISOString(), gap: gaps[gi] };
    const minGap = gaps.length ? Math.min(...gaps) : null, cancelled = legs.some(l => l.c);
    const ok = !cancelled && (minGap == null || minGap >= Math.max(2, Math.min(own || 2, 5)));
    a.watch = { t: now, point, live: legs.some(l => l.live), delay: legs[0].delay, arrDelay: legs[legs.length - 1].arrDelay, cancelled, minGap, ok,
      legs: legs.map(l => ({ label: l.label, delay: l.delay, arrDelay: l.arrDelay, dep: new Date(l.dep).toISOString(), arr: new Date(l.arr).toISOString(), c: l.c, live: l.live, ...(l.msgs?.length ? { msgs: l.msgs } : {}) })) };
    a.dep = new Date(legs[0].dep).toISOString();
    // Ohne echte Prognose fürs Ziel die bisherige (ggf. höhere) Schätzung nicht unterbieten
    const lastL = legs[legs.length - 1], prevArr = Date.parse(a.arr) || 0;
    // Teilstrecke (zurück in deinen Plan): a.arr ist die Ankunft am Ziel über deinen restlichen Plan – nicht die am Wiedereinstieg
    if (a.until == null) a.arr = new Date((lastL.liveArr ? lastL.arr : Math.max(lastL.arr - (a.walkEnd || 0) * MIN, prevArr - (a.walkEnd || 0) * MIN)) + (a.walkEnd || 0) * MIN).toISOString();
    a.depPl = legs[0].pl || a.depPl;
  }));
  return alts;
}
const SEV2 = { OK: 0, WATCH: 1, RISK: 2, LOST: 3 };
const rtOf = s => Math.max(Date.parse(s.rt || s.plan) || 0, Date.parse(s.plan) || 0) || Date.parse(s.plan);

// Alternativen ab dem aktuellen Standort (auf Wunsch aus der App): bis zu 3 Verbindungen zum Ziel, live mitgeprüft
// mode "trip": im Zeitraum der Reise (ab ca. 75 Min. vor der geplanten Abfahrt) – "now": ab sofort
// Teilausfall: welche Fahrten sind gerade keine echte Möglichkeit? Der eigene Zug über seinen Endpunkt hinaus und dieselbe Linie
// ab dem Endpunkt bzw. in den gestrichenen Halt hinein – die Strecke dazwischen ist meist gesperrt (15.12.: S 2 Anhalter Bf → Yorckstr.),
// die Verbindungssuche weiß das oft noch nicht. Dieselbe Linie anderswo (z. B. hinter der Sperrung wieder einsteigen) bleibt erlaubt.
// Würde diese Möglichkeit nach dem Übernehmen „Läuft“ (grün) zeigen? Gleiche Regeln wie die Fahrt selbst (evaluate), mit ihren Live-Zeiten.
// Sonst wählt man etwas und es bleibt gelb (Peter, 16.12.: Bus 186 +6 → Grunewald, S 7 – jede Möglichkeit hatte denselben knappen Umstieg).
export function altStatus(trip, k, a, now = Date.now()) {
  if (!a?.legs?.length || a.cut || a.kind === "stay" || a.stay) return null;
  const keep = a.from === "start" || k == null || k < 0 ? 0 : k + 1, minT = +trip.legs[0]?.minT || 0;
  const pt = s => ({ eva: s.eva || "", name: s.name, plan: s.plan, platform: s.track || s.platform || "", lat: s.lat ?? null, lon: s.lon ?? null });
  const conv = l => ({ label: l.label, mode: l.mode || "", walk: l.walk || 0, minT, tid: l.tripId || "", from: pt(l.from), to: pt(l.to) });
  const seed = a.legs.map((l, j) => { const w = a.watch?.legs?.[j];
    return w?.live ? { dep: { rt: w.dep, live: true, c: !!w.c }, arr: { rt: w.arr, live: true, c: !!w.c } } : { ...(l.from.rt ? { dep: { rt: l.from.rt } } : {}), ...(l.to.rt ? { arr: { rt: l.to.rt } } : {}) }; });
  const tail = a.until != null ? trip.legs.slice(a.until) : [], tailObs = a.until != null ? (trip.obs || []).slice(a.until) : [];
  const legs = [...trip.legs.slice(0, keep), ...a.legs.map(conv), ...tail], obs = [...(trip.obs || []).slice(0, keep), ...seed, ...tailObs];
  try { return evaluate({ ...trip, legs, obs, state: {} }, now).status; } catch { return null; }
}
const markGreen = (trip, k, list, now) => { for (const a of list || []) { const s = altStatus(trip, a.from === "start" ? -1 : a.from ?? k, a, now); a.green = s == null ? null : s === "OK" || s === "DONE"; } };

// Anschluss sicher weg (nicht der eigene Zug ausgefallen) und die nächste Möglichkeit ist derselbe Weg: still übernehmen
export function autoPick(trip, v, alt) {
  if (trip.state?.follow?.trip || trip.state?.missed || trip.state?.sos || v.phase === "done") return null;
  const k = v.transfers.findIndex(t => t.status !== "DONE" && t.status !== "OK");   // der erste Umstieg, der nicht passt (davor kann alles gut sein)
  const t = v.transfers[k];
  if (!t || trip.state?.noAuto || v.legs[k].arr.cancelled || v.legs[k].dep.cancelled) return null;
  const p = trip.state?.tr?.[k];   // kein Hin und Her: erst, wenn schon die vorige Prüfung dasselbe ergab
  // Anschluss auf dichten Stadtverkehr (Peter 19.12.): praktisch nicht mehr zu schaffen (keine Luft nach dem Fußweg) → gleich den nächsten passenden
  // einplanen – auch schon vor der Abfahrt. Sonst wie bisher: nur unterwegs und erst bei „nicht zu schaffen“.
  const cityNext = !!t.easy || (denseCity(trip.legs[k + 1], Date.parse(trip.legs[k + 1].from.rt || trip.legs[k + 1].from.plan)) && !trip.legs[k + 1].must && !isMain(trip.legs[k + 1]));
  if (cityNext && (t.status === "LOST" || t.spare < 0) && p && ["WATCH", "RISK", "LOST"].includes(p.conf)) { /* weiter unten: gleichen Weg wählen */ }
  else {
    if (v.phase !== "enroute" || t.status !== "LOST") return null;
    if (!(p && (p.conf === "LOST" || p.pend === "LOST"))) return null;
  }
  const list = alt[k] || [];
  const ok = list.map((a, i) => ({ a, i })).filter(o => !o.a.legs?.some(l => l.cancelled) && o.a.watch?.ok !== false);
  // Stadt-Anschluss: nur mit Wegen ab demselben Umstieg vergleichen – ein ganz anderer Weg ab dem Start (z. B. ICE mit anderem Ticket) ist keine Konkurrenz
  const cmp = cityNext ? ok.filter(o => o.a.from === k) : ok;
  const best = Math.min(...cmp.map(o => Date.parse(o.a.arr || o.a.dep)));
  // Ein anderer Weg ist deutlich schneller? Dann ist es eine echte Entscheidung – nicht still umstellen
  const pick = ok.filter(o => sameWay(trip, k, o.a) && Date.parse(o.a.arr || o.a.dep) <= best + 3 * MIN).sort((x, y) => Date.parse(x.a.dep) - Date.parse(y.a.dep))[0];
  return pick ? { k, idx: pick.i } : null;
}
// Sperrung aus der Meldung lesen: „… auf den Linien S1, S2 , S25 und S26 derzeit zwischen Anhalter Bahnhof und Yorckstr. unterbrochen“
export function readBlock(msgs) {
  const txt = (msgs || []).join(" ");
  const sec = /zwischen\s+(.+?)\s+und\s+(.+?)(?=\s+(?:derzeit|ist|sind|wird|werden|unterbrochen|gesperrt|eingestellt|kein|nicht)\b|[.,;:!]\s|[.,;:!]?$)/i.exec(txt);
  const ln = /Linien?\s+((?:[A-Z]{1,3}\s?\d{1,3}[A-Za-z]?(?:\s*,\s*|\s+und\s+|\s*&\s*)?)+)/.exec(txt);
  return { section: sec ? [sec[1], sec[2]].map(x => x.replace(/^(S\+U|S|U)\s+/i, "").trim()) : null,
    lines: ln ? ln[1].split(/,|\bund\b|&/).map(lineKey).filter(Boolean) : [] };
}
// Die Sperrung, die für Teilstrecke k gilt: frisch beobachtet (obs[k]: Ankunft gestrichen) oder nach einem Wechsel gemerkt (state.block, 3 Std.)
function blockOf(trip, k, now = Date.now()) {
  const cur = trip.legs[k], o = trip.obs?.[k];
  if (cur && o?.arr?.c && !o.dep?.c) { const e = o.end || {};
    return { lines: [lineKey(cur.label), ...(e.lines || [])], tid: cur.tid || "", X: stopKey(cur.to.name), E: e.name ? stopKey(e.name) : "", U: e.name ? [...(e.upto || []), stopKey(e.name)] : [] }; }
  const b = trip.state?.block;
  return b && now - (b.t || 0) < 3 * 3600e3 ? b : null;
}
export function blockedLeg(trip, k) {
  const B = blockOf(trip, k);
  if (!B) return () => false;
  const Ls = new Set(B.lines), U = B.U || [], inU = n => U.some(u => sameStopKey(u, stopKey(n)));
  // eigener Zug: nur bis zum Endpunkt (sitzen bleiben bis dorthin ist richtig, weiter nicht)
  // gleiche Linie (auch Parallellinien aus der Meldung): nicht in den gestrichenen Halt und nicht vom Abschnitt vor der Sperrung dahinter
  return l => { const to = l.to?.name, from = l.from?.name;
    if (l.tripId && B.tid && l.tripId === B.tid) return U.length ? !inU(to) : true;
    if (!Ls.has(lineKey(l.label))) return false;
    if (!U.length) return sameStopKey(stopKey(to), B.X);
    return inU(from) && (!inU(to) || sameStopKey(stopKey(to), B.X)); };
}

export async function planFromHere(env, trip, v, here, now, mode = "trip", missedIdx = 0, opts = {}) {
  const last = trip.legs[trip.legs.length - 1], own = +trip.legs[0]?.minT || 0;
  const ci = Math.max(0, v.current), waiting = mode === "next" && now < v.legs[ci].dep.rt;   // am Umstieg wartend: ab diesem Bahnhof, sofort
  const nb = Date.parse(trip.state?.notBefore || "") || 0;
  const from0 = mode === "morning" ? opts.at : mode === "cancel" ? Math.max(now, v.legs[missedIdx].dep.plan - 60 * MIN) : mode === "missed" ? now - 10 * MIN : mode === "now" || waiting ? now : mode === "next" ? Math.max(now, opts.at ?? v.legs[ci].arr.rt) : Math.max(now, v.legs[0].dep.plan - (mode === "start" ? 60 : 75) * MIN);
  const from = ["trip", "start"].includes(mode) ? Math.max(from0, nb) : from0;
  const to = placeOf(last.to) || nearestEvaByName(last.to.name);
  if (!to) return [];
  // verpasst: zählt jede Sekunde – Wege zum nächsten Umstieg gleich mitsuchen, keine Zusatzsuchen hintereinander
  const urgent = mode === "missed";
  const rjP = urgent ? missedRejoins(env, trip, v, here, now, missedIdx, own).catch(e => { console.log("Zum Umstieg:", e.message); return []; }) : null;
  const [normal, roomy, stayList] = await Promise.all([
    connections(env, here, to, from, own).catch(() => []),
    urgent ? [] : connections(env, here, to, from, Math.max(own, 5) + 7).catch(() => []),
    // unterwegs: fährt dein Zug selbst weiter? (Suche ab seiner geplanten Ankunft, sonst wäre er schon „weg“)
    mode === "next" && !waiting ? connections(env, here, to, (opts.stayAt ?? v.legs[ci].arr.plan) - MIN, 0).catch(() => []) : [],
  ]);
  if (!urgent && normal.length && normal.length < 4) {   // wenige Treffer: im nächsten Zeitfenster weitersuchen
    const lastDep = Math.max(...normal.map(c => Date.parse(c.legs[0].from.plan)));
    normal.push(...await connections(env, here, to, lastDep + MIN, own).catch(() => []));
  }
  const curLbl = trip.legs[ci]?.label.replace(/\s/g, ""), stayAt = opts.stayAt ?? v.legs[ci].arr.plan;
  // derselbe Zug, in dem du sitzt (nicht der nächste derselben Linie): Fahrt-ID oder Linie + Abfahrt zur erwarteten Zeit
  const ownTrain = l => !!l && ((l.tripId && trip.legs[ci]?.tid && l.tripId === trip.legs[ci].tid) || (l.label.replace(/\s/g, "") === curLbl && Math.abs(Date.parse(l.from.plan) - stayAt) <= 2 * MIN));
  const stays = stayList.filter(c => ownTrain(c.legs[0])).map(c => {
    // Ankunft mindestens mit der aktuellen Verspätung deines Zugs
    const d = Math.max(0, v.legs[ci].arr.delay || 0), last = c.legs[c.legs.length - 1];
    return { ...c, legs: c.legs.map((l, j) => (j === c.legs.length - 1 ? { ...l, to: { ...l.to, rt: new Date(Math.max(rtOf(l.to), Date.parse(l.to.plan) + d * MIN)).toISOString() } } : l)) };
  });
  // „Wie geplant“ nur, wenn es genau deine Bahn-Züge sind (Busse/U-Bahn davor dürfen abweichen)
  // (gleicher Zug = gleiche Linie zur gleichen geplanten Abfahrt; ein RE 1 eine Stunde früher ist eine echte Alternative)
  const depKey = l => Math.round(Date.parse((l.from || l.dep)?.plan) / MIN);
  // (ohne Bahn-Züge im Rest – nur U-Bahn/Bus –: alle Fahrten vergleichen; sonst wäre jede Verbindung „wie geplant“ und verschwände)
  const railRest = (mode === "next" ? trip.legs.slice(waiting ? ci : ci + 1) : trip.legs).some(l => l.rail || l.jid);
  const sig = legs => legs.filter(l => railRest ? l.rail !== false && (l.rail || l.jid) : !/WALK/i.test(l.mode || "")).map(l => `${l.label.replace(/\s/g, "")}@${depKey(l)}`).join("|");
  const fromIdx = mode === "missed" || mode === "cancel" || mode === "morning";   // ab einer bestimmten Teilstrecke ersetzen
  const rest = mode === "next" ? trip.legs.slice(waiting ? ci : ci + 1) : fromIdx ? trip.legs.slice(missedIdx) : trip.legs;     // unterwegs: nur der Rest der Reise zählt
  const planSig = sig(rest);
  const blocked = blockedLeg(trip, ci);   // Teilausfall im aktuellen Zug: nicht über die Sperrung
  if (trip.obs?.[ci]?.arr?.c && !urgent && [...normal, ...roomy].filter(c => !c.legs.some(blocked)).length < 2)
    normal.push(...await connections(env, here, to, from, own, false, { avoid: { label: trip.legs[ci].label, mode: trip.legs[ci].mode } }).catch(() => []));
  const seen = new Set(), all = [];
  for (const c of [...stays, ...normal, ...roomy]) {
    const key = c.legs.map(l => `${l.label}@${Date.parse(l.from.plan)}`).join("|");
    if (seen.has(key) || c.legs.some(l => l.cancelled) || c.legs.some(blocked)) continue;
    // verpasst: auch Busse von kurz vorher (evtl. verspätet) – aber nur, was laut Live-Stand noch nicht weg ist
    if (mode === "missed" && Date.parse(c.legs[0].from.rt || c.legs[0].from.plan) - (c.walkStart || 0) * MIN < now - MIN) continue;
    // nach „verpasst“: den verpassten Zug selbst nicht wieder anbieten
    if (mode === "missed" || mode === "cancel") { const m = trip.legs[missedIdx];
      if (c.legs.some(l => l.label.replace(/\s/g, "") === m.label.replace(/\s/g, "") && Math.abs(Date.parse(l.from.plan) - Date.parse(m.from.plan)) < 3 * MIN)) continue; }
    seen.add(key); all.push(c);
  }
  const toName = (last.to.name || "").replace(/\s*\(tief\)$/i, "");
  // verpasst: lieber gleich losfahren – nach Abfahrt sortieren (unter den Verbindungen, die nicht viel später ankommen)
  const byArr = all.sort((a, b) => rtOf(a.legs[a.legs.length - 1].to) - rtOf(b.legs[b.legs.length - 1].to));
  const best = byArr.length ? rtOf(byArr[0].legs[byArr[0].legs.length - 1].to) : 0;
  const pick = mode === "missed" ? byArr.filter(c => rtOf(c.legs[c.legs.length - 1].to) <= best + 30 * MIN).sort((a, b) => rtOf(a.legs[0].from) - rtOf(b.legs[0].from)).slice(0, 3) : byArr.slice(0, 3);
  const out = pick.map(c => ({
    kind: fromIdx ? "here" : planSig && sig(c.legs) === planSig ? "asplanned" : !changesFV(rest, c.legs) && rest.some(isFVLeg) ? "samefv" : "here",
    // unterwegs: ab dem nächsten Halt ersetzen; fährt der eigene Zug weiter, ist es „Sitzen bleiben“
    from: mode === "next" ? (waiting ? (ci > 0 ? ci - 1 : "start") : ci) : fromIdx && missedIdx > 0 ? missedIdx - 1 : "start", stay: mode === "next" && !waiting && ownTrain(c.legs[0]), ...(opts.cut && mode === "next" && !waiting ? { cut: opts.cut } : {}), at: mode === "next" ? (opts.cut?.name || trip.legs[ci].to.name) : mode === "morning" ? trip.legs[missedIdx - 1].to.name : "deinem Standort",
    label: c.legs.map(l => l.label).join(" → "), transfers: c.transfers, walkStart: c.walkStart || 0,
    dep: new Date(rtOf(c.legs[0].from)).toISOString(), depPlan: c.legs[0].from.plan, depPl: c.legs[0].from.track || "", firstStop: c.legs[0].from.name,
    arr: new Date(rtOf(c.legs[c.legs.length - 1].to)).toISOString(), arrPlan: c.legs[c.legs.length - 1].to.plan, minGap: Number.isFinite(minGapOf(c.legs)) ? minGapOf(c.legs) : null,
    toName, legs: c.legs, ...(c.walkEnd ? { walkEnd: c.walkEnd } : {}) }));   // Fußweg zum Ziel mitnehmen (sonst endet die Fahrt nach „Übernehmen“ an der Haltestelle)
  // verpasst: wie komme ich zu meinem nächsten geplanten Umstieg? (andere Busse/Bahnen bis dorthin, danach wie geplant)
  if (mode === "missed") {
    const rj = await rjP;
    const keyOf = legs => legs.map(l => `${l.label}@${Date.parse(l.from.plan)}`).join("|");
    const have = new Set(out.map(a => keyOf(a.legs)));
    out.unshift(...rj.filter(a => !have.has(keyOf(a.legs))).slice(0, 3));
  }
  for (const a of out) a.zb = changesFV(rest, a.legs);
  await watchAlts(env, out, now, own).catch(e => console.log("Standort beobachten:", e.message));
  markGreen(trip, ci, out, now);
  return out;
}

// Nach „Doch nicht eingestiegen“: Busse/Bahnen von hier zum nächsten Umsteigehalt deines Plans, rechtzeitig für den Anschluss
async function missedRejoins(env, trip, v, here, now, mi, own) {
  const out = [], n = trip.legs.length, need = Math.max(own, 2) * MIN, m = trip.legs[mi];
  const rs = []; for (let r = mi + 1; r < n && rs.length < 2; r++) rs.push(r);   // die nächsten zwei Umsteigehalte, gleichzeitig gesucht
  const found = await Promise.all(rs.map(r => { const to = placeOf(trip.legs[r].from); return to ? connections(env, here, to, now - 10 * MIN, own).catch(() => []) : []; }));
  for (const [k, r] of rs.entries()) {
    if (out.length >= 3) break;
    const L = trip.legs[r], vr = v.legs[r];
    if (vr.dep.cancelled || v.legs.slice(r).some(x => x.dep.cancelled || x.arr.cancelled)) continue;
    const cs = found[k];
    const ok = cs.filter(c => c.legs.length && !c.legs.some(l => l.cancelled)
        && Date.parse(c.legs[0].from.rt || c.legs[0].from.plan) - (c.walkStart || 0) * MIN >= now - MIN
        && rtOf(c.legs[c.legs.length - 1].to) + need <= vr.dep.rt
        && !c.legs.some(l => l.label.replace(/\s/g, "") === m.label.replace(/\s/g, "") && Math.abs(Date.parse(l.from.plan) - Date.parse(m.from.plan)) < 3 * MIN))
      .sort((a, b) => rtOf(a.legs[0].from) - rtOf(b.legs[0].from));
    for (const c of ok.slice(0, 3 - out.length)) {
      const gap = Math.round((vr.dep.rt - rtOf(c.legs[c.legs.length - 1].to)) / MIN), stopName = String(L.from.name || "").replace(/\s*\(tief\)$/i, "");
      out.push({ kind: "rejoin", from: mi > 0 ? mi - 1 : "start", until: r, joinLabel: L.label,
        reach: `Zu deinem ${L.label} in ${stopName} (${gap} Min. Zeit) – ab da wie geplant`,
        label: [...c.legs.map(l => l.label), L.label].join(" → "), transfers: c.transfers + 1, walkStart: c.walkStart || 0,
        dep: new Date(rtOf(c.legs[0].from)).toISOString(), depPlan: c.legs[0].from.plan, depPl: c.legs[0].from.track || "", firstStop: c.legs[0].from.name,
        arr: new Date(v.legs[n - 1].arr.rt).toISOString(), arrPlan: trip.legs[n - 1].to.plan, minGap: Math.min(gap, Number.isFinite(minGapOf(c.legs)) ? minGapOf(c.legs) : gap),
        toName: (trip.legs[n - 1].to.name || "").replace(/\s*\(tief\)$/i, ""), legs: c.legs });
    }
  }
  return out;
}

// Teilstrecken-Suche: von „from“ zu einem späteren Abfahrtsbahnhof r deines Plans, rechtzeitig vor dessen Zug –
// danach geht es mit deinen gebuchten Zügen weiter (gut für den Sparpreis, die Fernzüge bleiben gleich).
async function rejoinAlts(env, trip, v, fromPt, fromMs, r0, own, before) {
  const n = trip.legs.length, out = [], need = Math.max(own, 3) * MIN;
  const rs = []; for (let r = Math.max(1, r0); r < n && rs.length < 3; r++) if (trip.legs[r].from.eva || trip.legs[r].from.lat != null) rs.push(r);
  await Promise.all(rs.map(async r => {
    const L = trip.legs[r], vr = v.legs[r];
    if (vr.dep.cancelled || v.legs.slice(r).some(x => x.dep.cancelled || x.arr.cancelled)) return;
    // Rest deines Plans muss selbst noch klappen (spätere Umstiege nicht schon verloren)
    if (v.transfers.slice(r).some(t => t.status === "LOST")) return;
    const to = placeOf(L.from); if (!to || (fromPt.eva && to.eva === fromPt.eva)) return;
    const deadline = vr.dep.rt - need;
    if (deadline <= fromMs) return;
    const cs = await connections(env, fromPt, to, fromMs, own).catch(e => { console.log("Teilstrecke:", e.message); return []; });
    const ok = cs.filter(c => c.legs.length && !c.legs.some(l => l.cancelled) && rtOf(c.legs[c.legs.length - 1].to) <= deadline
      && !c.legs.some(l => l.label.replace(/\s/g, "") === L.label.replace(/\s/g, "")))
      .sort((a, b) => Date.parse(b.legs[0].from.plan) - Date.parse(a.legs[0].from.plan));
    const junction = c => Math.round((vr.dep.rt - rtOf(c.legs[c.legs.length - 1].to)) / MIN);
    for (const c of ok.slice(0, 2)) out.push({ c: { legs: c.legs, transfers: c.legs.length - 1 + (n - r), dep: c.legs[0].from.plan, ...(before && c.walkStart ? { walkStart: c.walkStart } : {}) }, arr: v.legs[n - 1].arr.rt + (v.legs[n - 1].walkTo ? (v.legs[n - 1].walkEnd || 0) * MIN : 0),
      minGap: Math.min(minGapOf(c.legs), junction(c)), until: r, joinLabel: L.label, arrPlan: trip.legs[n - 1].to.plan,
      reach: `${L.label} in ${String(L.from.name || "").replace(/\s*\(tief\)$/i, "")} erreicht (${junction(c)} Min. Zeit) – ab da wie geplant` });
  }));
  return out;
}

async function planToMust(env, trip, v, k, mi, now, own) {
  const must = trip.legs[mi], before = now < v.legs[0].dep.rt - MIN;
  const fromEva = before ? placeOf(trip.legs[0].from) : placeOf(trip.legs[k].to);
  if (!fromEva || (fromEva.eva && fromEva.eva === must.from.eva)) return [];
  const deadline = v.legs[mi].dep.rt - Math.max(own, 3) * MIN;             // spätestens hier am Bahnsteig des Pflichtzugs
  const startMs = before ? Math.max(now + 2 * MIN, v.legs[0].dep.plan - 60 * MIN, Date.parse(trip.state?.notBefore || "") || 0) : Math.max(now, v.transfers[k].arrRt + 3 * MIN);
  const current = trip.legs.slice(before ? 0 : k + 1, mi).map(l => `${l.label}@${Date.parse(l.from.plan)}`).join("|");
  const cs = await connections(env, fromEva, must.from.eva, startMs, own);
  return cs.filter(c => !c.legs.some(l => l.cancelled) && Date.parse(c.legs[c.legs.length - 1].to.rt || c.arr) <= deadline)
    .filter(c => c.legs.map(l => `${l.label}@${Date.parse(l.from.plan)}`).join("|") !== current)
    .sort((x, y) => Date.parse(y.dep) - Date.parse(x.dep)).slice(0, 2)            // möglichst spät los, aber rechtzeitig
    .map(c => ({ kind: "must", minGap: Number.isFinite(minGapOf(c.legs)) ? minGapOf(c.legs) : null, from: before ? "start" : k, until: mi, at: before ? v.legs[0].dep.name : v.transfers[k].at, label: `${c.legs.map(l => l.label).join(" → ")} → ${must.label}`,
      transfers: c.transfers + 1, dep: new Date(rtOf(c.legs[0].from)).toISOString(), depPlan: c.legs[0].from.plan, depPl: c.legs[0].from.track || "", arr: trip.legs[trip.legs.length - 1].to.plan,
      toName: (trip.legs[trip.legs.length - 1].to.name || "").replace(/\s*\(tief\)$/i, ""), reach: `${must.label} in ${must.from.name} erreicht`, legs: c.legs }));
}
const nearestEvaByName = name => searchStationsSync(name)?.[0]?.eva || "";
const isFVLeg = l => /^(ICE|IC|EC|ECE|ICD|RJX?|NJ|EN|TGV|EST|D)\s?\d/i.test(String(l?.label || ""));
const placeOf = s => (s?.eva ? { eva: s.eva, lat: s.lat, lon: s.lon } : s?.lat != null && s?.lon != null ? { lat: s.lat, lon: s.lon } : null);

// Bewertung + Plan B + Meldungen für eine Reise (nach dem Beobachten)
// Teilausfall: Zug fährt los, aber die Ankunft am Umsteige-/Zielbahnhof ist gestrichen → wo endet er? (letzter Halt, der noch bedient wird)
// Nächster Halt, an dem du aus dem aktuellen Fahrzeug aussteigen kannst (noch nicht erreicht, nicht gestrichen, nicht hinter einem Teilausfall).
// null: unbekannt oder schon der geplante Ausstieg – dann gilt der bisherige Weg (ab dem Ende der Teilstrecke).
// „Woanders?“ (Thomas, 16.12.: in Treptower Park in die Ringbahn statt in die S 85 gestiegen, in Gesundbrunnen ausgestiegen):
// Liegt der Standort weit weg von dem Ort, an dem man laut Plan gerade sein müsste? Nur Entfernungen, nichts wird gespeichert.
const kmXY = (p, o) => ({ x: (p.lon - o.lon) * 111.32 * Math.cos(o.lat * Math.PI / 180), y: (p.lat - o.lat) * 110.57 });
function distKm(p, a, b = a) {
  const A = kmXY(a, p), B = kmXY(b, p), dx = B.x - A.x, dy = B.y - A.y, L = dx * dx + dy * dy;
  const u = L ? Math.max(0, Math.min(1, -(A.x * dx + A.y * dy) / L)) : 0;
  return Math.hypot(A.x + u * dx, A.y + u * dy);
}
// Begleiter aus der Ferne: Standort weit weg von der ganzen Strecke (z. B. du verfolgst die Fahrt deiner Freundin von zu Hause) –
// dann ist dein Standort für diese Fahrt bedeutungslos: kein „woanders“, keine Wege ab deinem Standort. Wer mitfährt, ist nie so weit weg.
export const FAR_KM = 50;
export function farFrom(trip, pos) {
  const P = s => (s && s.lat != null && s.lon != null ? { lat: +s.lat, lon: +s.lon } : null);
  let d = Infinity, any = false;
  for (const l of trip.legs || []) { const a = P(l.from), b = P(l.to); if (a || b) { any = true; d = Math.min(d, distKm(pos, a || b, b || a)); }
    const w = P(l.walkTo); if (w) d = Math.min(d, distKm(pos, w)); }
  return any && d > FAR_KM;
}
export async function whereCheck(env, trip, v, pos, now) {
  if (v.phase !== "enroute") return { off: false };
  if (farFrom(trip, pos)) return { off: false, far: true };
  const ci = Math.max(0, v.current), leg = trip.legs[ci], lv = v.legs[ci];
  const P = s => (s && s.lat != null && s.lon != null ? { lat: +s.lat, lon: +s.lon } : null);
  // Orte, an denen man gerade sein darf: Umstiegs- und Zielhalte immer (wer früher dort ist, ist nicht falsch)
  const ok = [P(leg.to), P(trip.legs[ci + 1]?.from), P(trip.legs[trip.legs.length - 1].walkTo), P(trip.legs[trip.legs.length - 1].to)].filter(Boolean);
  let d = Math.min(...ok.map(q => distKm(pos, q)), Infinity), tol = 0.5;
  if (now < lv.dep.rt) d = Math.min(d, P(leg.from) ? distKm(pos, P(leg.from)) : Infinity);   // wartet am Einstieg
  else {
    // unterwegs: Abschnitt der Strecke, auf dem der Zug laut Plan/Live gerade ist (± 5 Min.)
    const stops = leg.tid ? await tripStops(env, leg.tid, Date.parse(leg.from.plan) - MIN).catch(() => []) : [];
    // Zeit je Halt: Live-Zeit, wenn es eine gibt – sonst Plan plus die Verspätung der Fahrt (nicht beides addieren)
    const pts = [{ ...P(leg.from), t: lv.dep.rt }, ...stops.filter(s => s.lat != null).map(s => ({ lat: +s.lat, lon: +s.lon, t: s.rt && s.rt !== s.plan ? Date.parse(s.rt) : Date.parse(s.plan) + (lv.arr.delay || 0) * MIN })), { ...P(leg.to), t: lv.arr.rt }].filter(p => p.lat != null);
    // Irgendwo auf der eigenen Linie (z. B. im Tunnel, Zug später als gedacht): nicht „woanders“ (Mara-Test: U 7 bei Yorckstr.)
    if (pts.length >= 2) { let dl = Infinity; for (let j = 0; j + 1 < pts.length; j++) dl = Math.min(dl, distKm(pos, pts[j], pts[j + 1])); if (dl <= 0.8 + Math.min(0.3, (pos.acc || 0) / 1000)) return { off: false, d: Math.round(dl * 100) / 100, line: true }; }
    // In der U-Bahn ist der Standort oft alt oder grob: nur mit sehr genauer Position „woanders“ melden
    if (/SUBWAY/.test(leg.mode || "") && (pos.acc || 0) > 60) return { off: false };
    if (stops.length) {
      const i0 = Math.max(0, pts.findIndex(p => p.t >= now - 5 * MIN) - 1), i1 = pts.findIndex(p => p.t > now + 5 * MIN);
      const seg = pts.slice(i0, i1 < 0 ? pts.length : i1 + 1);
      for (let j = 0; j + 1 < seg.length; j++) d = Math.min(d, distKm(pos, seg[j], seg[j + 1]));
      if (seg.length === 1) d = Math.min(d, distKm(pos, seg[0]));
      tol = 0.8;
    } else if (pts.length >= 2) { d = Math.min(d, distKm(pos, pts[0], pts[pts.length - 1])); tol = 2; }   // ohne Zwischenhalte: grob
    else return { off: false };
  }
  return { off: d > tol + Math.min(0.3, (pos.acc || 0) / 1000), d: Math.round(d * 100) / 100, tol };
}

// delay: was wir über die Verspätung dieses Zugs wissen (Minuten). Hinkt die Live-Zeit eines Halts hinterher, zählt mindestens Plan + Verspätung –
// sonst bietet „Ab nächstem Halt“ einen Bahnhof an, an dem du längst vorbei bist (Thomas 17.12.: „Treptower Park ist längst Geschichte“).
export async function nextHalt(env, trip, ci, now, delay = 0) {
  const leg = trip.legs[ci], end = trip.obs?.[ci]?.arr?.c && trip.obs[ci].end?.name ? trip.obs[ci].end : null;
  const toMs = Date.parse(end?.plan || leg.to.plan), exp = s => Math.max(Date.parse(s.rt || s.plan), Date.parse(s.plan) + Math.max(0, delay) * MIN);
  if (leg.tid) {
    const stops = await tripStops(env, leg.tid, Date.parse(leg.from.plan) + 30e3).catch(() => null) || [];
    const x = stops.find(s => !s.cancelled && Date.parse(s.plan) <= toMs + 30e3 && exp(s) > now + MIN);   // mindestens 1 Min. zum Aussteigen
    if (x && Date.parse(x.plan) < Date.parse(leg.to.plan) - 30e3) return { name: x.name, eva: x.eva || "", lat: x.lat ?? null, lon: x.lon ?? null, plan: x.plan, rt: new Date(exp(x)).toISOString(), platform: x.track || "" };
  }
  return end ? { name: end.name, eva: end.eva || "", lat: end.lat ?? null, lon: end.lon ?? null, plan: end.plan, rt: end.rt || end.plan, platform: "" } : null;
}

export async function findEnds(env, trip, now) {
  for (const [i, leg] of trip.legs.entries()) {
    const o = trip.obs?.[i];
    if (!o?.arr?.c || o.dep?.c) { if (o?.end) delete o.end; continue; }
    const rb = readBlock(o.arr.msgs);   // Meldung: welcher Abschnitt, welche Linien
    if (!leg.tid) { o.end = { ...(o.end?.name ? o.end : {}), t: o.end?.t || now, lines: rb.lines }; continue; }
    if (o.end?.t && now - o.end.t < (o.end.guess ? 5 : 10) * MIN) continue;
    if (budgetLeft() < 20) continue;
    const to = Date.parse(leg.to.plan), stops = await tripStops(env, leg.tid, Date.parse(leg.from.plan) + 30e3).catch(() => null);
    if (!stops) continue;
    const on = stops.filter(x => Date.parse(x.plan) <= to + 30e3), dest = on[on.length - 1];
    let lastOk = [...on].reverse().find(x => !x.cancelled && Date.parse(x.plan) < to - 30e3), from = "data";
    if (!dest?.cancelled) {
      // Steht in der Meldung „zwischen A und B“, endet der Zug am ersten der beiden Halte auf seinem Weg – sonst höchstens am Halt davor
      const hit = rb.section ? on.find(x => Date.parse(x.plan) < to - 30e3 && rb.section.some(n => sameStopKey(stopKey(x.name), stopKey(n)))) : null;
      if (hit) { lastOk = hit; from = "msg"; } else from = "guess";
    }
    // Bestätigen die Fahrplandaten (oder die Meldung) den Endpunkt, steht er fest. Sonst (gemeldet ist nur „Ankunft gestrichen“)
    // kommt der Zug höchstens bis zum Halt davor – von dort aus sucht Plan B, nicht ab dem unerreichbaren Halt.
    // upto: alle Halte bis zum Endpunkt – dieselbe Linie darf nur innerhalb dieses Abschnitts als Möglichkeit vorkommen
    const upto = lastOk ? [leg.from.name, ...on.filter(x => Date.parse(x.plan) <= Date.parse(lastOk.plan)).map(x => x.name)].map(stopKey).filter(Boolean) : [];
    o.end = lastOk ? { name: lastOk.name, eva: lastOk.eva || "", lat: lastOk.lat, lon: lastOk.lon, plan: lastOk.plan, rt: lastOk.rt || lastOk.plan, t: now, upto, lines: rb.lines, ...(from === "guess" ? { guess: true } : {}) } : { t: now, lines: rb.lines };
  }
}

// Nach einem Wechsel wegen einer Sperrung: ist die Strecke wieder frei und der alte Weg noch zu schaffen – und spürbar schneller?
// Nur dann einmal Bescheid geben (mit „Zurück zum alten Weg“). Sonst still. Prüft höchstens alle 4 Min., solange du noch im selben Zug sitzt.
async function backCheck(env, trip, v, st, now) {
  const b = st.block, snap = st.first?.legs?.length ? st.first : st.undo;
  if (!b || b.k == null || !snap?.legs?.length || now - (b.t || 0) > 3 * 3600e3 || st.back) return null;
  if (now - (st.backChk || 0) < 4 * MIN || budgetLeft() < 30) return null;
  st.backChk = now;
  const k = b.k, ol = snap.legs[k], ci = Math.max(0, v.current), cur = trip.legs[ci];
  // noch im Zug, der früher zum alten Umstieg gefahren wäre, und noch nicht an deinem neuen Ausstieg
  if (!ol || !cur || !((ol.tid && cur.tid === ol.tid) || cur.label === ol.label) || now > v.legs[ci].arr.rt - MIN) return null;
  const fresh = await busLive(env, ol, now, new Map(), snap.obs?.[k] || {}).catch(() => null);
  if (!fresh?.arr || fresh.arr.c || !fresh.arr.live) return null;   // Ankunft am alten Umstieg wieder da – und live bestätigt
  const okObs = { ...(snap.obs?.[k] || {}), ...(fresh.dep ? { dep: fresh.dep } : {}), arr: fresh.arr }; delete okObs.end;
  const ov = evaluate({ ...trip, legs: snap.legs, obs: snap.legs.map((_, i) => (i === k ? okObs : snap.obs?.[i] || {})), state: {} }, now);
  if (ov.transfers.some(t => t.status === "LOST" || t.status === "RISK")) return null;
  const oldArr = ov.legs[ov.legs.length - 1].arr.rt, curArr = v.legs[v.legs.length - 1].arr.rt;
  if (oldArr > curArr - 5 * MIN) return null;   // bringt nichts Spürbares
  const via = String(ol.to.name || "").replace(/^(S\+U|S|U)\s+/, "").replace(/\s*\(Berlin\)$/, "");
  st.back = { at: now, k, obs: okObs, via, arr: new Date(oldArr).toISOString(), cur: new Date(curArr).toISOString() };
  count("back_ok");
  return { title: `✅ Strecke wieder frei – dein alter Weg geht`, body: `Über ${via} bist du ca. ${hmB(new Date(oldArr).toISOString())} da statt ${hmB(new Date(curArr).toISOString())}. Tippe, um zurückzuwechseln.`, tag: `${trip.id}-back`, urgent: true };
}

// Umstiegszeiten lernen (Stufe 5): knappe Umstiege anonym festhalten – Bahnhof, Linienart, Gleise, Minuten, geschafft?
// Ohne Person, Gerät, Konto oder Fahrt; nur der Tag. „Verpasst“ kommt aus „Doch nicht eingestiegen?“, sonst gilt ein Umstieg
// 10 Min. nach der Abfahrt als geschafft (wer ihn verpasst, sucht meist neu – das ist dann ein „miss“).
export async function xfLog(env, trip, v, prev, now) {
  if (trip.state?.follow?.trip) return null;
  const xf = { ...(prev.xf || {}) }; let changed = false;
  for (const [k, t] of v.transfers.entries()) {
    if (xf[k] || t.gap > 6 || !t.samePlace) continue;
    const miss = prev.missed?.i === k + 1;
    if (!miss && !(t.status === "DONE" && now > t.depRt + 10 * MIN)) continue;
    xf[k] = 1; changed = true;
    const clip = n => Math.max(-99, Math.min(99, Math.round(n)));
    await db.insert(env, "rb_xfer", { day: new Date(now).toISOString().slice(0, 10), st: stopKey(t.at).slice(0, 60), fm: lineKind(v.legs[k]), tm: lineKind(v.legs[k + 1]),
      pl: t.arrPl && t.depPl ? `${t.arrPl}>${t.depPl}`.slice(0, 20) : "", plan_gap: clip(t.planGap), gap: clip(t.gap), res: miss ? "miss" : "ok" }).catch(e => console.log("Umstiegszeit:", e.message));
    count("xf_log");
  }
  return changed ? xf : null;
}

// „Ich bleibe drin“ (Thomas 17.12.): Daten sagen, der Zug endet vorher – du hörst keine Durchsage und bleibst sitzen.
// Für diese Fahrt (Linie + geplante Abfahrt) zählt die gestrichene Ankunft dann nicht mehr; die Zeiten bleiben live.
export const stayKey = l => `${String(l.label).replace(/\s/g, "")}@${Date.parse(l.from.plan)}`;
export function keepStay(trip) {
  const st = trip.state?.stay; if (!st) return false;
  let ch = false;
  trip.legs.forEach((l, i) => { const o = trip.obs?.[i];
    if (st[stayKey(l)] && o?.arr?.c && !o.dep?.c) { o.arr = { ...o.arr, c: false }; delete o.end; ch = true; } });
  if (ch && trip.state.block != null && trip.legs[trip.state.block.k] && st[stayKey(trip.legs[trip.state.block.k])]) trip.state = { ...trip.state, block: null };
  return ch;
}
export async function assess(env, trip, now, cache, opts = {}) {
  keepStay(trip);
  await findEnds(env, trip, now).catch(e => console.log("Teilausfall:", e.message));
  let v = evaluate(trip, now);
  const prev = { ...(trip.state || {}) }, alt = { ...(prev.alt || {}) }, altAt = { ...(prev.altAt || {}) }, altSt = { ...(prev.altSt || {}) };
  const firstDep = v.legs[0].dep.rt;
  for (const t of v.transfers) {
    const k = v.transfers.indexOf(t);
    const acute = t.status === "RISK" || t.status === "LOST" || t.status === "WATCH";
    // Schon im Fahrplan knapp: ab 4 Std. vor Reisebeginn Ausweichmöglichkeiten bereithalten und beobachten
    const calm = t.status === "OK" && t.tightPlan && firstDep - now < 4 * 3600e3;
    // Weit vor der Reise gibt es noch keine Echtzeit: Ausweichsuchen erst ab 4 Std. vorher (spart Abfragen)
    if ((acute && firstDep - now < 4 * 3600e3) || calm) {
      // je näher und je kritischer, desto öfter (Alternativen werden dabei auch mit Echtzeit geprüft)
      // Gefundene Möglichkeiten werden ohnehin live mitgeprüft (DB-Tafeln) – neu gesucht wird seltener, um Transitous zu schonen.
      // Heute geht nichts mehr (alles über Nacht): daran ändert sich so schnell nichts.
      const has = alt[k]?.length > 0, night = t.status === "LOST" && has && overnight(alt[k], v.bookedArr);
      // ruhig, aber knapp geplant: je weiter weg die Abfahrt, desto seltener (mehr als 2 Std. vorher: alle 30 Min.)
      const calmEvery = t.arrRt - now < 90 * MIN ? 10 : firstDep - now > 2 * 3600e3 ? 30 : 20;
      let every = night ? 30 : t.status === "LOST" ? (has ? 8 : 4) : t.status === "RISK" ? (has ? 8 : 5) : calmEvery;
      if (SAVE && t.status !== "LOST") every *= 2;
      const woke = acute && alt[k]?.length && alt[k].every(a => !a.watch) && alt[k].some(a => a.legs?.length && Date.parse(a.depPlan || a.dep) - now <= 3 * 3600e3);   // eben noch ruhig (ohne Live), jetzt eng → sofort live prüfen
      const changed = altSt[k] !== t.status || (trip.obs?.[k]?.end?.name || "") !== (prev.endAt?.[k] || "");   // Lage verändert (z. B. gefährdet → klappt nicht, Zug endet vorher): gleich neu suchen
      // Schonbetrieb: ruhige Umstiege mit vorhandenen Möglichkeiten nicht neu suchen – die vorhandenen werden live weiter geprüft
      // … aber nur, solange noch eine davon erreichbar ist (sonst stünden nur abgefahrene Möglichkeiten da)
      const spare = SAVE && calm && has && !woke && !changed && alt[k].some(a => Date.parse(a.depPlan || a.dep) > now + 2 * MIN);
      if (spare && now - (altAt[k] || 0) > every * MIN) count("pb_save");
      if (!spare && (!alt[k] || woke || changed || now - (altAt[k] || 0) > every * MIN)) { try { count("pb_auto"); alt[k] = await planB(env, trip, v, k, now); altAt[k] = now; altSt[k] = t.status;
        if (trip.ticket === "dticket") alt[k] = alt[k].filter(a => !(a.legs || []).some(isFVLeg)); /* Deutschlandticket: kein Fernverkehr vorschlagen */ } catch (e) { console.log("Plan B:", e.message); } }
    } else if (t.status === "OK" || t.status === "DONE") { delete alt[k]; delete altAt[k]; delete altSt[k]; }
  }
  // Anschluss weg, nächste Möglichkeit ist derselbe Weg (spätere S 2 vom selben Bahnsteig): still übernehmen, eine kurze Meldung
  const ap = opts.auto ? autoPick(trip, v, alt) : null;
  if (ap) try {
    const old = v.legs[ap.k + 1];
    trip.state = { ...prev, alt, altAt, altSt };
    await adopt(env, trip, ap.k, ap.idx);
    trip._legsDirty = true;
    const nv = evaluate(trip, now), nl = nv.legs[ap.k + 1], z = nv.legs[nv.legs.length - 1];
    const same = nl.dep.platform && old.dep.platform && String(nl.dep.platform) === String(old.dep.platform);
    trip.state = { ...trip.state, auto: { at: now, k: ap.k, was: hmB(old.dep.plan), label: nl.label }, status: nv.status, at: now };
    count("auto_same");
    const pl = nl.dep.platform ? `${same ? (isStreet(nl) ? "Gleicher " : "Gleiches ") : ""}${platWord(nl, nl.dep.platform)}` : "";
    const fem = femLine(nl);   // die S 2 / die U 7 / die Tram – der Bus / der RE
    return { v: nv, msgs: [{ title: `🔄 ${fem ? "Deine" : "Dein"} ${nl.label} ist jetzt ${fem ? "die" : "der"} um ${hmB(nl.dep.plan)}`,
      body: `${fem ? "Die" : "Den"} um ${hmB(old.dep.plan)} schaffst du nicht.${pl ? ` ${pl}.` : ""} An ${shortName(z.arr.name)} ca. ${hmB(z.arr.rt)}.`, tag: `${trip.id}-auto` }] };
  } catch (e) { console.log("Automatisch umstellen:", e.message); trip.state = prev; }
  // Ausfall ohne Umstieg dahinter (z. B. nur ein Zug): selbst die nächsten Möglichkeiten ab dieser Station suchen
  let here = prev.here;
  if (v.legCancel != null && v.phase !== "done" && !v.transfers.some(t => t.reason === "cancel" && alt[v.transfers.indexOf(t)]?.length)) {
    const ci = v.legCancel, fresh = here?.mode === "cancel" && here.idx === ci && now - here.at < 10 * MIN;
    const st = placeOf(trip.legs[ci].from) || (trip.legs[ci].from.lat != null ? { lat: trip.legs[ci].from.lat, lon: trip.legs[ci].from.lon, name: trip.legs[ci].from.name } : null);
    if (!fresh && st) { try { here = { mode: "cancel", idx: ci, at: now, list: await planFromHere(env, trip, v, st, now, "cancel", ci) }; } catch (e) { console.log("Ausfall-Suche:", e.message); } }
  }
  const d0 = diff(trip, v, { ...prev, alt }, now), state = d0.state;
  // „Zug verpasst“: du kümmerst dich gerade selbst darum. (Zeitfenster: die nächste Fahrt wird automatisch überwacht, mit Meldungen)
  const msgs = prev.missed ? [] : d0.msgs;
  const backMsg = await backCheck(env, trip, v, prev, now).catch(e => (console.log("Alter Weg:", e.message), null));
  if (backMsg) msgs.push(backMsg);
  const endAt = Object.fromEntries((trip.obs || []).map((o, i) => [i, o?.end?.name || ""]).filter(([, n]) => n));
  const xf = opts.auto ? await xfLog(env, trip, v, prev, now).catch(e => (console.log("Umstiegszeit:", e.message), null)) : null;
  // „Dein Anschluss in Zahlen“: bei regelmäßigen Fahrten merken, wie kritisch es wurde (ab 30 Min. vor der Abfahrt – vorher sind Prognosen zu wackelig)
  let wst = prev.wst || 0, wstAt = prev.wstAt || "";
  if (prev.routine && v.legs[0].dep.rt - now < 30 * MIN && v.phase !== "done") {
    const sv = v.status === "LOST" ? 3 : v.status === "RISK" ? 2 : 0;
    if (sv > wst) { wst = sv; const tt = v.transfers.find(x => x.status === v.status); wstAt = String(tt?.at || "").slice(0, 60); }
  }
  trip.state = { ...prev, ...state, alt, altAt, altSt, here, endAt, status: v.status, at: now, ...(xf ? { xf } : {}), ...(wst ? { wst, wstAt } : {}) };   // übrige Merker (z. B. undo, geo, bind…) behalten
  const last = v.legs[v.legs.length - 1];
  // Anschluss geplatzt und nichts übernommen: 30 Min. nach der Ankunft nicht mehr weiter prüfen (Thomas 17.12.: lief noch eine Stunde später)
  if ((v.phase === "done" && now > last.arr.rt + 30 * MIN) || (v.status === "LOST" && now > last.arr.rt + 30 * MIN) || now > last.arr.rt + 4 * 3600e3) trip.active = false;
  // Fahrt vorbei: Ergebnis im Verlauf der regelmäßigen Fahrt festhalten („Dein Anschluss in Zahlen“) – hier, damit es auch bei
  // einer Prüfung aus der App gilt (danach lädt der Prüflauf die Fahrt nicht mehr)
  if (!trip.active && trip.state.routine && !trip.state.hst) {
    await histLog(env, trip, now).catch(e => { console.log("Verlauf:", e.message); count("hist_err"); });
    trip.state = { ...trip.state, hst: 1 };
  }
  trip.ends_at = new Date(last.arr.rt).toISOString();
  return { v, msgs };
}

// Gleichzeitig in der App geändert (z. B. Verbindung übernommen)? Dann nicht mit dem älteren Stand überschreiben (16.12.: neue Teilstrecken mit alten Live-Werten → „–47“)
const saveTrip = async (env, t) => { const at = new Date().toISOString();
  const ok = await db.updateIf(env, "rb_trips", t.id, { obs: t.obs, state: t.state, active: t.active, ends_at: t.ends_at, ...(t._legsDirty ? { legs: t.legs } : {}), updated_at: at }, t.updated_at);
  if (ok) t.updated_at = at; else { count("save_conflict"); console.log("Fahrt", t.id, "wurde inzwischen geändert – nicht überschrieben"); } };
// Live-Werte gehören zu den Teilstrecken: mehr Werte als Teilstrecken = durcheinander (alte Verbindung) → neu beobachten
function fixObs(t) { if ((t.obs || []).length > t.legs.length) { t.obs = []; t._dirty = true; count("obs_reset"); } }

// Gespeicherte Reisen einmal nachbessern: nicht eine Station zu früh aussteigen und laufen, wenn derselbe Bus weiterfährt
async function sitStill(env, t, now) {
  if (t.state?.rideOn || !t.legs?.length || Date.parse(t.legs[0].from.plan) < now) return;
  const pseudo = { legs: t.legs.map(l => ({ ...l, tripId: l.tid || "", walk: l.walk || 0 })) };
  await rideOn(env, [pseudo], +t.legs[0].minT || 0);
  pseudo.legs.forEach((p, i) => { if (!p.rideOn) return;
    const { tripId, rideOn: _r, ...l } = p; t.legs[i] = { ...t.legs[i], walk: l.walk, to: { ...t.legs[i].to, name: l.to.name, lat: l.to.lat, lon: l.to.lon, stopId: l.to.stopId || "", plan: l.to.plan, platform: "", eva: "" } };
    if (t.obs?.[i]) t.obs[i] = { ...t.obs[i], arr: undefined };
    t._legsDirty = true; });
  t.state = { ...(t.state || {}), rideOn: true };
}

// Bahn-Teilstrecken ohne DB-Fahrtkennung (z. B. aus einem Ticket für in ein paar Tagen) nachträglich verknüpfen,
// sobald die Abfahrt weniger als 6 Std. entfernt ist – höchstens alle 30 Min. je Teilstrecke
const RAILY = /^(ICE|IC|EC|ECE|RJX?|NJ|EN|FLX|TGV|IRE|RE|RB|S|MEX|FEX|HBX|ERB|NWB|ME|BRB|ALX|ODEG|STB)\b/i;
export async function bindLate(env, trip, now, cache) {
  let changed = false;
  for (let i = 0; i < trip.legs.length; i++) {
    const l = trip.legs[i], dep = Date.parse(l.from.plan), key = `bind${i}`;
    // Auch Züge aus Plan B / Transitous ohne DB-Nummer nachträglich zuordnen – bis zur Ankunft, nicht nur vor der Abfahrt
    const noLine = /^(\?|Zug)?$/.test(String(l.label || "").trim()) && !/BUS|COACH|TRAM|SUBWAY|FERRY/.test(l.mode || "");   // Zug ohne Linienangabe: Linie aus der Abfahrtstafel holen
    if (l.jid || (!RAILY.test(l.label) && !noLine) || dep - now > 6 * 3600e3 || Date.parse(l.to.plan) < now) continue;
    if (!l.from.eva && l.from.lat == null) continue;
    if (now - (trip.state?.[key] || 0) < 15 * MIN) continue;
    trip.state = { ...(trip.state || {}), [key]: now };
    const num = (l.label.match(/(\d{2,6})\s*$/) || [])[1] || "";
    const r = await resolveLeg(env, { rail: !noLine, label: noLine ? "Zug" : l.label, num, line: noLine ? "" : l.label.replace(/\s+/g, ""), mode: noLine ? "OTHER" : l.mode || "RAIL",
      from: { ...l.from, track: l.from.platform }, to: { ...l.to, track: l.to.platform } }, cache).catch(() => null);
    if (r?.jid) { trip.legs[i] = { ...l, jid: r.jid, label: r.label, ...(noLine && r.mode ? { mode: r.mode } : {}), from: { ...l.from, eva: r.from.eva, name: r.from.name, plan: r.from.plan, platform: r.from.platform },
      to: { ...l.to, eva: r.to.eva || "", ...(r.to.eva ? { name: r.to.name } : { abroad: true }), plan: r.to.plan, platform: r.to.platform, estimated: false } }; changed = true; }
    // Was die Bahn beim Zuordnen schon wusste (z. B. Verspätung bei der Abfahrt), gleich übernehmen
    if (r?.jid && r.live?.dep?.rtKnown) { trip.obs = trip.obs || []; const o = trip.obs[i] || {};
      if (!o.dep?.rt) trip.obs[i] = { ...o, dep: { rt: r.live.dep.rt, pl: r.live.dep.pl, c: !!r.live.dep.c, t: now, live: true } }; trip._dirty = true; }
  }
  if (changed) trip._legsDirty = true;
  return changed;
}

// Mehrere Meldungen einer Fahrt aus demselben Durchlauf → eine Mitteilung (die wichtigste oben, der Rest darunter)
// Art einer Mitteilung (für die Statistik)
export function pushKind(m) {
  const t = String(m.title || "");
  if (/^❌/.test(t)) return /fällt aus|kommt nicht bis/.test(t) ? "ausfall" : "verpasst";
  if (/^🌙/.test(t)) return "verpasst";
  if (/^⚠️ Umstieg in .* wird knapp/.test(t) && m.silent) return "knapp";   // knapp, gleicher Weg danach: nur Hinweis
  if (/^⚠️/.test(t)) return "gefaehrdet";
  if (/^(✅|↩️)/.test(t)) return "entwarnung";
  if (/^🔀/.test(t)) return "gleis";
  if (/^🚆/.test(t)) return "verspaetung";
  if (/^🚧/.test(t)) return "stoerung";
  if (/^🎫/.test(t)) return "zugbindung";
  if (/^Gleich /.test(t)) return "aussteigen";
  if (/^🔄 Dein/.test(t)) return "umgestellt";
  return "sonst";
}
export function bundle(msgs) {
  if (msgs.length === 1) return msgs[0];
  const list = [...msgs].sort((x, y) => (y.urgent ? 1 : 0) - (x.urgent ? 1 : 0)), top = list[0];
  // Weiteres nur als Stichwort – die Mitteilung bleibt kurz (Einzelheiten in der App)
  const rest = list.slice(1, 4).map(m => m.title.replace(/^\P{L}+/u, "")).join(" · ");
  return { ...top, body: `${top.body} Außerdem: ${rest}.`.slice(0, 400), urgent: list.some(m => m.urgent) };
}

// Cron: jede Minute
export async function runMonitor(env, now = Date.now()) {
  budgetStart(env);
  try { return await runMonitor0(env, now); } finally { budgetEnd(); }   // auch nach einem Fehler: App-Anfragen nie begrenzen
}
async function runMonitor0(env, now) {
  BUSY = vbbBusy(env); if (BUSY) count("vbbh_slow");
  SAVE = BUSY || motisStrained(now) || await vbbStrained(now).catch(() => false); if (SAVE) count("run_save");
  // Regelmäßige Fahrten: fällige Reisen anlegen, bevor überwacht wird
  const rMsgs = await makeDue(env, now, (opts, own) => watchAlts(env, opts, now, own || 0)).catch(e => { console.log("Regelmäßig:", e.message); return []; });
  const trips = await db.activeTrips(env), cache = new Map();
  for (const t of trips) await bindLate(env, t, now, cache).catch(() => {});
  for (const t of trips) await sitStill(env, t, now).catch(() => {});
  for (const t of trips) fixObs(t);
  // Mitverfolgte Fahrten (über einen Live-Link) fragen nichts selbst ab: sie übernehmen Stand und Verbindung vom Original
  const followers = trips.filter(t => t.state?.follow?.trip);
  const checks = trips.filter(t => !t.state?.follow?.trip).flatMap(t => dueChecks(t, now)).sort((a, b) => a.dist - b.dist).slice(0, 24);
  await observe(env, checks, now, cache);
  const out = new Map(), fMsgs = new Map();
  for (const f of followers) { const m = await followSync(env, f, trips).catch(e => (console.log("Mitverfolgen:", e.message), null)); if (m) fMsgs.set(f.id, m); }
  // Dringendes zuerst (falls die Abfragen eines Laufs knapp werden): nach Ende der Fahrt sortiert
  trips.sort((a, b) => Date.parse(a.ends_at) - Date.parse(b.ends_at));
  const checked = new Set(checks.map(c => c.trip?.id).filter(Boolean));
  const noAt = st => JSON.stringify({ ...(st || {}), at: 0 });
  for (const t of trips) try {
    const before = noAt(t.state);
    if (t.state?.win && !t.state.win.picked && budgetLeft() > 60) await refreshWindow(env, t, now, opts => watchAlts(env, opts, now, +t.legs[0]?.minT || 0, cache), SAVE).catch(e => console.log("Zeitfenster:", e.message));
    if (!t.active) { await saveTrip(env, t).catch(() => {}); continue; }
    const { msgs } = await assess(env, t, now, cache, { auto: true });
    if (!t.state?.follow?.trip && budgetLeft() > 40) { const hm = await himCheck(env, t, now).catch(e => (console.log("VBB-Störungen:", e.message), null)); if (hm) msgs.push(hm); }
    if (fMsgs.has(t.id)) msgs.unshift(fMsgs.get(t.id));
    // Mitverfolgende (z. B. wer abholt): nur Ausfälle, verpasste/gefährdete Anschlüsse, Entwarnung und eine geänderte Ankunft – keine Umsteige-Hinweise
    if (t.state?.follow?.trip) {
      const keep = msgs.filter(m => m.tag?.endsWith("-follow") || ["ausfall", "verpasst", "gefaehrdet", "entwarnung"].includes(pushKind(m)));
      for (const m of keep) if (!m.tag?.endsWith("-follow")) m.title += " · mitverfolgt";
      const last = t.legs[t.legs.length - 1], arrRt = Date.parse(t.obs?.[t.legs.length - 1]?.arr?.rt || "") || Date.parse(last.to.plan);
      const told = t.state.fArr ?? Date.parse(last.to.plan);
      if (Number.isFinite(arrRt) && Math.abs(arrRt - told) >= 5 * MIN && arrRt > now) {
        keep.push({ title: `🕒 Neue Ankunft in ${last.to.name}: ca. ${hmB(new Date(arrRt).toISOString())}`, body: `Bisher ${hmB(new Date(told).toISOString())}${last.to.platform ? `, Gleis ${last.to.platform}` : ""}. Ich sage Bescheid, wenn sich wieder etwas ändert.`, tag: `${t.id}-arr` });
        t.state = { ...t.state, fArr: arrRt }; t._dirty = true;
      }
      msgs.length = 0; msgs.push(...keep);
    }
    // Nur speichern, wenn sich etwas geändert hat oder die Fahrt gerade geprüft wurde – nicht jede Minute alle (Abfrage-Limit je Lauf)
    if (t._dirty || t._legsDirty || !t.active || noAt(t.state) !== before || checked.has(t.id)) await saveTrip(env, t).catch(e => console.log("Speichern:", e.message));
    const acc = t.account_id || t.device_id;   // Meldungen gehen an alle Geräte des Kontos
    for (const m of msgs) { count(`p_${pushKind(m)}`); if (m.lead != null && m.lead >= 0) { if (m.lead <= 360) { count("lead_sum", m.lead); count("lead_n"); } else count("lead_early"); } }
    // ttl: eine Warnung unterwegs ist nach 10 Min. überholt – nicht zugestellt (Gerät aus) verfällt sie, statt abends nachzukommen
    if (msgs.length) out.set(acc, [...(out.get(acc) || []), { ...bundle(msgs), ttl: 600, tag: `rb-${t.id}`, silent: msgs.every(m => m.silent), url: `/?trip=${encodeURIComponent(t.id)}${msgs.some(m => /Vorschlag:|klappt|gefährdet|fällt aus|kommt nicht bis|Plan B/.test(`${m.title} ${m.body}`)) ? "&pb=1" : ""}` }]);
  } catch (e) { console.log("Fahrt", t.id, e.message); count("err_run"); }   // eine kaputte Fahrt darf nicht alle anderen aufhalten
  for (const m of rMsgs) { const { acc, ...msg } = m; count("p_regel"); out.set(acc, [...(out.get(acc) || []), { ttl: 900, ...msg }]); }
  // Abends Bescheid für morgen (20 Uhr, einmal am Tag)
  for (const m of await eveningCheck(env, now).catch(e => (console.log("Abends:", e.message), []))) { const { acc, ...msg } = m; out.set(acc, [...(out.get(acc) || []), { ttl: 3 * 3600, ...msg }]); }
  // Einmal pro Stunde: regelmäßige Fahrten ruhender Konten pausieren bzw. einmal nachfragen
  if (new Date(now).getUTCMinutes() === 7) { const { idleRoutines } = await import("./routines.js");
    for (const m of await idleRoutines(env, now).catch(e => (console.log("Ruhende Konten:", e.message), []))) { const { acc, ...msg } = m; out.set(acc, [...(out.get(acc) || []), { ttl: 24 * 3600, ...msg }]); } }
  let sent = 0;
  if (out.size) await essential(async () => {
    const devs = await db.devicesOf(env, [...out.keys()], "id,push,account_id,mobile,warn");
    for (const d of devs) {
      if (!d.push && env.MOCK === "1") { out.get(d.account_id).forEach(m => console.log("PUSH (kein Abo)", m.title, "–", m.body)); continue; }
      if (!d.push) continue;
      if (!getsWarn(d, devs.filter(x => x.account_id === d.account_id))) { count("p_skip_dev"); continue; }   // z. B. Laptop zu Hause, Handy ist unterwegs dabei
      for (const m of out.get(d.account_id)) {
        const st = await deliver(env, d.push, { url: "/", ...m });
        if (st === 404 || st === 410) { await db.update(env, "rb_devices", d.id, { push: null }); break; }
        if (st >= 200 && st < 300) sent++;
      }
    }
  });
  if (sent) count("p_sent", sent);
  count("run_ms", Date.now() - now);
  const b = budgetEnd(); count("run_sub", b.n);   // vor dem Speichern der Zähler, sonst gehen sie verloren
  if (b.denied) { count("run_budget"); count("run_denied", b.denied); console.log(`Abruf-Budget erschöpft: ${b.denied} Abrufe zurückgestellt`); }
  await flush(env, { checks: checks.length, trips: trips.length }).catch(() => {});
  if (new Date(now).getUTCMinutes() === 7) await db.cleanup(env).catch(() => {});
  return { trips: trips.length, checks: checks.length, requests: cache.size, msgs: [...out.values()].flat().length, sent };
}

// Mitverfolgen: Echtzeit vom Original übernehmen; hat der Reisende die Verbindung geändert (Plan B), hier auch – mit Meldung
const legSig = L => L.map(l => `${l.label}@${l.from.plan}>${l.to.plan}`).join("|");
async function followSync(env, f, trips) {
  const src = trips.find(t => t.id === f.state.follow.trip) || await db.get(env, "rb_trips", f.state.follow.trip).catch(() => null);
  if (!src) { f.state = { ...f.state, follow: { ...f.state.follow, trip: null, gone: true } }; return null; }   // Original gelöscht: ab jetzt selbst überwachen
  if (legSig(src.legs) !== legSig(f.legs)) {
    const z = src.legs[src.legs.length - 1], from = src.legs.findIndex(l => Date.parse(l.to.plan) > Date.now());
    f.legs = src.legs.map(l => ({ ...l, minT: f.legs[0]?.minT ?? l.minT })); f._legsDirty = true; f.ends_at = src.ends_at;
    f.state = { follow: f.state.follow, rem: {}, start: null, pl: {}, zb: false, rname: f.state.rname || null, fArr: Date.parse(z.to.plan) };
    const next = src.legs.slice(Math.max(0, from)).map(l => `${l.label} ab ${l.from.name} ${hmB(l.from.plan)}`).join(", dann ");
    f.obs = JSON.parse(JSON.stringify(src.obs || [])); if (src.state?.at) f.state.at = src.state.at;
    return { title: "🔄 Verbindung geändert", body: `Die mitverfolgte Fahrt nach ${z.to.name} wurde geändert: jetzt ${next}. Ankunft ${hmB(z.to.plan)} (Fahrplan).`, tag: `${f.id}-follow` };
  }
  const o = JSON.stringify(src.obs || []);
  if (o !== JSON.stringify(f.obs || [])) { f.obs = JSON.parse(o); f._dirty = true; }
  if (src.state?.at && f.state.at !== src.state.at) f.state = { ...f.state, at: src.state.at };
  return null;
}
const hmB = iso => new Date(iso).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" });

// Wer bekommt Warnungen unterwegs? Automatisch die Handys/Tablets des Kontos; ein Laptop/PC nur, wenn es kein Handy mit Mitteilungen gibt.
// Je Gerät überschreibbar (warn: "on" / "off"). Unbekannter Gerätetyp (ältere Geräte) zählt wie ein Handy – wie bisher.
export function warnAuto(d, devs) {
  const phones = devs.filter(x => x.push && x.mobile !== false && x.warn !== "off");
  return d.mobile !== false || phones.length === 0;
}
export const getsWarn = (d, devs) => !!d.push && (d.warn === "on" || (d.warn !== "off" && warnAuto(d, devs)));
export async function deliver(env, sub, msg) {
  if (env.MOCK === "1") { console.log("PUSH", msg.title, "–", msg.body); return 201; }
  return sendPush(env, sub, msg);
}

// Plan B übernehmen: Teilstrecken ab dem Abweichungspunkt ersetzen, Echtzeit und Meldungsstand dafür zurücksetzen
export async function adopt(env, trip, k, idx, fromHere = false, fromSos = false) {
  const a = fromSos ? trip.state?.sos?.list?.[idx] : fromHere ? trip.state?.here?.list?.[idx] : trip.state?.alt?.[k]?.[idx];
  if ((fromHere || fromSos) && a && a.from !== "start") k = +a.from;
  if (!a?.legs?.length && !a?.cut) throw Object.assign(new Error("Diese Möglichkeit gibt es nicht mehr. Ich habe neu gesucht – bitte noch einmal wählen."), { user: true });
  const st0 = trip.state || {};
  const undo = { legs: trip.legs, obs: trip.obs || [], at: Date.now(), legC: st0.legC || {}, pl: st0.pl || {}, rem: st0.rem || {}, origArr: st0.origArr || null, missed: st0.missed || null, zbAt: st0.zbAt || null, zbWhy: st0.zbWhy || null };
  // Grund für eine aufgehobene Zugbindung merken – nur wenn sie VOR dem Wechsel schon bestand (Störung), nicht durch den Wechsel selbst
  const ev0 = evaluate(trip, Date.now()), zbAt = st0.zbAt || (ev0.zbLifted ? new Date().toISOString() : null), zbWhy = st0.zbWhy || ev0.zbWhy || null;
  // ursprünglich gebuchte Ankunft merken – nur bei einer Störung; wer freiwillig wechselt, hat danach einfach einen neuen Plan
  const disturbed = ev0.status === "RISK" || ev0.status === "LOST" || (ev0.finalDelay ?? 0) >= 10;
  const zl = trip.legs[trip.legs.length - 1], zw = zl.walkTo?.name ? (+zl.walk || +zl.walkTo.min || 0) : 0;   // gebucht = an der Haustür
  const origArr = st0.origArr || (disturbed ? new Date(Date.parse(zl.to.plan) + zw * MIN).toISOString() : null);
  if (a.dep && Date.parse(a.dep) < Date.now() - MIN && !a.cut && a.kind !== "stay" && !a.stay) throw Object.assign(new Error("Diese Verbindung ist schon abgefahren. Bitte eine andere wählen."), { user: true, code: 409 });
  const fresh = (a.legs?.length ? await resolveConnection(env, a.legs) : []).map(({ live, ...l }) => ({ ...l, minT: +trip.legs[0]?.minT || 0 }));
  // endet die Möglichkeit vor deinem Ziel (danach zu Fuß): Fußweg und Ziel an der letzten Teilstrecke merken
  // gleiches Ziel-Halt wie bisher, aber ohne eigene Angabe zum Fußweg (z. B. „nicht eingestiegen“): bisherigen Fußweg zum Ziel behalten
  { const z0 = trip.legs[trip.legs.length - 1], zf = fresh[fresh.length - 1];
    if (!a.walkEnd && a.until == null && zf && z0.walkTo?.name && !zf.walkTo && sameStopKey(stopKey(zf.to.name), stopKey(z0.to.name)))
      fresh[fresh.length - 1] = { ...zf, walk: +z0.walk || +z0.walkTo.min || 0, walkTo: z0.walkTo }; }
  if (a.walkEnd && fresh.length && a.until == null) { const z = fresh[fresh.length - 1], dest = trip.legs[trip.legs.length - 1], d = dest.walkTo || dest.to;
    fresh[fresh.length - 1] = { ...z, walk: a.walkEnd, walkTo: { name: d.name, ...(d.lat != null ? { lat: d.lat, lon: d.lon } : {}), min: a.walkEnd } }; }
  // ab dem Start neu (Tür zu Tür): Fußweg von der Startadresse zur neuen ersten Haltestelle
  // „Woanders“ (Weg ab dem aktuellen Standort): Fußweg beginnt hier, nicht an der Startadresse – der Standort selbst wird nicht gespeichert
  const home = fromHere && st0.here?.mode === "now" ? { name: "Standort" } : trip.legs[0].walkFrom || (trip.state?.win?.from0?.lat != null ? trip.state.win.from0 : null);
  // ohne eigene Angabe (z. B. Teilstrecke): gleiche erste Haltestelle → bisheriger Fußweg
  const wMin = (a.walkStart || 0) >= 1 ? Math.round(a.walkStart) : home?.min && fresh[0] && fresh[0].from.name === trip.legs[0].from.name ? home.min : 0;
  if (a.from === "start" && fresh.length && home && wMin >= 1 && !a.cut) fresh[0] = { ...fresh[0], walkFrom: { name: home.name, ...(home.lat != null ? { lat: home.lat, lon: home.lon } : {}), min: wMin } };
  let keep = a.from === "start" ? 0 : k + 1;
  // Live-Stand der Möglichkeit mitnehmen: eine bekannte Verspätung bleibt sichtbar, bis die nächste Prüfung läuft
  const w = a.watch, seed = (a.legs || []).map((_, j) => { const x = w?.legs?.[j];
    return x && x.live ? { dep: { rt: x.dep, live: true, c: !!x.c, t: w.t }, arr: { rt: x.arr, live: true, c: !!x.c, t: w.t } } : {}; });
  let shifted = 0;
  // Teilausfall: der aktuelle Zug endet vorher – bis dorthin fährst du mit, danach die gewählte Möglichkeit
  const endK = !a.cut && a.from !== "start" && !(a.kind === "stay" || a.stay) && trip.obs?.[k]?.arr?.c && trip.obs[k].end?.name ? trip.obs[k].end : null;
  const tail = a.until != null ? trip.legs.slice(a.until) : [], tailObs = a.until != null ? (trip.obs || []).slice(a.until) : [];
  if (a.cut) {
    // SOS: im aktuellen Zug bis zum gewählten Halt fahren, dann weiter mit der neuen Verbindung
    const cur = trip.legs[k], b = byEva(a.cut.eva) || {};
    let head = { ...cur, must: false, to: { eva: a.cut.eva || "", name: a.cut.name, plan: a.cut.plan, platform: a.cut.platform || "", lat: b.lat ?? a.cut.lat ?? null, lon: b.lon ?? a.cut.lon ?? null } };
    if (fresh[0] && fresh[0].label.replace(/\s/g, "") === cur.label.replace(/\s/g, "")) { head = { ...head, to: fresh.shift().to }; shifted = 1; }   // erst noch im selben Zug weiter
    const o = { ...((trip.obs || [])[k] || {}) };
    const dl = o.arr?.rt ? Date.parse(o.arr.rt) - Date.parse(cur.to.plan) : 0;   // Verspätung mitnehmen, bis es eine neue Prognose gibt
    if (!o.dep?.rt && dl > 0) o.dep = { rt: new Date(Date.parse(cur.from.plan) + dl).toISOString(), live: false, t: o.arr.t, est: true };
    delete o.arr;
    trip.legs = [...trip.legs.slice(0, k), head, ...fresh];
    trip.obs = [...(trip.obs || []).slice(0, k), o, ...fresh.map((_, j) => seed[j + shifted] || {})];
    keep = k;
  } else if ((a.kind === "stay" || a.stay) && fresh.length) {
    // Im selben Zug weiterfahren: die aktuelle Teilstrecke bis zum neuen Ausstieg verlängern
    const cur = trip.legs[k];
    trip.legs = [...trip.legs.slice(0, k), { ...cur, must: false, to: fresh[0].to }, ...fresh.slice(1)];
    const o = { ...((trip.obs || [])[k] || {}) };
    // Bekannte Verspätung am Umsteigebahnhof mitnehmen, bis es eine neue Prognose fürs Ziel gibt
    const dl = o.arr?.rt ? Date.parse(o.arr.rt) - Date.parse(cur.to.plan) : 0;
    if (!o.dep?.rt && dl > 0) o.dep = { rt: new Date(Date.parse(cur.from.plan) + dl).toISOString(), live: false, t: o.arr.t, est: true };
    delete o.arr;
    trip.obs = [...(trip.obs || []).slice(0, k), o, ...fresh.slice(1).map((_, j) => seed[j + 1] || {})];
    keep = k;
  } else if (endK && fresh.length) {
    const cur = trip.legs[k];
    const head = { ...cur, must: false, to: { eva: endK.eva || "", name: endK.name, plan: endK.plan, platform: "", lat: endK.lat ?? null, lon: endK.lon ?? null } };
    const o = { ...((trip.obs || [])[k] || {}) }; delete o.end;
    o.arr = { rt: endK.rt || endK.plan, live: true, c: false, t: Date.now() };   // Prognose für den neuen Ausstieg, bis die nächste Prüfung läuft
    trip.legs = [...trip.legs.slice(0, k), head, ...fresh, ...tail];
    trip.obs = [...(trip.obs || []).slice(0, k), o, ...fresh.map((_, j) => seed[j] || {}), ...tailObs];
    keep = k;
  } else {
    trip.legs = [...trip.legs.slice(0, keep), ...fresh, ...tail];
    trip.obs = [...(trip.obs || []).slice(0, keep), ...fresh.map((_, j) => seed[j] || {}), ...tailObs];
  }
  // Meldungsstand nur für die unveränderten Teilstrecken behalten
  // (beim Sitzenbleiben bleibt die Abfahrt der aktuellen Teilstrecke gleich, nur ihre Ankunft ist neu)
  const depKeep = a.kind === "stay" || a.stay || a.cut || endK ? keep + 1 : keep;
  const low = (obj, n) => Object.fromEntries(Object.entries(obj || {}).filter(([i]) => +String(i).replace(/\D/g, "") < n));
  const st = trip.state || {};
  const blk = blockOf({ ...trip, legs: undo.legs, obs: undo.obs, state: st }, k);   // Sperrung gilt weiter – auch für die neuen Teilstrecken
  trip.state = { ...st, ...(blk ? { block: { ...blk, k: st.block?.k ?? k, t: Date.now() } } : {}), back: null, tr: [], alt: {}, altAt: {}, here: null, sos: null, rem: low(st.rem, keep), legC: low(st.legC, keep), xf: low(st.xf, keep), pl: low(st.pl, depKeep), start: depKeep === 0 ? null : st.start, undo, first: st0.first || undo, origArr, zbAt, zbWhy: zbAt ? zbWhy : null, missed: null, follow: null, him: null, auto: null };   // eigener Plan B: nicht mehr mit dem Original abgleichen
  trip.ends_at = trip.legs[trip.legs.length - 1].to.plan;
  return trip;
}

// Übernommenen Plan B zurücknehmen
export function undoAdopt(trip, toFirst = false) {
  const u = toFirst && trip.state?.first?.legs?.length ? trip.state.first : trip.state?.undo;
  if (!u?.legs?.length || Date.now() - (u.at || 0) > 3 * 3600e3) throw Object.assign(new Error("Hier gibt es nichts mehr zurückzunehmen."), { user: true });
  trip.legs = u.legs; trip.obs = u.obs || [];
  const bk = trip.state?.back;   // „Strecke wieder frei“: die frische Beobachtung des alten Zugs gleich übernehmen (sonst stünde kurz wieder die Sperre da)
  if (toFirst && bk?.k != null && bk.obs && trip.obs[bk.k]) { trip.obs = trip.obs.map((o, i) => (i === bk.k ? bk.obs : o)); }
  const { undo, first, ...st0 } = trip.state;
  const st = toFirst && bk ? (({ block, back, ...r }) => r)(st0) : st0;   // zurück, weil die Strecke wieder frei ist: Sperre vergessen
  // ein Schritt zurück: der ursprüngliche Plan bleibt erreichbar, solange der jetzige nicht selbst der ursprüngliche ist
  const keepFirst = !toFirst && first?.legs?.length && first.at !== u.at ? { first } : {};
  // Wer selbst zurückgeht, entscheidet ab jetzt selbst: nicht wieder still umstellen
  trip.state = { ...st, ...keepFirst, tr: [], alt: {}, altAt: {}, legC: u.legC || {}, pl: u.pl || {}, rem: u.rem || {}, origArr: u.origArr || undefined, missed: u.missed || null, zbAt: u.zbAt || null, zbWhy: u.zbWhy || null, him: null, auto: null, noAuto: true };
  trip.ends_at = trip.legs[trip.legs.length - 1].to.plan;
  return trip;
}
