import { budgetHit } from "./budget.js";
import { count } from "./stats.js";
// Echtzeit für Bus, Tram, U-Bahn (Teilstrecken ohne DB-Fahrtkennung).
// 1. Transitous/MOTIS: Fahrt per tripId abrufen (dort fließen GTFS-RT-Feeds ein, z. B. VBB).
// 2. Berlin/Brandenburg: offizielle VBB-Schnittstelle (HAFAS, src/vbbhafas.js), sofern VBB_ACCESS_ID gesetzt ist.
// 3. Rückfall: VBB-Auskunft über v6.vbb.transport.rest (Gemeinschaftsdienst, ohne Garantie).
import { motisGet, stopsNear, stopDepartures } from "./routing.js";
import { byEva } from "./stations.js";
import { hafasOne, hafasLeg } from "./vbbhafas.js";
import { isBerlinTest, delayOf, mockCut } from "./mockberlin.js";

const MIN = 60e3;
const fold = s => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ß/g, "ss").replace(/[^a-z0-9]/g, "");
const lineOf = label => String(label || "").replace(/^(Bus|Tram|STR|Fähre)\s*/i, "").replace(/\s+/g, "").toUpperCase();
const inVBB = s => s?.lat != null && s.lat > 51.3 && s.lat < 53.6 && s.lon > 11.2 && s.lon < 14.8;

// Zeiten eines Halts aus einer MOTIS-Fahrt
function findStop(it, s, kind) {
  const places = [];
  for (const l of it.legs || []) places.push(l.from, ...(l.intermediateStops || []), l.to);
  const near = x => s.lat != null && x?.lat != null && Math.hypot((x.lat - s.lat) * 111, (x.lon - s.lon) * 68) < 0.5;   // gleicher Ort, anderer Name (z. B. „Wien Hbf“/„Wien Hauptbahnhof“)
  const p = places.find(x => x && s.stopId && x.stopId === s.stopId) || places.find(x => x && fold(x.name) === fold(s.name)) || places.find(near);
  if (!p) return null;
  const plan = kind === "dep" ? p.scheduledDeparture || p.departure : p.scheduledArrival || p.arrival;
  const rt = kind === "dep" ? p.departure || p.scheduledDeparture : p.arrival || p.scheduledArrival;
  return plan ? { plan, rt, cancelled: !!p.cancelled, track: p.track || "" } : null;
}

async function viaMotis(env, leg) {
  if (!leg.tid) return null;
  const it = await motisGet(env, "trip", { tripId: leg.tid }).catch(() => null);
  if (!it) return null;
  const live = (it.legs || []).some(l => l.realTime), cancelled = (it.legs || []).some(l => l.cancelled);
  const dep = findStop(it, leg.from, "dep"), arr = findStop(it, leg.to, "arr");
  return { live, dep: dep && { ...dep, cancelled: dep.cancelled || cancelled }, arr: arr && { ...arr, cancelled: arr.cancelled || cancelled } };
}

const STOPS = new Map();
// Schutzschalter: Der VBB-Dienst ist ein Gemeinschaftsangebot und fällt zeitweise aus (Zeitüberschreitungen).
// Nach 5 Netz-/Serverfehlern in 5 Min. 10 Min. Pause – spart Wartezeit im Prüflauf und unnötige Fehler.
// Hält die Störung an (erneut Fehler nach der Pause), wird die Pause länger: 10 → 30 → 60 Min.
let VBB_PAUSE = 0, VBB_ERR = [], VBB_STEP = 0, VBB_LAST = 0;
const vbbFail = now => { if (budgetHit()) return; VBB_ERR = VBB_ERR.filter(t => t > now - 5 * MIN); VBB_ERR.push(now);
  if (VBB_ERR.length >= 5) { VBB_STEP = now - VBB_LAST < 90 * MIN ? Math.min(VBB_STEP + 1, 2) : 0; VBB_LAST = now;
    VBB_PAUSE = now + [10, 30, 60][VBB_STEP] * MIN; VBB_ERR = []; count("vbb_pause"); } };
export const vbbReset = () => { VBB_PAUSE = 0; VBB_ERR = []; VBB_STEP = 0; VBB_LAST = 0; };
export const vbbState = () => ({ pause: VBB_PAUSE, step: VBB_STEP });
// VBB: Abfahrt bzw. Ankunft derselben Linie zur geplanten Zeit an der nächsten Haltestelle
async function vbbOne(env, s, label, kind, cache) {
  if (!inVBB(s) || Date.now() < VBB_PAUSE) return null;
  const base = env.VBB_REST_URL || "https://v6.vbb.transport.rest", h = { "User-Agent": "Umstiegsheld/1.0 (+https://umstiegsheld.de; kontakt@umstiegsheld.de)", Accept: "application/json" };
  const key = `vbbstop|${s.lat.toFixed(4)},${s.lon.toFixed(4)}`;
  let stopId = cache?.get(key) || STOPS.get(key);   // Haltestellen-ID bleibt gleich: über Läufe hinweg merken (spart Abrufe)
  if (!stopId) {
    count("vbb"); const r = await fetch(`${base}/locations/nearby?latitude=${s.lat}&longitude=${s.lon}&results=3&distance=400`, { headers: h, signal: AbortSignal.timeout(4000) }).catch(() => null);
    if (!r || r.status >= 500) { count("err_vbb"); count(r ? "err_vbb_5xx" : "err_vbb_net"); vbbFail(Date.now()); return null; }
    const list = r?.ok ? await r.json().catch(() => []) : [];
    stopId = (list.find(x => fold(x.name).includes(fold(s.name).slice(0, 8))) || list[0])?.id;
    if (!stopId) return null;
    cache?.set(key, stopId); if (STOPS.size > 2000) STOPS.clear(); STOPS.set(key, stopId);
  }
  const plan = Date.parse(s.plan), when = new Date(plan - 5 * MIN).toISOString();
  count("vbb"); const r = await fetch(`${base}/stops/${encodeURIComponent(stopId)}/${kind === "dep" ? "departures" : "arrivals"}?when=${encodeURIComponent(when)}&duration=20&results=60`, { headers: h, signal: AbortSignal.timeout(4000) }).catch(() => null);
  if (!r?.ok) { count("err_vbb"); count(r ? `err_vbb_${r.status === 429 ? "429" : r.status >= 500 ? "5xx" : "4xx"}` : "err_vbb_net"); if (!r || r.status >= 500 || r.status === 429) vbbFail(Date.now()); return null; }
  const d = await r.json().catch(() => ({}));
  const list = d.departures || d.arrivals || (Array.isArray(d) ? d : []);
  const ln = lineOf(label);
  const hit = list.find(x => lineOf(x.line?.name) === ln && Math.abs(Date.parse(x.plannedWhen) - plan) < 1.5 * MIN);
  if (!hit) return null;
  return { plan: hit.plannedWhen, rt: hit.when || hit.plannedWhen, cancelled: !!hit.cancelled, live: hit.delay != null || !!hit.cancelled, track: hit.platform || "" };
}

// Ergebnis im Format der Beobachtungen (trip.obs[i]): { dep: {rt, c, live, t}, arr: {...} }
export async function busLive(env, leg, now, cache = new Map(), prev = {}) {
  if (env.MOCK === "1") {   // Testdaten: Bus 2 Min. später (Berliner Testnetz: Verspätung je Linie aus RB_MOCK_DELAY)
    const bt = isBerlinTest(), dl = bt ? delayOf(leg.label) : 2;
    const sh = iso => new Date(Date.parse(iso) + dl * MIN).toISOString();
    const d = Date.parse(sh(leg.from.plan)), a = Date.parse(sh(leg.to.plan));
    const pos = now < d ? { away: Math.max(1, Math.min(5, Math.ceil((d - now) / (2 * MIN)))), cur: "Testplatz", nxt: "Probestraße", est: false, t: now } : now < a ? { toGo: Math.max(1, Math.ceil((a - now) / (2 * MIN))), cur: "Testplatz", nxt: "Probestraße", est: false, t: now } : null;
    const o = { dep: { rt: sh(leg.from.plan), c: false, live: true, t: now, src: "test", pl: bt ? leg.from.platform || "" : "Pos. 3", sp: { id: "300000", lat: (leg.from.lat ?? 52.5) + 0.0004, lon: leg.from.lon ?? 13.4, d: bt ? `${/^U\s?\d/.test(leg.label) ? "Bahnsteig" : "Bushalt"} ${String(leg.from.name).replace(/ \(Berlin\)$/, "")}${leg.from.platform ? ` ${/^U\s?\d/.test(leg.label) ? "Gleis" : "Position"} ${String(leg.from.platform).replace(/^Pos\.\s*/, "")}` : ""}` : "Bushalt Testplatz vor Probestraße Position 3" }, ...(bt ? {} : { occ: { s: "H", rt: false }, nx: { rt: new Date(d + 10 * MIN).toISOString(), occ: "L" } }) },
      arr: { rt: sh(leg.to.plan), c: false, live: true, t: now, src: "test" }, ...(pos ? { pos } : {}) };
    const cut = bt ? mockCut(leg) : null;   // Teilausfall im Testnetz (RB_MOCK_CUT)
    if (cut) { o.arr = { ...o.arr, c: true, msgs: [cut.msg] }; if (cut.dep) o.dep = { ...o.dep, c: true }; }
    return o;
  }
  // Berlin/Brandenburg: zuerst die offizielle VBB-Schnittstelle (Fahrtverlauf: Abfahrt, Ankunft, Haltepunkt, Position) – erst mit VBB_HAFAS_LIVE=1
  const useH = env.VBB_ACCESS_ID && env.VBB_HAFAS_LIVE === "1";
  const h = useH ? await hafasLeg(env, leg, prev, now, cache).catch(e => (console.log("VBB-Fahrt:", e.message), null)) : null;
  const out = {};
  if (h?.ref) Object.assign(out, { ref: h.ref, refPlan: h.refPlan });
  if (h?.pos) out.pos = h.pos;
  if (h?.mm?.length) out.mm = h.mm;
  const m = h?.dep && h?.arr ? null : await viaMotis(env, leg).catch(() => null);
  for (const [side, s] of [["dep", leg.from], ["arr", leg.to]]) {
    let x = h?.[side] ? { ...h[side], src: "vbb_api" } : m?.[side] && m.live ? { ...m[side], live: true, src: "transitous" } : null;
    if (!x && useH) { const v = await hafasOne(env, s, leg.label, side, cache).catch(() => null); if (v) x = { ...v, src: "vbb_api" }; }
    // alte freie VBB-Quelle nur noch ohne offiziellen Zugang (fiel zu oft aus)
    if (!x && !useH) { const v = await vbbOne(env, s, leg.label, side, cache).catch(() => null); if (v) x = { ...v, src: "vbb" }; }
    if (!x && m?.[side]) x = { ...m[side], live: false, src: "transitous" };
    if (x) out[side] = { rt: x.rt, c: !!x.cancelled, live: !!x.live, t: now, src: x.src, ...(x.track ? { pl: x.track } : {}), ...(side === "dep" && x.sp ? { sp: x.sp } : {}), ...(side === "dep" && x.occ ? { occ: x.occ } : {}), ...(side === "dep" && x.next ? { nx: x.next } : {}) };
  }
  return out;
}

// Zug mit Ziel im Ausland: Ankunft über Transitous (dort fließen offene Echtzeit-Feeds der Nachbarländer ein, z. B. Schweiz, Niederlande).
// Kennt die Teilstrecke die Transitous-Fahrt noch nicht, wird sie an der Abfahrt über Zugnummer und Zeit gesucht.
const digitsOf = s => (String(s || "").match(/(\d{2,6})\s*$/) || [])[1] || "";
export async function findTid(env, leg) {
  const from = leg.from.lat != null ? leg.from : { ...leg.from, ...(byEva(leg.from.eva) || {}) };
  if (from.lat == null) return "";
  const dep = Date.parse(leg.from.plan), num = digitsOf(leg.label);
  for (const st of (await stopsNear(env, from.lat, from.lon).catch(() => [])).slice(0, 2)) {
    const list = await stopDepartures(env, st, dep - 3 * MIN).catch(() => []);
    const hit = list.find(x => Math.abs(Date.parse(x.plan) - dep) <= 2 * MIN && num && digitsOf(x.label) === num)
      || list.find(x => Math.abs(Date.parse(x.plan) - dep) <= 1 * MIN && fold(x.label) === fold(leg.label));
    if (hit?.tripId) return hit.tripId;
  }
  return "";
}
export async function abroadLive(env, leg, now) {
  if (env.MOCK === "1") return { tid: leg.tid || "mock_trip_abroad", arr: { rt: new Date(Date.parse(leg.to.plan) + 6 * MIN).toISOString(), c: false, live: true, t: now, src: "test" } };
  const tid = leg.tid || await findTid(env, leg).catch(() => "");
  if (!tid) return { tid: "" };
  const m = await viaMotis(env, { ...leg, tid }).catch(() => null);
  if (!m?.arr) return { tid };
  return { tid, arr: { rt: m.arr.rt, c: !!m.arr.cancelled, live: !!m.live, t: now, src: "transitous", ...(m.arr.track ? { pl: m.arr.track } : {}) } };
}
