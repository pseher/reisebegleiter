import { hafasSelfTest, legStops, hafasLeg } from "./vbbhafas.js";
import { himCheck } from "./vbbhim.js";
import { flush, count } from "./stats.js";
// Reisebegleiter – Worker: Schnittstelle für die App (/api/*) und Überwachung per Cron
import * as db from "./db.js";
import { searchStations, byEva, nearby } from "./stations.js";
import { connections, resolveConnection, segmentOptions, geocodeStop, searchStops, stopsNear, stopDepartures, tripStops, accessTime, searchPlaces, matchesName } from "./routing.js";
import { importTrip, onlyBahnLink } from "./importer.js";
import { answer as helpAnswer, mailOwner } from "./help.js";
import { healthCheck, importReport, opsState } from "./transit.js";
import { board, findJourney, isoBerlin, rawBoard, normalize, WINDOW_MIN } from "./openboards.js";
import { evaluate, changesFV, isFV, lineKind, sameWay, stopKey } from "./engine.js";
import { runMonitor, dueChecks, observe, assess, deliver, adopt, undoAdopt, planFromHere, nextHalt, watchAlts, whereCheck, altStatus, getsWarn, warnAuto, stayKey } from "./monitor.js";
import { budgetLeft } from "./budget.js";
import { sos } from "./sos.js";
import { vapid, b64u } from "./push.js";
import { routineView, berlinDate, wallTime, offReason, leadOf, landOf } from "./routines.js";

const MIN = 60e3;
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
const fail = (status, error) => json({ error }, status);
const sha = async s => b64u(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));

// Notschalter: Variable NOTSCHALTER im Cloudflare-Dashboard (Worker → Einstellungen → Variablen), z. B. "registrierung,hilfe".
// Leer oder nicht gesetzt = alles an. Wirkt ohne neuen Code nach dem Speichern.
const NOT_MSG = {
  registrierung: "Neue Geräte können gerade nicht angemeldet werden. Bitte später noch einmal versuchen.",
  hilfe: "Die Hilfe-Fragen sind gerade kurz abgeschaltet. Die Themen auf der Hilfe-Seite gehen weiter.",
  teilen: "Teilen ist gerade kurz abgeschaltet. Bitte später noch einmal versuchen.",
  koppeln: "Geräte verbinden und Wiederherstellen sind gerade kurz abgeschaltet. Bitte später noch einmal versuchen.",
  import: "Verbindungen aus Screenshot oder Text übernehmen ist gerade kurz abgeschaltet.",
  suche: "Die Verbindungssuche ist gerade kurz abgeschaltet. Deine gespeicherten Fahrten bleiben erhalten.",
  alles: "Umstiegsheld ist gerade kurz in Wartung. Bitte in einer Weile noch einmal versuchen.",
};
export const notAus = env => new Set(String(env.NOTSCHALTER || "").toLowerCase().split(/[\s,;]+/).filter(k => NOT_MSG[k] || k === "ueberwachung"));
export function notKey(p, method) {
  if (p === "/api/config" || p === "/api/health") return null;
  if (p === "/api/register") return "registrierung";
  if (p.startsWith("/api/help/")) return "hilfe";
  if (method === "POST" && /^\/api\/(trips|routines|packages)\/[0-9a-f-]{36}\/(share|live)$/i.test(p)) return "teilen";
  if (/^\/api\/(shared|live)\//.test(p)) return "teilen";
  if (/^\/api\/(link\/|recovery\/restore)/.test(p)) return "koppeln";
  if (p === "/api/import") return "import";
  if (/^\/api\/(stations|stopdepartures|tripstops|departures|connections|resolve|leg|places\/search|trainsnear|ibnr)(\/|$)/.test(p)) return "suche";
  return "";
}
function notGate(env, p, method) {
  const off = notAus(env); if (!off.size) return null;
  const k = notKey(p, method); if (k === null) return null;
  const hit = k && off.has(k) ? k : off.has("alles") ? "alles" : null;
  if (!hit) return null;
  count(`off_${hit}`);
  return fail(503, NOT_MSG[hit]);
}

// Bremse für alles, was fremde Fahrplan-Dienste (DB, VBB, Transitous) abfragt – sonst kann ein Einzelner die Kontingente leeren
// und die Überwachung fällt für alle aus. Die Überwachung selbst (Cron) läuft nicht hierüber.
// Drei Töpfe, damit Tippen und Suchen nie die Hilfe unterwegs blockieren. Werte je Stunde: Konto, Anschluss, alle zusammen.
export const LIMITS = { tippen: [900, 3000, 20000], suche: [300, 1200, 6000], fahrt: [300, 1200, 6000] };
const LIM_MSG = {
  konto: "Das waren gerade sehr viele Abfragen. Bitte in etwa einer Stunde noch einmal – deine Fahrten werden weiter überwacht.",
  alle: "Gerade ist sehr viel los. Bitte versuch es in ein paar Minuten noch einmal – deine Fahrten werden weiter überwacht.",
};
export function limitKey(p, method) {
  if (/^\/api\/(stations(\/near)?|places\/search)$/.test(p)) return "tippen";
  if (/^\/api\/(connections|departures|stopdepartures|tripstops|legstops|trainsnear|resolve|leg|ibnr)$/.test(p)) return "suche";
  if (/^\/api\/trips\/[^/]+\/(coming|earlier)$/i.test(p)) return "fahrt";   // fragen auch beim Lesen ab
  if (method === "GET" || method === "DELETE" || /\/(share|live)$/i.test(p)) return "";
  return /^\/api\/(trips|routines|packages|follow)(\/|$)/.test(p) ? "fahrt" : "";
}
async function limitGate(env, req, dev, p, method) {
  const k = limitKey(p, method); if (!k) return null;
  const [acc, ip, all] = LIMITS[k];
  // erst Konto und Anschluss, dann der gemeinsame Zähler: wer schon gebremst ist, verbraucht nichts mehr für die anderen
  const own = await Promise.all([db.guard(env, `q-${k}:${dev.account_id}`, 3600, acc), db.guard(env, `q-${k}-ip:${await ipHash(req)}`, 3600, ip)]);
  if (own.includes(false)) { count(`lim_${k}`); return fail(429, LIM_MSG.konto); }
  if (!(await db.guard(env, `q-${k}-all`, 3600, all))) { count(`lim_${k}_all`); return fail(429, LIM_MSG.alle); }
  return null;
}
const MAX_TRIPS = 20;   // laufende Fahrten je Konto (so viele zeigt die App höchstens)

// Gerät per „Bearer <id>.<schlüssel>“ prüfen
async function device(env, req) {
  const m = /^Bearer ([0-9a-f-]{36})\.([\w-]{20,})$/i.exec(req.headers.get("Authorization") || "");
  if (!m) return null;
  const d = await db.get(env, "rb_devices", m[1]);
  if (!d || d.token_hash !== await sha(m[2])) return null;
  // Geräte von vor den Konten: eigenes Konto mit gleicher ID nachträglich anlegen
  if (!d.account_id) { await db.insert(env, "rb_accounts", { id: d.id }).catch(() => {}); await db.update(env, "rb_devices", d.id, { account_id: d.id }); d.account_id = d.id; }
  return d;
}

// Reise gehört zum Konto dieses Geräts (alle verbundenen Geräte dürfen sie sehen und ändern)
const ownTrip = async (env, dev, id) => { const t = await db.get(env, "rb_trips", id); return t && (t.account_id || t.device_id) === dev.account_id ? t : null; };
const LABEL = s => String(s || "").replace(/[^\p{L}\p{N} .\-]/gu, "").slice(0, 30) || null;
const CODE_MIN = 30;   // 30 statt 10 Min.: Safari öffnen, auf den Home-Bildschirm legen, App öffnen, Code eingeben (Ina/Leon 19.12.)
// Tage um n verschieben (Rückweg am nächsten Tag: Mo → Di, So → Mo)
const shiftDays = (days, n) => (n ? [...new Set(days.map(d => ((d - 1 + n) % 7) + 1))].sort() : days);
const cleanDays = d => [...new Set((Array.isArray(d) ? d : []).map(Number).filter(x => Number.isInteger(x) && x >= 1 && x <= 7))].sort();
const cleanName = s => String(s || "").replace(/[<>]/g, "").trim().slice(0, 40);   // Verbindungscode gilt 10 Minuten

// Fehlende Koordinaten von DB-Bahnhöfen aus der Stationsliste ergänzen (auch für ältere Reisen)
// Neue Fahrt zum selben Ziel, während eine ältere dorthin noch läuft (Thomas 17.12.: unterwegs neu angelegt, die alte rote Plan-B-Karte
// blieb oben und wurde weiter geprüft) → die ältere beenden. Nur, wenn sie schon begonnen hat (oder gleich beginnt) und die neue bald losgeht.
async function replaceOld(env, mine, trip, now) {
  const L = trip.legs, goal = withCoords(L[L.length - 1].to), dep = Date.parse(L[0].from.plan);
  if (dep > now + 2 * 3600e3) return 0;
  const near = (a, b) => (a.lat != null && b.lat != null && Math.hypot((a.lat - b.lat) * 111, (a.lon - b.lon) * 68) < 0.5) || stopKey(a.name) === stopKey(b.name);
  let n = 0;
  for (const o of mine) {
    if (o.id === trip.id || !o.active || o.state?.follow || !o.legs?.length) continue;
    const og = withCoords(o.legs[o.legs.length - 1].to);
    if (!near(og, goal) || Date.parse(o.legs[0].from.plan) > now + 15 * MIN || Date.parse(o.ends_at) < now - 3 * 3600e3) continue;
    await db.update(env, "rb_trips", o.id, { active: false, state: { ...(o.state || {}), replacedBy: trip.id }, updated_at: new Date().toISOString() });
    // Geteilter Live-Link der alten Fahrt zeigt ab jetzt die neue – sonst sieht, wer abholt, eingefrorene Zeiten (Nielsen-Prüfung 27.12.)
    if (o.state?.live && !trip.state?.live) {
      await db.update(env, "rb_shares", o.state.live, { trip_id: trip.id, ends_at: new Date(Date.parse(trip.ends_at) + 864e5).toISOString() }).catch(() => {});
      trip.state = { ...(trip.state || {}), live: o.state.live };
      await db.update(env, "rb_trips", trip.id, { state: trip.state }).catch(() => {});
    }
    count("trip_replaced"); n++;
  }
  return n;
}
const withCoords = s => { if (s.lat != null || !s.eva) return s; const b = byEva(s.eva); return b ? { ...s, lat: b.lat, lon: b.lon } : s; };
// Suchergebnisse live prüfen, bevor man eine wählt: Die Verbindungssuche kennt Ausfälle oft nicht (15.12.: S 2 ab Buch
// „fällt aus“ erst nach dem Anlegen). Was in den nächsten 2 Std. abfährt, wird mit denselben Live-Daten geprüft wie die Überwachung.
// Ausgefallene (auch „kommt nicht bis zum Umstieg“) bekommen cancelled; geplatzte Umstiege liveBad – die App zeigt beides nicht als gute Wahl.
async function liveCheck(env, list, now = Date.now()) {
  const near = (list || []).filter(c => !c.flix && c.legs?.length && Date.parse(c.legs[0].from.plan) - now < 2 * 3600e3 && Date.parse(c.legs[c.legs.length - 1].to.plan) > now);
  if (!near.length || budgetLeft() < 40) return list;
  const alts = near.map(c => ({ c, legs: c.legs, depPlan: c.legs[0].from.plan, dep: c.legs[0].from.rt || c.legs[0].from.plan, arr: c.legs[c.legs.length - 1].to.rt || c.legs[c.legs.length - 1].to.plan }));
  await watchAlts(env, alts, now, 0).catch(e => console.log("Suche live:", e.message));
  for (const a of alts) { const w = a.watch; if (!w) continue;
    if (w.live && w.legs?.[0]) { a.c.liveDep = new Date(w.legs[0].dep).toISOString(); a.c.liveDelay = w.legs[0].delay || 0; a.c.liveArr = new Date(w.legs[w.legs.length - 1].arr).toISOString(); }
    // Live-Zeiten je Teilstrecke übernehmen (Peter 19.12.: RE 1 +12 stand nicht in der Suche – angelegt wurde ein Umstieg, der nie zu schaffen war)
    w.legs?.forEach((x, i) => { const L = a.c.legs[i]; if (L && x.live) { L.from = { ...L.from, rt: x.dep }; L.to = { ...L.to, rt: x.arr }; } });
    w.legs?.forEach((x, i) => { if (x.c && a.c.legs[i]) a.c.legs[i].cancelled = true; if (x.msgs?.length && a.c.legs[i]) a.c.legs[i].msgs = x.msgs.map(m => String(m).slice(0, 160)); });
    if (w.cancelled) { a.c.cancelled = true; count("conn_cut"); }
    // geplatzter Umstieg nur, wenn beide Züge am Umstieg echte Prognosen haben (sonst wäre es geraten) – mit den Zeiten, damit man es nachprüfen kann
    else if (w.minGap != null && w.minGap < 1 && w.point) { const gi = a.legs.findIndex((l, i) => i < a.legs.length - 1 && String(l.to.name || "").replace(/\s*\(tief\)$/i, "") === w.point.at);
      const L1 = w.legs[gi], L2 = w.legs[gi + 1], hmB = x => new Date(x).toLocaleTimeString("de-DE", { timeZone: "Europe/Berlin", hour: "2-digit", minute: "2-digit" });
      if (gi >= 0 && L1?.live && L2?.live) { a.c.liveBad = `Umstieg in ${w.point.at} klappt laut Live-Daten nicht: ${L1.label} an ${hmB(w.point.arr)}, ${L2.label} ab ${hmB(w.point.dep)}`; count("conn_bad"); } } }
  return list;
}

// Anzeige-Daten einer Reise
export function view(trip, now = Date.now()) {
  trip = { ...trip, legs: trip.legs.map(l => ({ ...l, from: withCoords(l.from), to: withCoords(l.to) })) };
  const v = evaluate(trip, now), st = trip.state || {};
  // Anzeige: gefährdeter Umstieg auf dichten Stadtverkehr (der nächste kommt gleich) heißt „knapp“ – Meldungen und Plan B laufen intern wie bisher
  v.transfers = v.transfers.map(t => (t.status === "RISK" && t.easy ? { ...t, status: "WATCH" } : t));
  if (v.status === "RISK" && !v.transfers.some(t => t.status === "RISK")) v.status = "WATCH";
  const open = v.transfers.filter(t => t.status !== "DONE");
  const zv = v.legs[v.legs.length - 1], zw = zv.walkTo ? (zv.walkEnd || 0) * 60e3 : 0;   // Tür zu Tür: Ankunft an der Zieladresse
  const current = { dep: iso(v.legs[0].dep.rt), arr: iso(zv.arr.rt + zw), transfers: v.transfers.length,
    minGap: open.length ? Math.min(...open.map(t => t.gap)) : null, label: v.legs.map(l => l.label).join(" → ") };
  // Alter Plan noch erreichbar? Seine erste abweichende Fahrt darf nicht schon weg sein, und du sitzt noch nicht in einer neuen Fahrt ab dort
  const reach = old => { const sig = l => `${String(l.label).replace(/\s/g, "")}@${Date.parse(l.from.plan)}`;
    let k = 0; while (k < old.length && k < trip.legs.length && sig(old[k]) === sig(trip.legs[k])) k++;
    if (k >= old.length) return true;
    if (Date.parse(old[k].from.plan) < now - 2 * MIN) return false;
    return !v.legs.some((l, i) => i >= k && l.dep.rt <= now); };
  const canUndo = !!st.undo?.legs?.length && now - (st.undo.at || 0) < 3 * 3600e3 && v.phase !== "done" && reach(st.undo.legs);
  const undoZb = canUndo && changesFV(st.undo.legs, trip.legs);
  // mehrmals gewechselt: auch ganz zurück zum ursprünglichen Plan
  const canFirst = !!st.first?.legs?.length && (canUndo ? st.first.at !== st.undo.at : true) && now - (st.first.at || 0) < 6 * 3600e3 && v.phase !== "done" && reach(st.first.legs);   // auch nach „Einen Schritt zurück“       // nur dann betrifft die Änderung die Zugbindung
  // Zugbindung je Möglichkeit immer frisch bewerten (auch für früher gespeicherte Ergebnisse)
  const hasFV = trip.legs.some(isFV);
  const hereRaw = st.here && now - st.here.at < (st.here.off ? 10 * MIN : st.here.mode === "morning" ? 6 * 3600e3 : st.here.mode === "missed" || st.here.mode === "cancel" ? 3 * 3600e3 : 30 * MIN) ? st.here : null;   // „woanders“ nur kurz gültig          // Standort-Ergebnisse sind nur kurz gültig
  const restLegs = hereRaw?.mode === "next" ? trip.legs.slice(Math.max(0, v.current) + 1) : hereRaw?.mode === "missed" ? trip.legs.slice(st.missed?.i || 0) : hereRaw?.mode === "cancel" || hereRaw?.mode === "morning" ? trip.legs.slice(hereRaw.idx || 0) : trip.legs, restFV = restLegs.some(isFV);
  const here = hereRaw ? { ...hereRaw, list: (hereRaw.list || []).map(a => { const zb = restFV && changesFV(restLegs, a.legs || []);
    return { ...a, zb, kind: a.kind === "asplanned" && hereRaw.mode !== "missed" ? a.kind : restFV && !zb ? "samefv" : "here" }; }) } : null;
  const altZb = (a, k) => { if (!hasFV || !a.legs) return false;
    const replaced = a.from === "start" ? trip.legs : trip.legs.slice(k + 1);
    return a.kind === "stay" ? replaced.some(l => isFV(l) && l.label !== trip.legs[k]?.label) : changesFV(replaced, a.legs); };
  const sosV = st.sos && now - st.sos.at < 45 * MIN ? { ...st.sos, list: (st.sos.list || []).map(a => ({ ...a, zb: hasFV && changesFV(trip.legs.slice((a.from ?? 0) + 1), a.legs || []) })) } : null;
  const win = st.win ? { from: st.win.from, to: st.win.to, picked: !!st.win.picked, prev: st.win.prev && Date.parse(st.win.prev.arr) > now ? { dep: st.win.prev.dep, label: st.win.prev.label } : null, list: (st.win.list || [])
    // nur wirklich spätere Fahrten: was vor deiner überwachten Fahrt oder schon jetzt abfährt, gehört nicht unter „Später“
    .filter(a => Date.parse(a.dep) > Math.max(now, Date.parse(trip.legs[0]?.from?.rt || trip.legs[0]?.from?.plan || 0)))
    .map(a => ({ ...a, zb: hasFV && changesFV(trip.legs, a.legs || []) })) } : null;
  const stuck = st.stuck && now - st.stuck.at < 3 * 3600e3 ? { home: st.stuck.home || [], at: iso(st.stuck.at) } : null;
  const him = (st.him?.list || []).filter(x => trip.legs[x.i] && Date.parse(trip.legs[x.i].to.plan) > now - 10 * MIN).map(x => ({ ...x, label: trip.legs[x.i].label }));
  // Strecke wieder frei, alter Weg schneller (Prüflauf hat es festgestellt): Angebot „Zurück zum alten Weg“ – nur kurz gültig
  const back = st.back && (canUndo || canFirst) && now - st.back.at < 20 * 60e3 ? { via: st.back.via, arr: st.back.arr, cur: st.back.cur } : null;
  // still umgestellt (gleicher Weg, späterer Zug): eine Stunde lang „Neuer Weg“ zeigen
  const auto = st.auto && canUndo && now - st.auto.at < 3600e3 ? { was: st.auto.was, label: st.auto.label, k: st.auto.k } : null;
  return { id: trip.id, liveOn: !!st.live, back, auto, stuck, him, follow: st.follow?.trip ? true : st.follow?.gone ? "gone" : false, routine: st.routine || null, rname: st.rname || null, rnote: st.rnote || null, win, bought: !!st.bought, notBefore: st.notBefore || null, helped: !!(st.warned || st.origArr || canUndo), ticket: trip.ticket, plan: current, canUndo, canFirst, undoZb, here, sos: sosV, missed: v.missed, planArr: iso(zv.arr.plan + zw), minT: +trip.legs[0]?.minT || 0, created_at: trip.created_at, active: trip.active, checkedAt: st.at || null,
    status: v.status, phase: v.phase, title: v.title, sub: v.sub, next: v.next ? { ...v.next, at: iso(v.next.at), plan: iso(v.next.plan), depAt: iso(v.next.depAt), ...(v.next.leave ? { leave: iso(v.next.leave) } : {}), then: v.next.then ? { ...v.next.then, at: iso(v.next.then.at) } : null } : null, zbLifted: v.zbLifted, zbWhy: v.zbWhy, finalDelay: v.finalDelay, current: v.current,
    legs: v.legs.map(l => ({ ...l, dep: { ...l.dep, plan: iso(l.dep.plan), rt: iso(l.dep.rt) }, arr: { ...l.arr, plan: iso(l.arr.plan), rt: iso(l.arr.rt) } })),
    transfers: v.transfers.map((t, k) => ({ ...t, arrRt: iso(t.arrRt), depRt: iso(t.depRt), alt: (st.alt?.[k] || []).map(a => ({ ...a, zb: altZb(a, k) })), altChecked: !!st.altAt?.[k] })) };
}
const iso = ms => (Number.isFinite(ms) ? new Date(ms).toISOString() : null);

// Abfahrten an einem Bahnhof (für die Zugauswahl), zwei 30-Min.-Fenster
async function departures(env, eva, fromMs) {
  const cache = new Map(), seen = new Set(), out = [];
  for (let w = 0; w < 2; w++) {
    const list = await board(env, "dep", eva, isoBerlin(fromMs + w * WINDOW_MIN * MIN), { maxVia: 40, cache });
    for (const e of list) {
      if (seen.has(e.jid) || Date.parse(e.rt) < fromMs - 2 * MIN) continue;
      seen.add(e.jid); out.push(e);
    }
  }
  // Bus, Tram und U-Bahn an Haltestellen direkt am Bahnhof dazunehmen (die DB-Tafel kennt nur Züge)
  const st = byEva(eva), until = out.length ? Math.max(fromMs + 30 * MIN, Date.parse(out[out.length - 1].rt)) : fromMs + 60 * MIN;
  if (st?.lat != null) {
    const stops = (await stopsNear(env, st.lat, st.lon).catch(() => [])).filter(x => x.dist <= 400 && x.id).slice(0, 2);
    const lists = await Promise.all(stops.map(x => stopDepartures(env, x, fromMs).then(l => l.map(e => ({ ...e, stop: { id: x.id, name: x.name, lat: x.lat, lon: x.lon } }))).catch(() => [])));
    const tids = new Set();
    for (const e of lists.flat()) {
      if (/RAIL|SUBURBAN|REGIONAL|HIGHSPEED|LONG_DISTANCE|NIGHT_RAIL/i.test(e.mode) || tids.has(e.tripId) || Date.parse(e.rt) > until) continue;
      tids.add(e.tripId); out.push(e);
    }
  }
  return out.sort((a, b) => Date.parse(a.rt) - Date.parse(b.rt));
}

function validLeg(l) {
  // Zug mit DB-Fahrtkennung braucht Bahnhofsnummern – außer am Ziel im Ausland (z. B. London, Paris: dort gibt es keine DB-Nummer)
  const ok = (s, abroad) => s && (l.jid && !abroad ? /^\d{6,9}$/.test(String(s.eva)) : true) && typeof s.name === "string" && !Number.isNaN(Date.parse(s.plan));
  return l && typeof l.jid === "string" && typeof l.label === "string" && ok(l.from) && ok(l.to, !!l.to?.abroad) && Date.parse(l.to.plan) > Date.parse(l.from.plan);
}
const geo = s => { const la = +s?.lat, lo = +s?.lon; return s?.lat != null && s?.lon != null && s.lat !== "" && s.lon !== "" && Number.isFinite(la) && Number.isFinite(lo) && Math.abs(la) <= 90 && Math.abs(lo) <= 180 && (la || lo) ? { lat: +la.toFixed(5), lon: +lo.toFixed(5) } : {}; };
const coord = s => geo(s);
const sid = s => (s.stopId ? { stopId: String(s.stopId).slice(0, 120) } : {});
const cleanLeg = l => ({ jid: l.jid, ...(l.tid ? { tid: String(l.tid).slice(0, 200) } : {}), label: l.label.slice(0, 40), mode: String(l.mode || "").slice(0, 20), walk: Math.min(60, Math.max(0, +l.walk || 0)), minT: Math.min(30, Math.max(0, +l.minT || 0)),
  ...(l.dir ? { dir: String(l.dir).slice(0, 80) } : {}), ...(+l.walkAlt > 0 ? { walkAlt: Math.min(60, Math.round(+l.walkAlt)) } : {}),
  from: { eva: String(l.from.eva || ""), name: l.from.name.slice(0, 80), plan: l.from.plan, platform: String(l.from.platform || "").slice(0, 8), ...coord(l.from), ...sid(l.from) },
  to: { eva: String(l.to.eva || ""), name: l.to.name.slice(0, 80), plan: l.to.plan, platform: String(l.to.platform || "").slice(0, 8), ...coord(l.to), ...sid(l.to), ...(l.to.estimated ? { estimated: true } : {}), ...(l.to.abroad ? { abroad: true } : {}) }, ...(l.must ? { must: true } : {}), ...(l.walkTo?.name ? { walkTo: doorOf(l.walkTo) } : {}), ...(l.walkFrom?.name ? { walkFrom: doorOf(l.walkFrom) } : {}) });
// Tür-zu-Tür-Fußweg: Name, Koordinate (für „Weg zeigen“), Minuten
const doorOf = d => ({ name: String(d.name).slice(0, 80), ...geo(d), ...(+d.min > 0 ? { min: Math.min(60, Math.round(+d.min)) } : {}), ...(+d.m > 0 ? { m: Math.min(20000, Math.round(+d.m)) } : {}) });
// Teilen-Links sind ohne Konto lesbar: Fußweg-Enden (dein Standort, deine Adresse) bleiben draußen – nur Züge/Busse, Halte, Zeiten, Gleise
const noDoors = ({ walkFrom, walkTo, ...l }) => l;

// Prüfung neuer Teilstrecken (Anlegen und Ändern)
function tidyLegs(legs) {
  for (const l of legs) { if (!l || typeof l !== "object") continue;
    if (l.jid == null) l.jid = ""; l.jid = String(l.jid); if (l.label != null) l.label = String(l.label);
    const bad = s => !/^\d{6,9}$/.test(String(s?.eva || ""));
    if (l.jid && (bad(l.from) || (bad(l.to) && !l.to?.abroad))) l.jid = ""; }
  // Derselbe Zug zweimal hintereinander (z. B. an der nächsten Station „wieder eingestiegen“) = sitzen bleiben, kein Umstieg
  const num = x => (/^[A-Za-zÄÖÜ]{1,5}\s?\d{2,6}$/.test(String(x || "").trim()) ? String(x).replace(/\s/g, "").toUpperCase() : "");
  for (let i = legs.length - 2; i >= 0; i--) {
    const a = legs[i], b = legs[i + 1]; if (!a?.to || !b?.from) continue;
    const gap = Date.parse(b.from.plan) - Date.parse(a.to.plan);
    const sameTrip = (a.jid && a.jid === b.jid) || (a.tid && a.tid === b.tid) || (num(a.label) && num(a.label) === num(b.label) && gap >= -MIN && gap <= 20 * MIN);
    if (sameTrip) legs.splice(i, 2, { ...a, to: b.to });
  }
  return legs;
}
function checkLegs(legs) {
  tidyLegs(legs);
  if (!legs.length) return "Reise ungültig";
  if (legs.length > 8) return "Höchstens 8 Teilstrecken pro Reise.";
  const i = legs.findIndex(l => !validLeg(l));
  if (i >= 0) return `Teilstrecke ${i + 1}${legs[i]?.label ? ` (${legs[i].label})` : ""} ist unvollständig – bitte die Verbindung noch einmal suchen.`;
  if (legs.some((l, i) => i > 0 && Date.parse(l.from.plan) < Date.parse(legs[i - 1].to.plan) - MIN)) return "Anschluss fährt vor der Ankunft ab";
  if (Date.parse(legs[legs.length - 1].to.plan) < Date.now() - 30 * MIN) return "Diese Fahrt ist schon vorbei. Bitte prüfe Datum und Uhrzeit.";
  return "";
}

// „Was gerade kommt“: Abfahrtstafel der Wartehaltestelle mit einer Verbindungssuche ab dort abgleichen.
// ✓ = diese Abfahrt ist die erste Fahrt einer brauchbaren Verbindung (Ankunft höchstens 10 Min. nach Plan bzw. bester Möglichkeit).
export async function comingAt(env, t, now) {
  const tc = { ...t, legs: t.legs.map(l => ({ ...l, from: withCoords(l.from), to: withCoords(l.to) })) }, v = evaluate(tc, now), n = v.next;
  if (!n || !["board", "change", "lost"].includes(n.kind)) return null;
  // Anschluss weg: man steht am Umsteigebahnhof – genau dann ist „Was gerade kommt“ am wichtigsten
  const lostK = n.kind === "lost" ? v.transfers.findIndex(x => x.status === "LOST") : -1, ni = lostK >= 0 ? lostK + 1 : n.i;
  if (ni == null || ni < 0 || !tc.legs[ni]) return null;
  const L = tc.legs[ni], dep = lostK >= 0 ? now : v.legs[ni].dep.rt;
  if (dep - now > 20 * MIN) return null;
  let stop = L.from.stopId ? { id: L.from.stopId } : null;
  if (!stop && L.from.lat != null) stop = (await stopsNear(env, L.from.lat, L.from.lon).catch(() => []))[0] || null;
  if (!stop) return null;
  const last = tc.legs[tc.legs.length - 1], dz = last.walkTo?.lat != null ? last.walkTo : last.to;
  const to = dz.eva && dz === last.to ? { eva: dz.eva, lat: dz.lat, lon: dz.lon } : dz.lat != null ? { lat: dz.lat, lon: dz.lon } : null;
  const from = L.from.eva ? { eva: L.from.eva, lat: L.from.lat, lon: L.from.lon } : L.from.lat != null ? { lat: L.from.lat, lon: L.from.lon } : null;
  if (!to || !from) return null;
  const own = +L.minT || 0;
  const [deps, c1, c2] = await Promise.all([
    stopDepartures(env, stop, now - MIN).catch(() => []),
    connections(env, from, to, now - MIN, own).catch(() => []),
    connections(env, from, to, now + 9 * MIN, own).catch(() => []),
  ]);
  const rt = x => Date.parse(x?.rt || x?.plan);
  const arrOf = c => rt(c.legs[c.legs.length - 1].to) + (c.walkEnd || 0) * MIN;
  // Verbindungen, die an genau dieser Haltestelle losfahren (der Planer rechnet zum Bahnsteig manchmal einen Umweg zu Fuß – die zählen trotzdem)
  const nearS = (a, b) => a?.lat != null && b?.lat != null && Math.hypot((a.lat - b.lat) * 111, (a.lon - b.lon) * 68) < 0.25;
  const atStop = s => nearS(s, L.from) || (plainN(s.name) && plainN(s.name) === plainN(L.from.name));
  const conns = [...c1, ...c2].filter(c => c.legs?.length && !c.legs.some(l => l.cancelled) && !(c.walkStart >= 2 && !atStop(c.legs[0].from)));
  const zv = v.legs[v.legs.length - 1], planArr = zv.arr.rt + (zv.walkEnd || 0) * MIN;
  const lk = x => lineKey(x);
  const same = (e, l) => (e.tripId && (l.tripId || l.tid) && e.tripId === (l.tripId || l.tid)) || (lk(e) === lk(l) && Math.abs(Date.parse(e.plan) - Date.parse(l.from?.plan || l.plan)) <= MIN);
  const mine = e => lostK < 0 && same(e, { ...L, tripId: L.tid, plan: L.from.plan });
  const items = deps.filter(e => !e.cancelled && rt(e) >= now - MIN / 2 && rt(e) <= now + 25 * MIN).sort((a, b) => rt(a) - rt(b)).slice(0, 12).map(e => {
    const c = conns.find(c => same(e, c.legs[0]));
    return { e, c, arr: c ? arrOf(c) : null, mine: mine(e) };
  });
  // Frühere Fahrt deiner eigenen Linie: über ihren Fahrtverlauf prüfen, ob sie zu deinem Ausstieg fährt (gleiche Richtung) –
  // unabhängig von der Verbindungssuche. Danach geht es wie geplant weiter, du bist nur früher dort.
  const lastLeg = ni === tc.legs.length - 1, wEnd = lastLeg ? (+L.walk || +L.walkTo?.min || 0) : 0, ownDep = v.legs[ni].dep.rt, ownArrL = v.legs[ni].arr.rt;
  await Promise.all(items.filter(x => !x.mine && !x.c && x.e.tripId && lk(x.e) === lk(L) && rt(x.e) < ownDep).slice(0, 3).map(async x => {
    const st = await tripStops(env, x.e.tripId, Date.parse(x.e.plan)).catch(() => []);
    const hit = st.find(s => !s.cancelled && ((L.to.stopId && s.stopId === L.to.stopId) || (plainN(s.name) && plainN(s.name) === plainN(L.to.name)) || nearS(s, L.to)));
    if (!hit || rt(hit) > ownArrL + MIN) return;
    const leg = { mode: x.e.mode || L.mode || "", rail: /SUBURBAN|RAIL/.test(x.e.mode || L.mode || ""), label: x.e.label, num: "", line: "", tripId: x.e.tripId, headsign: x.e.direction?.[0]?.name || "", cancelled: false,
      from: { name: L.from.name, lat: L.from.lat, lon: L.from.lon, stopId: x.e.stopId || stop.id || "", plan: x.e.plan, rt: x.e.rt || x.e.plan, track: x.e.platform || "" },
      to: { name: L.to.name, lat: L.to.lat ?? hit.lat, lon: L.to.lon ?? hit.lon, stopId: hit.stopId || L.to.stopId || "", plan: hit.plan, rt: hit.rt || hit.plan, track: hit.track || "" } };
    x.early = { legs: [leg], ...(lastLeg ? (wEnd ? { walkEnd: wEnd } : {}) : { until: ni + 1 }), via: lastLeg ? null : { name: L.to.name, at: new Date(rt(hit)).toISOString() } };
    x.arr = lastLeg ? rt(hit) + wEnd * MIN : planArr;
  }));
  const best = Math.min(lostK >= 0 ? Infinity : planArr, ...items.filter(x => x.arr).map(x => x.arr));
  for (const x of items) x.ok = x.mine || (x.arr != null && x.arr <= best + 10 * MIN);
  // ✓ nur, wenn dieser Weg nach dem Übernehmen auch „Läuft“ zeigt (sonst „knapp“, nicht wählbar)
  const altOf = x => (x.c ? { from: ni > 0 ? ni - 1 : "start", legs: x.c.legs } : x.early ? { from: ni > 0 ? ni - 1 : "start", legs: x.early.legs, ...(x.early.until != null ? { until: x.early.until } : {}) } : null);
  for (const x of items) if (x.ok && !x.mine && altOf(x)) { const st = altStatus(tc, ni - 1, altOf(x), now); if (st && st !== "OK") { x.ok = false; x.tight = true; } }
  // Zeigen: was bis zur zweiten passenden Abfahrt kommt (das sind die, bei denen man zögert) – Fremdes nur derselben Art (z. B. S-Bahn), höchstens 4 Zeilen
  const kindOf = l => lineKind({ label: l.label, mode: l.mode }), k0 = kindOf(L);
  const okIdx = items.map((x, i) => (x.ok ? i : -1)).filter(i => i >= 0), until = Math.max(okIdx.length ? okIdx[Math.min(1, okIdx.length - 1)] : -1, items.findIndex(x => x.mine));   // der eigene Zug immer mit
  const shown0 = items.filter((x, i) => i <= until && (x.ok || x.tight || kindOf(x.e) === k0)), mi = shown0.findIndex(x => x.mine);
  const shown = mi >= 4 ? [...shown0.slice(0, 3), shown0[mi]] : shown0.slice(0, 4);
  if (shown.length < 2) return { stop: L.from.name, rows: [], list: [] };   // nur der eigene Zug: steht schon in der Ansage
  const list = [], rows = shown.map(x => {
    let idx = null;
    if (x.ok && !x.mine && x.c) { idx = list.length; const c = x.c;
      list.push({ kind: "here", from: ni > 0 ? ni - 1 : "start", at: L.from.name, label: c.legs.map(l => l.label).join(" → "), transfers: c.transfers, walkStart: 0,
        dep: new Date(rt(c.legs[0].from)).toISOString(), depPlan: c.legs[0].from.plan, depPl: c.legs[0].from.track || "", firstStop: c.legs[0].from.name,
        arr: new Date(arrOf(c)).toISOString(), arrPlan: c.legs[c.legs.length - 1].to.plan, toName: last.to.name, legs: c.legs, ...(c.walkEnd ? { walkEnd: c.walkEnd } : {}) }); }
    else if (x.ok && !x.mine && x.early) { idx = list.length; const l0 = x.early.legs[0];
      list.push({ kind: "here", from: ni > 0 ? ni - 1 : "start", at: L.from.name, label: [l0.label, ...tc.legs.slice(ni + 1).map(l => l.label)].join(" → "), transfers: tc.legs.length - 1 - ni, walkStart: 0,
        dep: l0.from.rt, depPlan: l0.from.plan, depPl: l0.from.track, firstStop: L.from.name, arr: new Date(x.arr).toISOString(), arrPlan: l0.to.plan, toName: last.to.name, legs: x.early.legs,
        ...(x.early.until != null ? { until: x.early.until } : {}), ...(x.early.walkEnd ? { walkEnd: x.early.walkEnd } : {}), early: true }); }
    return { label: x.e.label, mode: x.e.mode || "", dir: x.e.direction?.[0]?.name || "", rt: new Date(rt(x.e)).toISOString(), platform: x.e.platform || "", ok: !!x.ok, mine: !!x.mine, tight: !!x.tight,
      arr: x.mine ? new Date(planArr).toISOString() : x.arr ? new Date(x.arr).toISOString() : null, idx, ...(x.ok && x.early?.via ? { via: x.early.via } : {}) };
  });
  return { stop: L.from.name, rows, list };
}

// Frühere Fahrten für EINE Teilstrecke (z. B. einen Bus früher zum Umstieg), Rest der Reise bleibt
const lineKey = l => String(l.label || "").replace(/^(Bus|Tram|STR|Fähre)\s+/i, "").replace(/\s/g, "").toUpperCase();
const plainN = n => String(n || "").replace(/\s*\([^)]*\)\s*$/, "").replace(/^(S\+U|S|U)\s+/i, "").replace(/[^a-zäöüß0-9]/gi, "").toLowerCase();
async function earlierFor(env, t, i) {
  const L = t.legs[i], dep = Date.parse(L.from.plan), now = Date.now();
  if (!L || dep < now) return [];
  let stop = L.from.stopId ? { id: L.from.stopId } : null;
  if (!stop && L.from.lat != null) stop = (await stopsNear(env, L.from.lat, L.from.lon).catch(() => []))[0] || null;
  if (!stop) return [];
  // nicht vor der Ankunft der vorigen Teilstrecke (plus Umstiegszeit) – sonst wäre der Anschluss weg
  const P = t.legs[i - 1], earliest = P ? Date.parse(P.to.plan) + Math.max(2, +L.minT || 0, +P.walk || 0) * MIN : 0;
  const from = Math.max(now, dep - 60 * MIN, earliest);
  const deps = (await stopDepartures(env, stop, from).catch(() => [])).filter(e => !e.cancelled && Date.parse(e.plan) < dep - MIN && Date.parse(e.plan) >= now - MIN);
  // gleiche Linie zuerst, sonst andere Linien; die letzten vor deiner Abfahrt sind die interessantesten
  const key = lineKey(L), cand = [...deps.filter(e => lineKey(e) === key).reverse(), ...deps.filter(e => lineKey(e) !== key).reverse()].slice(0, 8);
  const near = (a, b) => a.lat != null && b.lat != null && Math.hypot((a.lat - b.lat) * 111, (a.lon - b.lon) * 68) < 0.15;
  const out = await Promise.all(cand.map(async e => {
    const st = await tripStops(env, e.tripId, Date.parse(e.plan)).catch(() => []);
    const hit = st.find(s => (L.to.stopId && s.stopId === L.to.stopId) || plainN(s.name) === plainN(L.to.name) || near(s, L.to));
    if (!hit || Date.parse(hit.plan) > Date.parse(L.to.plan) + MIN) return null;
    return { jid: "", tid: e.tripId, label: e.label, mode: e.mode || L.mode || "", walk: L.walk || 0, minT: L.minT || 0,
      from: { eva: L.from.eva || "", name: L.from.name, plan: e.plan, platform: e.platform || "", lat: L.from.lat, lon: L.from.lon, stopId: e.stopId || stop.id },
      to: { eva: L.to.eva || hit.eva || "", name: L.to.name, plan: hit.plan, platform: hit.track || "", lat: L.to.lat ?? hit.lat, lon: L.to.lon ?? hit.lon, stopId: hit.stopId || L.to.stopId || "" } };
  }));
  const seen = new Set();
  return out.filter(Boolean).filter(c => { const k = `${lineKey(c)}@${c.from.plan}`; if (seen.has(k)) return false; seen.add(k); return true; })
    .sort((a, b) => Date.parse(a.from.plan) - Date.parse(b.from.plan)).slice(-5);
}

// Reise mit neuen Teilstrecken: Ticket und Zugehörigkeit bleiben, Überwachung beginnt neu
// Dieselbe Fahrt? Gleicher Start und gleiches Ziel zur gleichen Minute – egal, wie die Linien gerade heißen
const nStop = x => String(x || "").toLowerCase().replace(/\(.*?\)|[^a-zäöüß0-9]/g, "");
export const tripSig = L => { const a = L[0], z = L[L.length - 1]; return `${nStop(a.from.name)}@${Math.round(Date.parse(a.from.plan) / 60e3)}>${nStop(z.to.name)}@${Math.round(Date.parse(z.to.plan) / 60e3)}`; };
async function replaceLegs(env, t, legs, ticket) {
  const minT = +t.legs[0]?.minT || 0;
  t.legs = legs.map(l => cleanLeg({ ...l, minT: l.minT ?? minT }));
  // Zugehörigkeit zu einer regelmäßigen Fahrt bleibt beim Ändern erhalten (das Zeitfenster ist nach einer festen Wahl erledigt)
  const st0 = t.state || {}, keepSt = Object.fromEntries(["routine", "rname", "live"].filter(k => st0[k]).map(k => [k, st0[k]]));
  if (st0.win) keepSt.win = { ...st0.win, picked: true, list: [] };
  t.obs = []; t.state = keepSt; t.active = true; t.ends_at = t.legs[t.legs.length - 1].to.plan;
  if (["spar", "flex", "dticket", "bc100"].includes(ticket)) t.ticket = ticket;
  const now = Date.now(), cache = new Map();
  await observe(env, dueChecks(t, now, true).slice(0, 8), now, cache);
  await assess(env, t, now, cache);
  t.state = { ...t.state, rem: {}, start: null, pl: {}, zb: false };
  await db.update(env, "rb_trips", t.id, { legs: t.legs, obs: t.obs, state: t.state, ticket: t.ticket, active: true, ends_at: t.ends_at, updated_at: new Date().toISOString() });
  // Jetzt genau wie eine andere eigene Fahrt? Dann ist die andere doppelt – weg damit (nicht bei mitverfolgten Fahrten)
  let merged = 0;
  for (const o of await db.tripsOf(env, t.account_id || t.device_id).catch(() => [])) {
    if (o.id === t.id || !o.active || o.state?.follow || tripSig(o.legs) !== tripSig(t.legs)) continue;
    await db.remove(env, "rb_trips", o.id).catch(() => {}); merged++; count("t_merged");
  }
  return { ...view(t, now), ...(merged ? { merged } : {}) };
}

// Statistik: Quelle und Art einer neuen Fahrt (nur Summen)
export function countTrip(legs, src) {
  count(`t_${src}`);
  const fern = legs.some(l => /^(ICE|IC|EC|ECE|RJ|RJX|NJ|EN|TGV|FLX|FEX)\b/i.test(String(l.label || "")) || /HIGHSPEED|LONG_DISTANCE|NIGHT_RAIL/.test(l.mode || ""));
  const bus = legs.every(l => /^(BUS|COACH|TRAM|SUBWAY|METRO|FERRY)$/.test(l.mode || "") || /^(Bus|Tram|STR|U\s?\d)/i.test(String(l.label || "")));
  count(fern ? "m_fern" : bus ? "m_bus" : "m_nah");
  if (legs.some(l => l.to?.abroad)) count("m_ausland");
  count("t_legs", legs.length);
}

async function api(req, env, url) {
  const p = url.pathname, method = req.method;
  const gate = notGate(env, p, method); if (gate) return gate;

  if (p === "/api/config") { const v = await vapid(env).catch(() => null); return json({ vapid: v?.pub || null, mock: env.MOCK === "1" }); }

  // Diagnose (ohne Gerät): Version und eine Testabfrage an OpenBoards – zeigt keine Schlüssel
  if (p === "/api/health") {
    const diag = env.MOCK === "1" || keyOk(req.headers.get("X-Diag-Key"), env.DIAG_KEY);
    if (!diag) return json({ ok: true });
    const out = { notschalter: [...notAus(env)], version: "stationsliste", dbKeys: !!(env.DB_CLIENT_ID && env.DB_API_KEY), supabase: !!env.SUPABASE_SERVICE_KEY, vapid: !!env.VAPID_JWK };
    if (url.searchParams.get("probe") === "1" && out.dbKeys) {
            out.stations = (await searchStations(env, "München")).slice(0, 2).map(x => `${x.name} ${x.eva}`).join(", ");
      try { const d = await rawBoard(env, "dep", "8000261", isoBerlin(Date.now()), 1); out.openboards = `ok: ${(d.departures || []).length} Abfahrten`; }
      catch (e) { out.openboards = e.message; }
    }
    // Verbindungssuche mit echten Daten: ?route=Start>Ziel
    const rq = url.searchParams.get("route");
    if (rq && rq.includes(">")) {
      const [a, b] = rq.split(">"), [sa] = await searchStations(env, a), [sb] = await searchStations(env, b);
      out.route = { from: sa, to: sb };
      try {
        const cs = await connections(env, sa.eva, sb.eva, Date.now());
        out.connections = cs.slice(0, 4).map(c => `${c.dep} ${c.transfers} Umst.: ${c.legs.map(l => `${l.label} [${l.mode}] ${l.from.name}→${l.to.name}`).join(" | ")}`);
        if (cs[0]) out.resolved = (await resolveConnection(env, cs[0].legs)).map(l => `${l.label} jid=${l.jid ? "ok" : "–"} ${l.from.name}(${l.from.eva}) ${l.from.plan} Gl.${l.from.platform} → ${l.to.name}(${l.to.eva}) ${l.to.plan}`);
      } catch (e) { out.routeError = e.message; }
    }
    // Ablauf „Zug wählen → Ankunft am Ausstieg suchen“ mit echten Daten: ?from=Name&to=Name
    const fq = url.searchParams.get("from"), tq = url.searchParams.get("to");
    if (fq && tq && out.dbKeys) {
      const [from] = await searchStations(env, fq), [to] = await searchStations(env, tq);
      out.from = from; out.to = to;
      if (from && to) {
        const deps = await departures(env, from.eva, Date.now());
        const hit = deps.find(e => e.via.some(v => v.eva === to.eva) || e.direction.some(d => d.eva === to.eva));
        const viaNamed = deps.find(e => e.via.some(v => v.name && v.name.toLowerCase().includes(tq.toLowerCase())));
        out.train = hit ? { label: hit.label, jid: hit.jid, plan: hit.plan, via: hit.via.map(v => `${v.name}=${v.eva}`).join(" | ") } : null;
        if (!hit && viaNamed) out.trainByName = { label: viaNamed.label, jid: viaNamed.jid, via: viaNamed.via.map(v => `${v.name}=${v.eva}`).join(" | ") };
        const t = hit || viaNamed;
        if (t) {
          const viaEva = (t.via.find(v => v.eva === to.eva) || t.via.find(v => v.name.toLowerCase().includes(tq.toLowerCase())) || {}).eva || to.eva;
          out.arrEva = viaEva;
          const start = Date.parse(t.plan);
          for (let w = 0; w < 3; w++) {
            const raw = await rawBoard(env, "arr", viaEva, isoBerlin(start + w * 25 * MIN), 2);
            const list = normalize(raw, "arr");
            out[`arr window ${w}`] = { keys: Object.keys(raw).join(","), count: list.length, considered: raw.meta?.consideredStopPlaces?.slice(0, 12),
              match: list.find(x => x.jid === t.jid) ? "JA" : "nein",
              sample: list.filter(x => x.label === t.label).slice(0, 4).map(x => `${x.label} ${x.jid} ${x.plan}`) };
          }
        }
      }
    }
    return json(out);
  }

  // Seitenaufruf zählen (ohne Konto, ohne Cookies, ohne IP): nur die Seite, je Stunde summiert
  if (p === "/api/hit" && method === "POST") {
    if (isAutomat(req)) return new Response(null, { status: 204 });
    const path = (await req.text().catch(() => "")).slice(0, 200);
    // Schritte auf dem Weg zur ersten Fahrt (je Gerät nur einmal, vom Gerät selbst gemerkt) – feste Liste, sonst nichts
    const f = /^#f:([a-z_]{2,12})$/.exec(path)?.[1];
    if (f) { if (FUNNEL.has(f)) count(`f_${f}`); return new Response(null, { status: 204 }); }
    // „Ich sitze in einer Bahn“ und verpasste Anschlüsse: wie oft gezeigt/genutzt – feste Liste, nur Summen
    const u = /^#u:([a-z_]{2,12})$/.exec(path)?.[1];
    if (u) { if (UIEV.has(u)) count(`u_${u}`); return new Response(null, { status: 204 }); }
    count("pv"); count(`pv_${hitKey(path)}`);
    return new Response(null, { status: 204 });
  }

  if (p === "/api/register" && method === "POST") {
    // Vorschau-Dienste, Suchmaschinen und Testautomaten legen keine Konten an
    // Ausnahme: der eigene Morgentest weist sich mit TEST_KEY aus (Cloudflare-Geheimnis, mind. 16 Zeichen). Ohne das Geheimnis gibt es keine Ausnahme.
    const testRun = keyOk(req.headers.get("X-Test-Key"), env.TEST_KEY);
    if (!testRun && isAutomat(req)) return fail(403, "Dieser Browser wird leider nicht unterstützt. Öffne umstiegsheld.de bitte in Chrome, Safari oder Firefox – dort klappt alles.");
    if (!(await db.guard(env, `reg-ip:${(await sha(`rb-ip|${ipKey(req)}`)).slice(0, 12)}`, 3600, 200))) return fail(429, "Über dieses Internet (z. B. ein WLAN) melden sich gerade sehr viele neue Geräte an. Bitte in einer Stunde noch einmal versuchen.");
    // Gesamtgrenze über alle Anschlüsse (der eigene Morgentest ist mit seinem Schlüssel ausgenommen)
    if (!testRun && !(await db.guard(env, "reg-all", 3600, 500))) { count("lim_reg_all"); return fail(429, "Gerade melden sich sehr viele neue Geräte an. Bitte später noch einmal."); }
    // Woher kommen neue Geräte? Nur die Art des Browsers zählen (In-App-Browser von Instagram/Facebook, sonst System) – die Kennung wird nicht gespeichert
    if (testRun) count("reg_test"); else { const ua = req.headers.get("User-Agent") || "";
      count(`reg_${/Instagram/i.test(ua) ? "ig" : /FBAN|FBAV|FB_IAB/i.test(ua) ? "fb" : /iPhone|iPad|iPod/i.test(ua) ? "ios" : /Android/i.test(ua) ? "android" : "pc"}`); }
    const token = b64u(crypto.getRandomValues(new Uint8Array(24)));
    const b = await jsonBody(req);
    const acc = await db.insert(env, "rb_accounts", { favs: [] });
    const d = await db.insert(env, "rb_devices", { token_hash: await sha(token), account_id: acc.id, label: testRun ? "TEST Morgentest" : LABEL(b.label) });
    return json({ id: d.id, token });
  }

  // Nur lokal: Cron sofort auslösen
  // plus=N verschiebt auch die Testdaten (Verspätungen/Ausfälle gelten dann für diese Uhrzeit)
  // Testserver: Verspätungen im Berliner Testnetz setzen, z. B. /api/mock/delay?set=Bus%20115:4,U%207:3 (leer = keine)
  if (p === "/api/mock/delay" && env.MOCK === "1") { if (url.searchParams.has("set")) globalThis.RB_MOCK_DELAY = url.searchParams.get("set"); return json({ delay: globalThis.RB_MOCK_DELAY ?? process?.env?.RB_MOCK_DELAY ?? "" }); }
  if (p === "/api/mock/cut" && env.MOCK === "1") { if (url.searchParams.has("set")) { globalThis.RB_MOCK_CUT = url.searchParams.get("set"); if (globalThis.RB_MOCK_CUT) globalThis.RB_MOCK_BERLIN = true; } return json({ cut: globalThis.RB_MOCK_CUT ?? "" }); }
  if (p === "/api/mock/tick" && env.MOCK === "1") { const sh = (+url.searchParams.get("plus") || 0) * MIN; globalThis.RB_MOCK_SHIFT = sh; return json(await runMonitor(env, Date.now() + sh)); }

  // Live-Link für Abholer: aktueller Stand einer Reise zum Ansehen – ohne Konto, ohne Namen, nur Fahrtdaten
  if (/^\/api\/live\//.test(p) && !/^\/api\/live\/[A-Za-z0-9_-]{8,16}$/.test(p)) return fail(404, "Diesen Link gibt es nicht (mehr).");
  const ml = /^\/api\/live\/([A-Za-z0-9_-]{8,16})$/.exec(p);
  if (ml && method === "GET") {
    const sh = await db.get(env, "rb_shares", ml[1]).catch(() => null);
    if (!sh?.trip_id) return fail(404, "Diesen Link gibt es nicht (mehr).");
    const t = await db.get(env, "rb_trips", sh.trip_id).catch(() => null);
    if (!t) return fail(404, "Die Fahrt wurde gelöscht – es gibt dazu nichts mehr zu sehen.");
    if (Date.parse(t.ends_at) < Date.now() - 6 * 3600e3) return fail(410, "Der Live-Link zeigt nur bis ein paar Stunden nach der Ankunft etwas an.");
    const v = view(t, Date.now()), L = v.legs, st = t.state || {};
    count("lv_open");
    return json({ phase: v.phase, status: v.status, finalDelay: v.finalDelay, current: v.current, missed: v.missed, ended: !t.active,
      changed: !!st.origArr, planArr: v.planArr, checkedAt: v.checkedAt,
      legs: L.map(l => ({ label: l.label, mode: l.mode, live: !!(l.dep.live || l.arr.live), dep: { name: l.dep.name, plan: l.dep.plan, rt: l.dep.rt, platform: l.dep.platform, cancelled: l.dep.cancelled },
        arr: { name: l.arr.name, plan: l.arr.plan, rt: l.arr.rt, platform: l.arr.platform, cancelled: l.arr.cancelled } })),
      transfers: v.transfers.map(x => ({ at: x.at, gap: x.gap, status: x.status })),
      // Tür zu Tür: Ankunft an der Zieladresse. Den Namen nur, wenn es ein eigener Ort ist („🏫 Schule“) – keine Adresse weitergeben
      ...(() => { const z = L[L.length - 1], m = z.walkTo ? Math.round(+z.walkEnd || 0) : 0; if (!m) return {};
        const nm = String(z.walkTo.name || ""), own = /^\p{Extended_Pictographic}/u.test(nm);
        return { door: { min: m, rt: new Date(Date.parse(z.arr.rt) + m * 60e3).toISOString(), plan: new Date(Date.parse(z.arr.plan) + m * 60e3).toISOString(), ...(own ? { name: nm.replace(/^\p{Extended_Pictographic}\uFE0F?\s*/u, "") } : {}) } }; })(),
      ...(st.origArr ? { origArr: st.origArr } : {}) });
  }

  // Geteilte Verbindung abrufen – ohne Konto, damit auch neue Nutzer sie sehen können
  if (/^\/api\/shared\//.test(p) && !/^\/api\/shared\/[A-Za-z0-9_-]{8,16}$/.test(p)) return fail(404, "Diesen Link gibt es nicht (mehr).");   // unvollständig kopiert
  const mg = /^\/api\/shared\/([A-Za-z0-9_-]{8,16})$/.exec(p);
  if (mg && method === "GET") {
    const sh = await db.get(env, "rb_shares", mg[1]).catch(() => null);
    if (!sh || sh.trip_id) return fail(404, "Diesen Link gibt es nicht (mehr).");
    if (Date.parse(sh.ends_at) < Date.now() - 30 * MIN) return fail(410, "Diese Verbindung ist schon vorbei.");
    count("sh_open");
    return json(sh.routine?.pkg ? { kind: "package", pkg: sh.routine.pkg } : sh.routine ? { kind: "routine", legs: sh.legs, routine: sh.routine } : { kind: "trip", legs: sh.legs, ends_at: sh.ends_at });
  }

  const dev = await device(env, req);
  if (!dev) return fail(401, "Gerät unbekannt");
  const lim = await limitGate(env, req, dev, p, method); if (lim) return lim;
  // Wer etwas anlegt oder speichert, nutzt die App wirklich (für die Zahl „echte Nutzer“)
  if (method !== "GET" && /^\/api\/(trips|routines|favs|places|push|import|follow|recovery|devices\/join)/.test(p)) await db.markUsed(env, dev.account_id);

  // Rückmeldung: „Hat dir Umstiegsheld heute geholfen?“ (trip), „Was ist dir am wichtigsten?“ (top), freier Text (free)
  if (p === "/api/feedback" && method === "POST") {
    const b = await jsonBody(req), kind = String(b.kind || "");
    const VALS = { trip: ["yes", "no"], top: ["warn", "planb", "pakete", "teilen", "ticket", "other"], free: [""] };
    if (!Object.hasOwn(VALS, kind)) return fail(400, "Unbekannte Rückmeldung");
    const value = String(b.value || ""), text = String(b.text || "").replace(/[<>]/g, "").trim().slice(0, 1000);
    if (kind !== "free" && !VALS[kind].includes(value)) return fail(400, "Unbekannte Antwort");
    if (kind === "free" && text.length < 3) return fail(400, "Schreib bitte ein paar Worte.");
    if (!(await db.guard(env, `fb:${dev.account_id}`, 86400, 20))) return fail(429, "Danke! Für heute ist genug angekommen.");
    await db.insert(env, "rb_feedback", { account_id: dev.account_id, kind, value: value || null, text: text || null, ver: String(b.ver || "").slice(0, 20) });
    count(`fb_${kind}${value ? "_" + value : ""}`);
    return json({ ok: true });
  }

  // Hilfe: Frage in eigenen Worten → Antwort aus dem Hilfetext; nicht geholfen → an Umstiegsheld schicken
  if (p === "/api/help/ask" && method === "POST") {
    const b = await jsonBody(req), q = String(b.q || "").trim().slice(0, 500);
    if (q.length < 3) return fail(400, "Bitte stell deine Frage in ein paar Worten.");
    if (!(await db.guard(env, `help:${dev.account_id}`, 86400, 30)) || !(await db.guard(env, "help-all", 86400, 1500))) return fail(429, "Für heute sind die Fragen aufgebraucht. Antworten auf viele Fragen findest du unter umstiegsheld.de/hilfe – oder frag morgen wieder.");
    const ctx = String(b.ctx || "").replace(/[<>]/g, "").slice(0, 80);   // Seite in der App, von der aus gefragt wurde
    const r = await helpAnswer(env, url.origin, q, ctx);
    const row = await db.insert(env, "rb_help", { account_id: dev.account_id, q, a: r.a, unsure: r.unsure, ver: String(b.ver || "").slice(0, 20), ctx: ctx || null }).catch(() => null);
    return json({ id: row?.id || null, a: r.a, unsure: r.unsure });
  }
  const mhelp = /^\/api\/help\/([0-9a-f-]{36})\/(rate|send)$/i.exec(p);
  if (mhelp && method === "POST") {
    const h = await db.get(env, "rb_help", mhelp[1]);
    if (!h || h.account_id !== dev.account_id) return fail(404, "Frage nicht gefunden");
    const b = await jsonBody(req);
    if (mhelp[2] === "rate") { await db.update(env, "rb_help", h.id, { helpful: !!b.helpful }); count(b.helpful ? "help_yes" : "help_no"); return json({ ok: true }); }
    if (h.sent_at) return json({ ok: true, mailed: !!h.mailed });
    if (!(await db.guard(env, `helpsend:${dev.account_id}`, 86400, 10))) return fail(429, "Du hast heute schon einiges geschickt – danke! Morgen geht wieder mehr.");
    const note = String(b.note || "").trim().slice(0, 1000);
    const mailed = await mailOwner(env, `Hilfe-Frage: ${h.q.slice(0, 60)}`, `${h.ctx ? `Gefragt auf: ${h.ctx}\n\n` : ""}Frage:\n${h.q}\n\nAntwort der Hilfe:\n${h.a || "–"}\n\nErgänzung:\n${note || "–"}\n\n${h.unsure ? "Die Hilfe war sich unsicher." : ""}\nVersion: ${h.ver || "?"} · ${new Date().toISOString()}\nKonto: ${String(dev.account_id).slice(0, 8)}`).catch(e => { console.log("Mail:", e.message); return false; });
    await db.update(env, "rb_help", h.id, { sent_at: new Date().toISOString(), note: note || null, mailed, helpful: false });
    count("help_sent");
    return json({ ok: true, mailed });
  }

  // Bahnhofsnummer für einen Bahnhof im Ausland (Übergabe an bahn.de)
  if (p === "/api/ibnr") {
    const nm = (url.searchParams.get("name") || "").slice(0, 80), la = +url.searchParams.get("lat"), lo = +url.searchParams.get("lon");
    const known = { "wien hbf": "8103000", "wien hauptbahnhof": "8103000", "salzburg hbf": "8100002" }[nm.toLowerCase().trim()];
    if (known) return json({ eva: known });
    const { stationIbnr } = await import("./vbbhafas.js");
    const r = await stationIbnr(env, nm, Number.isFinite(la) && la ? la : null, Number.isFinite(lo) && lo ? lo : null).catch(() => null);
    count(r ? "ibnr_hit" : "ibnr_miss");
    return json({ eva: r?.eva || null });
  }
  if (p === "/api/stations") {
    const q = url.searchParams.get("q") || "", st = await searchStations(env, q);
    if (url.searchParams.get("stops") !== "1") return json(st);
    // zusätzlich Bus-/Tram-/U-Bahn-Haltestellen; Bahnhöfe zuerst, Haltestellen nahe einem Bahnhof gleichen Namens weglassen
    const stops = await searchStops(env, q).catch(() => []);
    const near = (a, b) => b.lat != null && Math.hypot((a.lat - b.lat) * 111, (a.lon - b.lon) * 68) < 0.4;
    const coords = st.map(s => ({ ...s, ...(byEva(s.eva) || {}) }));
    // nur Treffer, die wirklich zur Eingabe passen; in der Nähe zuerst (Start, Standort, gespeicherter Ort – sonst grob der Internetanschluss)
    const [la, lo] = String(url.searchParams.get("near") || "").split(",").map(Number), cfLat = +req.cf?.latitude, cfLon = +req.cf?.longitude;
    const bias = la > 45 && la < 56 && lo > 4 && lo < 18 ? { lat: la, lon: lo } : Number.isFinite(cfLat) && Number.isFinite(cfLon) && (cfLat || cfLon) ? { lat: cfLat, lon: cfLon } : null;
    const km = x => (bias && x.lat != null ? Math.hypot((x.lat - bias.lat) * 111, (x.lon - bias.lon) * 68) : 0);
    const byNear = arr => arr.map((x, i) => ({ x, i, d: km(x) })).sort((a, b) => (a.d < 30) - (b.d < 30) ? (b.d < 30) - (a.d < 30) : a.i - b.i).map(o => o.x);
    const stn = byNear(coords.filter(s => matchesName(s.name, q))).map(({ lat, lon, ...s }) => ({ ...s, ...(st.find(x => x.eva === s.eva) || {}) }));
    return json([...stn.slice(0, 6), ...byNear(stops.filter(x => matchesName(x.name, q) && !coords.some(s => near(x, s))))].slice(0, 10));
  }
  // Bahnhöfe in der Nähe (für „Von: mein Standort“) – der Standort wird nicht gespeichert
  if (p === "/api/stations/near") {
    const lat = +url.searchParams.get("lat"), lon = +url.searchParams.get("lon");
    if (!(lat > 45 && lat < 56 && lon > 4 && lon < 18)) return fail(400, "Standort liegt außerhalb des Suchgebiets.");
    const wide = url.searchParams.get("wide") === "1";   // „Wo steigst du ein?“: mehr Haltestellen ringsum
    const stops = url.searchParams.get("stops") === "1" ? await stopsNear(env, lat, lon, wide).catch(() => []) : [];
    const st = env.MOCK === "1" ? [{ eva: "8011160", name: "Berlin Hbf", dist: 800 }, { eva: "8010205", name: "Leipzig Hbf", dist: 2400 }] : nearby(lat, lon);
    return json(mergeNear([...stops, ...st].sort((a, b) => a.dist - b.dist)).slice(0, wide ? 10 : 6));
  }

  // „Ich sitze in einer Bahn“ (Thomas 18.12.: in der Ringbahn, App rechnete ab Treptower Park): Bahnen, die gerade hier fahren –
  // je Bahn der nächste Halt. Daraus plant die App ab dort weiter; „sitzen bleiben“ ist dann eine der Verbindungen.
  if (p === "/api/trainsnear") {
    const lat = +url.searchParams.get("lat"), lon = +url.searchParams.get("lon"), now = Date.now();
    if (!(lat > 45 && lat < 56 && lon > 4 && lon < 18)) return fail(400, "Standort liegt außerhalb des Suchgebiets.");
    const stops = (await stopsNear(env, lat, lon, false).catch(() => [])).filter(s => s.id && s.dist < 1200).slice(0, 3);
    const deps = (await Promise.all(stops.map(s => stopDepartures(env, s, now - 6 * MIN).then(l => l.map(d => ({ ...d, at: s.name, dist: s.dist }))).catch(() => [])))).flat()
      .filter(d => d.tripId && !d.cancelled && !/WALK|BIKE|CAR/.test(d.mode || "") && Date.parse(d.rt) >= now - 6 * MIN && Date.parse(d.rt) <= now + 3 * MIN);
    const seen = new Set(), pick = [];
    for (const d of deps.sort((a, b) => Math.abs(Date.parse(a.rt) - now) - Math.abs(Date.parse(b.rt) - now))) {
      if (seen.has(d.tripId) || pick.length >= 6) continue; seen.add(d.tripId); pick.push(d);
    }
    const out = [];
    for (const d of pick) {
      const st = await tripStops(env, d.tripId, now).catch(() => []), nx = st.find(x => !x.cancelled && Date.parse(x.rt || x.plan) > now + 30e3);
      if (!nx) continue;
      out.push({ label: d.label, mode: d.mode, dir: d.direction?.[0]?.name || "", at: d.at, dep: d.rt, tid: d.tripId,
        next: { name: nx.name, eva: nx.eva || "", lat: nx.lat, lon: nx.lon, plan: nx.plan, rt: nx.rt || nx.plan } });
    }
    count("trainsnear");
    return json(out);
  }

  // Haltestellen ohne DB-Nummer: Abfahrten und Fahrtverlauf über Transitous
  if (p === "/api/stopdepartures") {
    const id = url.searchParams.get("id") || "", t = Date.parse(url.searchParams.get("time") || "") || Date.now();
    if (!id) return fail(400, "Haltestelle fehlt");
    return json(await stopDepartures(env, { id }, t));
  }
  // Halte unterwegs einer Teilstrecke deiner Fahrt (zum Aufklappen im Fahrtverlauf)
  if (p === "/api/legstops") {
    const t = await ownTrip(env, dev, url.searchParams.get("trip") || ""), i = +url.searchParams.get("i");
    const leg = t?.legs?.[i];
    if (!leg || !Number.isInteger(i)) return fail(404, "Fahrt nicht gefunden");
    let stops = await legStops(env, leg, t.obs?.[i] || {}).catch(() => null), src = "vbb";
    // Noch keine VBB-Fahrt zur Hand (Teilstrecke kommt erst später dran): in Berlin/Brandenburg frisch beim VBB holen – eine Abfrage, ganze Fahrt mit Zeiten
    if (!stops && env.MOCK !== "1") { const h = await hafasLeg(env, { ...leg, from: withCoords(leg.from), to: withCoords(leg.to) }, {}, Date.now()).catch(() => null);
      if (h?.ref) stops = await legStops(env, leg, { ...h, refPlan: leg.from.plan }).catch(() => null); }
    // Transitous (S 46, 18.12.: gedrosselt → leere Liste, die App zeigte gar nichts) – Fehler zählt als „nichts bekommen“, nicht als „keine Halte“
    if (!stops && (leg.tid || env.MOCK === "1")) {
      src = "transitous";
      const a = Date.parse(leg.to.plan);
      stops = (await tripStops(env, leg.tid || "mock", Date.parse(leg.from.plan)).catch(() => null))?.filter(x => Date.parse(x.plan) < a - 30e3).map(x => ({ name: x.name, plan: x.plan, rt: x.rt || x.plan, live: false, ...(x.cancelled ? { cancelled: true } : {}) }));
      if (stops && !stops.length && a - Date.parse(leg.from.plan) > 6 * MIN) stops = null;   // lange Fahrt ohne einen Halt: Antwort war leer, nicht die Strecke
    }
    // Notlösung: Reihenfolge der Halte aus der DB-Abfahrtstafel – eine Abfrage, nur Namen (Zeiten je Halt würden eine Abfrage pro Bahnhof kosten)
    if (!stops && leg.from.eva && env.MOCK !== "1") {
      const pl = Date.parse(leg.from.plan), k = n => String(n || "").toLowerCase().replace(/\(.*?\)/g, "").replace(/[^a-zäöüß0-9]/g, "");
      const hit = await findJourney(env, "dep", leg.from.eva, leg.jid || "", pl, { windows: 1, maxVia: 40, label: leg.label, after: pl - MIN, expect: pl, near: 2 * MIN }).catch(() => null);
      const via = (hit?.via || []).filter(x => x.name), e = via.findIndex(x => (leg.to.eva && x.eva === leg.to.eva) || k(x.name) === k(leg.to.name));
      if (e > 0) { stops = via.slice(0, e).map(x => ({ name: x.name, plan: null, rt: null, noTime: true, ...(x.cancelled ? { cancelled: true } : {}) })); src = "db"; }
    }
    return json({ stops: (stops || []).slice(0, 60), src: stops ? src : "" });
  }
  if (p === "/api/tripstops") {
    const id = url.searchParams.get("trip") || "", after = Date.parse(url.searchParams.get("after") || "") || Date.now();
    if (!id) return fail(400, "Fahrt fehlt");
    return json(await tripStops(env, id, after));
  }
  if (p === "/api/departures") {
    const eva = url.searchParams.get("eva"), t = Date.parse(url.searchParams.get("time") || "") || Date.now();
    if (!/^\d{6,9}$/.test(eva || "")) return fail(400, "Bahnhof fehlt");
    return json(await departures(env, eva, t));
  }

  // Reise einlesen (Screenshot, PDF, Text/Link) – mit Tageslimit pro Gerät
  if (p === "/api/import" && method === "POST") {
    const b = await jsonBody(req);
    const files = (Array.isArray(b.files) ? b.files : []).filter(f => f && typeof f.data === "string" && f.data.length < 7e6).slice(0, 3);
    const text = String(b.text || "").slice(0, 8000);
    if (!files.length && text.trim().length < 10) return fail(400, "Bitte einen Screenshot, ein PDF oder einen Text mit der Verbindung einfügen.");
    if (!files.length && onlyBahnLink(text)) return count("imp_reject"), fail(400, "In diesem Link steht die Verbindung selbst nicht drin – die Bahn speichert sie nur auf ihrer Seite. So klappt es: in der DB-App bei der Verbindung „Teilen“ → „Text kopieren“ und hier einfügen, oder einfach einen Screenshot der Reiseübersicht.");
    const day = new Date().toISOString().slice(0, 10), use = dev.usage?.day === day ? dev.usage.n : 0, limit = +(env.IMPORT_DAILY_LIMIT || 10);
    count("imp_try");
    if (use >= limit) { count("imp_limit"); return fail(429, `Heute schon ${limit} Reisen eingelesen. Morgen geht es weiter – oder die Verbindung über „Von / Nach“ suchen.`); }
    // Gesamt-Deckel für alle zusammen (Kostenbremse), Standard 150 Einlesungen am Tag
    const all = +(env.IMPORT_GLOBAL_LIMIT || 150), since = new Date(Date.parse(day + "T00:00:00Z")).toISOString();
    const usedAll = (await db.statsSince(env, since).catch(() => [])).reduce((a, x) => a + (x.ai || 0), 0);
    if (usedAll >= all) { count("imp_limit"); return fail(429, "Das Einlesen ist für heute ausgelastet. Bitte die Verbindung über „Von / Nach“ suchen – das geht genauso."); }
    await db.update(env, "rb_devices", dev.id, { usage: { day, n: use + 1 } }).catch(() => {});
    return json(await importTrip(env, { text, files }).catch(e => { count("imp_err"); throw e; }));
  }

  // Verbindungssuche Von → Nach
  if (p === "/api/connections") {
    // Start/Ziel: DB-Bahnhofsnummer oder „@lat,lon“ (Haltestelle)
    const pt = v => { const m = /^@(-?\d{1,2}\.\d+),(-?\d{1,3}\.\d+)$/.exec(v || ""); return m ? { lat: +m[1], lon: +m[2] } : /^\d{6,9}$/.test(v || "") ? v : null; };
    const from = pt(url.searchParams.get("from")), to = pt(url.searchParams.get("to"));
    if (!from || !to) return fail(400, "Start oder Ziel fehlt");
    const t = Date.parse((url.searchParams.get("time") || "").replace(" ", "+")) || Date.now();
    const regional = url.searchParams.get("regional") === "1";   // nur Nahverkehr (Deutschlandticket)
    const list = await connections(env, from, to, t, +url.searchParams.get("min") || 0, url.searchParams.get("arrive") === "1", { regional, flix: true })   // Flixtrain markiert mitliefern – die App blendet sie aus und gibt nur einen Hinweis, wenn sie besser wären
      .catch(e => { if (!regional) throw e; return connections(env, from, to, t, +url.searchParams.get("min") || 0, url.searchParams.get("arrive") === "1", { regional: true, noModes: true, flix: true }); });
    await liveCheck(env, list);
    // Suche „ab jetzt“: was laut Live-Stand schon weg ist, nicht anbieten (Thomas 17.12. ab Landsberger Allee: Verbindung „in der Vergangenheit“).
    // Eine bewusst frühere Uhrzeit (z. B. nachträglich eintragen, du sitzt schon drin) bleibt ungefiltert.
    if (url.searchParams.get("arrive") !== "1" && t >= Date.now() - 2 * MIN) {
      const gone = c => Date.parse(c.legs[0].from.rt || c.legs[0].from.plan) - (c.walkStart || 0) * MIN < Date.now() - MIN;
      for (let i = list.length - 1; i >= 0; i--) if (gone(list[i])) list.splice(i, 1);
      // Verspätete Züge, die laut Fahrplan schon weg wären, laut Live-Daten aber noch kommen (Peter 18.12.: ICE 941 planmäßig 18:01, fährt 18:43 –
      // die Suche ab jetzt kannte ihn nicht). Eine Suche eine Stunde früher; nur Bahn/S-Bahn-Starts, höchstens zwei, als Hinweis markiert.
      const railMode = l => /RAIL|SUBURBAN|LONG_DISTANCE|NIGHT/.test(l?.mode || "");
      // … und nur, wenn die Liste eine Lücke lässt (erste Abfahrt erst in 15 Min. oder später) – sonst bringt ein verspäteter Zug nichts und kostet eine Abfrage
      const firstDep = list.length ? Math.min(...list.map(c => Date.parse(c.legs[0].from.rt || c.legs[0].from.plan))) : Infinity;
      if (!regional && list.some(c => railMode(c.legs[0])) && firstDep - Date.now() >= 15 * MIN) {   // nur, wo es um Züge geht – reine Bus-Suchen kosten keine zweite Abfrage
        const early = await connections(env, from, to, Date.now() - 60 * MIN, +url.searchParams.get("min") || 0, false, { flix: false }).catch(() => []);
        await liveCheck(env, early);
        const sig = c => c.legs.map(x => `${x.label}@${x.from.plan}`).join("|"), have = new Set(list.map(sig)), now = Date.now();
        const late = early.filter(c => !c.cancelled && !c.liveBad && c.liveDep && c.liveDelay >= 5 && railMode(c.legs[0]) && !have.has(sig(c))
          && Date.parse(c.legs[0].from.plan) - (c.walkStart || 0) * MIN < now - MIN && Date.parse(c.liveDep) - (c.walkStart || 0) * MIN >= now + MIN).slice(0, 2);
        for (const c of late) { const l0 = c.legs[0]; l0.from = { ...l0.from, rt: c.liveDep };
          c.lateTrain = { label: l0.label, plan: l0.from.plan, rt: c.liveDep, delay: c.liveDelay }; list.unshift(c); }
        if (late.length) count("late_offer", late.length);
      }
    }
    // fast alles fällt laut Live-Daten aus (z. B. Strecke gesperrt): gezielt ohne die betroffene Linie weitersuchen
    const okN = list.filter(c => !c.cancelled && !c.flix).length, cutL = list.flatMap(c => c.legs).find(l => l.cancelled);
    if (okN < 2 && cutL) {
      const more = await connections(env, from, to, t, +url.searchParams.get("min") || 0, url.searchParams.get("arrive") === "1", { regional, avoid: { label: cutL.label, mode: cutL.mode } }).catch(() => []);
      await liveCheck(env, more);
      const key = c => c.legs.map(l => `${l.label}@${l.from.plan}`).join("|"), have = new Set(list.map(key));
      list.push(...more.filter(c => !have.has(key(c))));
      list.sort((x, y) => Date.parse(x.legs[0].from.plan) - Date.parse(y.legs[0].from.plan));
    }
    return json(list);
  }
  // Gewählte Verbindung → Teilstrecken mit DB-Fahrtkennungen
  if (p === "/api/resolve" && method === "POST") {
    const b = await jsonBody(req);
    if (!Array.isArray(b.legs) || !b.legs.length) return fail(400, "Verbindung fehlt");
    if (b.legs.length > 8) return fail(400, "Höchstens 8 Teilstrecken pro Reise.");
    return json(await resolveConnection(env, b.legs));
  }

  // Ankunft eines gewählten Zugs am Ausstiegsbahnhof ermitteln → fertige Teilstrecke
  if (p === "/api/leg" && method === "POST") {
    const b = await jsonBody(req);
    if (!b.jid || !/^\d{6,9}$/.test(b.toEva || "") || !b.from?.plan) return fail(400, "Angaben unvollständig");
    // Halt nicht auf der Strecke des Zugs: gar nicht erst suchen
    if (b.onRoute === false) return fail(400, `${b.label} hält laut Fahrplan nicht in ${b.toName || "diesem Bahnhof"}. Wähle einen Halt aus der Liste – oder suche die ganze Verbindung über „Neue Reise → Von / Nach“.`);
    const start = Date.parse(b.from.plan) + 10 * MIN;
    const hit = await findJourney(env, "arr", b.toEva, b.jid, start, { windows: 14, label: b.label, after: Date.parse(b.from.plan) });   // bis ca. 6 Std. Fahrzeit
    if (!hit) return fail(404, b.onRoute === false
      ? `${b.label} hält laut Fahrplan nicht in ${b.toName || "diesem Bahnhof"}. Wähle einen Halt aus der Liste und füge danach einen Umstieg hinzu.`
      : `Die Ankunft von ${b.label} in ${b.toName || "diesem Bahnhof"} wurde nicht gefunden. Bitte einen anderen Halt wählen oder es gleich noch einmal versuchen.`);
    return json({ jid: b.jid, label: b.label, from: b.from,
      to: { eva: b.toEva, name: hit.name || b.toName || "", plan: hit.plan, platform: hit.platformPlan || hit.platform } });
  }

  if (p === "/api/trips" && method === "GET") {
    const now = Date.now(), trips = await db.tripsOf(env, dev.account_id), cache = new Map();
    // Einmalig: fehlende Koordinaten von Haltestellen ohne DB-Nummer (Bus/Tram) nachschlagen – für die Fußweg-Navigation
    for (const t of trips) {
      if (t.state?.geo) continue;
      let changed = false;
      for (let i = 0; i < t.legs.length; i++) for (const side of ["from", "to"]) {
        const st = t.legs[i][side];
        if (st.lat != null || (st.eva && byEva(st.eva))) continue;
        const other = withCoords(side === "to" ? (t.legs[i + 1]?.from || t.legs[i].from) : (t.legs[i - 1]?.to || t.legs[i].to));
        const c = await geocodeStop(env, st.name, other.lat != null ? other : null).catch(() => null);
        if (c) { t.legs[i][side] = { ...st, ...c }; changed = true; }
      }
      t.state = { ...(t.state || {}), geo: true };
      await db.update(env, "rb_trips", t.id, { legs: t.legs, state: t.state }).catch(() => {});
    }
    // Keine Live-Abfragen beim Öffnen: die Überwachung läuft ohnehin jede Minute – so startet die App sofort
    // grob: als App installiert? welcher Browser? Mitteilungen möglich? (für die Betriebsstatistik)
    const app = req.headers.get("X-RB-App") === "1", [bw0, cp0, mb0] = String(req.headers.get("X-RB-Env") || "").split("|"), mobile = mb0 === "1" ? true : mb0 === "0" ? false : null;
    const browser = ["Chrome", "Samsung Internet", "Firefox", "Edge", "Opera", "Brave", "Safari", "DuckDuckGo", "diesem Browser"].includes(bw0) ? (bw0 === "diesem Browser" ? "unbekannt" : bw0) : null, canPush = cp0 === "1";
    if (Date.parse(dev.last_seen || 0) < now - 3600e3 || !!dev.app !== app || (browser && dev.browser !== browser) || !!dev.can_push !== canPush || (mobile != null && dev.mobile !== mobile))
      await db.update(env, "rb_devices", dev.id, { last_seen: new Date().toISOString(), app, ...(browser ? { browser } : {}), can_push: canPush, ...(mobile != null ? { mobile } : {}) }).catch(() => {});
    return json(trips.map(t => view(t, now)));
  }

  if (p === "/api/trips" && method === "POST") {
    const b = await jsonBody(req);
    const legs = Array.isArray(b.legs) ? b.legs : [];
    const bad = checkLegs(legs); if (bad) return fail(400, bad);
    const ticket = ["spar", "flex", "dticket", "bc100"].includes(b.ticket) ? b.ticket : "flex";
    const clean = legs.map(cleanLeg);
    // Dieselbe Reise schon da (z. B. doppelt getippt oder Antwort ging verloren)? Dann keine zweite anlegen
    const sigOf = L => L.map(l => `${String(l.label).replace(/\s/g, "")}@${Date.parse(l.from.plan)}>${Date.parse(l.to.plan)}`).join("|");
    const mine = await db.tripsOf(env, dev.account_id).catch(() => []);
    const twin = mine.find(t => t.active && !t.state?.follow && (sigOf(t.legs) === sigOf(clean) || tripSig(t.legs) === tripSig(clean)));
    if (twin) return json({ ...view(twin, Date.now()), existed: true }, 200);
    if (mine.length >= MAX_TRIPS) return fail(429, `Du hast schon ${MAX_TRIPS} laufende Fahrten. Bitte lösche zuerst eine, die du nicht mehr brauchst.`);
    // Verspätungen, die die Suche schon kannte, gleich übernehmen (Mara-Test: U 7 war +6, die Fahrt rechnete aber bis zur ersten
    // Prüfung dieser Teilstrecke mit Fahrplan → falsches „knapp“, dieselbe U 7 als „sicherer“, „erwischt?“ zur falschen Zeit)
    const seedT = Date.now(), okRt = (rt, plan) => { const a = Date.parse(rt), b0 = Date.parse(plan); return Number.isFinite(a) && Number.isFinite(b0) && a - b0 >= MIN && a - b0 <= 180 * MIN ? new Date(a).toISOString() : null; };
    const seed = legs.map((l, i) => { const d = okRt(l.live?.dep?.rt || l.from?.rt, clean[i].from.plan), a = okRt(l.live?.arr?.rt || l.to?.rt, clean[i].to.plan);
      return { ...(d ? { dep: { rt: d, t: seedT, src: "search" } } : {}), ...(a ? { arr: { rt: a, t: seedT, src: "search" } } : {}) }; });
    const trip = await db.insert(env, "rb_trips", { device_id: dev.id, account_id: dev.account_id, ticket, legs: clean, obs: seed.some(o => o.dep || o.arr) ? seed : [], state: { ...(b.src === "import" ? { bought: true } : {}), ...notBeforeOf(b.notBefore, clean) }, active: true, ends_at: clean[clean.length - 1].to.plan });
    countTrip(clean, ["search", "board", "import", "quick", "fav", "share"].includes(b.src) ? b.src : "other");
    const now = Date.now(), cache = new Map();
    // Erste Prüfung darf das Anlegen nicht scheitern lassen – sonst ist die Reise da, die App meldet aber einen Fehler
    try { await observe(env, dueChecks(trip, now, true).slice(0, 8), now, cache); await assess(env, trip, now, cache); await himCheck(env, trip, now); }
    catch (e) { console.log("Erste Prüfung:", e.message); }
    // Meldungen beginnen mit dem ersten Cron-Lauf – auch für Gleiswechsel oder Zugbindung, die schon beim Anlegen bestehen
    trip.state = { ...trip.state, rem: {}, start: null, pl: {}, zb: false };
    await db.update(env, "rb_trips", trip.id, { obs: trip.obs, state: trip.state });
    const replaced = await replaceOld(env, mine, trip, now).catch(e => { console.log("Alte Fahrt beenden:", e.message); return 0; });
    return json({ ...view(trip, now), replaced }, 201);
  }

  // Mitverfolgen (vom Live-Link): eigene Kopie der Fahrt, die sich mit dem Original abgleicht – mit ganz normalen Mitteilungen
  if (p === "/api/follow" && method === "POST") {
    const b = await jsonBody(req), code = String(b.id || "");
    const sh = /^[A-Za-z0-9_-]{8,16}$/.test(code) ? await db.get(env, "rb_shares", code).catch(() => null) : null;
    const src = sh?.trip_id ? await db.get(env, "rb_trips", sh.trip_id).catch(() => null) : null;
    if (!src || Date.parse(src.ends_at) < Date.now() - 30 * MIN) return fail(410, "Diese Fahrt ist schon vorbei oder wurde gelöscht.");
    if ((src.account_id || src.device_id) === dev.account_id) return json({ ...view(src, Date.now()), own: true });   // eigene Fahrt: einfach öffnen
    const mine = await db.tripsOf(env, dev.account_id).catch(() => []), twin = mine.find(t => t.state?.follow?.trip === src.id);
    if (twin) return json({ ...view(twin, Date.now()), existed: true });
    if (mine.length >= MAX_TRIPS) return fail(429, `Du hast schon ${MAX_TRIPS} laufende Fahrten. Bitte lösche zuerst eine, die du nicht mehr brauchst.`);
    const trip = await db.insert(env, "rb_trips", { device_id: dev.id, account_id: dev.account_id, ticket: "flex", legs: src.legs.map(l => ({ ...l, minT: 0 })), obs: JSON.parse(JSON.stringify(src.obs || [])),
      state: { follow: { trip: src.id, code }, rem: {}, start: null, pl: {}, zb: false, ...(src.state?.at ? { at: src.state.at } : {}) }, active: true, ends_at: src.ends_at });
    countTrip(trip.legs, "follow");
    return json(view(trip, Date.now()), 201);
  }

  // Teilen: Verbindung ohne persönliche Angaben (keine Namen, kein Konto) unter einem kurzen Link ablegen
  const msh = /^\/api\/trips\/([0-9a-f-]{36})\/share$/i.exec(p);
  if (msh && method === "POST") {
    const t = await ownTrip(env, dev, msh[1]);
    if (!t) return fail(404, "Reise nicht gefunden");
    const sig = t.legs.map(l => `${l.label}@${l.from.plan}`).join("|");
    let id = t.state?.share?.sig === sig ? t.state.share.id : null;
    if (!id || !(await db.get(env, "rb_shares", id).catch(() => null))) {
      id = b64u(crypto.getRandomValues(new Uint8Array(8)));
      const legs = t.legs.map(l => { const c = noDoors(cleanLeg(l)); delete c.minT; return c; });
      await db.insert(env, "rb_shares", { id, legs, ends_at: t.legs[t.legs.length - 1].to.plan });
      t.state = { ...(t.state || {}), share: { id, sig } };
      await db.update(env, "rb_trips", t.id, { state: t.state, updated_at: new Date().toISOString() });
      count("sh_new");
    }
    return json({ id, url: `${url.origin}/?v=${id}` });
  }

  // Live-Link anlegen (einer pro Reise; zeigt auch eine später geänderte Verbindung)
  const mlv = /^\/api\/trips\/([0-9a-f-]{36})\/live$/i.exec(p);
  // Live-Link zurückziehen: wer ihn hat, sieht danach „Link nicht gefunden“ (Nielsen-Prüfung 27.12.)
  if (mlv && method === "DELETE") {
    const t = await ownTrip(env, dev, mlv[1]);
    if (!t) return fail(404, "Reise nicht gefunden");
    const id = t.state?.live;
    if (id) { await db.remove(env, "rb_shares", id).catch(() => {}); const { live, ...rest } = t.state || {}; t.state = rest; await db.update(env, "rb_trips", t.id, { state: t.state, updated_at: new Date().toISOString() }); count("lv_del"); }
    return json({ ok: true });
  }
  if (mlv && method === "POST") {
    const t = await ownTrip(env, dev, mlv[1]);
    if (!t) return fail(404, "Reise nicht gefunden");
    let id = t.state?.live || null;
    if (!id || !(await db.get(env, "rb_shares", id).catch(() => null))) {
      id = b64u(crypto.getRandomValues(new Uint8Array(8)));
      await db.insert(env, "rb_shares", { id, trip_id: t.id, legs: [], ends_at: new Date(Date.parse(t.ends_at) + 864e5).toISOString() });
      t.state = { ...(t.state || {}), live: id };
      await db.update(env, "rb_trips", t.id, { state: t.state, updated_at: new Date().toISOString() });
      count("lv_new");
    }
    return json({ id, url: `${url.origin}/live?i=${id}` });
  }

  // SOS: Zug zuordnen (Standort optional), Ausstiege vor dir, Verbindungen zum Ziel – alles sofort
  const ms = /^\/api\/trips\/([0-9a-f-]{36})\/sos$/i.exec(p);
  if (ms && (method === "POST" || method === "DELETE")) {
    const t = await ownTrip(env, dev, ms[1]);
    if (!t) return fail(404, "Reise nicht gefunden");
    const now = Date.now();
    if (method === "DELETE") { t.state = { ...(t.state || {}), sos: null }; await db.update(env, "rb_trips", t.id, { state: t.state, updated_at: new Date().toISOString() }); return json(view(t, now)); }
    const b = await jsonBody(req);
    const lat = +b.lat, lon = +b.lon, here = lat > 45 && lat < 56 && lon > 4 && lon < 18 ? { lat, lon } : null;   // Standort nur für diese Suche
    const at = typeof b.at === "string" ? b.at.slice(0, 80) : "";   // „Hier steige ich aus“: genau dieser Halt
    count(at ? "pb_sos_at" : "pb_sos"); t.state = { ...(t.state || {}), sos: await sos(env, t, here, now, at ? { at } : {}) };
    await db.update(env, "rb_trips", t.id, { state: t.state, updated_at: new Date().toISOString() });
    return json(view(t, now));
  }

  // „Zug verpasst / nicht eingestiegen“: sofort ab dem Abfahrtsbahnhof dieses Zugs suchen (ab jetzt)
  const mm = /^\/api\/trips\/([0-9a-f-]{36})\/missed$/i.exec(p);
  if (mm && (method === "POST" || method === "DELETE")) {
    const t = await ownTrip(env, dev, mm[1]);
    if (!t) return fail(404, "Reise nicht gefunden");
    const now = Date.now();
    if (method === "DELETE") { t.state = { ...(t.state || {}), missed: null, here: null }; await db.update(env, "rb_trips", t.id, { state: t.state, updated_at: new Date().toISOString() }); return json(view(t, now)); }
    const b = await jsonBody(req);
    const i = Math.max(0, Math.min(t.legs.length - 1, +b.i || 0));
    const f = withCoords(t.legs[i].from);
    if (f.lat == null && !f.eva) return fail(400, "Für diesen Halt kenne ich keinen Ort.");
    const place = f.eva ? { eva: f.eva, lat: f.lat, lon: f.lon } : { lat: f.lat, lon: f.lon };
    t.state = { ...(t.state || {}), missed: { i, at: now } };
    const list = await planFromHere(env, t, evaluate(t, now), place, now, "missed", i);
    t.state = { ...t.state, here: { at: now, mode: "missed", list } };
    // „Nein – die nächste nehmen“ (nach einem knappen Umstieg): gleich übernehmen statt Liste – derselbe Weg mit dem nächsten Zug,
    // sonst der beste andere Weg ab dort (grün vor gelb, früheste Ankunft). Alle Anschlüsse danach passen sich an.
    if (b.pick && list.length) {
      const T = a => Date.parse(a.arr || a.dep), ok = list.map((a, idx) => ({ a, idx })).filter(o => !o.a.legs?.some(l => l.cancelled) && Date.parse(o.a.dep) >= now - MIN);
      const same = ok.filter(o => i > 0 && sameWay(t, i - 1, o.a)).sort((x, y) => Date.parse(x.a.dep) - Date.parse(y.a.dep))[0];
      const green = ok.filter(o => o.a.green !== false);
      const best = same || (green.length ? green : ok).sort((x, y) => T(x.a) - T(y.a))[0];
      if (best) {
        try { await adopt(env, t, i > 0 ? i - 1 : 0, best.idx, true, false); } catch (e) { if (e.user) return fail(e.code || 409, e.message); throw e; }
        t.state = { ...t.state, here: null, missed: null };
        const cache = new Map();
        await observe(env, dueChecks(t, now, true).slice(0, 8), now, cache);
        await assess(env, t, now, cache);
        count("missed_pick");
        await db.update(env, "rb_trips", t.id, { legs: t.legs, obs: t.obs, state: t.state, ends_at: t.ends_at, active: true, updated_at: new Date().toISOString() });
        return json({ ...view(t, now), picked: { same: !!same, label: best.a.label, dep: best.a.dep } });
      }
    }
    await db.update(env, "rb_trips", t.id, { state: t.state, updated_at: new Date().toISOString() });
    return json(view(t, now));
  }

  // Ausstieg verpasst („Nicht ausgestiegen?“): du sitzt noch im Zug – Weg ab seinem nächsten Halt suchen und gleich übernehmen
  // (Fahrt bis dorthin bleibt drin, danach der früheste Weg zum Ziel; ohne Standort)
  const mo = /^\/api\/trips\/([0-9a-f-]{36})\/overshot$/i.exec(p);
  if (mo && method === "POST") {
    const t = await ownTrip(env, dev, mo[1]);
    if (!t) return fail(404, "Reise nicht gefunden");
    const b = await jsonBody(req), i = Math.max(0, Math.min(t.legs.length - 1, +b.i || 0)), L = t.legs[i], now = Date.now();
    const sorry = "Den weiteren Weg dieses Zugs kenne ich nicht.";
    if (!L.tid) return fail(409, sorry);
    const st = (await tripStops(env, L.tid, Date.parse(L.to.plan) - 30e3).catch(() => [])).filter(x => !x.cancelled && x.lat != null);
    const key = n => String(n || "").toLowerCase().replace(/\(.*?\)|^(s\+u|s|u)\s+|^berlin[- ]/g, "").replace(/stra(ß|ss)e/g, "str").replace(/[^a-zäöüß0-9]/g, "");
    const after = st.filter(x => key(x.name) !== key(L.to.name) && Date.parse(x.plan) > Date.parse(L.to.plan));
    const nx = after.find(x => Date.parse(x.rt || x.plan) >= now - MIN) || after[0];
    if (!nx) return fail(409, sorry);
    const last = t.legs[t.legs.length - 1], dz = last.walkTo?.lat != null ? last.walkTo : withCoords(last.to);
    if (dz.lat == null) return fail(409, sorry);
    const at = Math.max(now, Date.parse(nx.rt || nx.plan)) + MIN, own = +L.minT || 0;
    const cs = (await connections(env, nx.eva ? { eva: nx.eva, lat: nx.lat, lon: nx.lon } : { lat: nx.lat, lon: nx.lon }, { lat: dz.lat, lon: dz.lon }, at, own).catch(() => []))
      .filter(c => c.legs?.length && !c.legs.some(l => l.cancelled) && Date.parse(c.legs[0].from.rt || c.legs[0].from.plan) - (c.walkStart || 0) * MIN >= Date.parse(nx.rt || nx.plan));
    const arrOf = c => Date.parse(c.legs[c.legs.length - 1].to.rt || c.legs[c.legs.length - 1].to.plan) + (c.walkEnd || 0) * MIN;
    const c = cs.sort((x, y) => arrOf(x) - arrOf(y))[0];
    if (!c) return fail(409, `Ab ${nx.name.replace(/\s*\(Berlin\)/, "")} habe ich gerade keinen Weg gefunden.`);
    const f0 = withCoords(L.from), o = t.obs?.[i] || {};
    const ride = { mode: L.mode || "", rail: /SUBURBAN|RAIL/.test(L.mode || "") || /^S\s?\d/.test(L.label), label: L.label, num: "", line: "", tripId: L.tid, headsign: L.dir || "", cancelled: false,
      from: { name: L.from.name, eva: L.from.eva || "", lat: f0.lat, lon: f0.lon, stopId: L.from.stopId || "", plan: L.from.plan, rt: o.dep?.rt || L.from.plan, track: L.from.platform || "" },
      to: { name: nx.name, eva: nx.eva || "", lat: nx.lat, lon: nx.lon, stopId: nx.stopId || "", plan: nx.plan, rt: nx.rt || nx.plan, track: nx.track || "" } };
    const alt = { kind: "here", from: i > 0 ? i - 1 : "start", at: nx.name, label: [L.label, ...c.legs.map(l => l.label)].join(" → "), transfers: c.legs.length, walkStart: 0,
      arr: new Date(arrOf(c)).toISOString(), toName: last.to.name, legs: [ride, ...c.legs], ...(c.walkEnd ? { walkEnd: c.walkEnd } : {}) };
    t.state = { ...(t.state || {}), here: { at: now, mode: "overshot", list: [alt] } };
    try { await adopt(env, t, i > 0 ? i - 1 : 0, 0, true, false); } catch (e) { if (e.user) return fail(e.code || 409, e.message); throw e; }
    t.state = { ...t.state, here: null };
    const cache = new Map();
    await observe(env, dueChecks(t, now, true).slice(0, 8), now, cache);
    await assess(env, t, now, cache);
    count("overshot");
    await db.update(env, "rb_trips", t.id, { legs: t.legs, obs: t.obs, state: t.state, ends_at: t.ends_at, active: true, updated_at: new Date().toISOString() });
    return json({ ...view(t, now), picked: { at: nx.name } });
  }

  // „Jetzt prüfen“: die Live-Daten dieser Fahrt sofort neu holen (höchstens alle 30 Sek.; gleiche Abfragen teilen sich den Zwischenspeicher)
  const mChk = /^\/api\/trips\/([0-9a-f-]{36})\/check$/i.exec(p);
  if (mChk && method === "POST") {
    const t = await ownTrip(env, dev, mChk[1]);
    if (!t) return fail(404, "Reise nicht gefunden");
    const now = Date.now();
    if (now - (t.state?.manualAt || 0) < 30e3) return json(view(t, now));   // gerade erst geprüft: einfach den Stand zeigen
    t.state = { ...(t.state || {}), manualAt: now };
    const cache = new Map();
    await observe(env, dueChecks(t, now, true).slice(0, 8), now, cache);
    await assess(env, t, now, cache);
    count("check_now");
    await db.update(env, "rb_trips", t.id, { obs: t.obs, state: t.state, ends_at: t.ends_at, active: t.active, updated_at: new Date().toISOString() });
    return json(view(t, now));
  }

  // „Ich bleibe drin“: laut Daten endet dein Zug vorher, du bleibst trotzdem sitzen (keine Durchsage) – ab jetzt zählt die Fahrt wie geplant
  const mStay = /^\/api\/trips\/([0-9a-f-]{36})\/stay$/i.exec(p);
  if (mStay && method === "POST") {
    const t = await ownTrip(env, dev, mStay[1]);
    if (!t) return fail(404, "Reise nicht gefunden");
    const b = await jsonBody(req), i = Number.isInteger(b.i) ? b.i : -1, L = t.legs[i];
    if (!L) return fail(400, "Teilstrecke unbekannt");
    const now = Date.now();
    t.state = { ...(t.state || {}), stay: { ...(t.state?.stay || {}), [stayKey(L)]: now }, here: null };
    const cache = new Map();
    await assess(env, t, now, cache);
    count("stay");
    await db.update(env, "rb_trips", t.id, { obs: t.obs, state: t.state, ends_at: t.ends_at, active: true, updated_at: new Date().toISOString() });
    return json(view(t, now));
  }

  // Alternativen ab dem aktuellen Standort (Koordinaten kommen nur auf Knopfdruck aus der App, werden nicht dauerhaft gespeichert)
  // Wann muss ich los? Weg vom aktuellen Standort zum Start (zu Fuß oder Auto) – Standort wird nicht gespeichert
  const mw = /^\/api\/trips\/([0-9a-f-]{36})\/access$/i.exec(p);
  if (mw && method === "POST") {
    const t = await ownTrip(env, dev, mw[1]);
    if (!t) return fail(404, "Reise nicht gefunden");
    const b = await jsonBody(req), lat = +b.lat, lon = +b.lon, mode = b.mode === "CAR" ? "CAR" : "WALK";
    if (!(lat > 35 && lat < 72 && lon > -12 && lon < 35)) return fail(400, "Standort unbekannt");
    const to = withCoords(b.to === "arr" ? t.legs[t.legs.length - 1].to : t.legs[0].from);   // „arr“: Weg zum Ziel (Abholen)
    if (to.lat == null) return fail(400, b.to === "arr" ? "Für das Ziel kenne ich keine Lage." : "Für den Start kenne ich keine Lage.");
    return json({ ...(await accessTime(env, { lat, lon }, { lat: +to.lat, lon: +to.lon }, mode)), mode, to: to.name });
  }

  const mh = /^\/api\/trips\/([0-9a-f-]{36})\/here$/i.exec(p);
  if (mh && method === "DELETE") {
    const t = await ownTrip(env, dev, mh[1]);
    if (!t) return fail(404, "Reise nicht gefunden");
    await db.update(env, "rb_trips", t.id, { state: { ...(t.state || {}), here: null }, updated_at: new Date().toISOString() });
    return json({ ok: true });
  }
  if (mh && method === "POST") {
    const t = await ownTrip(env, dev, mh[1]);
    if (!t) return fail(404, "Reise nicht gefunden");
    const b = await jsonBody(req);
    const now = Date.now(), mode = ["now", "start", "next"].includes(b.mode) ? b.mode : "trip";
    let here, opts = {}, from = null;
    if (mode === "next") {
      // unterwegs: am nächsten Halt aussteigen und von dort weiter (ab der Ankunft dort) – nicht erst ab dem geplanten Umstieg
      const v0 = evaluate(t, now), ci = Math.max(0, v0.current);
      if (now >= v0.legs[ci].dep.rt) { const L0 = v0.legs[ci], nx = await nextHalt(env, t, ci, now, Math.min(L0.dep.delay || 0, L0.arr.delay ?? L0.dep.delay ?? 0)).catch(() => null);
        if (nx && (nx.lat != null || nx.eva)) { here = nx.eva ? { eva: nx.eva, lat: nx.lat, lon: nx.lon } : { lat: nx.lat, lon: nx.lon };
          opts = { at: Date.parse(nx.rt), stayAt: Date.parse(nx.plan), cut: { eva: nx.eva, name: nx.name, plan: nx.plan, platform: nx.platform, lat: nx.lat, lon: nx.lon } };
          from = { name: nx.name, at: nx.rt }; } }
    }
    if (here) { /* schon bestimmt */ } else if (mode === "start" || mode === "next") {
      // Ohne Standort: ab dem Start der Reise (zur Reisezeit) bzw. unterwegs ab dem nächsten Halt (zur Ankunftszeit dort)
      const v0 = evaluate(t, now), ci = Math.max(0, v0.current), waiting = now < v0.legs[ci].dep.rt;   // wartest du gerade am Umstieg?
      const f = withCoords(mode === "next" ? (waiting ? t.legs[ci].from : t.legs[ci].to) : t.legs[0].from);
      if (f.lat == null && !f.eva) return fail(400, "Für den Start der Reise kenne ich keinen Ort.");
      here = f.eva ? { eva: f.eva, lat: f.lat, lon: f.lon } : { lat: f.lat, lon: f.lon };
    } else {
      const lat = +b.lat, lon = +b.lon;
      if (!(lat > 45 && lat < 56 && lon > 4 && lon < 18)) return fail(400, "Standort liegt außerhalb des Suchgebiets.");
      here = { lat: +lat.toFixed(4), lon: +lon.toFixed(4) };
    }
    count("pb_here"); let list = await planFromHere(env, t, evaluate(t, now), here, now, mode, 0, opts);
    // Ab dem nächsten Halt geht nichts (alles über die Sperrung)? Dann sitzen bleiben bis zum Endpunkt und von dort weiter
    if (mode === "next" && opts.cut && !list.length) { const v1 = evaluate(t, now), ci = Math.max(0, v1.current), e = t.obs?.[ci]?.arr?.c && t.obs[ci].end?.name ? t.obs[ci].end : null;
      if (e && e.name !== opts.cut.name && (e.lat != null || e.eva)) {
        const o2 = { at: Date.parse(e.rt || e.plan), stayAt: Date.parse(e.plan), cut: { eva: e.eva || "", name: e.name, plan: e.plan, platform: "", lat: e.lat ?? null, lon: e.lon ?? null } };
        list = await planFromHere(env, t, v1, e.eva ? { eva: e.eva, lat: e.lat, lon: e.lon } : { lat: e.lat, lon: e.lon }, now, mode, 0, o2).catch(() => []);
        if (list.length) from = { name: e.name, at: e.rt || e.plan }; } }
    t.state = { ...(t.state || {}), here: { at: now, mode, list, ...(from ? { from } : {}) } };
    await db.update(env, "rb_trips", t.id, { state: t.state, updated_at: new Date().toISOString() });
    return json(view(t, now));
  }

  // „Was gerade kommt“ (Peter, 16.12.: „am Bahnsteig … nicht weiß, ob man die kommende Bahn nehmen kann“):
  // die nächsten Abfahrten an der Haltestelle, an der man laut Plan wartet – je Abfahrt: bringt sie dich hin (✓ an …) oder nicht.
  const mcm = /^\/api\/trips\/([0-9a-f-]{36})\/coming$/i.exec(p);
  if (mcm && method === "GET") {
    const t = await ownTrip(env, dev, mcm[1]);
    if (!t) return fail(404, "Reise nicht gefunden");
    const now = Date.now(), r = await comingAt(env, t, now).catch(e => (console.log("Was gerade kommt:", e.message), null));
    if (!r) return json({ rows: [] });
    count("coming");
    if (r.list.length) { t.state = { ...(t.state || {}), here: { at: now, mode: "coming", list: r.list } }; await db.update(env, "rb_trips", t.id, { state: t.state, updated_at: new Date().toISOString() }); }
    return json({ stop: r.stop, rows: r.rows });
  }

  // „Woanders?“: Beim Öffnen der Fahrt (Standort schon erlaubt) einmal prüfen, ob man noch auf der Strecke ist.
  // Weit weg: Weg ab hier suchen und anbieten – nichts wird übernommen, ohne dass man tippt. Der Standort wird nicht gespeichert.
  const mwh = /^\/api\/trips\/([0-9a-f-]{36})\/where$/i.exec(p);
  if (mwh && method === "POST") {
    const t = await ownTrip(env, dev, mwh[1]);
    if (!t) return fail(404, "Reise nicht gefunden");
    const b = await jsonBody(req), lat = +b.lat, lon = +b.lon, acc = Math.max(0, +b.acc || 0);
    if (!(lat > 45 && lat < 56 && lon > 4 && lon < 18) || !(acc > 0) || acc > 150) return json({ off: false });   // nur mit genauer Position
    const now = Date.now(), tc = { ...t, legs: t.legs.map(l => ({ ...l, from: withCoords(l.from), to: withCoords(l.to) })) }, v = evaluate(tc, now);
    if (t.state?.here?.off && now - t.state.here.at < 3 * MIN) return json({ off: true, ...view(t, now) });   // gerade erst gesucht
    // Läuft alles (grün): nicht prüfen. Wieder auf der Strecke: ein altes „woanders“ gleich wegnehmen
    const w = v.status === "OK" ? { off: false } : await whereCheck(env, tc, v, { lat, lon, acc }, now).catch(e => (console.log("Woanders:", e.message), { off: false }));
    count(w.far ? "where_far" : w.off ? "where_off" : "where_on");
    if (!w.off) { if (t.state?.here?.off) { t.state = { ...t.state, here: null }; await db.update(env, "rb_trips", t.id, { state: t.state, updated_at: new Date().toISOString() }); return json({ off: false, cleared: true }); } return json({ off: false }); }
    const here = { lat: +lat.toFixed(4), lon: +lon.toFixed(4) };
    const near = (await stopsNear(env, lat, lon).catch(() => [])).sort((x, y) => (x.dist ?? 1e9) - (y.dist ?? 1e9))[0];
    const list = (await planFromHere(env, t, v, here, now, "now").catch(e => (console.log("Woanders, Weg ab hier:", e.message), [])));
    // Weg ab hier ist genau der Plan? Dann ist man doch richtig (Standort ungenau)
    if (!list.length || list[0].kind === "asplanned") return json({ off: false });
    t.state = { ...(t.state || {}), here: { at: now, mode: "now", list, off: true, from: near?.name ? { name: near.name } : null } };
    await db.update(env, "rb_trips", t.id, { state: t.state, updated_at: new Date().toISOString() });
    return json({ off: true, ...view(t, now) });
  }

  // Fahrt ändern als Bausteine: andere Fahrten für genau eine Teilstrecke (früher/später, auch andere Linien)
  const mseg = /^\/api\/trips\/([0-9a-f-]{36})\/segment$/i.exec(p);
  if (mseg && method === "POST") {
    const t = await ownTrip(env, dev, mseg[1]);
    if (!t) return fail(404, "Reise nicht gefunden");
    const b = await jsonBody(req), i = +b.i;
    if (!Number.isInteger(i) || i < 0 || i >= t.legs.length) return fail(400, "Teilstrecke unbekannt");
    const legs = t.legs.map(l => ({ ...l, from: withCoords(l.from), to: withCoords(l.to) }));
    const at = Number.isFinite(+b.at) && +b.at > 0 ? +b.at : null;   // weitere Seite (früher/später)
    try { return json({ i, list: await segmentOptions(env, legs, i, Date.now(), at) }); }
    catch (e) { return fail(502, e.message || "Abfahrten gerade nicht abrufbar. Versuch es gleich noch einmal."); }
  }

  // „Heute nicht mehr“: erste Verbindung morgen früh ab dem Umstieg suchen – und, früh in der Fahrt, den Weg zurück zum Start
  const mst = /^\/api\/trips\/([0-9a-f-]{36})\/stuck$/i.exec(p);
  if (mst && method === "POST") {
    const t = await ownTrip(env, dev, mst[1]);
    if (!t) return fail(404, "Reise nicht gefunden");
    const now = Date.now(), v = evaluate(t, now), k = v.transfers.findIndex(x => x.status === "LOST");
    if (k < 0) return fail(409, "Dein Anschluss klappt wieder – bitte neu laden.");
    const S = withCoords(t.legs[k].to);
    if (S.lat == null && !S.eva) return fail(400, "Für diesen Bahnhof kenne ich keinen Ort.");
    const here = S.eva ? { eva: S.eva, lat: S.lat, lon: S.lon } : { lat: S.lat, lon: S.lon };
    const { wallToMs } = await import("./routines.js");
    const arrS = v.legs[k].arr.rt, d0 = berlinDate(arrS), h = +new Intl.DateTimeFormat("de-DE", { timeZone: "Europe/Berlin", hour: "2-digit", hourCycle: "h23" }).format(new Date(arrS));
    const day = h < 4 ? d0 : new Date(Date.parse(`${d0}T12:00:00Z`) + 864e5).toISOString().slice(0, 10);
    count("pb_stuck");
    const list = await planFromHere(env, t, v, here, now, "morning", k + 1, { at: wallToMs(day, "05:00") }).catch(() => []);
    // zurück nach Hause nur am Anfang der Fahrt (höchstens 2 Std. unterwegs) und nur, wenn du heute noch ankommst
    let home = [];
    if (now - v.legs[0].dep.rt <= 2 * 3600e3) {
      const o = withCoords(t.legs[0].from), op = o.eva ? { eva: o.eva, lat: o.lat, lon: o.lon } : o.lat != null ? { lat: o.lat, lon: o.lon } : null;
      if (op) home = (await connections(env, here, op, Math.max(now, arrS), +t.legs[0]?.minT || 0).catch(() => []))
        .map(c => ({ label: c.legs.map(l => l.label).join(" → "), dep: c.legs[0].from.rt || c.legs[0].from.plan, arr: c.legs[c.legs.length - 1].to.rt || c.legs[c.legs.length - 1].to.plan, transfers: c.transfers, legs: c.legs }))
        .filter(c => berlinDate(Date.parse(c.arr)) === berlinDate(now) && !c.legs.some(l => l.cancelled))
        .sort((a, b) => Date.parse(a.arr) - Date.parse(b.arr)).slice(0, 1);
    }
    t.state = { ...(t.state || {}), here: { at: now, mode: "morning", idx: k + 1, list }, stuck: { at: now, home } };
    await db.update(env, "rb_trips", t.id, { state: t.state, updated_at: new Date().toISOString() });
    return json(view(t, now));
  }

  // Plan B übernehmen / zurücknehmen
  const ma = /^\/api\/trips\/([0-9a-f-]{36})\/(adopt|undo)$/i.exec(p);
  if (ma && method === "POST") {
    const t = await ownTrip(env, dev, ma[1]);
    if (!t) return fail(404, "Reise nicht gefunden");
    const b = await jsonBody(req);
    const nat = x => x != null && x !== "" && Number.isInteger(+x) && +x >= 0 && +x < 50;
    if (ma[2] === "adopt" && (!nat(b.idx) || (!(b.here || b.sos || b.win) && !nat(b.k)))) return fail(400, "Ungültige Auswahl");
    count(ma[2] === "undo" ? "pb_undo" : b.win ? "pb_win" : "pb_adopt");
    try {
    if (ma[2] === "undo") undoAdopt(t, !!b.first);
    else if (b.win) {
      // Zeitfenster: diese Fahrt nehmen → ab jetzt normal überwachen (mit Meldungen)
      const w = t.state?.win; if (!w?.list?.[+b.idx]) return fail(400, "Diese Fahrt gibt es nicht mehr. Bitte neu wählen.");
      t.state = { ...t.state, here: { list: w.list, mode: "start", at: Date.now() } };
      await adopt(env, t, 0, +b.idx || 0, true, false);
      // frei gewählt: Maßstab ist die gewählte Fahrt (nicht „später als geplant“)
      t.state = { ...t.state, here: null, undo: null, origArr: null, zbAt: null, win: { ...w, picked: true, list: [] } };
    } else {
      await adopt(env, t, +b.k || 0, +b.idx || 0, !!b.here, !!b.sos);
      // gewählt: die Liste „Andere Verbindungen“ ist erledigt (sie passte zum alten Plan)
      if (ma[2] === "adopt" && b.here) t.state = { ...t.state, here: null };
    }
    } catch (e) { if (e.user) return fail(e.code || 409, e.message); throw e; }
    const now = Date.now(), cache = new Map();
    await observe(env, dueChecks(t, now, true).slice(0, 8), now, cache);
    await assess(env, t, now, cache);
    await db.update(env, "rb_trips", t.id, { legs: t.legs, obs: t.obs, state: t.state, ends_at: t.ends_at, active: true, updated_at: new Date().toISOString() });
    return json(view(t, now));
  }

  // Zeitfenster: „Die nehme ich“ für die aktuell überwachte Fahrt bzw. wieder offen lassen
  const mp = /^\/api\/trips\/([0-9a-f-]{36})\/pick$/i.exec(p);
  if (mp && (method === "POST" || method === "DELETE")) {
    const t = await ownTrip(env, dev, mp[1]);
    if (!t?.state?.win) return fail(404, "Reise nicht gefunden");
    const bp = method === "POST" ? await jsonBody(req) : {}, pv = t.state.win.prev;
    if (bp.prev && pv?.legs?.length) {   // „Ich sitze doch in der 07:05“: zurück zur abgefahrenen Fahrt
      t.legs = pv.legs; t.obs = []; t.ends_at = pv.arr;
      t.state = { ...t.state, tr: [], alt: {}, altAt: {}, rem: {}, legC: {}, pl: {}, win: { ...t.state.win, prev: null, picked: true, list: [] } };
    } else t.state = { ...t.state, win: { ...t.state.win, picked: method === "POST", at: method === "POST" ? t.state.win.at : 0 } };
    if (method === "DELETE") { const { refreshWindow } = await import("./routines.js"); await refreshWindow(env, t, Date.now()).catch(() => {}); }
    await db.update(env, "rb_trips", t.id, { state: t.state, legs: t.legs, obs: t.obs || [], active: t.active, ends_at: t.ends_at });
    return json(view(t, Date.now()));
  }

  // Eine Teilstrecke früher fahren: Liste holen (GET) bzw. eine davon übernehmen (POST {leg, pick})
  const me = /^\/api\/trips\/([0-9a-f-]{36})\/earlier$/i.exec(p);
  if (me) {
    const t = await ownTrip(env, dev, me[1]);
    if (!t) return fail(404, "Reise nicht gefunden");
    if (method === "GET") { const i = +url.searchParams.get("leg"); if (!(i >= 0 && i < t.legs.length)) return fail(400, "Teilstrecke fehlt"); return json(await earlierFor(env, t, i)); }
    if (method === "POST") {
      const b = await jsonBody(req), i = +b.leg;
      if (!(i >= 0 && i < t.legs.length)) return fail(400, "Teilstrecke fehlt");
      // nur aus der frisch ermittelten Liste übernehmen (nichts vom Gerät ungeprüft speichern)
      const c = (await earlierFor(env, t, i)).find(x => x.tid === b.tid && Math.abs(Date.parse(x.from.plan) - Date.parse(b.dep)) <= MIN);
      if (!c) return fail(409, "Diese Fahrt ist nicht mehr wählbar. Bitte die Liste neu laden.");
      const legs = t.legs.map((l, k) => (k === i ? c : l)), bad = checkLegs(legs); if (bad) return fail(400, bad);
      return json(await replaceLegs(env, t, legs, t.ticket));
    }
  }

  const m = /^\/api\/trips\/([0-9a-f-]{36})$/i.exec(p);
  if (m) {
    const t = await ownTrip(env, dev, m[1]);
    if (!t) return fail(404, "Reise nicht gefunden");
    if (method === "DELETE") {
      // Fahrt einer regelmäßigen Fahrt gelöscht = an dem Tag nicht fahren (sonst würde sie nie wieder angelegt – oder ungefragt neu)
      const rid = t.state?.routine, d = t.state?.day || berlinDate(Date.parse(t.legs[0].from.plan));   // Diensttag (Nachtfahrt nach 0 Uhr zählt zum Vortag)
      if (rid && d >= berlinDate(Date.now())) {
        const r = await db.get(env, "rb_routines", rid).catch(() => null);
        if (r && r.account_id === dev.account_id && !(r.skip || []).includes(d)) await db.update(env, "rb_routines", r.id, { skip: [...(r.skip || []), d].slice(-30) });
      }
      await db.remove(env, "rb_trips", t.id); return json({ ok: true });
    }
    // Reise ändern: neue Verbindung (andere Zeit, anderer Start/Ziel) – Ticket bleibt, Überwachung beginnt neu
    if (method === "PUT") {
      const b = await jsonBody(req);
      let legs = Array.isArray(b.legs) ? b.legs : [];
      // feste Fahrt: neue Anreise + Rest der bisherigen Reise ab dieser Fahrt (unverändert)
      const kf = Number.isInteger(b.keepFrom) && b.keepFrom > 0 && b.keepFrom < t.legs.length ? b.keepFrom : null;
      if (kf != null) legs = [...legs, ...t.legs.slice(kf)];
      // Feste Züge als Block [a..b]: davor und/oder danach neu gewählte Teilstrecken
      if (b.keep && Number.isInteger(b.keep.a) && Number.isInteger(b.keep.b) && b.keep.a >= 0 && b.keep.b >= b.keep.a && b.keep.b < t.legs.length)
        legs = [...(Array.isArray(b.pre) ? b.pre : []), ...t.legs.slice(b.keep.a, b.keep.b + 1), ...(Array.isArray(b.post) ? b.post : [])];
      // Bausteine: einzelne Teilstrecken durch andere Fahrten ersetzen, der Rest bleibt unverändert
      if (b.replace && typeof b.replace === "object" && !Array.isArray(b.replace)) {
        const idx = Object.keys(b.replace).map(Number).filter(i => Number.isInteger(i) && i >= 0 && i < t.legs.length);
        if (!idx.length) return fail(400, "Nichts geändert.");
        const rep = {};
        for (const i of idx) { const o = b.replace[i];
          if (!o?.from?.plan || !o?.to?.plan || !o.label) return fail(400, "Teilstrecke unvollständig");
          const parts = Array.isArray(o.legs) && o.legs.length ? o.legs.slice(0, 4) : [o];   // ein Stück kann aus mehreren Fahrten bestehen
          rep[i] = await resolveConnection(env, parts); }
        // Fußweg zum nächsten Stück (das Suchziel war dessen Einstieg) an der letzten neuen Fahrt merken
        legs = t.legs.flatMap((l, i) => (rep[i] ? rep[i].map(({ live, ...x }, j, arr) => ({ ...x, minT: l.minT || 0, must: false,
          ...(j === arr.length - 1 && Number.isFinite(+b.replace[i].walk) ? { walk: +b.replace[i].walk } : {}) })) : [l]));
      }
      if (b.minT != null && Number.isFinite(+b.minT)) { const m = Math.min(30, Math.max(0, +b.minT)); legs = legs.map(l => ({ ...l, minT: m })); }
      const bad = checkLegs(legs); if (bad) return fail(400, bad === "Anschluss fährt vor der Ankunft ab" && (kf != null || b.keep || b.replace) ? (b.replace ? "Mit dieser Wahl erreichst du den nächsten Anschluss nicht." : "Mit dieser Verbindung erreichst du den festen Zug nicht.") : bad);
      return json(await replaceLegs(env, t, legs, b.ticket));
    }
    if (method === "PATCH") {
      const b = await jsonBody(req);
      if (["spar", "flex", "dticket", "bc100"].includes(b.ticket)) await db.update(env, "rb_trips", t.id, { ticket: b.ticket });
      if ("notBefore" in b) { t.state = { ...(t.state || {}), notBefore: notBeforeOf(b.notBefore, t.legs).notBefore || null, alt: {}, altAt: {}, altSt: {}, here: null }; await db.update(env, "rb_trips", t.id, { state: t.state, updated_at: new Date().toISOString() }); }
      if (typeof b.bought === "boolean") { t.state = { ...(t.state || {}), bought: b.bought }; await db.update(env, "rb_trips", t.id, { state: t.state, updated_at: new Date().toISOString() }); }   // „Ticket schon gekauft“ → Kaufen-Knopf aus
      if ("mustLeg" in b) { const mi = b.mustLeg == null ? -1 : +b.mustLeg; await db.update(env, "rb_trips", t.id, { legs: t.legs.map((l, i) => ({ ...l, must: i === mi })), state: { ...(t.state || {}), alt: {}, altAt: {} } }); }
      if (b.minT != null) { const m = Math.min(30, Math.max(0, +b.minT || 0)); await db.update(env, "rb_trips", t.id, { legs: t.legs.map(l => ({ ...l, minT: m })) }); }
      // Pflichtzug oder Umstiegszeit geändert: gleich neu bewerten, damit Möglichkeiten sofort da sind
      if ("mustLeg" in b || b.minT != null || "notBefore" in b) {
        const u = await db.get(env, "rb_trips", t.id), now = Date.now();
        await assess(env, u, now, new Map()).catch(e => console.log("Neu bewerten:", e.message));
        await db.update(env, "rb_trips", u.id, { state: u.state });
      }
      return json({ ok: true });
    }
  }

  // ---------- Regelmäßige Fahrten ----------
  // ---------- Pakete: z. B. „Früh“ = Hinweg + Rückweg mit eigenen Zeiten; einem Tag können mehrere Pakete zugeordnet sein ----------
  // Ein Paket sind 1–2 regelmäßige Fahrten mit derselben pkg-Kennung und denselben Tagen. Tage ändern = Tage aller Fahrten des Pakets ändern.
  if (p === "/api/packages" && method === "POST") {
    const b = await jsonBody(req);
    // aus einem geteilten Link übernehmen: Wege und Zeiten aus dem Link, Name und Tage dürfen angepasst sein
    if (b.share) { const sh = await db.get(env, "rb_shares", String(b.share)).catch(() => null);
      if (!sh?.routine?.pkg) return fail(404, "Diesen Link gibt es nicht (mehr).");
      Object.assign(b, { ways: sh.routine.pkg.ways, name: b.name || sh.routine.pkg.name, days: b.days ?? sh.routine.pkg.days, holidays: sh.routine.pkg.holidays, land: sh.routine.pkg.land, replace: undefined }); count("sh_take_p"); }
    const hhmm = s => (/^([01]\d|2[0-3]):[0-5]\d$/.test(String(s)) ? String(s) : null);
    const name = cleanName(b.name).replace(/\s*\((hin|zurück)\)$/i, ""); if (!name) return fail(400, "Bitte einen Namen für das Paket wählen.");
    const days = cleanDays(b.days), ways = Array.isArray(b.ways) ? b.ways : [];
    if (!ways.length || ways.length > 2) return fail(400, "Ein Paket hat einen oder zwei Wege (hin und zurück).");
    const pl = s => ({ name: String(s?.name || "").slice(0, 80), eva: /^\d{6,9}$/.test(String(s?.eva || "")) ? String(s.eva) : "", ...coord(s || {}), ...sid(s || {}) });
    const rows = [];
    if (ways.some(w => !w || typeof w !== "object")) return fail(400, "Weg ungültig.");
    for (const [i, w] of ways.entries()) {
      const from = pl(w.from), to = pl(w.to), kind = ["win", "dep", "arr"].includes(w.kind) ? w.kind : "win", a = hhmm(w.a), z = hhmm(w.b);
      const wn = ways.length > 1 ? (i ? "zurück" : "hin") : "";
      if (!from.name || !to.name || (!from.eva && from.lat == null) || (!to.eva && to.lat == null)) return fail(400, `${wn ? `Weg ${wn}: ` : ""}Start oder Ziel unbekannt.`);
      if (from.name === to.name && from.lat === to.lat && from.lon === to.lon && from.eva === to.eva) return fail(400, `${wn ? `Weg ${wn}: ` : ""}Start und Ziel sind gleich.`);
      if (kind === "win" && (!a || !z || z <= a)) return fail(400, `${wn ? `Weg ${wn}: ` : ""}Bitte ein Zeitfenster wählen (bis muss nach von liegen).`);
      if (kind !== "win" && !a) return fail(400, `${wn ? `Weg ${wn}: ` : ""}Bitte eine Uhrzeit wählen.`);
      rows.push({ from, to, kind, a, z, nm: wn ? `${name} (${wn})` : name, shift: i && w.next ? 1 : 0 });   // Rückweg am nächsten Tag (z. B. Nachtdienst)
    }
    const allR = await db.routinesOf(env, dev.account_id), old = b.replace && /^[0-9a-f-]{36}$/.test(String(b.replace)) ? allR.filter(r => r.pkg === String(b.replace)) : [];
    if (b.replace && !old.length) return fail(404, "Paket nicht gefunden");
    if (allR.some(r => r.pkg && r.pkg !== String(b.replace || "") && String(r.pkg_name || "").toLowerCase() === name.toLowerCase())) return fail(409, `Ein Paket „${name}“ gibt es schon. Bitte einen anderen Namen wählen.`);
    if (allR.length - old.length + rows.length > 24) return fail(400, "Höchstens 24 regelmäßige Fahrten.");
    const pkg = crypto.randomUUID(), out = [];
    for (const w of rows) {
      const wd = shiftDays(days, w.shift);
      const base = { account_id: dev.account_id, name: w.nm, pkg, pkg_name: name, pkg_shift: w.shift, days: wd, tpl: [{ jid: "", label: "", from: w.from, to: w.to }], ticket: ["spar", "flex", "dticket", "bc100"].includes(b.ticket) ? b.ticket : "flex",
        min_t: Math.min(30, Math.max(0, +b.minT || 0)), holidays: b.holidays !== false, land: landOf(b.land), paused: false, skip: [], made: [] };
      out.push(await db.insert(env, "rb_routines", w.kind === "win" ? { ...base, dep: w.a, win_from: w.a, win_to: w.z }
        : { ...base, dep: w.a, week: { mode: w.kind, base: w.a, t: Object.fromEntries(wd.map(d => [String(d), w.a])) } }));
    }
    // geändertes Paket: alte Fahrten und ihre noch nicht begonnenen Reisen weg
    // schon begonnene Reisen gehören ab jetzt zum neuen Weg (gleiche Richtung) – sonst entstünde am selben Tag eine zweite
    if (old.length) { for (const r of old) await db.remove(env, "rb_routines", r.id);
      for (const t of await db.tripsOf(env, dev.account_id)) { const o = old.find(r => r.id === t.state?.routine); if (!o) continue;
        if (Date.parse(t.legs[0].from.plan) > Date.now()) { await db.remove(env, "rb_trips", t.id); continue; }
        const nr = out.find(r => /\(zurück\)$/.test(r.name) === /\(zurück\)$/.test(o.name)) || out[0], d = berlinDate(Date.parse(t.legs[0].from.plan));
        await db.update(env, "rb_trips", t.id, { state: { ...(t.state || {}), routine: nr.id, rname: nr.name } });
        nr.made = [...new Set([...(nr.made || []), d])]; await db.update(env, "rb_routines", nr.id, { made: nr.made }); } }
    count("t_pkg");
    const { makeDue } = await import("./routines.js"); await makeDue(env, Date.now()).catch(() => {});
    return json(out.map(r => routineView(r)), 201);
  }
  // Paket teilen: Name, Tage und Wege (mit Zeiten) als Link; der Empfänger legt daraus ein eigenes Paket an
  const mps = /^\/api\/packages\/([0-9a-f-]{36})\/share$/.exec(p);
  if (mps && method === "POST") {
    const list = (await db.routinesOf(env, dev.account_id)).filter(r => r.pkg === mps[1]).sort((a, b) => (/\(zurück\)$/.test(a.name) ? 1 : 0) - (/\(zurück\)$/.test(b.name) ? 1 : 0));
    if (!list.length) return fail(404, "Paket nicht gefunden");
    const pt = s => { const { name, eva, lat, lon, area } = s || {}; return { name, eva, lat, lon, area }; };
    const ways = list.map(r => ({ from: pt(r.tpl[0].from), to: pt(r.tpl[r.tpl.length - 1].to), kind: r.win_to ? "win" : r.week?.mode === "arr" ? "arr" : "dep",
      a: r.win_from || r.week?.base || r.dep, b: r.win_to || undefined, next: !!r.pkg_shift }));
    const r0 = list.find(r => !r.pkg_shift) || list[0], days = r0.pkg_shift ? shiftDays(r0.days, 6) : r0.days;
    const id = b64u(crypto.getRandomValues(new Uint8Array(8)));
    await db.insert(env, "rb_shares", { id, legs: r0.tpl.map(({ jid, tid, ...l }) => ({ ...l, jid: "" })), ends_at: new Date(Date.now() + 60 * 864e5).toISOString(),
      routine: { pkg: { name: r0.pkg_name || r0.name, days, holidays: r0.holidays !== false, land: landOf(r0.land), ways } } });
    count("sh_new_p");
    return json({ id, url: `${url.origin}/?v=${id}` });
  }
  const mpk = /^\/api\/packages\/([0-9a-f-]{36})$/.exec(p);
  if (mpk) {
    const list = (await db.routinesOf(env, dev.account_id)).filter(r => r.pkg === mpk[1]);
    if (!list.length) return fail(404, "Paket nicht gefunden");
    if (method === "DELETE") {
      for (const r of list) await db.remove(env, "rb_routines", r.id);
      for (const t of await db.tripsOf(env, dev.account_id)) if (list.some(r => r.id === t.state?.routine) && Date.parse(t.legs[0].from.plan) > Date.now()) await db.remove(env, "rb_trips", t.id);
      return json({ ok: true });
    }
    if (method === "PATCH") {
      // Tage zuordnen (auch keine: Paket ruht), Feiertage, Name
      const b = await jsonBody(req), out = [];
      if (b.days != null && !Array.isArray(b.days)) return fail(400, "Tage ungültig");
      const days = b.days != null ? cleanDays(b.days) : null, name = b.name != null ? cleanName(b.name).replace(/\s*\((hin|zurück)\)$/i, "") : null;
      if (name && (await db.routinesOf(env, dev.account_id)).some(r => r.pkg && r.pkg !== mpk[1] && String(r.pkg_name || "").toLowerCase() === name.toLowerCase())) return fail(409, `Ein Paket „${name}“ gibt es schon.`);
      const trips0 = days ? await db.tripsOf(env, dev.account_id) : [];
      const { isoDow } = await import("./routines.js");
      for (const r of list) {
        const patch = {};
        if (days) { const wd = shiftDays(days, r.pkg_shift || 0); patch.days = wd;
          if (r.week) { const t0 = r.week.base || r.dep; patch.week = { ...r.week, t: Object.fromEntries(wd.map(d => [String(d), r.week.t?.[String(d)] || t0])) }; }
          // wieder angehakte Tage: „schon angelegt/gemeldet“ vergessen, wenn es die Reise dazu nicht mehr gibt – sonst käme sie nicht wieder
          const added = wd.filter(d => !(r.days || []).includes(d));
          if (added.length) patch.made = (r.made || []).filter(m => { const d = m.replace("!", ""); return !added.includes(isoDow(d))
            || trips0.some(t => t.state?.routine === r.id && berlinDate(Date.parse(t.legs[0].from.plan)) === d); }); }
        if (b.holidays != null) patch.holidays = b.holidays !== false;
        if (b.land != null) patch.land = landOf(b.land);
        if (b.paused != null) Object.assign(patch, { paused: !!b.paused, auto_pause: null, idle_ask: null });
        if (b.idleOk) patch.idle_ask = null;
        if (name) { patch.pkg_name = name; patch.name = r.name.replace(/^.*?( \((hin|zurück)\))?$/, `${name}$1`); }
        await db.update(env, "rb_routines", r.id, patch); out.push({ ...r, ...patch });
      }
      // abgewählte Tage: schon angelegte, noch nicht begonnene Reisen dieser Tage weg
      const { makeDue } = await import("./routines.js");
      if (days) for (const t of trips0) { const r = list.find(x => x.id === t.state?.routine), d0 = Date.parse(t.legs[0].from.plan);
        if (r && d0 > Date.now() && !shiftDays(days, r.pkg_shift || 0).includes(isoDow(berlinDate(d0)))) await db.remove(env, "rb_trips", t.id); } await makeDue(env, Date.now()).catch(() => {});
      return json(out.map(r => routineView(r)));
    }
  }
  if (p === "/api/routines" && method === "GET") return json((await db.routinesOf(env, dev.account_id)).map(r => routineView(r)));
  if (p === "/api/routines" && method === "POST") {
    // aus einer angelegten Reise: gleiche Strecke, gleiche Abfahrtszeit, gewählte Tage
    const b = await jsonBody(req);
    const days = cleanDays(b.days); if (!days.length) return fail(400, "Bitte mindestens einen Tag wählen.");
    // „Alle Fahrten ändern“: die neue Fassung ersetzt die alte (alte zählt nicht als doppelt und wird danach entfernt)
    const allR = await db.routinesOf(env, dev.account_id), oldR = b.replace ? allR.find(r => r.id === String(b.replace)) : null;
    const mineR = oldR ? allR.filter(r => r.id !== oldR.id) : allR;
    const retire = async () => { if (!oldR) return; await db.remove(env, "rb_routines", oldR.id);
      for (const t of await db.tripsOf(env, dev.account_id)) if (t.state?.routine === oldR.id && Date.parse(t.legs[0].from.plan) > Date.now()) await db.remove(env, "rb_trips", t.id); };
    if (mineR.length >= 24) return fail(400, "Höchstens 24 regelmäßige Fahrten.");
    // Gleiche Strecke zur gleichen Zeit gibt es schon? Dann keine zweite (sonst doppelte Mitteilungen)
    const pn = n => String(n || "").replace(/\s*\([^)]*\)\s*$/, "").replace(/^(S\+U|S|U)\s+/i, "").replace(/[^a-zäöüß0-9]/gi, "").toLowerCase();
    // Doppelt? Gleiche Strecke und – Wochenplan nur mit gleichem Wochenplan, sonst gleiche Uhrzeit an mindestens einem gemeinsamen Tag
    const wkey = w => (w ? JSON.stringify({ mode: w.mode, t: w.t }) : "");
    const dupOf = (fromN, toN, dep, week = null, ds = null) => mineR.find(r => pn(r.tpl[0].from.name) === pn(fromN) && pn(r.tpl[r.tpl.length - 1].to.name) === pn(toN)
      && (r.week || week ? wkey(r.week) === wkey(week) : r.dep === dep && (!ds || ds.some(d => (r.days || []).includes(d)))));
    const dupMsg = r => `Diese Strecke zu dieser Zeit wird schon überwacht („${r.name}“). Du findest sie unter „Regelmäßige Fahrten“.`;
    if (b.share) {
      // aus einem geteilten Link: gleiche Strecke, Tage und Zeiten wie beim Absender
      const sh = /^[A-Za-z0-9_-]{8,16}$/.test(String(b.share)) ? await db.get(env, "rb_shares", String(b.share)).catch(() => null) : null;
      if (!sh?.routine || Date.parse(sh.ends_at) < Date.now()) return fail(404, "Diesen Link gibt es nicht (mehr).");
      const R = sh.routine, tpl = sh.legs, dep = R.win_from || R.dep;
      { const d = dupOf(tpl[0].from.name, tpl[tpl.length - 1].to.name, dep, R.week || null, R.week ? null : days); if (d) return fail(409, dupMsg(d)); }
      const r = await db.insert(env, "rb_routines", { account_id: dev.account_id, name: cleanName(b.name) || `Nach ${tpl[tpl.length - 1].to.name}`, days,
        dep, ...(R.week ? { week: R.week, days: Object.keys(R.week.t || {}).map(Number).sort() } : {}), ...(R.win_to ? { win_from: R.win_from, win_to: R.win_to } : {}), tpl, ticket: ["spar", "flex", "dticket", "bc100"].includes(R.ticket) ? R.ticket : "flex", min_t: Math.min(30, Math.max(0, +R.min_t || 0)),
        holidays: R.holidays !== false, land: landOf(R.land), paused: false, skip: [], made: [] });
      count("t_share_r");
      const { makeDue } = await import("./routines.js"); await makeDue(env, Date.now()).catch(() => {});
      return json(routineView(r), 201);
    }
    if (b.week && b.from && b.to) {
      // Wochenplan: je Tag eine eigene Uhrzeit (Abfahrt ab oder Ankunft bis) – die Verbindung sucht die App am Fahrtag selbst
      const hhmm = s => (/^([01]\d|2[0-3]):[0-5]\d$/.test(String(s)) ? String(s) : null);
      const t = {}; for (const [d, v] of Object.entries(b.week.t || {})) if (/^[1-7]$/.test(d) && hhmm(v)) t[d] = hhmm(v);
      const wdays = Object.keys(t).map(Number).sort();
      if (!wdays.length) return fail(400, "Bitte für mindestens einen Tag eine Uhrzeit eintragen.");
      const week = { mode: b.week.mode === "arr" ? "arr" : "dep", t, ...(hhmm(b.week.base) ? { base: hhmm(b.week.base) } : {}) };   // base: die Grundzeit, wie eingegeben
      const pl = s => ({ name: String(s.name || "").slice(0, 80), eva: /^\d{6,9}$/.test(String(s.eva || "")) ? String(s.eva) : "", ...coord(s), ...sid(s) });
      const from = pl(b.from), to = pl(b.to);
      if (!from.name || !to.name || (!from.eva && from.lat == null) || (!to.eva && to.lat == null)) return fail(400, "Start oder Ziel unbekannt.");
      { const d = dupOf(from.name, to.name, null, week); if (d) return fail(409, dupMsg(d)); }
      const r = await db.insert(env, "rb_routines", { account_id: dev.account_id, name: cleanName(b.name) || `Nach ${to.name}`, days: wdays, dep: t[String(wdays[0])], week,
        tpl: [{ jid: "", label: "", from, to }], ticket: ["spar", "flex", "dticket", "bc100"].includes(b.ticket) ? b.ticket : "flex", min_t: Math.min(30, Math.max(0, +b.minT || 0)), holidays: b.holidays !== false, land: landOf(b.land), paused: false, skip: [], made: [] });
      count("t_week");
      await retire();
      return json(routineView(r), 201);
    }
    if (b.from && b.to) {
      // direkt aus der Verbindungssuche: Start, Ziel, Tage und Zeitfenster
      const hhmm = s => (/^([01]\d|2[0-3]):[0-5]\d$/.test(String(s)) ? String(s) : null), wf = hhmm(b.winFrom), wt = hhmm(b.winTo);
      if (!wf || !wt || wt <= wf) return fail(400, "Bitte ein Zeitfenster wählen (bis muss nach von liegen).");
      const pl = s => ({ name: String(s.name || "").slice(0, 80), eva: /^\d{6,9}$/.test(String(s.eva || "")) ? String(s.eva) : "", ...coord(s), ...sid(s) });
      const from = pl(b.from), to = pl(b.to);
      if (!from.name || !to.name || (!from.eva && from.lat == null) || (!to.eva && to.lat == null)) return fail(400, "Start oder Ziel unbekannt.");
      { const d = dupOf(from.name, to.name, wf, null, days); if (d) return fail(409, dupMsg(d)); }
      // aus einer gerade angelegten Reise: deren Tag gilt als erledigt, die Reise gehört dazu
      const t0 = b.tripId ? await ownTrip(env, dev, String(b.tripId)) : null, made = t0 ? [berlinDate(Date.parse(t0.legs[0].from.plan))] : [];
      const r = await db.insert(env, "rb_routines", { account_id: dev.account_id, name: cleanName(b.name) || `Nach ${to.name}`, days, dep: wf, win_from: wf, win_to: wt,
        tpl: [{ jid: "", label: "", from, to, ...(t0 ? { fv: t0.legs.some(isFV) } : {}) }], ticket: ["spar", "flex", "dticket", "bc100"].includes(b.ticket) ? b.ticket : "flex", min_t: Math.min(30, Math.max(0, +b.minT || 0)), holidays: b.holidays !== false, land: landOf(b.land), paused: false, skip: [], made });
      if (t0 && b.fresh && Date.parse(t0.legs[0].from.plan) - Date.now() > leadOf(r)) { await db.remove(env, "rb_trips", t0.id); await db.update(env, "rb_routines", r.id, { made: [] }); r.made = []; }
      else if (t0) await db.update(env, "rb_trips", t0.id, { state: { ...(t0.state || {}), routine: r.id, rname: r.name } });
      await retire();
      { const { makeDue } = await import("./routines.js"); await makeDue(env, Date.now()).catch(() => {}); }   // Morgentest 31.12.: siehe unten
      return json(routineView(r), 201);
    }
    const t = await ownTrip(env, dev, String(b.tripId || ""));
    if (!t) return fail(404, "Reise nicht gefunden");
    const legs = (t.state?.undo?.legs && b.original ? t.state.undo.legs : t.legs), dep0 = Date.parse(legs[0].from.plan);
    { const d = dupOf(legs[0].from.name, legs[legs.length - 1].to.name, wallTime(dep0), null, days); if (d) return fail(409, dupMsg(d)); }
    const r = await db.insert(env, "rb_routines", { account_id: dev.account_id, name: cleanName(b.name) || `Nach ${legs[legs.length - 1].to.name}`, days, dep: wallTime(dep0),
      tpl: legs.map(({ jid, tid, ...l }) => ({ ...l, jid: "" })), ticket: t.ticket, min_t: +legs[0].minT || 0, holidays: b.holidays !== false, land: landOf(b.land), paused: false, skip: [], made: [berlinDate(dep0)],
      // „Ankunft bis“: gewählte Ankunftszeit merken (Anzeige und Ändern), die Verbindung bleibt fest
      arr_by: /^([01]\d|2[0-3]):[0-5]\d$/.test(String(b.arrBy || "")) ? String(b.arrBy) : null });
    // gerade erst für diese regelmäßige Fahrt angelegt und noch weit weg: wieder weg – sie erscheint zur üblichen Zeit (1 bzw. 3 Std. vorher)
    if (b.fresh && dep0 - Date.now() > leadOf(r)) { await db.remove(env, "rb_trips", t.id); await db.update(env, "rb_routines", r.id, { made: [] }); r.made = []; }
    else await db.update(env, "rb_trips", t.id, { state: { ...(t.state || {}), routine: r.id, rname: r.name } });
    await retire();
    // Morgentest 31.12.: liegt ein Fahrtag schon in der Anlegezeit (z. B. heute früh), die Fahrt gleich anlegen statt erst beim nächsten Minutenlauf
    { const { makeDue } = await import("./routines.js"); await makeDue(env, Date.now()).catch(() => {}); }
    return json(routineView(r), 201);
  }
  // Regelmäßige Fahrt teilen: Strecke, Tage, Zeit – ohne den eigenen Namen der Fahrt (der kann persönlich sein)
  const mrs = /^\/api\/routines\/([0-9a-f-]{36})\/share$/.exec(p);
  if (mrs && method === "POST") {
    const r = await db.get(env, "rb_routines", mrs[1]);
    if (!r || r.account_id !== dev.account_id) return fail(404, "Regelmäßige Fahrt nicht gefunden");
    const id = b64u(crypto.getRandomValues(new Uint8Array(8)));
    const tpl = r.tpl.map(({ jid, tid, ...l }) => ({ ...noDoors(l), jid: "" }));
    await db.insert(env, "rb_shares", { id, legs: tpl, ends_at: new Date(Date.now() + 60 * 864e5).toISOString(),
      routine: { days: r.days, dep: r.dep, week: r.week || null, win_from: r.win_from || null, win_to: r.win_to || null, holidays: r.holidays !== false, land: landOf(r.land), ticket: r.ticket, min_t: r.min_t || 0 } });
    count("sh_new_r");
    return json({ id, url: `${url.origin}/?v=${id}` });
  }
  const mr = /^\/api\/routines\/([0-9a-f-]{36})(\/skip)?$/.exec(p);
  if (mr) {
    const r = await db.get(env, "rb_routines", mr[1]);
    if (!r || r.account_id !== dev.account_id) return fail(404, "Regelmäßige Fahrt nicht gefunden");
    if (mr[2] && method === "POST") {
      // einen Tag aussetzen bzw. wieder fahren; ist die Reise für den Tag schon angelegt, wird sie beendet
      const b = await jsonBody(req), date = /^\d{4}-\d{2}-\d{2}$/.test(b.date) ? b.date : null;
      if (!date) return fail(400, "Datum fehlt");
      const real = new Date(date + "T12:00:00Z"), today0 = berlinDate(Date.now());
      if (isNaN(real) || real.toISOString().slice(0, 10) !== date) return fail(400, "Ungültiges Datum");
      if (b.on !== false && (date < today0 || Date.parse(date) - Date.parse(today0) > 366 * 864e5)) return fail(400, "Das Datum liegt nicht in der Zukunft.");
      // Zeitraum (z. B. Urlaub, Semesterferien): alle Tage von date bis to, höchstens 120 Tage
      const to = /^\d{4}-\d{2}-\d{2}$/.test(b.to) && b.to >= date ? b.to : date, range = [];
      for (let d = date, i = 0; d <= to && i < 120; i++) { range.push(d); d = new Date(Date.parse(d + "T12:00:00Z") + 864e5).toISOString().slice(0, 10); }
      const skip = b.on === false ? (r.skip || []).filter(d => !range.includes(d)) : [...new Set([...(r.skip || []), ...range])].filter(d => d >= berlinDate(Date.now())).sort().slice(0, 200);
      // wieder fahren: Tag als „noch nicht angelegt“ markieren, damit die Fahrt neu erscheint (falls es sie nicht mehr gibt)
      let made = r.made || [];
      if (b.on === false) { const tr = await db.tripsOf(env, dev.account_id); made = made.filter(d => !range.includes(d) || tr.some(t => t.state?.routine === r.id && berlinDate(Date.parse(t.legs[0].from.plan)) === d)); }
      await db.update(env, "rb_routines", r.id, { skip, made });
      if (b.on === false) { const { makeDue } = await import("./routines.js"); await makeDue(env, Date.now()).catch(() => {}); }
      if (b.on !== false) for (const t of await db.tripsOf(env, dev.account_id)) if (t.state?.routine === r.id && range.includes(berlinDate(Date.parse(t.legs[0].from.plan)))) await db.remove(env, "rb_trips", t.id);
      return json(routineView({ ...r, skip }));
    }
    if (method === "PATCH") {
      const b = await jsonBody(req), patch = {};
      // Fahrt aus einem Paket: Name, Tage und Zeiten nur über das Paket ändern (sonst passen Hin- und Rückweg nicht mehr zusammen)
      if (r.pkg && (b.name != null || b.days != null || b.winFrom || b.winTo)) return fail(400, `Diese Fahrt gehört zum Paket „${r.pkg_name || r.name}“. Ändere sie unter „Regelmäßige Fahrten“ → Pakete.`);
      if (b.name != null) patch.name = cleanName(b.name) || r.name;
      if (b.days != null) { const d = cleanDays(b.days); if (!d.length) return fail(400, "Bitte mindestens einen Tag wählen."); patch.days = d;
        // Wochenplan: Tage ohne Uhrzeit gehen nur über „Wochenplan ändern“; abgewählte Tage fallen aus dem Plan
        if (r.week) { if (d.some(x => !r.week.t[String(x)])) return fail(400, "Neue Tage bitte über „Wochenplan oder Strecke ändern“ mit Uhrzeit eintragen.");
          const t = Object.fromEntries(d.map(x => [String(x), r.week.t[String(x)]])); patch.week = { ...r.week, t }; patch.dep = t[String(d[0])]; } }
      if (b.holidays != null) patch.holidays = !!b.holidays;
      if (b.land != null) patch.land = landOf(b.land);
      if (b.winFrom && b.winTo && r.win_to) {
        const ok = s => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(s));
        if (!ok(b.winFrom) || !ok(b.winTo) || b.winTo <= b.winFrom) return fail(400, "Bitte ein gültiges Zeitfenster wählen.");
        Object.assign(patch, { win_from: b.winFrom, win_to: b.winTo, dep: b.winFrom });
      }
      if (b.paused != null) Object.assign(patch, { paused: !!b.paused, auto_pause: null, idle_ask: null });   // selbst an/aus: Ruhe-Pause und Rückfrage vergessen
      if (b.idleOk) patch.idle_ask = null;
      if (b.ticket && ["spar", "flex", "dticket", "bc100"].includes(b.ticket)) patch.ticket = b.ticket;
      await db.update(env, "rb_routines", r.id, patch);
      return json(routineView({ ...r, ...patch }));
    }
    if (method === "DELETE") {
      // Überwachung beenden: keine neuen Fahrten mehr. Schon angelegte bleiben als normale Reisen (ohne Verweis), auf Wunsch ganz weg.
      const b = await jsonBody(req);
      await db.remove(env, "rb_routines", r.id);
      for (const t of await db.tripsOf(env, dev.account_id)) {
        if (t.state?.routine !== r.id) continue;
        if (b.endTrips) { await db.remove(env, "rb_trips", t.id); continue; }
        const { routine, rname, rnote, win, ...st } = t.state;
        await db.update(env, "rb_trips", t.id, { state: { ...st, ...(win ? { win: { ...win, picked: true, list: [] } } : {}) } });
      }
      return json({ ok: true });
    }
  }

  // ---------- Geräte verbinden (ohne Anmeldung): Code auf dem einen Gerät zeigen, auf dem anderen eingeben ----------
  if (p === "/api/devices" && method === "GET") {
    const list = await db.devicesOf(env, [dev.account_id], "id,push,account_id,label,created_at,last_seen,mobile,warn");
    return json(list.map(d => ({ id: d.id, label: d.label || "Gerät", me: d.id === dev.id, push: !!d.push, since: d.created_at, seen: d.last_seen, mobile: d.mobile, warn: getsWarn(d, list), own: !!d.warn })));
  }
  // Warnungen unterwegs auf diesem/einem eigenen Gerät an oder aus (entspricht es der Automatik, wird die eigene Wahl wieder gelöscht)
  if (/^\/api\/devices\/[^/]+\/warn$/.test(p) && method === "POST") {
    const id = p.split("/")[3], b = await jsonBody(req), list = await db.devicesOf(env, [dev.account_id], "id,push,account_id,mobile,warn");
    const d = list.find(x => x.id === id);
    if (!d) return fail(404, "Gerät nicht gefunden");
    const on = !!b.on, auto = warnAuto(d, list.map(x => (x.id === id ? { ...x, warn: null } : x)));
    await db.update(env, "rb_devices", id, { warn: on === auto ? null : on ? "on" : "off" });
    return json({ ok: true });
  }
  if (p === "/api/devices/label" && method === "POST") {
    const b = await jsonBody(req);
    await db.update(env, "rb_devices", dev.id, { label: LABEL(b.label) });
    return json({ ok: true });
  }
  if (p === "/api/account" && method === "DELETE") {
    // Alle meine Daten löschen (Einstellungen) – betrifft alle verbundenen Geräte
    if (!(await jsonBody(req).catch(() => ({}))).sure) return fail(400, "Bitte bestätigen");
    await db.deleteAccount(env, dev.account_id);
    count("acc_del");
    return json({ ok: true });
  }
  if (p.startsWith("/api/devices/") && method === "DELETE") {
    // Gerät trennen: es verliert den Zugang und fängt beim nächsten Öffnen leer an
    const id = p.split("/")[3], d = await db.get(env, "rb_devices", id);
    if (!d || d.account_id !== dev.account_id) return fail(404, "Gerät nicht gefunden");
    await db.remove(env, "rb_devices", id);
    return json({ ok: true, me: id === dev.id });
  }
  if (p === "/api/link/start" && method === "POST") {
    const code = String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));
    const until = new Date(Date.now() + CODE_MIN * MIN).toISOString();
    await db.update(env, "rb_devices", dev.id, { link_code: await sha(`rb-link|${code}`), link_until: until });
    return json({ code, until });
  }
  if (p === "/api/link/join" && method === "POST") {
    const b = await jsonBody(req), code = String(b.code || "").replace(/\D/g, "");
    // Schutz vor Raten: höchstens 5 Fehlversuche je Viertelstunde
    const now = Date.now(), tr = dev.link_tries && now - Date.parse(dev.link_tries.t) < 15 * MIN ? dev.link_tries : { t: new Date(now).toISOString(), n: 0 };
    if (tr.n >= 5) return fail(429, "Zu viele Versuche. Bitte in 15 Minuten noch einmal – oder auf dem anderen Gerät einen neuen Code holen.");
    // Zusätzlich je Internetanschluss und insgesamt begrenzen – sonst ließe sich mit immer neuen Geräten weiterraten
    const ip = (await sha(`rb-ip|${req.headers.get("CF-Connecting-IP") || "?"}`)).slice(0, 12);   // Anschluss nur verschlüsselt
    if (!(await db.guard(env, `join-ip:${ip}`, 900, 15)) || !(await db.guard(env, "join-all", 900, 300)))
      return fail(429, "Gerade zu viele Versuche. Bitte in einigen Minuten noch einmal – oder auf dem anderen Gerät einen neuen Code holen.");
    const src = code.length === 6 ? await db.deviceByLinkCode(env, await sha(`rb-link|${code}`)) : null;
    if (!src) { await db.update(env, "rb_devices", dev.id, { link_tries: { ...tr, n: tr.n + 1 } }).catch(() => {}); return fail(400, "Der Code stimmt nicht oder ist abgelaufen. Bitte auf dem anderen Gerät einen neuen Code holen."); }
    if (src.account_id === dev.account_id) return fail(400, "Die beiden Geräte sind schon verbunden.");
    // Favoriten zusammenführen, dann Reisen und Geräte dieses Kontos ins andere übernehmen
    const [mine, theirs] = await Promise.all([db.get(env, "rb_accounts", dev.account_id), db.get(env, "rb_accounts", src.account_id)]);
    const favs = [...(theirs?.favs || []), ...(mine?.favs || [])].filter((f, i, a) => f?.id && a.findIndex(x => x.id === f.id) === i).slice(0, 24);
    const places = [...(theirs?.prefs?.places || []), ...(mine?.prefs?.places || [])].filter((f, i, a) => f?.id && a.findIndex(x => x.id === f.id || x.name === f.name) === i).slice(0, 20);
    // Wiederherstellungscodes werden nicht übernommen: nach dem Verbinden gilt keiner mehr – neuen erstellen (Hinweis in der App)
    const hadRec = !!(theirs?.recover_hash || mine?.recover_hash);
    const oldRec = [theirs?.recover_hash, mine?.recover_hash, ...(theirs?.prefs?.oldRec || []), ...(mine?.prefs?.oldRec || [])].filter(Boolean).slice(0, 6);   // alte Codes erkennen → klare Meldung
    await db.update(env, "rb_accounts", src.account_id, { favs, prefs: { ...(theirs?.prefs || {}), places, recAt: null, recLost: hadRec || !!theirs?.prefs?.recLost, oldRec }, recover_hash: null });
    await db.mergeAccount(env, dev.account_id, src.account_id);
    await db.update(env, "rb_devices", src.id, { link_code: null, link_until: null });
    await db.update(env, "rb_devices", dev.id, { link_tries: null });
    return json({ ok: true, recReset: hadRec });
  }
  // Wiederherstellungscode: einmal anzeigen, nur der Prüfwert wird gespeichert; ein neuer Code macht den alten ungültig
  if (p === "/api/recovery" && method === "GET") { const a = await db.get(env, "rb_accounts", dev.account_id); return json({ has: !!a?.recover_hash, at: a?.prefs?.recAt || null, lost: !a?.recover_hash && !!a?.prefs?.recLost }); }
  if (p === "/api/recovery" && method === "POST") {
    const ABC = "ABCDEFGHJKMNPQRSTUVWXYZ23456789", raw = [...crypto.getRandomValues(new Uint8Array(16))].map(x => ABC[x % ABC.length]).join("");
    const a = await db.get(env, "rb_accounts", dev.account_id);
    await db.update(env, "rb_accounts", dev.account_id, { recover_hash: await sha(`rb-rec|${raw}`), prefs: { ...(a?.prefs || {}), recAt: new Date().toISOString(), recLost: false } });
    count("rec_new");
    return json({ code: raw.match(/.{4}/g).join("-") });
  }
  if (p === "/api/recovery/restore" && method === "POST") {
    const b = await jsonBody(req), raw = String(b.code || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    const ip = (await sha(`rb-ip|${req.headers.get("CF-Connecting-IP") || "?"}`)).slice(0, 12);
    if (!(await db.guard(env, `rec-ip:${ip}`, 900, 10)) || !(await db.guard(env, "rec-all", 900, 200))) return fail(429, "Gerade zu viele Versuche. Bitte in einigen Minuten noch einmal.");
    const acc = raw.length === 16 ? await db.accountByRecover(env, await sha(`rb-rec|${raw}`)) : null;
    if (!acc) { count("rec_fail");
      const replaced = raw.length === 16 && await db.accountByOldRec(env, await sha(`rb-rec|${raw}`)).catch(() => null);
      return fail(400, replaced ? "Dieser Code wurde ersetzt, als Geräte verbunden wurden. Auf einem verbundenen Gerät unter Einstellungen → „Fahrten sichern“ einen neuen Code erstellen."
        : "Der Code stimmt nicht. Bitte genau so eingeben, wie er gespeichert ist (Groß-/Kleinschreibung egal)."); }
    if (acc.id === dev.account_id) return fail(400, "Dieses Gerät gehört schon zu dem Konto.");
    // Was auf diesem Gerät schon angelegt ist, kommt mit ins zurückgeholte Konto
    const mine = await db.get(env, "rb_accounts", dev.account_id);
    const favs = [...(acc.favs || []), ...(mine?.favs || [])].filter((f, i, x) => f?.id && x.findIndex(y => y.id === f.id) === i).slice(0, 24);
    const places = [...(acc.prefs?.places || []), ...(mine?.prefs?.places || [])].filter((f, i, x) => f?.id && x.findIndex(y => y.id === f.id || y.name === f.name) === i).slice(0, 20);
    await db.update(env, "rb_accounts", acc.id, { favs, prefs: { ...(acc.prefs || {}), places }, orphan_at: null });
    await db.mergeAccount(env, dev.account_id, acc.id);
    count("rec_ok");
    return json({ ok: true });
  }
  // Einstellungen des Kontos (z. B. übliche Umstiegszeit) – gleich auf allen Geräten
  if (p === "/api/prefs" && method === "GET") { const a = await db.get(env, "rb_accounts", dev.account_id); return json(a?.prefs || {}); }
  if (p === "/api/prefs" && method === "PUT") {
    const b = await jsonBody(req), a = await db.get(env, "rb_accounts", dev.account_id), prefs = { ...(a?.prefs || {}) };
    if (b.minT != null) prefs.minT = Math.min(30, Math.max(0, Math.round(+b.minT) || 0));
    if (typeof b.eve === "boolean") prefs.eve = b.eve;   // abends Bescheid für morgen
    await db.update(env, "rb_accounts", dev.account_id, { prefs });
    return json(prefs);
  }
  // Meine Orte (Zuhause, Arbeit …) – wie Favoriten am Konto, also auf allen verbundenen Geräten gleich
  if (p === "/api/places/search") { const [la, lo] = String(url.searchParams.get("near") || "").split(",").map(Number);
    // Ausrichtung der Suche: was die App schickt (Start, Standort, gespeicherter Ort) – sonst grob der Ort des Internetanschlusses (Cloudflare, nur für die Sortierung, nicht gespeichert)
    const cfLat = +req.cf?.latitude, cfLon = +req.cf?.longitude;
    const near = la > 45 && la < 56 && lo > 4 && lo < 18 ? { lat: la, lon: lo } : Number.isFinite(cfLat) && Number.isFinite(cfLon) && (cfLat || cfLon) ? { lat: cfLat, lon: cfLon } : null;
    return json(await searchPlaces(env, url.searchParams.get("q") || "", 8, near).catch(() => [])); }
  if (p === "/api/places" && method === "GET") { const a = await db.get(env, "rb_accounts", dev.account_id); return json(a?.prefs?.places || []); }
  if (p === "/api/places" && method === "PUT") {
    const b = await req.json().catch(() => null);
    if (!Array.isArray(b) || b.length > 20 || b.some(x => !x || typeof x !== "object")) return fail(400, "Orte ungültig");
    // ohne Kennung nicht verwerfen, sondern eine vergeben
    const places = b.map(x => ({ id: String(x.id || `p${crypto.randomUUID().slice(0, 8)}`).slice(0, 40), icon: String(x.icon || "📍").slice(0, 4), name: String(x.name || "").trim().slice(0, 30),
      place: { name: String(x.place?.name || "").slice(0, 80), area: String(x.place?.area || "").slice(0, 60), eva: /^\d{6,9}$/.test(String(x.place?.eva || "")) ? String(x.place.eva) : "", ...coord(x.place || {}), ...(x.place?.stop ? { stop: true } : {}) } }))
      .filter(x => x.id && x.name && (x.place.eva || x.place.lat != null));
    const a = await db.get(env, "rb_accounts", dev.account_id);
    await db.update(env, "rb_accounts", dev.account_id, { prefs: { ...(a?.prefs || {}), places } });
    return json(places);
  }
  // Favoriten gehören zum Konto, damit sie auf allen Geräten gleich sind
  if (p === "/api/favs" && method === "GET") { const a = await db.get(env, "rb_accounts", dev.account_id); return json(a?.favs || []); }
  if (p === "/api/favs" && method === "PUT") {
    const b = await req.json().catch(() => null);
    if (!Array.isArray(b) || JSON.stringify(b).length > 60000) return fail(400, "Favoriten ungültig");
    await db.update(env, "rb_accounts", dev.account_id, { favs: b.slice(0, 24) });
    return json({ ok: true });
  }

  if (p === "/api/push" && method === "POST") {
    const b = await jsonBody(req);
    if (!b?.endpoint || !/^https:\/\//.test(b.endpoint) || !b.keys?.p256dh || !b.keys?.auth) return fail(400, "Abo ungültig");
    await db.update(env, "rb_devices", dev.id, { push: { endpoint: b.endpoint, keys: { p256dh: b.keys.p256dh, auth: b.keys.auth } } });
    return json({ ok: true });
  }
  if (p === "/api/push" && method === "DELETE") { await db.update(env, "rb_devices", dev.id, { push: null }); return json({ ok: true }); }
  if (p === "/api/push/test" && method === "POST") {
    if (!dev.push) return fail(400, "Mitteilungen auf diesem Gerät nicht eingeschaltet");
    const st = await deliver(env, dev.push, { title: "🔔 Test von Umstiegsheld", body: "So sehen deine Meldungen unterwegs aus.", tag: "test", url: "/", urgent: true });
    return json({ ok: st >= 200 && st < 300, status: st });
  }

  // Fehlersuche: Rohantwort von OpenBoards ansehen
  if (p === "/api/debug/board" && (env.MOCK === "1" || keyOk(req.headers.get("X-Diag-Key"), env.DIAG_KEY))) {
    const eva = url.searchParams.get("eva"), kind = url.searchParams.get("kind") === "arr" ? "arr" : "dep";
    if (!/^\d{6,9}$/.test(eva || "")) return fail(400, "eva fehlt");
    return json(await rawBoard(env, kind, eva, isoBerlin(Date.parse(url.searchParams.get("time") || "") || Date.now()), 10));
  }

  return fail(404, "Unbekannte Adresse");
}

// Nur für den Betreiber: Abfragezähler. Schlüssel ADMIN_KEY (mind. 16 Zeichen) im Cloudflare-Dashboard hinterlegen.
// Mitteilung an den Betreiber (alle Geräte des Kontos OPS_ACCOUNT mit erlaubten Mitteilungen)
async function notifyOps(env, title, body) {
  if (!env.OPS_ACCOUNT) return;
  for (const d of await db.devicesOf(env, [env.OPS_ACCOUNT], "id,push,account_id").catch(() => [])) if (d.push) await deliver(env, d.push, { url: "/admin", title, body, tag: "ops-motis" }).catch(() => {});
}
// Der eigene Server meldet nach jedem Import (Fahrplan nachts, Karte monatlich), ob es geklappt hat
async function opsImport(req, env) {
  const b = await jsonBody(req);
  if (!keyOk(req.headers.get("X-Ops-Key"), env.OPS_KEY)) { await new Promise(r => setTimeout(r, 400)); return new Response("nein", { status: 403 }); }
  const imp = await importReport(env, b);
  if (!imp.ok) await notifyOps(env, "⚠️ Import auf dem eigenen Server fehlgeschlagen", `${imp.what}: ${imp.msg || "ohne Meldung"}. Der Server läuft mit dem bisherigen Stand weiter.`);
  return new Response(JSON.stringify({ ok: true }), { headers: { "Content-Type": "application/json" } });
}

// Schlüssel prüfen: mindestens 16 Zeichen hinterlegt, Vergleich immer gleich lang (verrät nichts über Teiltreffer)
function keyOk(got, want) {
  const k = String(got || ""), w = String(want || ""); let diff = k.length ^ w.length;
  for (let i = 0; i < w.length; i++) diff |= w.charCodeAt(i) ^ (k.charCodeAt(i) || 0);
  return w.length >= 16 && !diff;
}
// Betriebsseite: offizielle VBB-Schnittstelle prüfen (Schlüssel bleibt auf dem Server)
async function adminVbbTest(req, env) {
  if (!keyOk(req.headers.get("X-Admin-Key"), env.ADMIN_KEY)) { await new Promise(r => setTimeout(r, 400)); return fail(403, "Kein Zugriff"); }
  const r = await hafasSelfTest(env).catch(e => ({ ok: false, why: e.message }));
  await flush(env).catch(() => {});
  return new Response(JSON.stringify(r), { headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
}

async function adminStats(req, env) {
  if (!keyOk(req.headers.get("X-Admin-Key"), env.ADMIN_KEY)) { await new Promise(r => setTimeout(r, 400)); return fail(403, "Kein Zugriff"); }
  await flush(env).catch(() => {});
  const [rows, ov, help, motis, fb] = await Promise.all([db.statsSince(env, new Date(Date.now() - 28 * 864e5).toISOString()), db.overview(env).catch(() => null), db.helpSent(env).catch(() => []), opsState(env), db.feedbackRecent(env).catch(() => [])]);
  return new Response(JSON.stringify({ now: new Date().toISOString(), rows, ov, help, fb, motis: { ...motis, configured: !!env.MOTIS_URL, mode: !env.MOTIS_URL ? "off" : env.MOTIS_MODE === "test" ? "test" : "on" } }), { headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
}


// „Frühestens los“: die bei der Suche gewählte Abfahrtszeit – Plan B schlägt nichts vor, das früher losfährt
// (höchstens 12 Std. vor und nicht nach der ersten Abfahrt; sonst ignoriert)
// Seiten für die Zählung: feste Namen, Ratgeber zusammengefasst – nichts Freies speichern
const UIEV = new Set(["lost", "away", "ot_away", "ot_link", "ot_off", "ot_new", "tr_none", "tr_pick", "tr_stay", "tr_trip", "s_missing", "s_nopick", "demo_go", "rego_show", "rego_ok", "rego_no"]);
const FUNNEL = new Set(["open", "demo", "demo_end", "search", "pick", "trip", "push", "install", "push_ask", "push_no", "push_quiet", "push_skip", "ios_guide", "inst_tap", "inst_handoff", "ios_home"]);
function hitKey(path) {
  const p = String(path || "").toLowerCase().replace(/\.html$/, "").replace(/\/+$/, "") || "/";
  if (p === "/" || p === "/index") return "start";
  if (p === "/app") return "app";
  if (p.startsWith("/ratgeber")) return p === "/ratgeber" ? "ratgeber" : "ratgeber_artikel";
  const m = { "/info": "info", "/hilfe": "hilfe", "/ueber": "ueber", "/daten": "daten", "/datenschutz": "datenschutz", "/impressum": "impressum", "/live": "live" }[p];
  return m || "andere";
}

function notBeforeOf(v, legs) {
  const ms = Date.parse(v || ""), d0 = Date.parse(legs?.[0]?.from?.plan || "");
  if (!Number.isFinite(ms) || !Number.isFinite(d0) || ms > d0 + 60e3 || ms < d0 - 12 * 3600e3) return {};
  return { notBefore: new Date(ms).toISOString() };
}

// Haltestellen in der Nähe zusammenfassen: gleicher Name (ohne „Berlin-“, „S “, „U “, „Bhf“ …) innerhalb 300 m = ein Eintrag
// mit allen Kennungen; namenlose Einträge fallen weg.
export const foldStop = n => String(n || "").toLowerCase().replace(/\(berlin\)|\bbhf\b|\bbahnhof\b/g, "").replace(/^(berlin[- ]|s\+u |s |u )/g, "").replace(/^(s\+u |s |u )/, "").replace(/[^a-zäöüß0-9]/g, "");
export function mergeNear(list) {
  const out = [];
  for (const x of list) {
    const k = foldStop(x.name); if (!k) continue;
    const m = out.find(o => o._k === k && Math.abs((o.dist || 0) - (x.dist || 0)) <= 300);
    if (!m) { out.push({ ...x, _k: k, ids: x.id ? [x.id] : [] }); continue; }
    if (x.id && !m.ids.includes(x.id)) m.ids.push(x.id);
    if (x.eva && !m.eva) m.eva = x.eva;
    if (x.lat != null && m.lat == null) { m.lat = x.lat; m.lon = x.lon; }
    if (x.stop) m.stop = true;
    if (String(x.name).length < String(m.name).length) m.name = x.name;   // kürzerer Name: „Halensee“ statt „Berlin-Halensee“
  }
  return out.map(({ _k, ids, ...o }) => ({ ...o, ...(ids.length ? { id: ids[0], ids: ids.slice(0, 4) } : {}) }));
}

// Automatische Zugriffe (Vorschau-Dienste, Suchmaschinen, Testautomaten). Nicht „telegram“ allein: Der eingebaute Browser
// von Telegram auf Android schickt „Telegram-Android“ mit – das sind echte Menschen (Morgentest 25.12.). Telegrams
// Vorschau-Dienst heißt „TelegramBot“ und fällt unter „bot“. WhatsApp nur als Vorschau-Dienst (Kennung beginnt mit „WhatsApp/“).
export const AUTOMAT = /bot|crawl|spider|slurp|preview|headless|lighthouse|facebookexternalhit|^whatsapp\//i;
const isAutomat = req => AUTOMAT.test(req.headers.get("User-Agent") || "");
// Anschluss für Sperren: IPv6 nach /64 zusammengefasst (sonst wechselt die Adresse beliebig), IPv4 einzeln
const ipKey = req => { const ip = req.headers.get("CF-Connecting-IP") || "?"; return ip.includes(":") ? ip.split(":").slice(0, 4).join(":") + "::/64" : ip; };
const ipHash = async req => (await sha(`rb-ip|${ipKey(req)}`)).slice(0, 12);   // Anschluss nur verschlüsselt
// Anfrage-Body als Objekt – null, Zahlen, Texte oder kaputtes JSON werden zu {} (statt Absturz mit 502)
const jsonBody = async req => { const b = await req.json().catch(() => null); return b && typeof b === "object" && !Array.isArray(b) ? b : {}; };

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (url.pathname === "/api/admin/stats") return adminStats(req, env);
    if (url.pathname === "/api/admin/vbbtest") return adminVbbTest(req, env);
    if (url.pathname === "/api/ops/motis" && req.method === "POST") return opsImport(req, env);
    if (url.pathname.startsWith("/api/")) {
      try { return await api(req, env, url); }
      catch (e) { if (!e.user) count("err_api"); console.log("API-Fehler:", e.stack || e.message); return fail(502, e.user ? e.message : "Da ist gerade etwas schiefgelaufen. Bitte gleich noch einmal versuchen."); }
      finally { ctx?.waitUntil?.(flush(env).catch(() => {})); }   // Abfragen dieser Anfrage mitzählen
    }
    // Live-Ansicht ohne gültige Kennung: echte 404 (Seite „Nicht gefunden“) statt einer leeren Seite mit 200 (Morgentest 25.12.)
    if (url.pathname === "/live" && !/^[A-Za-z0-9_-]{8,16}$/.test(url.searchParams.get("i") || "")) return env.ASSETS.fetch(new Request(new URL("/__kein-live-link__", url), req));
    return env.ASSETS.fetch(req);
  },
  async scheduled(_event, env, ctx) {
    const off = notAus(env);
    if (off.has("ueberwachung") || off.has("alles")) { console.log("Notschalter: Überwachung aus"); return; }
    ctx.waitUntil(runMonitor(env).then(r => console.log("Lauf:", JSON.stringify(r))).catch(e => console.log("Cron-Fehler:", e.stack || e.message)));
    ctx.waitUntil(healthCheck(env, (title, body) => notifyOps(env, title, body)).catch(e => console.log("Server-Prüfung:", e.message)));
  },
};
