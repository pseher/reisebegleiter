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

export async function nearbyStops(env, lat, lon) {
  const d = await hafasGet(env, "location.nearbystops", { originCoordLat: lat, originCoordLong: lon, r: 400, maxNo: 6, type: "S" });
  return arr(d?.stopLocationOrCoordLocation).map(x => x.StopLocation).filter(Boolean).map(s => ({ id: s.extId || s.id, name: s.name, lat: s.lat, lon: s.lon, dist: s.dist }));
}

export async function board(env, id, kind, fromMs, minutes = 20) {
  const { date, time } = berlinParts(fromMs);
  const d = await hafasGet(env, kind === "dep" ? "departureBoard" : "arrivalBoard", { id, date, time, duration: minutes, maxJourneys: 80 });
  return arr(kind === "dep" ? d?.Departure : d?.Arrival).map(x => ({
    line: x.ProductAtStop?.line || x.ProductAtStop?.name || x.name || "", name: x.name || "",
    plan: berlinMs(x.date, x.time), rt: x.rtTime ? berlinMs(x.rtDate || x.date, x.rtTime) : null,
    cancelled: !!x.cancelled, track: x.rtTrack || x.track || x.platform?.text || "", dir: x.direction || "", ref: x.JourneyDetailRef?.ref || "" }));
}

// Wie vbbOne: Abfahrt/Ankunft derselben Linie zur geplanten Zeit an der Haltestelle
export async function hafasOne(env, s, label, kind, cache) {
  if (!env.VBB_ACCESS_ID || !inVBB(s) || Date.now() < PAUSE) return null;
  const key = `vbbh|${s.lat.toFixed(4)},${s.lon.toFixed(4)}`;
  let ids = cache?.get(key) || STOPS.get(key);
  if (!ids) {
    const near = await nearbyStops(env, s.lat, s.lon);
    if (!near.length) return null;
    const want = fold(s.name).slice(0, 8);
    // passende Namen zuerst (an Kreuzungen gibt es mehrere Haltepunkte), dann die nächstgelegenen
    ids = [...near.filter(x => want && fold(x.name).includes(want)), ...near].map(x => x.id).filter((v, i, a) => v && a.indexOf(v) === i).slice(0, 3);
    cache?.set(key, ids); if (STOPS.size > 2000) STOPS.clear(); STOPS.set(key, ids);
  }
  const plan = Date.parse(s.plan), ln = lineOf(label);
  for (const id of ids.slice(0, 2)) {
    const list = await board(env, id, kind, plan - 5 * MIN, 20);
    const hit = list.find(x => (lineOf(x.line) === ln || lineOf(x.name) === ln) && Math.abs(x.plan - plan) < 1.5 * MIN);
    if (hit) return { plan: new Date(hit.plan).toISOString(), rt: new Date(hit.rt ?? hit.plan).toISOString(), cancelled: hit.cancelled, live: hit.rt != null || hit.cancelled, track: hit.track };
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
