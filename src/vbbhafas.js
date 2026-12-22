// Offizielle VBB-Schnittstelle (HAFAS ReST, Zugang vom VBB). Nur aktiv, wenn VBB_ACCESS_ID gesetzt ist.
import { budgetHit } from "./budget.js";
// Testsystem: https://vbb.demo.hafas.cloud/api/fahrinfo/latest – Produktiv später über VBB_HAFAS_URL umstellen.
// Doku: https://opendatavbb.github.io/hafas-api-doku/
import { count } from "./stats.js";

const MIN = 60e3;
export const HAFAS_DEMO = "https://vbb.demo.hafas.cloud/api/fahrinfo/latest";
const fold = s => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ß/g, "ss").replace(/[^a-z0-9]/g, "");
export const lineOf = label => String(label || "").replace(/^(Bus|Tram|STR|Fähre|Fäh)\s*/i, "").replace(/\s+/g, "").toUpperCase();
const inVBB = s => s?.lat != null && s.lat > 51.3 && s.lat < 53.6 && s.lon > 11.2 && s.lon < 14.8;

// Zeiten kommen als Ortszeit Berlin (date „YYYY-MM-DD“, time „HH:MM:SS“)
const BER = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
export const berlinParts = ms => { const s = BER.format(new Date(ms)); return { date: s.slice(0, 10), time: s.slice(11, 16) }; };
export function berlinMs(date, time) {
  if (!date || !time) return NaN;
  const guess = Date.parse(`${date}T${time.length === 5 ? time + ":00" : time}Z`);
  // Versatz Berlin↔UTC zu diesem Zeitpunkt bestimmen (Sommer-/Winterzeit)
  const p = BER.format(new Date(guess)), asUtc = Date.parse(`${p.slice(0, 10)}T${p.slice(11)}Z`);
  return guess - (asUtc - guess);
}

// eigener Schutzschalter (unabhängig vom Gemeinschaftsdienst)
let PAUSE = 0, ERR = [];
const fail = now => { if (budgetHit()) return; ERR = ERR.filter(t => t > now - 5 * MIN); ERR.push(now); if (ERR.length >= 5) { PAUSE = now + 10 * MIN; ERR = []; count("vbbh_pause"); } };
// „Kontingent erschöpft“ (429 / API_QUOTA): sofort Pause statt weiter anzuklopfen – 5 Min., bei Wiederholung länger (bis 30 Min.).
// In der Zeit springen die Ersatzquellen ein (Transitous, DB-Tafeln).
let QPAUSE = 5 * MIN, LASTQ = 0;
// Schonbetrieb (22.12.: Kontingent am Morgen 20× leer): nach einer Kontingent-Pause 45 Min. sparsamer suchen.
// Merker auch im Cloudflare-Cache, damit andere Worker-Instanzen (jede Minute ein neuer Lauf) ihn sehen.
const QFLAG = "https://cache.umstiegsheld.de/flag/vbb-quota", STRAIN_MS = 45 * MIN;
const quota = now => { QPAUSE = now - PAUSE < 15 * MIN ? Math.min(30 * MIN, QPAUSE * 2) : 5 * MIN; PAUSE = now + QPAUSE; ERR = []; LASTQ = now; count("vbbh_quota_pause");
  cachePut(QFLAG, { at: now }, STRAIN_MS / 1000).catch(() => {}); };
export async function vbbStrained(now = Date.now()) {
  if (now - LASTQ < STRAIN_MS) return true;
  const f = await cacheGet(QFLAG).catch(() => null);
  return !!(f?.at && now - f.at < STRAIN_MS);
}
export const hafasReset = () => { PAUSE = 0; ERR = []; QPAUSE = 5 * MIN; LASTQ = 0; SHARED.clear(); USE.m = 0; USE.n = 0; USE.prev = 0; };

// Gemeinsamer Zwischenspeicher für alle Nutzer: gleiche Abfrage (ohne Schlüssel) innerhalb der Haltbarkeit → eine VBB-Abfrage.
// Erst im Speicher dieser Worker-Instanz, dann im Cloudflare-Cache (gilt über Instanzen hinweg, wo verfügbar).
// laut VBB-Doku: Abfahrtstafeln höchstens 30 s, Haltestellen Stunden, Verbindungen gar nicht
const TTL = { departureBoard: 30, arrivalBoard: 30, journeyDetail: 30, himsearch: 300, "location.nearbystops": 86400, "location.name": 6 * 3600 };
const SHARED = new Map();
const ckey = (service, params) => `https://cache.umstiegsheld.de/vbb/${service}?${new URLSearchParams(Object.entries(params).sort(([a], [b]) => a.localeCompare(b)))}`;
async function cacheGet(k) {
  const m = SHARED.get(k); if (m && m.exp > Date.now()) return m.d;
  try { const r = await globalThis.caches?.default?.match(k); if (r) { const d = await r.json(); SHARED.set(k, { d, exp: Date.now() + 30e3 }); return d; } } catch {}
  return null;
}
async function cachePut(k, d, ttl) {
  if (SHARED.size > 3000) SHARED.clear();
  SHARED.set(k, { d, exp: Date.now() + ttl * 1000 });
  try { await globalThis.caches?.default?.put(k, new Response(JSON.stringify(d), { headers: { "content-type": "application/json", "cache-control": `public, max-age=${ttl}` } })); } catch {}
}

// Selbst gesetzte Bremse: höchstens VBB_BUDGET_MIN Abfragen je Minute (Standard 150; der VBB nennt keine Grenze).
// Darüber: diese Abfrage auslassen (Ersatzquelle springt ein). Ab 80 % der Vorminute prüft die Überwachung ruhige Fahrten seltener.
const USE = { m: 0, n: 0, prev: 0 };
const budgetOf = env => Math.max(10, +(env?.VBB_BUDGET_MIN || 150));
function spend(env) {
  const m = Math.floor(Date.now() / MIN);
  if (m !== USE.m) { USE.prev = m === USE.m + 1 ? USE.n : 0; USE.m = m; USE.n = 0; }
  if (USE.n >= budgetOf(env)) { count("vbbh_budget"); return false; }
  USE.n++; return true;
}
export const vbbBusy = env => { const m = Math.floor(Date.now() / MIN); const last = m === USE.m ? Math.max(USE.n, USE.prev) : m === USE.m + 1 ? USE.n : 0; return last >= 0.8 * budgetOf(env); };
const STOPS = new Map();
const BAD = new Map();   // Haltestellen-Nummern, die die VBB-Tafel ablehnt (SVC_LOC) → Zeitpunkt
const isBad = id => { const t = BAD.get(String(id)); return t != null && Date.now() - t < 6 * 3600e3; };

// letzte Auffälligkeit für den Selbsttest (ohne Schlüssel)
let LAST = null;
const tidy = (t, key) => String(t || "").split(key || "\u0000").join("…").replace(/\s+/g, " ").slice(0, 160);
export async function hafasGet(env, service, params) {
  const base = String(env.VBB_HAFAS_URL || HAFAS_DEMO).trim().replace(/\/+$/, ""), key = String(env.VBB_ACCESS_ID || "").trim();
  const q = new URLSearchParams({ ...params, accessId: key, format: "json", lang: "de" });
  const ttl = TTL[service], ck = ttl ? ckey(service, params) : "";
  if (ck) { const hit = await cacheGet(ck); if (hit) { count("vbbh_hit"); return hit; } }
  if (Date.now() < PAUSE) { count("vbbh_paused"); return null; }
  if (!spend(env)) return null;
  count("vbbh"); count(`vbbh_s_${service.replace(/\W/g, "")}`); LAST = null;
  let r = null, netErr = "";
  try { r = await fetch(`${base}/${service}?${q}`, { headers: { Accept: "application/json", "User-Agent": "Umstiegsheld/1.0 (+https://umstiegsheld.de)" }, signal: AbortSignal.timeout(10000) }); }   // VBB-Doku: nicht unter 10 s
  catch (e) { netErr = e?.name === "TimeoutError" ? "Zeitüberschreitung (10 s)" : e?.message || "Netzfehler"; }
  const body = r ? await r.text().catch(() => "") : "";
  let d = null; try { d = JSON.parse(body); } catch {}
  // Fehler kommen als JSON oder als XML <Error errorCode=… errorText=…/>
  const code = d?.errorCode || body.match(/errorCode="([^"]+)"/)?.[1] || "", text = d?.errorText || body.match(/errorText="([^"]+)"/)?.[1] || "";
  if (code === "SVC_NO_RESULT" || code === "SVC_LOC_NEAR") { if (ck) await cachePut(ck, {}, Math.min(ttl, 60)); return {}; }   // laut Doku: HTTP 200 ohne Treffer
  // „Haltestelle unbekannt“ bei einer Tafel: Nummer merken (Admin-Liste) und eine Weile nicht mehr damit fragen – hafasOne weicht dann auf die Suche in der Nähe aus
  if (code === "SVC_LOC" && params?.id) { const id = String(params.id).replace(/\D/g, "").slice(0, 12); BAD.set(id, Date.now()); if (BAD.size > 500) BAD.clear(); count(`locbad_${id}`); }
  if (!r || !r.ok || code || !d) {
    LAST = { service, status: r?.status || 0, type: r?.headers.get("content-type") || "", code, text: tidy(text, key), body: code ? "" : tidy(body, key), net: netErr };
    count("err_vbbh"); count(!r ? "err_vbbh_net" : r.status === 429 ? "err_vbbh_429" : r.status >= 500 ? "err_vbbh_5xx" : r.ok ? "err_vbbh_api" : r.status === 401 || r.status === 403 ? "err_vbbh_auth" : "err_vbbh_4xx");
    count(`err_vbbh_s_${service.replace(/\W/g, "")}`); if (code) count(`err_vbbh_c_${String(code).replace(/\W/g, "").slice(0, 24)}`);
    if (r?.status === 429 || /QUOTA/i.test(code)) quota(Date.now());
    else if (!r || r.status >= 500) fail(Date.now());
    return null;
  }
  if (ck) await cachePut(ck, d, ttl);
  return d;
}
export const hafasLast = () => LAST;
const arr = x => (Array.isArray(x) ? x : x ? [x] : []);
// Hinweise am Halt (z. B. Nd = „Bushalt Hardenbergplatz hinter Hardenbergstraße Position 10“)
const noteOf = (x, ...keys) => { const n = arr(x?.Notes?.Note); for (const k of keys) { const v = n.find(y => y.key === k)?.value; if (v) return String(v).replace(/\s+/g, " ").trim().slice(0, 120); } return ""; };
// Haltestellen-Nummer (900…) aus der DHID „de:11000:900023201::5“ bzw. mainMastExtId
const mmOf = x => String(x?.mainMastExtId || (arr(x?.altId).join(" ").match(/:(9\d{8})(?=:|\s|$)/) || [])[1] || (/^9\d{8}$/.test(String(x?.extId || "")) ? x.extId : ""));
// Auslastung (Prognose der Verkehrsbetriebe): L wenig, M mittel, H hoch; Echtzeit in sRt, sonst Fahrplan-Prognose
const occOf = x => { const o = arr(x?.Occupancy), e = o.find(y => y.name === "SECOND") || o[0]; const v = e?.sRt || e?.s; return ["L", "M", "H"].includes(v) ? { s: v, rt: !!e.sRt } : null; };
const km = (a, b) => (a?.lat == null || b?.lat == null ? Infinity : Math.hypot((a.lat - b.lat) * 111, (a.lon - b.lon) * 111 * Math.cos(a.lat * Math.PI / 180)));

export async function nearbyStops(env, lat, lon) {
  const d = await hafasGet(env, "location.nearbystops", { originCoordLat: lat, originCoordLong: lon, r: 400, maxNo: 6, type: "S" });
  return arr(d?.stopLocationOrCoordLocation).map(x => x.StopLocation).filter(Boolean).map(s => ({ id: s.extId || s.id, mm: mmOf(s), name: s.name, lat: s.lat, lon: s.lon, dist: s.dist }));
}

// Bahnhofsnummer (IBNR, 7 Stellen) eines Bahnhofs im Ausland – für die Übergabe an bahn.de (18.12.: Magdeburg → Wien wurde nur bis Dresden übergeben,
// weil Wien Hbf aus den Fahrplandaten keine Nummer hat). Nur ein Bahnhof nahe der bekannten Lage zählt.
export async function stationIbnr(env, name, lat, lon) {
  if (!env.VBB_ACCESS_ID || env.VBB_HAFAS_LIVE !== "1" || !name || Date.now() < PAUSE) return null;
  const d = await hafasGet(env, "location.name", { input: String(name).slice(0, 60), type: "S", maxNo: "6" }).catch(() => null);
  const near = arr(d?.stopLocationOrCoordLocation).map(x => x.StopLocation).filter(s => s && /^\d{7}$/.test(String(s.extId || "")) && !/^9\d{6}$/.test(String(s.extId)))
    .map(s => ({ eva: String(s.extId), name: s.name, d: km({ lat: +lat, lon: +lon }, { lat: +s.lat, lon: +s.lon }) }))
    .filter(s => lat == null || s.d < 2).sort((a, b) => a.d - b.d);
  return near[0] ? { eva: near[0].eva, name: near[0].name } : null;
}

export async function board(env, id, kind, fromMs, minutes = 20) {
  const { date, time } = berlinParts(fromMs);
  const d = await hafasGet(env, kind === "dep" ? "departureBoard" : "arrivalBoard", { id, date, time, duration: minutes, maxJourneys: 80 });
  return arr(kind === "dep" ? d?.Departure : d?.Arrival).map(x => ({
    line: x.ProductAtStop?.line || x.ProductAtStop?.name || x.name || "", name: x.name || "",
    plan: berlinMs(x.date, x.time), rt: x.rtTime ? berlinMs(x.rtDate || x.date, x.rtTime) : null,
    cancelled: !!x.cancelled, track: x.rtTrack || x.track || x.platform?.text || "", dir: x.direction || "", ref: x.JourneyDetailRef?.ref || "",
    occ: occOf(x), sp: x.stopExtId ? { id: String(x.stopExtId), lat: x.lat ?? null, lon: x.lon ?? null, d: noteOf(x, "Nd", "BN") } : null, mm: String(x.mainMastExtId || "") }));
}

// Wie vbbOne: Abfahrt/Ankunft derselben Linie zur geplanten Zeit an der Haltestelle
export async function hafasOne(env, s, label, kind, cache, dir = "") {
  if (!env.VBB_ACCESS_ID || !inVBB(s) || Date.now() < PAUSE) return null;
  // Haltestellen-Nummer (900…) steckt oft schon in der Fahrt (stopId „…de:11000:900003201::10“) – die Tafel der ganzen Haltestelle enthält alle Bahnsteige/Steige
  const own = (String(s.stopId || "").match(/:(9\d{8})(?=:|$)/) || [])[1];
  const key = `vbbh|${own || `${s.lat.toFixed(4)},${s.lon.toFixed(4)}`}`;
  // Haltestellen in der Nähe (Name passend zuerst, dann die nächstgelegenen; je Haltestelle 900… statt je Haltepunkt)
  const nearIds = async () => { if (s.lat == null || s.lon == null) return [];
    const near = await nearbyStops(env, s.lat, s.lon).catch(() => []);
    const want = fold(String(s.name).replace(/^(S\+U|S|U)\s+/i, "").replace(/^Berlin\s+/i, "")).slice(0, 8);
    return [...near.filter(x => want && fold(x.name).includes(want)), ...near].map(x => x.mm || x.id).filter((v, i, a) => v && a.indexOf(v) === i && !isBad(v)).slice(0, 3); };
  let ids = cache?.get(key) || STOPS.get(key);
  if (ids && ids.every(isBad)) ids = null;
  if (!ids) {
    ids = own && !isBad(own) ? [own] : await nearIds();
    if (!ids.length) return null;
    cache?.set(key, ids); if (STOPS.size > 2000) STOPS.clear(); STOPS.set(key, ids);
  }
  const plan = Date.parse(s.plan), ln = lineOf(label), dk = fold(dir).replace(/berlin$/, "").slice(0, 10);
  for (let n = 0; n < 2 && n < ids.length; n++) {
    const id = ids[n];
    const list = await board(env, id, kind, plan - 5 * MIN, 20);
    // die Nummer aus der Fahrt kennt die VBB nicht: gleich über die Suche in der Nähe weiter (statt auf den Fahrplan ohne Ausfälle auszuweichen)
    if (!list.length && isBad(id)) { const alt = await nearIds(); if (alt.length) { count("vbbh_locfix"); ids = [...ids.slice(0, n + 1), ...alt.filter(x => !ids.includes(x))]; cache?.set(key, ids.filter(x => !isBad(x))); STOPS.set(key, ids.filter(x => !isBad(x))); } continue; }
    const hits = list.filter(x => (lineOf(x.line) === ln || lineOf(x.name) === ln) && Math.abs(x.plan - plan) < 1.5 * MIN);
    const hit = (dk && hits.find(x => fold(x.dir).includes(dk))) || hits[0];
    if (hit) return { plan: new Date(hit.plan).toISOString(), rt: new Date(hit.rt ?? hit.plan).toISOString(), cancelled: hit.cancelled, live: hit.rt != null || hit.cancelled, track: hit.track, ref: hit.ref, sp: hit.sp, mm: hit.mm };
  }
  return null;
}

// Selbsttest für die Betriebsseite: Haltestellen am Zoo, Abfahrten der nächsten 30 Min. (ohne Schlüssel in der Antwort)
export async function hafasSelfTest(env) {
  if (!env.VBB_ACCESS_ID) return { ok: false, why: "VBB_ACCESS_ID fehlt (Cloudflare → Variablen und Geheimnisse)" };
  const t0 = Date.now(), base = String(env.VBB_HAFAS_URL || HAFAS_DEMO).trim();
  const near = await nearbyStops(env, 52.5068, 13.3325).catch(e => ({ err: e.message }));
  if (!Array.isArray(near) || !near.length) {
    const L = LAST, why = !L ? "Haltestellensuche ohne Treffer (Antwort leer)"
      : L.status === 401 || L.code === "API_AUTH" ? "Schlüssel abgelehnt (401) – Access-ID in Cloudflare prüfen (vollständig, ohne Leerzeichen)"
      : L.net ? `nicht erreichbar: ${L.net}`
      : `HTTP ${L.status}${L.code ? ` · ${L.code}` : ""}${L.text ? ` · ${L.text}` : ""}`;
    return { ok: false, base, why, detail: L, keyLen: String(env.VBB_ACCESS_ID).trim().length, ms: Date.now() - t0 };
  }
  const list = await board(env, near[0].id, "dep", Date.now(), 30).catch(() => []);
  return { ok: list.length > 0, base, ms: Date.now() - t0, stop: near[0].name, stops: near.length, departures: list.length,
    live: list.filter(x => x.rt != null).length, sample: list.slice(0, 5).map(x => ({ line: x.line || x.name, dir: x.dir, plan: new Date(x.plan).toISOString(), rt: x.rt ? new Date(x.rt).toISOString() : null, track: x.track })) };
}

// Verbindungssuche (Dienst „trip“) im Format der übrigen Suche (routing.js → simplify):
// { dep, arr, minutes, transfers, walkStart, legs: [{ mode, rail, label, num, line, tripId, headsign, cancelled, live, walk, from, to }] }
const CLS = { 1: "SUBURBAN", 2: "SUBWAY", 4: "TRAM", 8: "BUS", 16: "FERRY", 32: "LONG_DISTANCE", 64: "REGIONAL_RAIL", 128: "REGIONAL_RAIL" };
const RAILM = new Set(["SUBURBAN", "LONG_DISTANCE", "REGIONAL_RAIL"]);
const spacedL = x => String(x || "").trim().replace(/^([A-Za-z]+)\s*(\d.*)$/, "$1 $2");
const dhid = p => String(arr(p?.altId).find(a => /^A×/.test(a)) || "").replace(/^A×/, "") || (p?.mainMastExtId ? `vbb:${p.mainMastExtId}` : /^9\d{8}$/.test(String(p?.extId || "")) ? `vbb:${p.extId}` : "");
const durMin = d => { const m = String(d || "").match(/^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?/); return m ? (+(m[1] || 0) * 1440 + +(m[2] || 0) * 60 + +(m[3] || 0)) : 0; };
function legOf(l) {
  const p = arr(l.Product)[0] || {}, mode = CLS[+p.cls] || (/bus/i.test(p.catOut || "") ? "BUS" : "REGIONAL_RAIL");
  const line = String(p.line || p.displayNumber || l.name || "").trim(), cat = String(p.catOut || "").trim();
  const label = mode === "BUS" ? `Bus ${line}` : mode === "TRAM" ? `Tram ${line}` : mode === "FERRY" ? `Fähre ${line}` : mode === "LONG_DISTANCE" ? `${cat || "Zug"} ${p.num || line}`.trim() : spacedL(line || l.name);
  const pt = o => { const plan = berlinMs(o.date, o.time), rt = o.rtTime ? berlinMs(o.rtDate || o.date, o.rtTime) : plan, iso = ms => new Date(ms).toISOString();
    return { name: o.name, lat: o.lat, lon: o.lon, stopId: dhid(o), eva: "", plan: iso(plan), rt: iso(rt), track: o.rtTrack || o.track || "" }; };
  const from = pt(l.Origin), to = pt(l.Destination);
  return { mode, rail: RAILM.has(mode), label, num: mode === "LONG_DISTANCE" || mode === "REGIONAL_RAIL" ? String(p.num || "") : "", line, tripId: "", ref: l.JourneyDetailRef?.ref || "",
    headsign: String(l.direction || "").trim(), cancelled: !!(l.cancelled || l.Origin?.cancelled || l.Destination?.cancelled), live: !!(l.Origin?.rtTime || l.Destination?.rtTime), from, to };
}
export function simplifyTrips(d) {
  return arr(d?.Trip).map(t => {
    const legs = []; let walk = 0, lead = 0;
    for (const l of arr(t.LegList?.Leg)) {
      // Umstiegs-Fußweg: die VBB-Gehzeit zählt (kennt die echten Wege im Bahnhof); nur ohne sie aus der Entfernung schätzen.
      // Vorher immer aus der Entfernung (+10 %, 4,5 km/h) – damit fiel z. B. X10 → S 46 in Halensee als „zu knapp“ raus, die BVG-App zeigt ihn (Peter 18.12.)
      if (l.type !== "JNY") { const m = durMin(l.duration) || (l.dist ? Math.max(1, Math.round(l.dist * 1.1 / 75)) : 0); if (legs.length) walk += m; else lead += durMin(l.duration) || m; continue; }
      if (legs.length && walk) legs[legs.length - 1].walk = walk;
      walk = 0; legs.push(legOf(l));
    }
    if (!legs.length) return null;
    const a = legs[0], z = legs[legs.length - 1];
    return { dep: a.from.rt || a.from.plan, arr: z.to.rt || z.to.plan, minutes: Math.round((Date.parse(z.to.plan) - Date.parse(a.from.plan)) / MIN), transfers: legs.length - 1, walkStart: lead, ...(walk ? { walkEnd: walk } : {}), legs, src: "vbb" };
  }).filter(Boolean);
}
export async function hafasTrips(env, a, b, timeMs, minT = 0, arriveBy = false) {
  if (!env.VBB_ACCESS_ID || env.VBB_HAFAS_LIVE !== "1" || !inVBB(a) || !inVBB(b) || Date.now() < PAUSE) return null;
  const { date, time } = berlinParts(timeMs);
  const d = await hafasGet(env, "trip", { originCoordLat: a.lat, originCoordLong: a.lon, destCoordLat: b.lat, destCoordLong: b.lon, date, time,
    ...(arriveBy ? { searchForArrival: 1 } : {}), numF: arriveBy ? 0 : 6, numB: arriveBy ? 6 : 0 });
  if (!d) return null;
  count("vbbh_trip");
  // Eigene Umstiegszeit selbst prüfen (der VBB-Parameter minChangeTime liefert im Test unsinnige Umwege):
  // Umstieg mindestens minT Minuten, nach Abzug des Fußwegs noch mindestens 2 Min. (bzw. minT, wenn kleiner)
  const m = Math.max(0, minT | 0);
  const all = simplifyTrips(d), ok = all.filter(c => c.legs.slice(1).every((x, i) => { const g = Math.round((Date.parse(x.from.rt) - Date.parse(c.legs[i].to.rt)) / MIN);
    return g >= m && g - (c.legs[i].walk || 0) >= Math.min(m, 2); }));
  if (ok.length < all.length) count("vbbh_gapdrop", all.length - ok.length);   // wie oft wir VBB-Treffer selbst aussortieren
  return ok;
}

// Fahrtverlauf einer Fahrt: alle Halte mit Plan- und Echtzeit
export async function journey(env, ref, cache) {
  const key = `vbbjd|${ref}`;
  if (cache?.has(key)) return cache.get(key);
  const d = await hafasGet(env, "journeyDetail", { id: ref });
  const t = (date, time) => (time ? berlinMs(date, time) : null);
  const stops = arr(d?.Stops?.Stop).map(x => ({ id: String(x.extId || ""), mm: mmOf(x), name: x.name || "", lat: x.lat ?? null, lon: x.lon ?? null,
    arrPlan: t(x.arrDate, x.arrTime), arrRt: t(x.rtArrDate || x.arrDate, x.rtArrTime), depPlan: t(x.depDate, x.depTime), depRt: t(x.rtDepDate || x.depDate, x.rtDepTime),
    arrC: !!(x.arrCancelled || x.cancelled), depC: !!(x.depCancelled || x.cancelled), track: x.rtDepTrack || x.depTrack || x.rtArrTrack || x.arrTrack || "", d: noteOf(x, "Nd", "BN"), occ: occOf(x) }));
  const out = d ? { stops, cancelled: !!d.cancelled } : null;
  cache?.set(key, out);
  return out;
}
const near = (x, s, plan, kind) => { const p = kind === "dep" ? x.depPlan : x.arrPlan;
  return p != null && Math.abs(p - plan) <= 2 * MIN && (km(x, s) < 0.5 || (fold(s.name) && fold(x.name).startsWith(fold(s.name).slice(0, 8)))); };
const whenAt = x => x.depRt ?? x.depPlan ?? x.arrRt ?? x.arrPlan;
// Wo ist das Fahrzeug? Letzter Halt, den es schon verlassen hat (k), gemessen an deinem Einstieg (fi) und Ausstieg (ti)
export function position(stops, fi, ti, now) {
  let k = -1;
  for (let j = 0; j < stops.length; j++) { const w = whenAt(stops[j]); if (w != null && w <= now) k = j; else if (w != null) break; }
  const live = k >= 0 && (stops[k].depRt != null || stops[k].arrRt != null);
  if (k < fi) return { away: fi - k - (k < 0 ? 1 : 0), cur: k >= 0 ? stops[k].name : "", nxt: stops[k + 1]?.name || "", start: k < 0 ? { name: stops[0]?.name || "", at: whenAt(stops[0] || {}) } : null, est: !live };
  if (k < ti) return { toGo: ti - k, cur: stops[k].name, nxt: stops[k + 1]?.name || "", est: !live };
  return { done: true };
}

// Ein- und Ausstieg dieser Teilstrecke im Fahrtverlauf
export function legSlice(st, leg, spId) {
  const dp = Date.parse(leg.from.plan), ap = Date.parse(leg.to.plan);
  let fi = spId ? st.findIndex(x => x.id === spId && x.depPlan != null && Math.abs(x.depPlan - dp) <= 2 * MIN) : -1;
  if (fi < 0) fi = st.findIndex(x => near(x, leg.from, dp, "dep"));
  const ti = fi < 0 ? -1 : st.findIndex((x, j) => j > fi && near(x, leg.to, ap, "arr"));
  return [fi, ti];
}
// Halte unterwegs (zwischen Ein- und Ausstieg) für die aufgeklappte Teilstrecke
export async function legStops(env, leg, o = {}) {
  if (!env.VBB_ACCESS_ID || !o.ref || o.refPlan !== leg.from.plan) return null;
  const jd = await journey(env, o.ref, null).catch(() => null), st = jd?.stops || [];
  const [fi, ti] = legSlice(st, leg, o.dep?.sp?.id);
  if (fi < 0 || ti < 0) return null;
  const iso = ms => (ms == null ? null : new Date(ms).toISOString());
  return st.slice(fi + 1, ti).map(x => ({ name: x.name, plan: iso(x.arrPlan ?? x.depPlan), rt: iso(x.arrRt ?? x.depRt ?? x.arrPlan ?? x.depPlan), live: x.arrRt != null || x.depRt != null }));
}

// Teilstrecke über die offizielle VBB-Schnittstelle: Abfahrt, Ankunft, genauer Haltepunkt, Position des Fahrzeugs, Halte dazwischen
export async function hafasLeg(env, leg, prev = {}, now = Date.now(), cache) {
  if (!env.VBB_ACCESS_ID || !inVBB(leg.from) || Date.now() < PAUSE) return null;
  let ref = prev.refPlan === leg.from.plan ? prev.ref : "", sp = ref ? prev.dep?.sp || null : null, first = null;
  // Fahrt-Kennungen gelten nur für den Betriebstag und den aktuellen Datenstand (sonst 400 SVC_PARAM) → dann frisch über die Tafel holen
  if (ref && !(await journey(env, ref, cache).catch(() => null))) { count("vbbh_refnew"); ref = ""; sp = null; }
  if (!ref) {
    first = await hafasOne(env, leg.from, leg.label, "dep", cache, leg.dir).catch(() => null);
    if (!first) return null;
    sp = first.sp || null; ref = first.ref || "";
    if (!ref) return { dep: { ...first, sp } };
  }
  const jd = await journey(env, ref, cache).catch(() => null);
  const st = jd?.stops || [], [fi, ti] = legSlice(st, leg, sp?.id);
  if (fi < 0 || ti < 0) return first ? { dep: { ...first, sp }, ref, refPlan: leg.from.plan } : null;
  const F = st[fi], T = st[ti], iso = ms => new Date(ms).toISOString();
  // Voll? Dann die nächste Fahrt derselben Linie in dieselbe Richtung ansehen (eine Abfrage, nur vor dem Einsteigen)
  let next = null;
  const fDep = F.depRt ?? F.depPlan;
  if (F.occ?.s === "H" && now < fDep) {
    const ln = lineOf(leg.label), dk = fold(first?.dir || leg.dir || "").replace(/berlin$/, "").slice(0, 10);
    const list = await board(env, F.mm || F.id, "dep", F.depPlan + MIN, 25).catch(() => []);
    const n = list.find(x => (lineOf(x.line) === ln || lineOf(x.name) === ln) && x.plan > F.depPlan + 30e3 && (!dk || fold(x.dir).includes(dk)) && !x.cancelled);
    if (n) next = { rt: iso(n.rt ?? n.plan), occ: n.occ?.s || "" };
  }
  return {
    dep: { plan: iso(F.depPlan), rt: iso(F.depRt ?? F.depPlan), cancelled: F.depC || jd.cancelled, live: F.depRt != null || F.depC, track: F.track || first?.track || "",
      sp: { id: F.id, lat: F.lat ?? sp?.lat ?? null, lon: F.lon ?? sp?.lon ?? null, d: F.d || sp?.d || "" }, ...(F.occ ? { occ: F.occ } : {}), ...(next ? { next } : {}) },
    arr: { plan: iso(T.arrPlan), rt: iso(T.arrRt ?? T.arrPlan), cancelled: T.arrC || jd.cancelled, live: T.arrRt != null || T.arrC, track: T.track || "" },
    ref, refPlan: leg.from.plan, pos: { ...position(st, fi, ti, now), t: now },
    mm: [...new Set(st.slice(fi, ti + 1).map(x => x.mm).filter(Boolean))].slice(0, 80),
  };
}

// Orte (POIs wie „Mall of Berlin“) und Adressen über die VBB-Ortssuche – Transitous kennt viele POIs nicht.
// VBB liefert sie als CoordLocation mit type "POI" bzw. "ADR"; nur im VBB-Gebiet.
export async function vbbPlaces(env, q, max = 6) {
  if (!env.VBB_ACCESS_ID || env.VBB_HAFAS_LIVE !== "1" || !q || q.trim().length < 3) return [];
  const d = await hafasGet(env, "location.name", { input: q.trim(), type: "AP", maxNo: String(max), withProducts: "0" }).catch(() => null);
  const out = [];
  for (const x of d?.stopLocationOrCoordLocation || []) {
    const c = x.CoordLocation; if (!c || c.lat == null || c.lon == null || !c.name) continue;
    // „Berlin, Mall of Berlin“ / „Berlin - Mitte, Leipziger Platz 12“ → Name + Ort
    // … oder umgekehrt „BackBaron, 13125 Berlin-Buch“ (Name vorn, Postleitzahl und Ort hinten)
    // … oder „Mall of Berlin, Leipziger Platz 12, 10117 Berlin-Mitte“ (Name vorn, ganze Adresse mit Postleitzahl hinten)
    const m = /^([^,]{2,40}),\s*(.+)$/.exec(String(c.name)), plzBack = m && /(^|,\s*)\d{5}\s/.test(m[2]);
    const name = !m ? String(c.name) : plzBack ? m[1] : m[2], area = !m ? "" : plzBack ? m[2].replace(/(^|,\s*)\d{5}\s+/, "$1") : m[1].replace(/\s*-\s*/g, "-");
    const poi = c.type === "POI", needNum = !poi && !/\d/.test(name);
    out.push({ eva: "", name, area, lat: +(+c.lat).toFixed(5), lon: +(+c.lon).toFixed(5), addr: true, ...(poi ? { poi: true } : {}), ...(needNum ? { needNum: true, street: name } : {}) });
  }
  return out;
}

// Abfahrten an einer Haltestelle (Transitous) mit der VBB-Tafel abgleichen: Ausfälle und Live-Zeiten übernehmen.
// Transitous kennt Ausfälle oft nicht (15.12.: Bus 115 ab Fehrbelliner Platz „in 10 Min.“, an der Anzeige gestrichen).
export async function vbbLiveDeps(env, stopId, list, fromMs) {
  const own = (String(stopId || "").match(/:(9\d{8})(?=:|$)/) || [])[1];
  if (!env.VBB_ACCESS_ID || !own || Date.now() < PAUSE || !list?.length || isBad(own)) return list;
  const last = Math.max(...list.map(x => Date.parse(x.plan) || 0));
  const vb = await board(env, own, "dep", fromMs - 2 * MIN, Math.min(90, Math.max(20, Math.ceil((last - fromMs) / MIN) + 5))).catch(() => []);
  if (!vb.length) return list;
  let n = 0;
  for (const x of list) {
    const ln = lineOf(x.label), plan = Date.parse(x.plan), dk = fold(x.direction?.[0]?.name || "").slice(0, 8);
    const hits = vb.filter(y => (lineOf(y.line) === ln || lineOf(y.name) === ln) && Math.abs(y.plan - plan) < 1.5 * MIN);
    const h = (dk && hits.find(y => fold(y.dir).includes(dk))) || hits[0];
    if (!h) continue;
    n++;
    if (h.cancelled) { x.cancelled = true; count("dep_vbb_cut"); }
    if (h.rt != null) { x.rt = new Date(h.rt).toISOString(); x.realtime = true; }
    if (h.track && !x.platform) x.platform = h.track;
  }
  count(n ? "dep_vbb_ok" : "dep_vbb_none");
  return list;
}
