// Offizielle VBB-Schnittstelle (HAFAS ReST, Zugang vom VBB). Nur aktiv, wenn VBB_ACCESS_ID gesetzt ist.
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
const fail = now => { ERR = ERR.filter(t => t > now - 5 * MIN); ERR.push(now); if (ERR.length >= 5) { PAUSE = now + 10 * MIN; ERR = []; count("vbbh_pause"); } };
export const hafasReset = () => { PAUSE = 0; ERR = []; };
const STOPS = new Map();

// letzte Auffälligkeit für den Selbsttest (ohne Schlüssel)
let LAST = null;
const tidy = (t, key) => String(t || "").split(key || "\u0000").join("…").replace(/\s+/g, " ").slice(0, 160);
export async function hafasGet(env, service, params) {
  const base = String(env.VBB_HAFAS_URL || HAFAS_DEMO).trim().replace(/\/+$/, ""), key = String(env.VBB_ACCESS_ID || "").trim();
  const q = new URLSearchParams({ ...params, accessId: key, format: "json", lang: "de" });
  count("vbbh"); LAST = null;
  let r = null, netErr = "";
  try { r = await fetch(`${base}/${service}?${q}`, { headers: { Accept: "application/json", "User-Agent": "Umstiegsheld/1.0 (+https://umstiegsheld.de)" }, signal: AbortSignal.timeout(4000) }); }
  catch (e) { netErr = e?.name === "TimeoutError" ? "Zeitüberschreitung (4 s)" : e?.message || "Netzfehler"; }
  const body = r ? await r.text().catch(() => "") : "";
  let d = null; try { d = JSON.parse(body); } catch {}
  // Fehler kommen als JSON oder als XML <Error errorCode=… errorText=…/>
  const code = d?.errorCode || body.match(/errorCode="([^"]+)"/)?.[1] || "", text = d?.errorText || body.match(/errorText="([^"]+)"/)?.[1] || "";
  if (code === "SVC_NO_RESULT" || code === "SVC_LOC_NEAR") return {};   // laut Doku: HTTP 200 ohne Treffer
  if (!r || !r.ok || code || !d) {
    LAST = { service, status: r?.status || 0, type: r?.headers.get("content-type") || "", code, text: tidy(text, key), body: code ? "" : tidy(body, key), net: netErr };
    count("err_vbbh"); count(!r ? "err_vbbh_net" : r.status === 429 ? "err_vbbh_429" : r.status >= 500 ? "err_vbbh_5xx" : r.ok ? "err_vbbh_api" : "err_vbbh_4xx");
    if (!r || r.status >= 500 || r.status === 429) fail(Date.now());
    return null;
  }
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
  let ids = cache?.get(key) || STOPS.get(key);
  if (!ids) {
    if (own) ids = [own];
    else {
      const near = await nearbyStops(env, s.lat, s.lon);
      if (!near.length) return null;
      const want = fold(String(s.name).replace(/^(S\+U|S|U)\s+/i, "").replace(/^Berlin\s+/i, "")).slice(0, 8);
      // passende Namen zuerst, dann die nächstgelegenen; je Haltestelle (900…) statt je Haltepunkt
      ids = [...near.filter(x => want && fold(x.name).includes(want)), ...near].map(x => x.mm || x.id).filter((v, i, a) => v && a.indexOf(v) === i).slice(0, 3);
    }
    cache?.set(key, ids); if (STOPS.size > 2000) STOPS.clear(); STOPS.set(key, ids);
  }
  const plan = Date.parse(s.plan), ln = lineOf(label), dk = fold(dir).replace(/berlin$/, "").slice(0, 10);
  for (const id of ids.slice(0, 2)) {
    const list = await board(env, id, kind, plan - 5 * MIN, 20);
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
      if (l.type !== "JNY") { const m = l.dist ? Math.max(1, Math.round(l.dist * 1.1 / 75)) : durMin(l.duration); if (legs.length) walk += m; else lead += durMin(l.duration) || m; continue; }
      if (legs.length && walk) legs[legs.length - 1].walk = walk;
      walk = 0; legs.push(legOf(l));
    }
    if (!legs.length) return null;
    const a = legs[0], z = legs[legs.length - 1];
    return { dep: a.from.rt || a.from.plan, arr: z.to.rt || z.to.plan, minutes: Math.round((Date.parse(z.to.plan) - Date.parse(a.from.plan)) / MIN), transfers: legs.length - 1, walkStart: lead, legs, src: "vbb" };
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
  return simplifyTrips(d).filter(c => c.legs.slice(1).every((x, i) => { const g = Math.round((Date.parse(x.from.rt) - Date.parse(c.legs[i].to.rt)) / MIN);
    return g >= m && g - (c.legs[i].walk || 0) >= Math.min(m, 2); }));
}

// Sonde für die Entwicklung: echte Beispielantworten (gekürzt, ohne Schlüssel) in rb_ops „vbbprobe“ ablegen.
// Auslöser: rb_ops „vbbprobe“ = {"want":true} (per SQL), der Prüflauf erledigt ihn einmalig.
const cut = (x, n = 2500) => { const t = JSON.stringify(x ?? null); return t.length > n ? t.slice(0, n) + "…" : t; };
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

export async function hafasProbe(env, want = {}) {
  const lat = want.lat || 52.5068, lon = want.lon || 13.3325, out = { at: new Date().toISOString(), base: String(env.VBB_HAFAS_URL || HAFAS_DEMO).replace(/^https:\/\//, "") };
  const near = await hafasGet(env, "location.nearbystops", { originCoordLat: lat, originCoordLong: lon, r: 300, maxNo: 8, type: "S" });
  out.near = cut(arr(near?.stopLocationOrCoordLocation).slice(0, 4), 3000);
  const nearSE = await hafasGet(env, "location.nearbystops", { originCoordLat: lat, originCoordLong: lon, r: 300, maxNo: 8, type: "SE" });
  out.nearSE = cut(arr(nearSE?.stopLocationOrCoordLocation).slice(0, 4), 3000);
  const id = arr(near?.stopLocationOrCoordLocation)[0]?.StopLocation?.extId;
  const dep = id ? await hafasGet(env, "departureBoard", { id, duration: 30, maxJourneys: 40 }) : null;
  const deps = arr(dep?.Departure), bus = deps.find(x => /bus/i.test(x.ProductAtStop?.catOut || x.name || "")) || deps[0];
  out.dep = cut(bus, 3000); out.depCount = deps.length;
  out.depStops = cut([...new Set(deps.map(x => `${x.stopExtId}|${x.stop}|${x.lat},${x.lon}|${x.track || ""}`))].slice(0, 12), 1500);
  const ref = want.ref || bus?.JourneyDetailRef?.ref;
  if (ref) {
    const jd = await hafasGet(env, "journeyDetail", { id: ref });
    const st = arr(jd?.Stops?.Stop);
    out.jdTop = cut(Object.fromEntries(Object.entries(jd || {}).filter(([k]) => k !== "Stops")), 1500);
    out.jdStops = cut(st.slice(0, 3), 3000); out.jdCount = st.length;
    out.jdKeys = [...new Set(st.flatMap(x => Object.keys(x)))].join(",");
  }
  const line = want.line || bus?.ProductAtStop?.line || bus?.name;
  if (line) {
    const d = berlinParts(Date.now()).date;
    const him = await hafasGet(env, "himsearch", { lines: String(line).replace(/^Bus\s*/i, ""), dateB: d, dateE: d });
    out.himCount = arr(him?.Message).length; out.him = cut(arr(him?.Message).slice(0, 2), 3500);
  }
  const him2 = id ? await hafasGet(env, "himsearch", { stops: id, dateB: berlinParts(Date.now()).date, dateE: berlinParts(Date.now()).date }) : null;
  out.himStopCount = arr(him2?.Message).length; out.himStop = cut(arr(him2?.Message).slice(0, 1), 2000);
  // Probelauf wie in der App: eine echte Busfahrt ab hier, 3 Halte weiter
  if (want.leg !== false && ref) {
    const j = await journey(env, ref, null), st = j?.stops || [], fi = st.findIndex(x => x.id === String(bus?.stopExtId)), ti = fi >= 0 ? Math.min(st.length - 1, fi + 3) : -1;
    if (fi >= 0 && ti > fi) {
      const iso = ms => new Date(ms).toISOString();
      const leg = { label: `Bus ${bus.ProductAtStop?.line || bus.name}`, from: { name: st[fi].name, lat: lat, lon: lon, plan: iso(st[fi].depPlan) }, to: { name: st[ti].name, lat: st[ti].lat, lon: st[ti].lon, plan: iso(st[ti].arrPlan) } };
      const r = await hafasLeg(env, leg, {}, Date.now(), new Map()).catch(e => ({ err: e.message }));
      out.leg = cut({ leg: { label: leg.label, from: leg.from.name, dep: leg.from.plan, to: leg.to.name }, dep: r?.dep, arr: r?.arr, pos: r?.pos, mm: r?.mm?.length, err: r?.err }, 2500);
    }
  }
  if (want.trip) {   // Verbindungssuche: Format der Antwort ansehen
    const t0 = Date.now();
    const d = await hafasGet(env, "trip", { originCoordLat: want.trip.a[0], originCoordLong: want.trip.a[1], destCoordLat: want.trip.b[0], destCoordLong: want.trip.b[1], numF: 4, ...(want.trip.p || {}) });
    out.tripSimple = cut(simplifyTrips(d).slice(0, 3).map(c => ({ ...c, legs: c.legs.map(l => `${l.label}|${l.mode}|${l.from.name} ${l.from.plan}${l.from.rt ? "/" + l.from.rt : ""} ${l.from.track}|${l.to.name} ${l.to.plan}|walk ${l.walk || 0}|${l.headsign}|${l.from.stopId}`) })), 3000);
    const trips = arr(d?.Trip);
    out.tripMs = Date.now() - t0; out.tripCount = trips.length;
    out.tripTop = cut(Object.fromEntries(Object.entries(trips[0] || {}).filter(([k]) => k !== "LegList")), 1500);
    const legs = arr(trips[0]?.LegList?.Leg);
    out.tripLegKeys = [...new Set(legs.flatMap(x => Object.keys(x)))].join(",");
    out.tripLegs = cut(legs.map(l => ({ ...l, Notes: undefined, Product: l.Product ? arr(l.Product).map(p => ({ name: p.name, line: p.line, catOut: p.catOut, cls: p.cls, num: p.num })) : undefined,
      Origin: { ...l.Origin, Notes: undefined }, Destination: { ...l.Destination, Notes: undefined }, Stops: undefined, Occupancy: undefined })), 6000);
    out.tripCtx = cut({ scrB: d?.scrB, scrF: d?.scrF }, 600);
  }
  out.last = LAST;
  return out;
}
