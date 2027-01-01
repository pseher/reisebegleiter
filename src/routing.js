import { count } from "./stats.js";
import { transitFetch, PUBLIC } from "./transit.js";
// Verbindungssuche über MOTIS (Transitous) und Zuordnung der Bahn-Teilstrecken zu OpenBoards-Fahrten.
// Verbindungssuche: eigener MOTIS-Server (MOTIS_URL), Transitous nur als Notlösung – siehe transit.js.
import { board, findJourney, isoBerlin, trainLabel } from "./openboards.js";
import { nearest, byEva } from "./stations.js";
import { mockPlan } from "./mock.js";
import { isBerlinTest, nearStop, walkTo, berlinPlan, berlinSearch, berlinTripStops, berlinDepartures } from "./mockberlin.js";
import { hafasTrips, vbbPlaces, vbbLiveDeps } from "./vbbhafas.js";

const MIN = 60e3;
const RAIL = new Set(["RAIL", "HIGHSPEED_RAIL", "LONG_DISTANCE", "NIGHT_RAIL", "REGIONAL_FAST_RAIL", "REGIONAL_RAIL", "SUBURBAN"]);
const FV_MODES = new Set(["HIGHSPEED_RAIL", "LONG_DISTANCE", "NIGHT_RAIL"]);
const key = s => String(s || "").toUpperCase().replace(/[\s\-]/g, "");
const spaced = s => String(s || "").replace(/^([A-Za-z]+)(\d.*)$/, "$1 $2");

// Transitous meldet „zu viele Anfragen“ (429) oder einen Serverfehler (5xx): eine Minute lang nicht weiter anklopfen.
// Die Suche läuft in Berlin/Brandenburg ohnehin zuerst über die VBB; sonst kommt „gerade nicht erreichbar“ statt weiterer Fehlversuche.
// Vorrang für die Suche, die jemand gerade auslöst (18.12.: 54 × „antwortet gerade nicht“, weil eine 429 aus der Hintergrund-Überwachung
// alle Suchen eine Minute sperrte): Hintergrund-Abrufe pausieren 60 s, Verbindungssuchen nur 15 s – und versuchen es bei 429 einmal kurz erneut.
let MOTIS_PAUSE = 0, PLAN_PAUSE = 0, MOTIS_HOT = 0;
function motisBackoff(status) { if (status === 429 || status >= 500) { MOTIS_PAUSE = Date.now() + 60e3; PLAN_PAUSE = Date.now() + 15e3; MOTIS_HOT = Date.now(); count("motis_pause"); } }
// Schonbetrieb: Transitous in den letzten 10 Min. überlastet (429/5xx) → Plan-B-Suchen seltener
export const motisStrained = (now = Date.now()) => now - MOTIS_HOT < 10 * 60e3;
function motisPaused(plan = false) { if (Date.now() < (plan ? PLAN_PAUSE : MOTIS_PAUSE)) { count(plan ? "motis_skip_plan" : "motis_skip"); throw new Error("Verbindungssuche gerade überlastet – gleich noch einmal"); } }
async function motis(env, params) {
  if (env.MOCK === "1") {
    if (isBerlinTest()) {   // Berliner Testnetz (RB_MOCK_BERLIN=1 oder RB_MOCK_DELAY gesetzt)
      const [a, b] = [params.fromPlace, params.toPlace].map(x => String(x || "").split(",").map(Number)), f = nearStop(a[0], a[1], 1.5), t = nearStop(b[0], b[1], 1.5);
      if (f && t && f !== t) {
        // Tür zu Tür: von der Adresse zu Fuß zum Testhalt bzw. vom Testhalt zur Adresse
        const wa = walkTo(a[0], a[1], f), wb = walkTo(b[0], b[1], t), ms = Date.parse(params.time);
        const plan = berlinPlan(f, t, params.arriveBy === "true" ? ms - wb * MIN : ms + wa * MIN, params.arriveBy === "true", +params.minTransferTime || 2, params._avoid || "");
        for (const it of plan.itineraries) {
          if (wa) { it.legs.unshift({ mode: "WALK", duration: wa * 60, distance: Math.round(wa * 75 / 1.1) }); it.startTime = new Date(Date.parse(it.startTime) - wa * MIN).toISOString(); }
          if (wb) { it.legs.push({ mode: "WALK", duration: wb * 60, distance: Math.round(wb * 75 / 1.1) }); it.endTime = new Date(Date.parse(it.endTime) + wb * MIN).toISOString(); }
        }
        return plan;
      }
    }
    return mockPlan(params);
  }

  const { fromEva, toEva, _avoid, ...rest } = params;
  const qs = new URLSearchParams(rest).toString();
  motisPaused(true);
  for (const v of VER.plan ? [VER.plan] : ["v6", "v5", "v4"]) {
    count("motis"); count("mt_plan"); let r = await transitFetch(env, `/api/${v}/plan?${qs}`);
    if (r?.status === 429) { count("motis_retry"); await new Promise(x => setTimeout(x, 1500)); r = await transitFetch(env, `/api/${v}/plan?${qs}`); }
    if (!r) { count("err_motis"); count("err_motis_net"); throw new Error("Verbindungssuche nicht erreichbar"); }
    if (r.status === 404 && !VER.plan) continue;
    if (!r.ok) { count("err_motis"); count(r.status === 429 ? "err_motis_429" : r.status >= 500 ? "err_motis_5xx" : "err_motis_4xx"); motisBackoff(r.status); throw new Error(`Verbindungssuche: HTTP ${r.status}`); }
    VER.plan = v; return r.json();
  }
  throw new Error("Verbindungssuche nicht erreichbar");
}

const PREFIX = { BUS: "Bus", COACH: "Bus", TRAM: "Tram", FERRY: "Fähre", SUBWAY: "U", METRO: "U" };
// Ohne Linienangabe (z. B. zusätzlicher Zug der Bahn, Transitous liefert „?“): „Zug“ – die Linie holt resolveLeg aus der Abfahrtstafel
export const NOLABEL = "Zug";
export function legLabel(l) { const s0 = String(rawLabel(l) || "").trim();
  if (!s0 || s0 === "?" || s0 === l.mode) return /BUS|COACH/.test(l.mode || "") ? "Bus" : NOLABEL;
  const s = s0, p = PREFIX[l.mode];
  if (!p || new RegExp(`^${p}\\b|^${p}\\s?\\d`, "i").test(s) || (p === "U" && /^U\s?\d/i.test(s))) return s;
  return `${p} ${s.replace(/^(STR|Bus)\s*/i, "")}`;
}
function rawLabel(l) {
  if (PREFIX[l.mode] && PREFIX[l.mode] !== "U") return l.displayName || l.routeShortName || l.tripShortName || "";   // Bus/Tram: Linienname wie M10, X9
  if (l.displayName) return spaced(l.displayName);
  const rs = l.routeShortName || "", ts = l.tripShortName || "";
  if (FV_MODES.has(l.mode) && ts) return `${(l.category?.shortName || rs.split(" ")[0] || "Zug").trim()} ${ts}`;
  return spaced(rs || ts || l.mode);
}

const place = p => ({ name: p.name, lat: p.lat, lon: p.lon, stopId: p.stopId || "", plan: p.scheduledDeparture || p.scheduledArrival || p.departure || p.arrival,
  rt: p.departure || p.arrival, track: p.track || p.scheduledTrack || "" });

// Antwort → einfache Verbindungen (Fußwege werden als Gehzeit an die vorherige Teilstrecke gehängt)
export function simplify(data) {
  return (data.itineraries || []).map(it => {
    const legs = [];
    let walk = 0, walkM = 0;
    for (const l of it.legs || []) {
      // Fußweg: lieber aus der Entfernung (die Dauer enthält oft die gewünschte Umstiegszeit)
      if (["WALK", "BIKE", "CAR"].includes(l.mode)) { walk += l.distance ? Math.max(1, Math.round(l.distance * 1.1 / 75)) : Math.round((l.duration || 0) / 60); walkM += l.distance || 0; continue; }
      if (legs.length && walk) legs[legs.length - 1].walk = walk;
      walk = 0; walkM = 0;
      legs.push({ mode: l.mode, rail: RAIL.has(l.mode), label: legLabel(l), num: l.tripShortName || "", line: l.routeShortName || "", tripId: l.tripId || "",
        headsign: l.headsign || "", cancelled: !!l.cancelled, live: !!l.realTime,
        from: { ...place(l.from), plan: l.scheduledStartTime || place(l.from).plan, rt: l.startTime },
        to: { ...place(l.to), plan: l.scheduledEndTime || place(l.to).plan, rt: l.endTime } });
    }
    const lead = (it.legs || []).findIndex(l => !["WALK", "BIKE", "CAR"].includes(l.mode));
    const walkStart = Math.round((it.legs || []).slice(0, Math.max(0, lead)).reduce((m, l) => m + (l.duration || 0), 0) / 60);
    // Fußweg nach der letzten Fahrt (z. B. von der U-Bahn zur Zieladresse/-haltestelle): mitzählen, nicht verschlucken
    const walkEnd = legs.length ? walk : 0;
    // Länge der Fußwege in Metern (aus der Routensuche), für „5 Min. zu Fuß (ca. 400 m)“
    const walkStartM = Math.round((it.legs || []).slice(0, Math.max(0, lead)).reduce((m, l) => m + (l.distance || 0), 0)), walkEndM = walkEnd ? Math.round(walkM) : 0;
    return { dep: it.startTime, arr: it.endTime, minutes: Math.round((it.duration || 0) / 60), transfers: Math.max(0, legs.length - 1), walkStart, ...(walkEnd ? { walkEnd } : {}),
      ...(walkStartM > 0 ? { walkStartM } : {}), ...(walkEndM > 0 ? { walkEndM } : {}), legs };
  }).filter(c => c.legs.length);
}

// from/to: DB-Bahnhofsnummer oder ein Ort { eva?, lat, lon } (z. B. Bus-Haltestelle ohne DB-Nummer)
const pointOf = x => (x && typeof x === "object" ? (x.eva && byEva(x.eva)) || (x.lat != null && x.lon != null ? { eva: "", lat: +x.lat, lon: +x.lon } : null) : byEva(x));
const FV_LABEL = /^(ICE|IC|EC|ECE|ICD|RJX?|NJ|EN|TGV|EST|FLX|D)\s?\d/i;
// Flixtrain: eigenes Unternehmen, DB-Tickets gelten dort nicht → standardmäßig nicht vorschlagen
export const isFlixLeg = l => /^FLX\s?\d/i.test(String(l?.label || "").trim());
export const isFlixConn = c => c.legs.some(isFlixLeg);
export const isFVConn = c => c.legs.some(l => FV_MODES.has(l.mode) || FV_LABEL.test(String(l.label || "")));
const AVOID_MODES = ["TRAM", "SUBWAY", "FERRY", "BUS", "RAIL", "HIGHSPEED_RAIL", "LONG_DISTANCE", "NIGHT_RAIL", "REGIONAL_FAST_RAIL", "REGIONAL_RAIL", "SUBURBAN"];
export async function connections(env, from, to, timeMs, minT = 0, arriveBy = false, opts = {}) {
  const a = pointOf(from), b = pointOf(to);
  if (!a || !b) throw new Error("Bahnhof unbekannt");
  const fromEva = a.eva || "", toEva = b.eva || "";
  // Berlin/Brandenburg (Plan B, Suche ab Standort): zuerst die offizielle VBB-Verbindungssuche – schneller und mit VBB-Echtzeit.
  // Ohne Flixtrain-Wunsch; Fernverkehr bleibt bei der Bahn-Suche. Keine Treffer oder Fehler → wie bisher über MOTIS.
  const vbb = env.MOCK !== "1" && !opts.flix && !opts.noVbb && env.VBB_HAFAS_LIVE === "1";
  const search = async (mt, at = timeMs) => {
    if (vbb) {
      const v = await hafasTrips(env, a, b, at, mt, arriveBy).catch(e => (console.log("VBB-Suche:", e.message), null));
      const ok = (v || []).filter(c => !(opts.regional && isFVConn(c)) && !c.legs.some(x => x.cancelled) && !isFlixConn(c));
      if (ok.length) { count("vbb_search"); return ok.sort((x, y) => Date.parse(x.legs[0].from.plan) - Date.parse(y.legs[0].from.plan)).slice(0, 8); }
    }
    const data = await motis(env, { fromPlace: `${a.lat},${a.lon}`, toPlace: `${b.lat},${b.lon}`, time: new Date(at).toISOString(),
      numItineraries: arriveBy ? "10" : opts.regional ? "10" : "6", searchWindow: arriveBy ? "2700" : "5400",
      ...(opts.regional && !opts.noModes ? { transitModes: "TRAM,SUBWAY,FERRY,BUS,RAIL,REGIONAL_FAST_RAIL,REGIONAL_RAIL,SUBURBAN,ODM" } : {}),
      // Umfahren einer gesperrten Linie: ohne ihr Verkehrsmittel suchen (MOTIS kennt keine einzelnen Linien zum Ausschließen)
      ...(opts.avoid?.mode && !opts.regional ? { transitModes: AVOID_MODES.filter(m => m !== String(opts.avoid.mode).toUpperCase()).join(",") } : {}), ...(opts.avoid?.label ? { _avoid: opts.avoid.label } : {}), minTransferTime: String(Math.max(0, Math.min(30, mt | 0))), ...(arriveBy ? { arriveBy: "true" } : {}), detailedTransfers: "false", joinInterlinedLegs: "true", language: "de", fromEva, toEva });
    const seen = new Set();
    const l = simplify(data).filter(c => !c.legs.some(x => x.mode === "COACH" || x.mode === "AIRPLANE") && !(opts.regional && isFVConn(c)))   // Fernbus/Flug passen nicht zum Bahnticket
      .filter(c => { const k = c.legs.map(x => `${x.label}@${x.from.plan}`).join("|"); if (seen.has(k)) return false; seen.add(k); return true; })
      .sort((x, y) => Date.parse(x.legs[0].from.plan) - Date.parse(y.legs[0].from.plan));   // nach der angezeigten Planzeit
    // „Ankunft bis“: die Verbindungen kurz vor der Zeit sind die interessanten, nicht die frühesten im Suchfenster
    // Ohne opts.flix keine Flixtrain-Verbindungen; mit opts.flix werden sie markiert und zusätzlich zu bis zu 8 DB-Verbindungen geliefert
    const db = l.filter(c => !isFlixConn(c)), fx = opts.flix ? l.filter(isFlixConn) : [];
    if (arriveBy) db.splice(0, Math.max(0, db.length - 8)); else db.length = Math.min(db.length, 8);
    const d0 = db.length ? Date.parse(db[0].legs[0].from.plan) : -Infinity, d1 = db.length ? Date.parse(db[db.length - 1].legs[0].from.plan) : Infinity;
    const fxIn = fx.filter(c => { const d = Date.parse(c.legs[0].from.plan); return d >= d0 - 30 * MIN && d <= d1 + 30 * MIN; });
    const fxKeep = arriveBy ? fxIn.slice(-4) : fxIn.slice(0, 4);
    fxKeep.forEach(c => { c.flix = true; });
    l.length = 0; l.push(...[...db, ...fxKeep].sort((x, y) => Date.parse(x.legs[0].from.plan) - Date.parse(y.legs[0].from.plan)));
    await rideOn(env, l, mt).catch(e => console.log("Weiterfahren:", e.message));
    await bridgeWalks(env, l, mt).catch(e => console.log("Fußweg ersetzen:", e.message));
    return l;
  };
  // Transitous antwortet nicht / Pause nach Fehlern (Peter 17.12.: „Da ist gerade etwas schiefgelaufen“): in Berlin/Brandenburg über den VBB suchen,
  // sonst eine klare Meldung statt eines allgemeinen Fehlers
  let list;
  try { list = await search(minT); }
  catch (e) {
    const v = env.MOCK !== "1" && env.VBB_HAFAS_LIVE === "1" && !opts.noVbb
      ? await hafasTrips(env, a, b, timeMs, minT, arriveBy).catch(x => (console.log("VBB-Ersatzsuche:", x.message), null)) : null;
    const ok = (v || []).filter(c => !(opts.regional && isFVConn(c)) && !isFlixConn(c));
    if (!ok.length) { count("search_down"); throw Object.assign(new Error("Die Verbindungssuche antwortet gerade nicht – in einer Minute bitte noch einmal."), { user: true }); }
    count("vbb_fallback");
    return ok.sort((x, y) => Date.parse(x.legs[0].from.plan) - Date.parse(y.legs[0].from.plan)).slice(0, 8);
  }
  // Start direkt am Bahnhof, aber der Planer rechnet einen langen Umweg dorthin (z. B. 110 m Luftlinie → 766 m / 11 Min.):
  // Gehzeit über die Luftlinie schätzen und Züge nachsuchen, die damit noch zu schaffen sind
  if (!arriveBy) {
    const cut = Math.max(0, ...list.map(c => fixWalk(c, a)));
    if (cut >= 3) {
      const early = await search(minT, timeMs - cut * MIN).catch(() => []);
      early.forEach(c => fixWalk(c, a));
      const seen = new Set(), sig = c => c.legs.map(x => `${x.label}@${x.from.plan}`).join("|");
      list = [...early.filter(c => Date.parse(c.legs[0].from.rt || c.legs[0].from.plan) - (c.walkStart || 0) * MIN >= timeMs - MIN), ...list]
        .filter(c => { const k = sig(c); if (seen.has(k)) return false; seen.add(k); return true; })
        .sort((x, y) => Date.parse(x.legs[0].from.plan) - Date.parse(y.legs[0].from.plan)).slice(0, 8);
      count("walk_fix");
    }
  }
  // Der Planer zählt einen Fußweg als Umstiegszeit. Wird daraus durch „sitzen bleiben“ ein kürzerer Umstieg als deine Mindestzeit,
  // lieber die Verbindung mit gleicher Ankunft nehmen, die deine Umstiegszeit wirklich einhält (z. B. einen Bus früher).
  const minT0 = Math.max(0, minT | 0);
  const gapsOk = c => c.legs.slice(1).every((x, i) => Math.round((Date.parse(x.from.rt || x.from.plan) - Date.parse(c.legs[i].to.rt || c.legs[i].to.plan)) / MIN) - (c.legs[i].walk || 0) >= Math.min(minT0, 2) &&
    Math.round((Date.parse(x.from.rt || x.from.plan) - Date.parse(c.legs[i].to.rt || c.legs[i].to.plan)) / MIN) >= minT0);
  if (minT0 > 0 && list.some(c => !gapsOk(c))) {
    const more = await search(minT0 + 4).catch(() => []);
    const arrOf = c => Date.parse(c.legs[c.legs.length - 1].to.plan);
    const seen = new Set();
    list = list.map(c => gapsOk(c) ? c : more.filter(m => gapsOk(m) && arrOf(m) <= arrOf(c) + MIN).sort((x, y) => arrOf(y) - arrOf(x) || Date.parse(y.dep) - Date.parse(x.dep))[0] || c)
      .filter(c => { const k = c.legs.map(x => `${x.label}@${x.from.plan}`).join("|"); if (seen.has(k)) return false; seen.add(k); return true; })
      .sort((x, y) => Date.parse(x.dep) - Date.parse(y.dep));
  }
  return list;
}

// Fußweg zum ersten Halt unplausibel lang (Start höchstens 200 m Luftlinie entfernt, Weg mehr als dreimal so lang)? → Schätzung mit Reserve.
// Gibt zurück, um wie viele Minuten gekürzt wurde.
export function fixWalk(c, a) {
  if (!a || a.lat == null || !c?.legs?.length || !(c.walkStart >= 1)) return 0;
  const d = distM(a, c.legs[0].from);
  if (!(d <= 200)) return 0;
  const est = Math.max(3, Math.ceil(d * 1.5 / 75) + 2);
  if (c.walkStart < est + 3 || (c.walkStartM && c.walkStartM < 3 * Math.max(d, 50))) return 0;
  const cut = c.walkStart - est;
  c.walkStart = est; c.walkStartM = Math.round(Math.max(d, 50) * 1.5); c.walkFix = true;
  if (c.dep && c.src !== "vbb") c.dep = new Date(Date.parse(c.dep) + cut * MIN).toISOString();
  return cut;
}

// Der Planer schickt dich manchmal eine Station zu früh raus und lässt dich laufen, obwohl derselbe Bus/dieselbe Bahn
// bis zum Umstieg weiterfährt (gleich schnell → für ihn gleichwertig). Dann lieber sitzen bleiben: Fahrt bis dorthin verlängern.
const distM = (a, b) => (a?.lat == null || b?.lat == null ? Infinity : Math.hypot((a.lat - b.lat) * 111320, (a.lon - b.lon) * 111320 * Math.cos(a.lat * Math.PI / 180)));
const plainStopName = n => String(n || "").replace(/\s*\([^)]*\)\s*$/, "").replace(/^(S\+U|S|U)\s+/i, "").replace(/[^a-zäöüß0-9]/gi, "").toLowerCase();
export async function rideOn(env, list, minT = 0) {
  const cache = new Map();
  // Fahrtverläufe vorab gleichzeitig holen
  const ids = new Map();
  for (const c of list.slice(0, 6)) for (let i = 0; i < c.legs.length - 1; i++) { const l = c.legs[i], nx = c.legs[i + 1];
    if (l.tripId && l.walk >= 2 && distM(l.to, nx.from) >= 120 && !ids.has(l.tripId)) ids.set(l.tripId, Date.parse(l.to.plan)); }
  await Promise.all([...ids].map(async ([id, t]) => cache.set(id, await tripStops(env, id, t).catch(() => []))));
  for (const c of list.slice(0, 6)) for (let i = 0; i < c.legs.length - 1; i++) {
    const l = c.legs[i], nx = c.legs[i + 1];
    if (!l.tripId || !l.walk || l.walk < 2 || distM(l.to, nx.from) < 120) continue;
    if (!cache.has(l.tripId)) cache.set(l.tripId, await tripStops(env, l.tripId, Date.parse(l.to.plan)).catch(() => []));
    const need = Math.max(2, Math.min(minT || 0, 10)) * 60e3, dep = Date.parse(nx.from.rt || nx.from.plan);
    // Vergleich mit dem Fußweg: sitzen bleiben ist ok, wenn du damit nicht später am Bahnsteig bist als zu Fuß (oder sowieso genug Zeit hast)
    const viaWalk = Date.parse(l.to.rt || l.to.plan) + l.walk * 60e3;
    const ok = s => { const w = distM(s, nx.from) < 120 ? 0 : Math.max(1, Math.round(distM(s, nx.from) * 1.3 / 75)), at = Date.parse(s.rt || s.plan) + w * 60e3;
      return at <= viaWalk + 60e3 || Date.parse(s.rt || s.plan) + need <= dep; };
    const hit = cache.get(l.tripId).find(s => (distM(s, nx.from) < 250 || (plainStopName(s.name) && plainStopName(s.name) === plainStopName(nx.from.name))) && Date.parse(s.rt || s.plan) < dep && ok(s));
    if (!hit) continue;
    const walk = distM(hit, nx.from) < 120 ? 0 : Math.max(1, Math.round(distM(hit, nx.from) * 1.3 / 75));
    if (walk >= l.walk) continue;
    l.to = { ...l.to, name: hit.name, lat: hit.lat, lon: hit.lon, stopId: hit.stopId || "", plan: hit.plan, rt: hit.rt || hit.plan, track: hit.track || "" };
    l.walk = walk; l.rideOn = true;
  }
}

// Langer Fußweg zwischen zwei Haltestellen (z. B. Charlottenburg → Adenauerplatz, 15 Min.): Der Planer wählt ihn, weil er
// gleich schnell ist und einen Umstieg spart. Angenehmer ist meist Bus/Bahn – die setzen wir ein, wenn sie sicher passt.
// Der Fußweg bleibt als Hinweis erhalten (walkAlt = Minuten zu Fuß).
export const LONG_WALK = 8;
export async function bridgeWalks(env, list, minT = 0) {
  // erst alle langen Fußwege sammeln, dann gleichzeitig nach Bus/Bahn fragen (sonst wartet die Suche Schritt für Schritt)
  const spots = [];
  for (const c of list.slice(0, 8)) for (let i = 0; i < c.legs.length - 1; i++) {
    const l = c.legs[i], nx = c.legs[i + 1];
    if (!(l.walk >= LONG_WALK) || l.rideOn || distM(l.to, nx.from) < 500 || l.to.lat == null || nx.from.lat == null) continue;
    spots.push({ c, l, nx, arr: Date.parse(l.to.rt || l.to.plan), dep: Date.parse(nx.from.rt || nx.from.plan) });
  }
  if (!spots.length) return;
  const cache = new Map();
  for (const sp of spots) { const key = `${sp.l.to.lat},${sp.l.to.lon}|${sp.nx.from.lat},${sp.nx.from.lon}|${Math.floor(sp.arr / 6e4)}`; sp.key = key;
    if (!cache.has(key)) cache.set(key, motis(env, { fromPlace: `${sp.l.to.lat},${sp.l.to.lon}`, toPlace: `${sp.nx.from.lat},${sp.nx.from.lon}`, time: new Date(sp.arr + MIN).toISOString(),
      numItineraries: "5", searchWindow: "1500", maxTransfers: "1", directModes: "", transitModes: "BUS,TRAM,SUBWAY,SUBURBAN,REGIONAL_RAIL,FERRY",
      minTransferTime: "0", detailedTransfers: "false", language: "de" }).then(simplify).catch(() => [])); }
  const need = Math.max(2, Math.min(minT || 0, 5)) * MIN;
  for (const sp of spots) {
    const { c, l, nx, arr, dep } = sp, i = c.legs.indexOf(l);
    if (i < 0) continue;
    const b = (await cache.get(sp.key)).filter(x => x.legs.length && Date.parse(x.legs[0].from.plan) >= arr + Math.max(2, x.walkStart || 0) * MIN
        && Date.parse(x.legs[x.legs.length - 1].to.plan) + (x.legs[x.legs.length - 1].walk || 0) * MIN + need <= dep
        && (x.walkStart || 0) + x.legs.reduce((m, y) => m + (y.walk || 0), 0) < l.walk - 3)
      .sort((x, y) => x.legs.length - y.legs.length || (x.walkStart || 0) - (y.walkStart || 0) || Date.parse(y.legs[0].from.plan) - Date.parse(x.legs[0].from.plan))[0];
    if (!b) continue;
    const bl = b.legs.map(x => ({ ...x }));
    bl[bl.length - 1].walk = bl[bl.length - 1].walk || (distM(bl[bl.length - 1].to, nx.from) < 120 ? 0 : Math.max(1, Math.round(distM(bl[bl.length - 1].to, nx.from) * 1.1 / 75)));
    bl[0].walkAlt = l.walk;   // „zu Fuß ca. X Min.“ – am Bus, der den Fußweg ersetzt
    c.legs.splice(i, 1, { ...l, walk: b.walkStart || 0 }, ...bl);
    c.transfers = c.legs.length - 1;
  }
}

// Bahn-Teilstrecke → OpenBoards-Fahrt (journeyId) an Abfahrts- und Ankunftsbahnhof
export async function resolveLeg(env, l, cache = new Map()) {
  // tid/stopId: Fahrt und Halte bei Transitous – damit auch Bus/Tram/U-Bahn mit Echtzeit überwacht werden können
  const base = { jid: "", tid: l.tripId || "", label: l.label, mode: l.mode, walk: l.walk || 0, ...(l.walkAlt ? { walkAlt: l.walkAlt } : {}), ...(l.headsign ? { dir: String(l.headsign).slice(0, 80) } : {}),
    from: { eva: "", name: l.from.name, plan: l.from.plan, platform: l.from.track || "", lat: l.from.lat, lon: l.from.lon, stopId: l.from.stopId || "", ...(l.from.rt ? { rt: l.from.rt } : {}) },
    to: { eva: "", name: l.to.name, plan: l.to.plan, platform: l.to.track || "", lat: l.to.lat, lon: l.to.lon, stopId: l.to.stopId || "", ...(l.to.rt ? { rt: l.to.rt } : {}) } };
  const unknown = l.label === NOLABEL && !/BUS|COACH|TRAM|SUBWAY|FERRY/.test(l.mode || "");
  if (!l.rail && !unknown) return base;
  const f = l.from.eva ? byEva(l.from.eva) : nearest(l.from.lat, l.from.lon), t = l.to.eva ? byEva(l.to.eva) : nearest(l.to.lat, l.to.lon);
  if (!f) return base;
  base.from.eva = f.eva; if (t) base.to.eva = t.eva;
  // Ziel im Ausland (z. B. Wien, Prag): kein DB-Bahnhof – den Zug trotzdem an der Abfahrt erkennen (Nummer/Name)
  const dep = Date.parse(l.from.plan), list = await board(env, "dep", f.eva, isoBerlin(dep - 5 * MIN), { maxVia: 40, cache });
  const digits = String(l.num).replace(/\D/g, "");
  const scored = list.filter(e => Math.abs(Date.parse(e.plan) - dep) <= 2 * MIN).map(e => {
    let s = 0;
    if (digits && String(e.num) === digits) s += 5;
    if (key(e.label) === key(l.label)) s += 4;
    if (l.line && (key(e.line) === key(l.line) || key(e.label) === key(l.line))) s += 3;
    if (t && (e.via.some(v => v.eva === t.eva) || e.direction.some(d => d.eva === t.eva))) s += 2;
    return { e, s };
  }).filter(x => x.s >= (t ? 2 : 4)).sort((a, b) => b.s - a.s);
  const e = unknown ? scored.filter(x => Math.abs(Date.parse(x.e.plan) - dep) <= MIN)[0]?.e : scored[0]?.e;   // ohne Linie: nur bei genau passender Zeit
  if (!e) return base;
  const arr = t ? await findJourney(env, "arr", t.eva, e.jid, Date.parse(l.to.plan), { windows: 2, cache, label: e.label, after: dep, expect: Date.parse(l.to.plan) }).catch(() => null) : null;
  // live: Echtzeit zum Zeitpunkt der Zuordnung (für die Beobachtung von Alternativen)
  return { ...base, jid: e.jid, label: e.label, ...(unknown ? { mode: /^S\s?\d/i.test(e.label) ? "SUBURBAN" : "REGIONAL_RAIL" } : {}),
    live: { dep: { rt: e.rt, pl: e.platform, c: e.cancelled, rtKnown: e.realtime, msgs: (e.messages || []).slice(0, 3) }, arr: arr ? { rt: arr.rt, pl: arr.platform, c: arr.cancelled, rtKnown: arr.realtime, msgs: (arr.messages || []).slice(0, 3) } : null },
    // Live-Zeit mitgeben (aus der Tafel, sonst aus der Suche) – damit „Passt das so?“ dieselben Zeiten zeigt wie danach die Fahrt (Peter 19.12.)
    from: { eva: f.eva, name: f.name, plan: e.plan, platform: e.platformPlan || e.platform || base.from.platform, lat: l.from.lat ?? byEva(f.eva)?.lat, lon: l.from.lon ?? byEva(f.eva)?.lon,
      ...(e.realtime && e.rt ? { rt: e.rt } : l.from.rt ? { rt: l.from.rt } : {}) },
    to: t ? { eva: t.eva, name: t.name, plan: arr?.plan || l.to.plan, platform: arr ? (arr.platformPlan || arr.platform) : base.to.platform, lat: l.to.lat ?? byEva(t.eva)?.lat, lon: l.to.lon ?? byEva(t.eva)?.lon,
      ...(arr?.realtime && arr.rt ? { rt: arr.rt } : l.to.rt ? { rt: l.to.rt } : {}) }
      : { ...base.to, abroad: true } };
}

// Tür zu Tür: Fußweg von der Startadresse zur ersten Haltestelle und von der letzten Haltestelle zur Zieladresse an den Teilstrecken merken
const door = p => (p && p.lat != null && p.lon != null ? { name: String(p.name || "").slice(0, 80), lat: +p.lat, lon: +p.lon } : null);
// Start/Ziel ist der Bahnhof selbst: kein „2 Min. zu Fuß zu Düsseldorf Hbf“ (Morgentest 27.12.)
const fold0 = n => String(n || "").toLowerCase().replace(/\(.*?\)/g, "").replace(/hauptbahnhof/g, "hbf").replace(/[^a-z0-9äöüß]/g, "");
export const atStop = (p, st) => { if (!p || !st) return false; if (p.name && fold0(p.name) === fold0(st.name)) return true;
  if (p.lat == null || st.lat == null) return false; return Math.hypot((p.lat - st.lat) * 111e3, (p.lon - st.lon) * 68e3) < 150; };
// Morgentest 1.1. (Peter: Ja): Start/Ziel ist ein Bahnhof oder eine Haltestelle → bis 5 Min. Weg nicht als Fußweg vorziehen (wie im Client)
const isStationPlace = p => !!p && !p.here && !p.addr && !p.myPlace && !p.poi && !!(p.eva || p.stop);
const atDoor = (p, st, w) => atStop(door(p), st) || (isStationPlace(p) && (+w || 0) <= 5);
export function withDoors(legs, c, from, to) {
  if (!legs?.length || !c) return legs;
  const out = legs.slice(), z = out.length - 1, a = door(from), b = door(to);
  const mOf = v => (Number.isFinite(+v) && +v > 0 ? { m: Math.min(20000, Math.round(+v)) } : {});
  if (a && (c.walkStart || 0) >= 1 && !atDoor(from, out[0].from, c.walkStart)) out[0] = { ...out[0], walkFrom: { ...a, min: Math.min(60, Math.round(c.walkStart)), ...mOf(c.walkStartM) } };
  if (b && (c.walkEnd || 0) >= 1 && !atDoor(to, out[z].to, c.walkEnd)) out[z] = { ...out[z], walk: Math.min(60, Math.round(c.walkEnd)), walkTo: { ...b, min: Math.min(60, Math.round(c.walkEnd)), ...mOf(c.walkEndM) } };
  return out;
}
export async function resolveConnection(env, legs) {
  const cache = new Map(), out = [];
  for (const l of legs.slice(0, 8)) out.push(await resolveLeg(env, l, cache));
  return out;
}

export { trainLabel };

// Ortssuche (Haltestellen, Adressen) ändert sich kaum: einen Tag zwischenspeichern – im Speicher und im Cloudflare-Cache.
// Spart Transitous die meisten Abfragen (jeder getippte Buchstabe ist sonst eine).
const GEO = new Map(), GEO_MS = 6 * 3600e3;
async function geoFetch(env, pathQs) {
  const url = PUBLIC + pathQs;   // Cache-Schlüssel (gleich, egal welcher Server antwortet)
  const m = GEO.get(url); if (m && Date.now() - m.t < GEO_MS) { count("geo_memo"); return new Response(m.body, { status: 200 }); }
  const cache = typeof caches !== "undefined" ? caches.default : null, key = cache ? new Request(url) : null;
  const c = cache ? await cache.match(key).catch(() => null) : null;
  if (c) { const body = await c.text(); count("geo_cache"); GEO.set(url, { t: Date.now(), body }); return new Response(body, { status: 200 }); }
  count("motis"); count("mt_geocode");
  const r = await transitFetch(env, pathQs);
  if (!r || !r.ok) return r;
  const body = await r.text();
  if (GEO.size > 3000) GEO.clear(); GEO.set(url, { t: Date.now(), body });
  if (cache) await cache.put(key, new Response(body, { headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=86400" } })).catch(() => {});
  return new Response(body, { status: 200 });
}

// Haltestellen (Bus, Tram, U-Bahn …) per Name suchen – für Start/Ziel ohne DB-Bahnhof
// Ausland erkennen: Ländercode aus der Suche, sonst Land in den Gebieten, sonst grob über die Koordinaten.
// Deutsche Treffer bleiben ohne Zusatz; ausländische bekommen das Land („USA“, „Österreich“) und rücken nach hinten.
const LAND = { US: "USA", GB: "Großbritannien", CZ: "Tschechien", NL: "Niederlande" };
let REGION = null;
const landName = cc => { cc = String(cc).toUpperCase(); if (LAND[cc]) return LAND[cc];
  try { REGION ||= new Intl.DisplayNames(["de"], { type: "region" }); return REGION.of(cc) || cc; } catch { return cc; } };
export function foreignOf(m) {
  if (typeof m.country === "string" && /^[a-z]{2}$/i.test(m.country)) return m.country.toUpperCase() === "DE" ? "" : landName(m.country);
  const c = (m.areas || []).find(a => a.adminLevel === 2)?.name;
  if (c) return /^(deutschland|germany)$/i.test(c) ? "" : c;
  const lat = +m.lat, lon = +m.lon;
  return lat >= 47.2 && lat <= 55.1 && lon >= 5.8 && lon <= 15.1 ? "" : "Ausland";
}
const deFirst = list => [...list.filter(x => !x.foreign), ...list.filter(x => x.foreign)];

export async function searchStops(env, q, limit = 6) {
  if (!q || q.trim().length < 3) return [];
  if (env.MOCK === "1" && isBerlinTest() && berlinSearch(q).length) return berlinSearch(q);
  if (env.MOCK === "1") return /halt|platz|str/i.test(q) ? [{ eva: "", id: "mock_mommsen", name: "Mommsenstraße", area: "Berlin", lat: 52.5045, lon: 13.3066, stop: true }] : [];

  const qs = new URLSearchParams({ text: q.trim(), type: "STOP", numResults: String(limit + 4), language: "de" });
  const r = await geoFetch(env, `/api/v1/geocode?${qs}`);
  if (!r || !r.ok) return [];
  const list = await r.json().catch(() => []);
  const seen = new Set();
  const out = (Array.isArray(list) ? list : []).filter(m => m.lat != null && m.lon != null).map(m => {
    const area = (m.areas || []).find(a => a.default)?.name || (m.areas || []).find(a => a.adminLevel <= 8)?.name || "";
    const foreign = foreignOf(m);
    return { eva: "", id: m.id || "", name: m.name, area, lat: +(+m.lat).toFixed(5), lon: +(+m.lon).toFixed(5), stop: true, ...(Array.isArray(m.modes) && m.modes.length ? { modes: m.modes.slice(0, 6) } : {}), ...(foreign ? { foreign } : {}) };
  }).filter(x => { const k = `${x.name}|${x.area}`; if (seen.has(k)) return false; seen.add(k); return true; });
  return deFirst(out).slice(0, limit);
}

// ---------- Abfahrten und Fahrtverlauf an beliebigen Haltestellen (Transitous/MOTIS) ----------
// Transitous schonen: die funktionierende API-Version merken (statt jedes Mal ältere durchzuprobieren)
// und gleiche Abrufe kurz zwischenspeichern – mehrere Fahrten/Alternativen fragen oft dieselbe Fahrt ab
const VER = {}, MEMO = new Map(), MEMO_MS = 50e3;
async function motisGet(env, path, params) {
  const qs = new URLSearchParams(params).toString(), mk = `${path}?${qs}`;
  const hit = MEMO.get(mk); if (hit && Date.now() - hit.t < MEMO_MS) { count("motis_memo"); return hit.p; }
  const p = (async () => {
    motisPaused();
    const vs = VER[path] ? [VER[path]] : ["v5", "v4", "v3", "v2", "v1"];
    for (const v of vs) {
      count("motis"); count(`mt_${path}`); const r = await transitFetch(env, `/api/${v}/${path}?${qs}`);
      if (!r) continue;
      if (r.status === 404 && !VER[path]) continue;
      if (!r.ok) { motisBackoff(r.status); throw new Error(`Haltestelle: HTTP ${r.status}`); }
      VER[path] = v; return r.json();
    }
    throw new Error("Haltestellen-Abfahrten nicht erreichbar");
  })();
  if (MEMO.size > 500) MEMO.clear();
  MEMO.set(mk, { t: Date.now(), p }); p.catch(() => MEMO.delete(mk));
  return p;
}
const MOCK_STOP = { name: "Mommsenstraße", lat: 52.5045, lon: 13.3066 };
// Haltestellen in der Nähe eines Standorts
export async function stopsNear(env, lat, lon, wide = false) {
  if (env.MOCK === "1") { const k = isBerlinTest() ? nearStop(lat, lon, 0.5) : null;   // Berliner Testnetz: echte Testhaltestelle (für Abfahrten)
    if (k) { const b = await import("./mockberlin.js"); const s = b.BSTOPS[k]; return [{ eva: "", id: `mock:${k}`, name: s[0].replace(/ \(Berlin\)$/, ""), area: "Berlin", lat: s[1], lon: s[2], stop: true, dist: 50 }]; }
    return [{ eva: "", id: "mock_mommsen", ...MOCK_STOP, area: "Berlin", stop: true, dist: 180 }]; }
  // Die Rückwärtssuche liefert nur die paar nächsten Halte eines Punkts: zusätzlich ~400 m in jede Richtung fragen und zusammenführen,
  // damit z. B. die U-Bahn ein paar Straßen weiter nicht fehlt (5 Abfragen parallel, je Ort zwischengespeichert)
  const pts = wide ? [[0, 0], [0.0036, 0], [-0.0036, 0], [0, 0.0059], [0, -0.0059]] : [[0, 0]];
  const all = (await Promise.all(pts.map(([a, b]) => motisGet(env, "reverse-geocode", { place: `${(lat + a).toFixed(5)},${(lon + b).toFixed(5)}`, type: "STOP" }).catch(() => [])))).flatMap(d => (Array.isArray(d) ? d : []));
  const km = m => Math.hypot((m.lat - lat) * 111, (m.lon - lon) * 68), seen = new Set();
  return all.filter(m => m.lat != null && !seen.has(m.id || m.name) && seen.add(m.id || m.name)).map(m => ({ eva: "", id: m.id || "", name: m.name, area: (m.areas || []).find(a => a.default)?.name || "",
    lat: +m.lat, lon: +m.lon, stop: true, dist: Math.round(km(m) * 1000), ...(Array.isArray(m.modes) && m.modes.length ? { modes: m.modes.slice(0, 6) } : {}) })).filter(x => x.dist < (wide ? 1200 : 1500)).sort((a, b) => a.dist - b.dist).slice(0, wide ? 10 : 4);
}
// Abfahrten an einer Haltestelle (gleiches Format wie die DB-Abfahrtstafel, soweit nötig)
export async function stopDepartures(env, stop, fromMs) {
  if (env.MOCK === "1" && String(stop?.id || "").startsWith("mock:")) return berlinDepartures(stop.id.slice(5), fromMs);
  if (env.MOCK === "1") return [0, 7, 14].map(m => { const t = new Date(fromMs + (m + 3) * 60e3).toISOString();
    return { tripId: `mock_trip_${m}`, label: "Bus M19", mode: "BUS", plan: t, rt: t, platform: "", cancelled: false, direction: [{ name: "Grunewald" }], via: [], realtime: false }; });
  const d = await motisGet(env, "stoptimes", { stopId: stop.id, time: new Date(fromMs).toISOString(), n: "24", arriveBy: "false" });
  const list = (d.stopTimes || []).map(s => { const p = s.place || {};
    const l = { mode: s.mode, displayName: s.displayName, routeShortName: s.routeShortName, tripShortName: s.tripShortName, category: s.category };
    return { tripId: s.tripId, stopId: p.stopId || "", label: legLabel(l), mode: s.mode || "", plan: p.scheduledDeparture || p.departure, rt: p.departure || p.scheduledDeparture,
      platform: p.track || p.scheduledTrack || "", cancelled: !!(s.cancelled || p.cancelled), direction: [{ name: s.headsign || s.tripTo?.name || "" }], via: [], realtime: !!s.realTime };
  }).filter(x => x.plan && Date.parse(x.rt) >= fromMs - 2 * 60e3);
  // im VBB-Gebiet: Ausfälle und Live-Zeiten von der VBB-Tafel (Transitous kennt Ausfälle oft nicht)
  return vbbLiveDeps(env, stop.id, list, fromMs).catch(() => list);
}
// Halte einer Fahrt nach der Abfahrt an der Haltestelle (für „Wo steigst du aus?“)
export { motisGet };
export async function tripStops(env, tripId, afterMs) {
  if (env.MOCK === "1" && String(tripId).startsWith("mb|")) return (berlinTripStops(tripId) || []).filter(x => Date.parse(x.plan) > afterMs);
  if (env.MOCK === "1") { const t0 = afterMs; return [["Adenauerplatz", 4, 52.4999, 13.3074], ["Wilmersdorfer Str.", 8, 52.5066, 13.3069], ["Berlin Hbf", 22, 52.52559, 13.36955]]
    .map(([name, m, lat, lon]) => ({ name, plan: new Date(t0 + m * 60e3).toISOString(), rt: new Date(t0 + m * 60e3).toISOString(), lat, lon, eva: name === "Berlin Hbf" ? "8011160" : "" })); }
  const d = await motisGet(env, "trip", { tripId });
  const out = [];
  for (const l of d.legs || []) for (const p of [...(l.intermediateStops || []), l.to].filter(Boolean)) {
    const t = p.scheduledArrival || p.arrival; if (!t || Date.parse(t) <= afterMs) continue;
    const st = p.lat != null ? nearest(p.lat, p.lon, 250) : null;   // DB-Bahnhof am selben Ort? (für spätere Echtzeit)
    out.push({ name: p.name, plan: t, rt: p.arrival || t, track: p.track || "", lat: p.lat, lon: p.lon, eva: st?.eva || "", stopId: p.stopId || "", ...(p.cancelled || p.dropoffType === "NOT_ALLOWED" ? { cancelled: true } : {}) });
  }
  return out;
}

// Haltestelle per Name nachschlagen (MOTIS-Geocoder), bevorzugt nahe einem bekannten Punkt
export async function geocodeStop(env, name, near) {
  if (env.MOCK === "1" || !name) return null;

  const q = new URLSearchParams({ text: String(name).replace(/\s*\((Berlin|tief)\)/g, ""), type: "STOP", numResults: "5", language: "de",
    ...(near ? { place: `${near.lat},${near.lon}`, placeBias: "8" } : {}) });
  const r = await geoFetch(env, `/api/v1/geocode?${q}`);
  if (!r || !r.ok) return null;
  const list = await r.json().catch(() => []);
  const dist = m => near ? Math.hypot((m.lat - near.lat) * 111, (m.lon - near.lon) * 68) : 0;
  const hit = (Array.isArray(list) ? list : []).filter(m => m.lat != null && dist(m) < 3).sort((a, b) => dist(a) - dist(b))[0];
  return hit ? { lat: +hit.lat.toFixed(5), lon: +hit.lon.toFixed(5) } : null;
}

// Weg vom Standort zur Start-Haltestelle: Dauer zu Fuß oder mit dem Auto (der Standort wird nicht gespeichert)
export async function accessTime(env, from, to, mode) {
  const km = Math.hypot((from.lat - to.lat) * 111, (from.lon - to.lon) * 68);
  const rough = () => ({ min: Math.max(1, Math.round(mode === "CAR" ? km * 1.4 / 28 * 60 + 2 : km * 1.3 / 4.5 * 60)), rough: true, km: +km.toFixed(1) });
  if (env.MOCK === "1" || km < 0.05) return rough();
  try {
    const d = await motis(env, { fromPlace: `${from.lat},${from.lon}`, toPlace: `${to.lat},${to.lon}`, time: new Date().toISOString(), transitModes: "", directModes: mode, maxDirectTime: "7200" });
    const it = (d.direct || []).find(x => x.duration > 0);
    if (it) return { min: Math.max(1, Math.round(it.duration / 60)), rough: false, km: +km.toFixed(1) };
  } catch (e) { console.log("Weg zur Haltestelle:", e.message); }
  return rough();
}

// Adressen und Orte (für „Meine Orte“: Zuhause, Arbeit, Arzt …) – Haltestellen inklusive
// Sortierung der Adresssuche (Hinweis einer Nutzerin, 16.12.: „Die Straße, die ich eingegeben hatte, war nicht oben … Orte außerhalb von Berlin“):
// 1. genau die eingetippte Straße (mit Hausnummer) zuerst, 2. in der Nähe (Startort bzw. Berlin) vor weit weg – außer man nennt einen anderen Ort.
const normQ = s => String(s || "").toLowerCase().replace(/ß/g, "ss").replace(/stra(ss|ß)e\b/g, "str").replace(/str\./g, "str").replace(/[^a-z0-9äöü ]/g, " ").replace(/\s+/g, " ").trim();
// Haltestellen-Treffer, die mit der Eingabe nichts zu tun haben (16.12.: „Schudomastrase 49“ → Meppen Schumannstraße, Düsseldorf …), weglassen:
// mindestens ein richtiges Wort der Eingabe (ohne „Bhf“, „Str.“, Hausnummern) muss mit seinen ersten 5 Buchstaben im Namen vorkommen
const GENERIC = new Set(["bhf", "bahnhof", "str", "s", "u", "station", "haltestelle", "am", "an", "der", "die", "das", "und"]);
export function matchesName(name, q) {
  const n = normQ(name).replace(/\s/g, ""), ws = normQ(q).split(" ").filter(w => /^[a-zäöü]+$/.test(w) && w.length >= 3 && !GENERIC.has(w));
  return !ws.length || ws.some(w => n.includes(w.slice(0, 5)));
}
export function rankPlaces(list, q, near) {
  const nq = normQ(q), words = nq.split(" "), num = (nq.match(/\b(\d+[a-z]?)\b/) || [])[1] || "", street = nq.replace(/\b\d+[a-z]?\b.*$/, "").trim();
  const km = x => (near && x.lat != null ? Math.hypot((x.lat - near.lat) * 111, (x.lon - near.lon) * 68) : null);
  const named = x => normQ(x.area).length > 2 && words.some(w => w.length > 3 && normQ(x.area).includes(w));   // anderer Ort ausdrücklich genannt
  const score = x => { const n = normQ(x.name); let s = 0;
    if (street && (n === street || n.startsWith(`${street} `))) s += 4; else if (street && n.startsWith(street)) s += 2; else if (words.every(w => n.includes(w))) s += 1;
    if (num && new RegExp(`\\b${num}\\b`).test(n)) s += 2;
    const d = km(x); if (named(x)) s += 4; else if (d != null) s += d < 25 ? 3 : d < 80 ? 1 : d > 300 ? -2 : 0;
    if (x.foreign) s -= 3;
    return s; };
  return list.map((x, i) => ({ x, i, s: score(x) })).sort((a, b) => b.s - a.s || a.i - b.i).map(o => o.x);
}
export async function searchPlaces(env, q, limit = 8, near = null) {
  if (!q || q.trim().length < 3) return [];
  if (env.MOCK === "1" && isBerlinTest() && berlinSearch(q).length) return berlinSearch(q);
  if (env.MOCK === "1") {   // Testadressen: Anfangsbuchstabe A–M nahe Rathaus Schmargendorf (ca. 4 Min. zu Fuß), sonst nahe Marheinekeplatz (ca. 3 Min.)
    const [lat, lon] = /^[a-m]/i.test(q.trim()) ? [52.4805, 13.2965] : [52.4872, 13.3985];
    return /\d/.test(q) ? [{ eva: "", name: q.trim().replace(/,.*$/, ""), area: "Berlin", lat, lon, addr: true }]
      : [{ eva: "", name: q.trim(), area: "Berlin", lat: lat + 0.0003, lon, addr: true, needNum: true, street: q.trim() }];
  }

  const bias = near?.lat != null ? near : null;   // ohne Ortsbezug: nicht nach Nähe sortieren
  const qs = new URLSearchParams({ text: q.trim(), numResults: String(limit + 4), language: "de", ...(bias ? { place: `${(+bias.lat).toFixed(2)},${(+bias.lon).toFixed(2)}` } : {}) });
  const [r, vbb] = await Promise.all([geoFetch(env, `/api/v1/geocode?${qs}`), vbbPlaces(env, q).catch(() => [])]);
  const list = r?.ok ? await r.json().catch(() => []) : [], seen = new Set();
  // Orte (POIs wie „Mall of Berlin“) vom VBB zuerst, dann Transitous (Haltestellen, Adressen), dann VBB-Adressen als Ergänzung
  const all = [...vbb.filter(x => x.poi), ...(Array.isArray(list) ? list : []).filter(m => m.lat != null && m.lon != null).map(m => {
    const area = (m.areas || []).find(a => a.default)?.name || (m.areas || []).find(a => a.adminLevel <= 8)?.name || "";
    const name = m.type === "ADDRESS" && m.street ? `${m.street}${m.houseNumber ? ` ${m.houseNumber}` : ""}` : m.name;
    // Straße ohne Hausnummer: die App fragt danach (sonst landet der Punkt irgendwo in der Straße)
    const needNum = m.type === "ADDRESS" && !!m.street && !m.houseNumber;
    const foreign = foreignOf(m);
    return { eva: "", name, area, lat: +(+m.lat).toFixed(5), lon: +(+m.lon).toFixed(5), ...(m.type === "STOP" ? { stop: true, id: m.id || "" } : { addr: true, ...(needNum ? { needNum: true, street: m.street } : {}) }), ...(foreign ? { foreign } : {}) };
  }), ...vbb.filter(x => !x.poi)].filter(x => { const k = `${x.name.toLowerCase()}|${x.area.toLowerCase()}`; if (seen.has(k)) return false; seen.add(k); return true; });
  return rankPlaces(deFirst(all), q, bias).slice(0, limit);
}

// ---------- Bausteine: andere Fahrten für genau eine Teilstrecke (Fahrt ändern) ----------
// Eine kurze Verbindungssuche nur für dieses Stück (1–2 Abrufe), Ergebnis 5 Min. für alle zwischengespeichert.
const SEG = new Map(), SEG_MS = 5 * MIN;
const walkMin = (a, b) => { const d = distM(a, b); return !Number.isFinite(d) ? 0 : d < 120 ? 0 : Math.max(1, Math.round(d * 1.3 / 75)); };
export async function segmentOptions(env, legs, i, now = Date.now(), at = null) {
  const L = legs[i], N = legs[i + 1] || null;
  if (env.MOCK === "1") {   // Testdaten: gleiche Strecke 20/10 Min. früher, 10/20 Min. später, dazu eine andere Linie
    const sh = (iso, m) => new Date(Date.parse(iso) + m * MIN).toISOString();
    return [-20, -10, 0, 5, 10, 20].map(m => ({ mode: L.mode || "BUS", rail: !!L.jid, label: m === 5 ? "Bus X10" : L.label, tripId: `mock_seg_${m}`, walk: L.walk || 0,
      from: { name: L.from.name, lat: L.from.lat, lon: L.from.lon, plan: sh(L.from.plan, m), rt: sh(L.from.plan, m), track: "" },
      to: { name: m === 5 ? `${L.to.name} (andere Haltestelle)` : L.to.name, lat: L.to.lat, lon: L.to.lon, plan: sh(L.to.plan, m + (m === 5 ? -1 : 0)), rt: sh(L.to.plan, m + (m === 5 ? -1 : 0)), track: "" } }))
      .filter(o => Date.parse(o.from.plan) > now - MIN);
  }
  // Verbindungssuche nur für dieses Stück: vom Start der Teilstrecke bis zum Einstieg der nächsten (bzw. zum Ziel).
  // Findet alle Linien und Haltestellen in Laufweite – auch zwei Fahrten hintereinander (z. B. S-Bahn mit Umstieg).
  const P = s => (s.lat != null ? { eva: s.eva || "", lat: s.lat, lon: s.lon } : s.eva ? s.eva : null);
  const from = P(L.from), target = N ? (N.from.lat != null || N.from.eva ? N.from : L.to) : L.to, to = P(target);
  if (!from || !to) throw new Error("Für diese Haltestelle kenne ich keinen Ort.");
  // Dichter Takt (Bus + S-Bahn alle paar Minuten): eine Suche liefert nur ~8 Fahrten. Darum eine Suche kurz davor und eine ab der
  // bisherigen Abfahrt; blättert man darüber hinaus, holt die App gezielt eine weitere Seite (at = Zeitpunkt).
  const dep0 = Date.parse(L.from.plan), times = at != null ? [Math.max(now - MIN, +at)] : [Math.max(now - MIN, dep0 - 20 * MIN), Math.max(now - MIN, dep0 + MIN)];
  const key = `${JSON.stringify(from)}|${JSON.stringify(to)}|${times.map(x => Math.floor(x / (5 * MIN))).join(",")}`, hit = SEG.get(key);
  if (hit && now - hit.t < SEG_MS) { count("seg_memo"); return hit.v; }
  const tgt = target.lat != null ? target : { ...target, ...(byEva(target.eva) || {}) };
  const all = [], seen = new Set();
  const lists = await Promise.all([...new Set(times)].map(t => connections(env, from, to, t, 0)));
  for (const c of lists.flat()) { const kk = c.legs.map(l => `${l.label}@${l.from.plan}`).join("|");
    if (Date.parse(c.legs[0].from.plan) < now - MIN || seen.has(kk) || c.legs.some(l => l.cancelled)) continue;
    seen.add(kk); all.push(c); }
  const out = all.sort((x, y) => Date.parse(x.legs[0].from.plan) - Date.parse(y.legs[0].from.plan)).map(c => {
    const l0 = c.legs[0], lz = c.legs[c.legs.length - 1];
    return { mode: l0.mode, rail: !!l0.rail, label: c.legs.map(l => l.label).join(" → "), tripId: l0.tripId || "", walk: N ? walkMin(lz.to, tgt) : 0,
      from: l0.from, to: lz.to, legs: c.legs };
  });
  count("seg");
  if (SEG.size > 300) SEG.clear();
  SEG.set(key, { t: now, v: out.slice(0, 30) });
  return out.slice(0, 30);
}
