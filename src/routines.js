import { count } from "./stats.js";
// Regelmäßige Fahrten (z. B. „Arbeit hin“ Mo–Fr 07:40): jeden Fahrtag ca. 3 Std. vorher eine Reise anlegen und überwachen.
// Fahrplanwechsel: Es wird jeden Tag neu gesucht – gleiche Linien zur gleichen Zeit, sonst die nächstpassende Verbindung (mit Hinweis).
import * as db from "./db.js";
import { connections, resolveConnection, withDoors } from "./routing.js";
import { hm, changesFV, isFV } from "./engine.js";

const MIN = 60e3, DAY = 864e5;
export const LEAD = 3 * 3600e3;   // so lange vor der Abfahrt wird die Reise angelegt (mit Fernzug)
export const LEAD_NV = 60 * 60e3;   // nur Nahverkehr: erst 1 Std. vorher – früher warnen bringt dort kaum etwas, spart Abfragen
export const leadOf = r => { const tpl = r.tpl || [];
  if (tpl.length === 1 && !tpl[0].label && tpl[0].fv === false) return LEAD_NV;   // Zeitfenster, beim Anlegen ohne Fernzug gewählt
  // Zeitfenster ohne Angabe: kurze Strecke (unter 50 km Luftlinie, z. B. Arbeitsweg in der Stadt) fährt man nicht mit dem Fernzug
  if (tpl.length === 1 && !tpl[0].label && tpl[0].fv == null) { const a = tpl[0].from || {}, b = tpl[0].to || {};
    if (a.lat != null && b.lat != null && Math.hypot((a.lat - b.lat) * 111, (a.lon - b.lon) * 68) < 50) return LEAD_NV; }
  return !tpl.length || tpl.some(l => !l.label) || tpl.some(isFV) || tpl.some(l => l.fv) ? LEAD : LEAD_NV; };   // unbekannt: lieber früh
const TZ = "Europe/Berlin";

// „2026-11-24“ in Berliner Zeit
export const berlinDate = ms => new Intl.DateTimeFormat("sv-SE", { timeZone: TZ }).format(new Date(ms));
export const wallTime = ms => new Intl.DateTimeFormat("de-DE", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }).format(new Date(ms));
const offset = ms => { const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(new Date(ms)).map(x => [x.type, x.value]));
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - Math.floor(ms / 1000) * 1000; };
// Ortszeit Berlin „2026-11-24“ + „07:40“ → Zeitpunkt
export function wallToMs(date, hhmm) {
  const [y, m, d] = date.split("-").map(Number), [h, mi] = hhmm.split(":").map(Number), guess = Date.UTC(y, m - 1, d, h, mi);
  let ms = guess - offset(guess); ms = guess - offset(ms); return ms;
}
export const addDays = (date, n) => { const [y, m, d] = date.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };
export const isoDow = date => { const [y, m, d] = date.split("-").map(Number); return ((new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7) + 1; };

// Gesetzliche Feiertage je Bundesland (land = Kürzel wie „BE“, Standard Berlin). Nur landesweite Feiertage –
// solche, die nur in einzelnen Orten gelten (Mariä Himmelfahrt in Teilen Bayerns, Fronleichnam in Teilen Sachsens und
// Thüringens, Augsburger Friedensfest), zählen nicht.
export const LAENDER = { BW: "Baden-Württemberg", BY: "Bayern", BE: "Berlin", BB: "Brandenburg", HB: "Bremen", HH: "Hamburg", HE: "Hessen",
  MV: "Mecklenburg-Vorpommern", NI: "Niedersachsen", NW: "Nordrhein-Westfalen", RP: "Rheinland-Pfalz", SL: "Saarland", SN: "Sachsen",
  ST: "Sachsen-Anhalt", SH: "Schleswig-Holstein", TH: "Thüringen" };
export const landOf = v => (Object.hasOwn(LAENDER, String(v || "").toUpperCase()) ? String(v).toUpperCase() : "BE");
function easter(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3),
    h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  return new Date(Date.UTC(y, Math.floor((h + l - 7 * m + 114) / 31) - 1, ((h + l - 7 * m + 114) % 31) + 1)).toISOString().slice(0, 10);
}
const HOL = new Map();
export function holidayName(date, land = "BE") {
  const y = +date.slice(0, 4), L = landOf(land), key = `${y}|${L}`;
  if (!HOL.has(key)) {
    const e = easter(y), in_ = (...ls) => ls.includes(L);
    // Buß- und Bettag: Mittwoch vor dem 23. November
    const bb = (() => { for (let d = 22; d >= 16; d--) { const s = `${y}-11-${d}`; if (isoDow(s) === 3) return s; } })();
    const list = [[`${y}-01-01`, "Neujahr"], [addDays(e, -2), "Karfreitag"], [addDays(e, 1), "Ostermontag"], [`${y}-05-01`, "Tag der Arbeit"],
      [addDays(e, 39), "Christi Himmelfahrt"], [addDays(e, 50), "Pfingstmontag"], [`${y}-10-03`, "Tag der Deutschen Einheit"], [`${y}-12-25`, "1. Weihnachtstag"], [`${y}-12-26`, "2. Weihnachtstag"]];
    if (in_("BW", "BY", "ST")) list.push([`${y}-01-06`, "Heilige Drei Könige"]);
    if (in_("BE", "MV")) list.push([`${y}-03-08`, "Frauentag"]);
    if (in_("BB")) list.push([e, "Ostersonntag"], [addDays(e, 49), "Pfingstsonntag"]);
    if (in_("BW", "BY", "HE", "NW", "RP", "SL")) list.push([addDays(e, 60), "Fronleichnam"]);
    if (in_("SL")) list.push([`${y}-08-15`, "Mariä Himmelfahrt"]);
    if (in_("TH")) list.push([`${y}-09-20`, "Weltkindertag"]);
    if (in_("BB", "HB", "HH", "MV", "NI", "SN", "ST", "SH", "TH")) list.push([`${y}-10-31`, "Reformationstag"]);
    if (in_("BW", "BY", "NW", "RP", "SL")) list.push([`${y}-11-01`, "Allerheiligen"]);
    if (in_("SN")) list.push([bb, "Buß- und Bettag"]);
    HOL.set(key, new Map(list));
  }
  return HOL.get(key).get(date) || null;
}

// Fährt die Strecke an diesem Tag? (null = ja, sonst der Grund)
const prevDate = d => new Date(Date.parse(`${d}T12:00:00Z`) - 864e5).toISOString().slice(0, 10);
// Deutschlandticket („Nur Nahverkehr“): bei der täglichen Suche keine ICE/IC
// Suche für regelmäßige Fahrten: Deutschlandticket → nur Nahverkehr; Flixtrain nur, wenn die gespeicherte Vorlage selbst einen enthält
const hasFlix = tpl => (tpl || []).some(l => /^FLX\s?\d/i.test(String(l?.label || "").trim()));
const NV = r => ({ regional: r.ticket === "dticket", flix: hasFlix(r.tpl) });
export function offReason(r, date) {
  if (r.paused) return "pausiert";
  if (!(r.days || []).includes(isoDow(date))) return "kein Fahrtag";
  if ((r.skip || []).includes(date)) return "ausgesetzt";
  // Rückweg am Folgetag (Nachtdienst): zählt der Feiertag des Diensttags (Nacht 24.12. → Rückweg 25.12. wird überwacht)
  if (r.holidays !== false) { const h = holidayName(r.pkg_shift ? prevDate(date) : date, r.land); if (h) return h; }
  return null;
}
// Wochenplan („je Tag anders“): week = { mode: "dep" | "arr", t: { "1": "07:40", "3": "09:15", … } } (1 = Montag).
// dayR liefert die Fassung für einen Tag: dep = Abfahrt ab (bzw. geschätzte Abfahrt bei „Ankunft bis“), arrBy = Ankunft bis.
export const WEEK_ARR_LEAD = 90;   // „Ankunft bis“: so viele Minuten vorher ungefähr losfahren (nur fürs Anlegen und Anzeigen)
export function dayR(r, date) {
  if (!r.week?.t) return r;
  const t = r.week.t[String(isoDow(date))];
  if (!t) return { ...r, dep: null };
  // Ankunft bis: geschätzte Abfahrt als genauer Zeitpunkt – bei Ankunft kurz nach Mitternacht liegt sie am Vortag
  if (r.week.mode === "arr") { const atMs = wallToMs(date, t) - WEEK_ARR_LEAD * MIN; return { ...r, dep: wallTime(atMs), atMs, arrBy: t, win_from: null, win_to: null }; }
  return { ...r, dep: t, depAt: t, win_from: null, win_to: null };
}
// Nächste Fahrt (ab heute, solange die Abfahrt nicht vorbei ist) – für die Anzeige
export function nextRun(r, now = Date.now()) {
  const today = berlinDate(now);
  for (let i = 0; i < 21; i++) {
    const date = addDays(today, i), R = dayR(r, date); if (!R.dep) continue;
    const at = R.atMs ?? wallToMs(date, R.dep), end = R.win_to ? wallToMs(date, R.win_to) : R.arrBy ? wallToMs(date, R.arrBy) : at;
    if (end < now - 5 * MIN) continue;   // Zeitfenster: läuft es heute noch, zählt es heute
    if (!offReason(r, date)) return { date, at: new Date(at).toISOString(), ...(R.arrBy ? { arrBy: R.arrBy } : {}), ...(r.week ? { time: R.arrBy || R.dep } : {}) };
  }
  return null;
}

// Linien vergleichbar machen: „Bus M29“ = „M29“, „S 42“ = „S42“
const lineKey = l => String(l.label || "").replace(/^(Bus|Tram|STR|Fähre)\s+/i, "").replace(/\s/g, "").toUpperCase();
const sig = legs => legs.map(lineKey).join("|");

// Passende Verbindung für diesen Tag suchen: gleiche Linien zur gleichen Zeit, sonst die nächstgelegene
export async function findForDay(env, r, date) {
  const at = wallToMs(date, r.dep), tpl = r.tpl, from = tpl[0].from, to = tpl[tpl.length - 1].to;
  const list = await connections(env, from, to, at - 10 * MIN, r.min_t || 0, false, { flix: hasFlix(tpl) });   // feste Verbindung: so suchen, wie sie gewählt wurde
  const want = sig(tpl);
  const same = list.find(c => sig(c.legs) === want && Math.abs(Date.parse(c.legs[0].from.plan) - at) <= 3 * MIN);
  if (same) return { c: same, changed: false };
  const near = list.filter(c => Date.parse(c.legs[0].from.plan) >= at - 15 * MIN).sort((a, b) => Math.abs(Date.parse(a.legs[0].from.plan) - at) - Math.abs(Date.parse(b.legs[0].from.plan) - at))[0];
  return near ? { c: near, changed: true } : null;
}

// Wochenplan-Tag: „Abfahrt ab“ = erste Verbindung ab dieser Zeit, „Ankunft bis“ = späteste, die rechtzeitig ankommt
export async function findForWeekDay(env, R, date) {
  const tpl = R.tpl, from = tpl[0].from, to = tpl[tpl.length - 1].to;
  if (R.arrBy) {
    const by = wallToMs(date, R.arrBy), list = await connections(env, from, to, by, R.min_t || 0, true, NV(R));
    const ok = list.filter(c => Date.parse(c.legs[c.legs.length - 1].to.plan) <= by + 30e3).sort((a, b) => Date.parse(b.legs[0].from.plan) - Date.parse(a.legs[0].from.plan));
    return ok[0] || null;
  }
  const at = wallToMs(date, R.depAt), list = await connections(env, from, to, at - 2 * MIN, R.min_t || 0, false, NV(R));
  return list.filter(c => Date.parse(c.legs[0].from.plan) >= at - MIN).sort((a, b) => Date.parse(a.legs[0].from.plan) - Date.parse(b.legs[0].from.plan))[0] || null;
}

// ---------- Zeitfenster („zwischen 07:00 und 08:00“): alle Fahrten im Fenster beobachten, du wählst, welche du nimmst ----------
const asOption = (c, toName) => ({ kind: "window", from: "start", label: c.legs.map(l => l.label).join(" → "), transfers: c.transfers, walkStart: c.walkStart || 0, ...(c.walkEnd ? { walkEnd: c.walkEnd } : {}),
  dep: c.legs[0].from.rt || c.legs[0].from.plan, depPlan: c.legs[0].from.plan, depPl: c.legs[0].from.track || "", firstStop: c.legs[0].from.name,
  arr: c.legs[c.legs.length - 1].to.rt || c.legs[c.legs.length - 1].to.plan, arrPlan: c.legs[c.legs.length - 1].to.plan, toName, legs: c.legs });
// Fahrten im Fenster ab „ab“ (Abfahrt zwischen Fensterbeginn und -ende)
export async function windowConns(env, r, date, fromMs) {
  const a = wallToMs(date, r.win_from || r.dep), b = wallToMs(date, r.win_to), start = Math.max(a, fromMs || a), tpl = r.tpl;
  const seen = new Set(), out = [];
  let err = null;
  for (let t = start - 2 * MIN, k = 0; t <= b && k < 3; k++) {   // Fenster ggf. in mehreren Suchen abdecken
    const list = await connections(env, tpl[0].from, tpl[tpl.length - 1].to, t, r.min_t || 0, false, NV(r)).catch(e => { err = e; return []; });
    for (const c of list) { const d = Date.parse(c.legs[0].from.plan), key = c.legs.map(l => `${l.label}@${l.from.plan}`).join("|");
      if (d >= start - MIN && d <= b && !seen.has(key)) { seen.add(key); out.push(c); } }
    const last = list.length ? Date.parse(list[list.length - 1].legs[0].from.plan) : b;
    if (!list.length || last >= b) break;
    t = last + MIN;
  }
  if (!out.length && err) throw err;   // gestört statt „keine Verbindung“
  // je Abfahrtszeit nur die schnellste Verbindung, höchstens 6
  return out.sort((x, y) => Date.parse(x.legs[0].from.plan) - Date.parse(y.legs[0].from.plan) || Date.parse(x.arr) - Date.parse(y.arr))
    .filter((c, i, arr) => i === 0 || c.legs[0].from.plan !== arr[i - 1].legs[0].from.plan).slice(0, 6);
}
const toLegs = async (env, c, minT, r) => withDoors((await resolveConnection(env, c.legs)).map(({ live, ...l }) => ({ ...l, minT: minT || 0 })), c, r?.tpl?.[0]?.from, r?.tpl?.[r.tpl.length - 1]?.to);
// Reise im Fenster aktuell halten: verpasste Abfahrt → nächste Fahrt im Fenster, Liste der übrigen erneuern (alle 5 Min.)
export async function refreshWindow(env, t, now, watch, save = false) {
  const w = t.state?.win; if (!w || w.picked) return false;
  // neu durchsuchen: alle 5 Min., solange die Abfahrt noch mehr als 30 Min. entfernt ist nur alle 10 Min. (spart Suchanfragen am Morgen); im Schonbetrieb doppelt so selten
  const dep0 = Date.parse(t.legs[0].from.plan), every = (dep0 - now > 30 * MIN ? 10 : 5) * (save ? 2 : 1), stale = !w.at || now - w.at > every * MIN, gone = now > dep0 + MIN;
  if (!stale && !gone) return false;
  const r = { tpl: [{ from: w.from0 || t.legs[0].from, to: w.to0 || t.legs[t.legs.length - 1].to }], win_from: w.from, win_to: w.to, min_t: +t.legs[0].minT || 0 };
  const list = await windowConns(env, r, w.date, now - MIN);
  if (gone) {
    const next = list.find(c => Date.parse(c.legs[0].from.plan) > now);
    if (!next) { t.active = false; t.state = { ...t.state, win: { ...w, at: now, list: [] } }; return true; }   // Fenster vorbei, keine Wahl getroffen
    // die abgefahrene merken: sitzt du doch drin, kannst du mit einem Tipp zu ihr zurück
    const prev = { legs: t.legs, dep: t.legs[0].from.plan, arr: t.legs[t.legs.length - 1].to.plan, label: t.legs.map(l => l.label).join(" → ") };
    t.legs = await toLegs(env, next, +t.legs[0].minT, r); t.obs = []; t._legsDirty = true; t.ends_at = t.legs[t.legs.length - 1].to.plan;
    t.state = { ...t.state, tr: [], alt: {}, altAt: {}, rem: {}, legC: {}, pl: {}, win: { ...t.state.win, prev } };
  }
  const cur = t.legs.map(l => `${l.label}@${Date.parse(l.from.plan)}`).join("|"), toName = t.legs[t.legs.length - 1].to.name;
  const opts = list.filter(c => c.legs.map(l => `${l.label}@${Date.parse(l.from.plan)}`).join("|") !== cur && Date.parse(c.legs[0].from.plan) > now).slice(0, 5).map(c => asOption(c, toName));
  if (watch) await watch(opts).catch(() => {});
  for (const o of opts) o.zb = changesFV(t.legs, o.legs);
  t.state = { ...t.state, win: { ...w, prev: t.state.win?.prev ?? w.prev, at: now, list: opts } };
  return true;
}

// Fällige Reisen anlegen (vom Cron jede Minute aufgerufen). Gibt Meldungen je Konto zurück.
// gleiche Strecke? („S Halensee (Berlin)“ = „Halensee“)
const plain = n => String(n || "").replace(/\s*\([^)]*\)\s*$/, "").replace(/^(S\+U|S|U)\s+/i, "").replace(/[^a-zäöüß0-9]/gi, "").toLowerCase();
export async function makeDue(env, now = Date.now(), watch = null) {
  const list = await db.activeRoutines(env).catch(() => []), msgs = [], tripsCache = new Map(), anyCache = new Map();
  for (const r0 of list) {
    for (const date of [berlinDate(now), berlinDate(now + DAY)]) {
      if (offReason(r0, date)) continue;
      const r = dayR(r0, date); if (!r.dep) continue;   // Wochenplan: an diesem Tag keine Fahrt
      const at = r.atMs ?? wallToMs(date, r.dep);
      const until = r.win_to ? wallToMs(date, r.win_to) : at + 5 * MIN;   // ein angefangenes Zeitfenster wird trotzdem noch angelegt
      if (now < at - leadOf(r) || now > until) continue;
      if (!tripsCache.has(r.account_id)) tripsCache.set(r.account_id, await db.tripsOf(env, r.account_id).catch(() => []));
      // Schon angelegt? Normalerweise ja – fehlt die Fahrt aber (z. B. Fehler beim Anlegen), einmal neu anlegen
      if (!anyCache.has(r.account_id)) anyCache.set(r.account_id, await db.tripsAnyOf(env, r.account_id).catch(() => null));
      const all = anyCache.get(r.account_id) || tripsCache.get(r.account_id);   // auch schon beendete Fahrten zählen (Zeitfenster vorbei ≠ fehlt)
      const made = r.made || [], hasTrip = all.some(t => t.state?.routine === r.id && (t.state.day ? t.state.day === date : berlinDate(Date.parse(t.legs?.[0]?.from?.plan)) === date
        || (r.arrBy && berlinDate(Date.parse(t.legs?.[t.legs.length - 1]?.to?.plan)) === date)));   // Ankunft bis: zählt der Ankunftstag
      // keine Verbindung gefunden: gemeldet – nicht in der nächsten Minute noch einmal versuchen und wieder melden
      const noRetry = async () => { r.made = r0.made = [...new Set([...r.made, date, `${date}!`])].slice(-14); await db.update(env, "rb_routines", r.id, { made: r.made }); };
      if (made.includes(date) && (hasTrip || made.includes(`${date}!`))) continue;
      r.made = r0.made = [...made.filter(d => d !== date), made.includes(date) ? `${date}!` : date].slice(-14);
      if (made.includes(date)) r.made.push(date);
      await db.update(env, "rb_routines", r.id, { made: r.made });   // zuerst merken: nie doppelt anlegen
      // Hast du für diese Strecke an dem Tag schon selbst eine Reise angelegt? Dann diese nehmen statt einer zweiten
      const end = r.win_to ? wallToMs(date, r.win_to) : at + 60 * MIN, start = r.win_to ? at : at - 60 * MIN;
      const mine = tripsCache.get(r.account_id), keep = t => (mine.push(t), t);
      const own = mine.find(t => t.legs?.length && (!t.state?.routine || t.state.routine === r.id) && (t.state?.routine === r.id || (plain(t.legs[0].walkFrom?.name || t.legs[0].from.name) === plain(r.tpl[0].from.name) && plain(t.legs[t.legs.length - 1].walkTo?.name || t.legs[t.legs.length - 1].to.name) === plain(r.tpl[r.tpl.length - 1].to.name)))
        && Date.parse(t.legs[0].from.plan) >= start - 5 * MIN && Date.parse(t.legs[0].from.plan) <= end + 5 * MIN);
      if (own) { if (!own.state?.routine) await db.update(env, "rb_trips", own.id, { state: { ...(own.state || {}), routine: r.id, rname: r.name } }); continue; }
      if (r.win_to) {   // Zeitfenster: erste Fahrt im Fenster überwachen, die übrigen zur Auswahl
        let failed = false;
        const list = await windowConns(env, r, date, now - MIN).catch(e => { console.log("Zeitfenster:", e.message); failed = true; return []; });
        // Suche gestört: nichts melden, beim nächsten Lauf noch einmal versuchen. Fenster schon angefangen: auch nichts melden.
        if (failed) { r.made = r0.made = made; await db.update(env, "rb_routines", r.id, { made }); continue; }
        if (!list.length && now > at) continue;
        if (!list.length) { await noRetry(); msgs.push({ acc: r.account_id, title: `↻ ${r.name}: keine Verbindung`, body: `Zwischen ${r.win_from} und ${r.win_to} habe ich keine Verbindung gefunden. Bitte selbst prüfen.`, tag: `r-${r.id}` }); continue; }
        const legs = await toLegs(env, list[0], r.min_t, r), toName = legs[legs.length - 1].to.name, opts = list.slice(1, 6).map(c => asOption(c, toName));
        if (watch) await watch(opts, r.min_t).catch(() => {});
        countR(), keep(await db.insert(env, "rb_trips", { account_id: r.account_id, device_id: null, ticket: r.ticket, legs, obs: [], active: true, ends_at: legs[legs.length - 1].to.plan,
          state: { routine: r.id, rname: r.name, day: date, win: { from: r.win_from, to: r.win_to, date, picked: false, at: now, from0: r.tpl[0].from, to0: r.tpl[r.tpl.length - 1].to,
            list: opts } } }));
        continue;
      }
      if (r.week) {   // Wochenplan: jeden Tag die passende Verbindung zur Uhrzeit dieses Tages
        let failed = false;
        const c = await findForWeekDay(env, r, date).catch(e => { console.log("Wochenplan:", e.message); failed = true; return null; });
        if (failed) { r.made = r0.made = made; await db.update(env, "rb_routines", r.id, { made }); continue; }
        if (!c) { await noRetry(); msgs.push({ acc: r.account_id, title: `↻ ${r.name}: keine Verbindung gefunden`, body: `Für ${r.arrBy ? `Ankunft bis ${r.arrBy}` : `Abfahrt ab ${r.depAt}`} habe ich keine passende Verbindung gefunden. Bitte selbst prüfen.`, tag: `r-${r.id}` }); continue; }
        const legs = await toLegs(env, c, r.min_t, r);
        if (Date.parse(legs[0].from.plan) < now - MIN) continue;   // Morgentest 30.12.: schon abgefahren – nicht als „unterwegs“ anlegen
        countR(), keep(await db.insert(env, "rb_trips", { account_id: r.account_id, device_id: null, ticket: r.ticket, legs, obs: [], active: true,
          state: { routine: r.id, rname: r.name, day: date }, ends_at: legs[legs.length - 1].to.plan }));
        continue;
      }
      let failed = false;
      const hit = await findForDay(env, r, date).catch(e => { console.log("Regelmäßig:", e.message); failed = true; return null; });
      if (failed) { r.made = r0.made = made; await db.update(env, "rb_routines", r.id, { made }); continue; }   // Suche gestört: später noch einmal, ohne Meldung
      if (!hit) { await noRetry(); msgs.push({ acc: r.account_id, title: `↻ ${r.name}: keine Verbindung gefunden`, body: `Für heute ${r.dep} habe ich keine passende Verbindung gefunden. Bitte selbst prüfen.`, tag: `r-${r.id}` }); continue; }
      const legs = await toLegs(env, hit.c, r.min_t, r);
      const dep = Date.parse(legs[0].from.plan), label = legs.map(l => l.label).join(" → ");
      if (dep < now - MIN) continue;   // Morgentest 30.12.: Weg nach der Abfahrt angelegt – die schon abgefahrene Fahrt nicht als „unterwegs“ übernehmen
      const note = hit.changed ? `Heute andere Verbindung: ${label}, ab ${hm(dep)} (sonst ${r.dep}).` : null;
      const trip = (countR(), keep(await db.insert(env, "rb_trips", { account_id: r.account_id, device_id: null, ticket: r.ticket, legs, obs: [], active: true,
        state: { routine: r.id, rname: r.name, day: date, ...(note ? { rnote: note } : {}) }, ends_at: legs[legs.length - 1].to.plan })));
      if (note) msgs.push({ acc: r.account_id, title: `↻ ${r.name}: Fahrplan geändert`, body: `${note} Ich überwache diese.`, tag: `r-${r.id}`, url: `/?trip=${encodeURIComponent(trip.id)}` });
    }
  }
  return msgs;
}

// ---------- „Dein Anschluss in Zahlen“ ----------
// Nach jeder überwachten Fahrt einer regelmäßigen Strecke: Ergebnis merken (nur diese Strecke, keine Ortsdaten in den Statistiken).
// r: ok (pünktlich) · spaet (ab 5 Min. später am Ziel) · knapp (Umstieg war gefährdet, hat aber geklappt) · weg (Anschluss geplatzt bzw. umgestiegen)
export const HIST_MAX = 20;
export function histEntry(trip) {
  const st = trip.state || {}, legs = trip.legs || [], z = legs[legs.length - 1];
  if (!z || !(trip.obs || []).some(o => o?.dep?.live || o?.arr?.live || o?.dep?.rt || o?.arr?.rt)) return null;   // nie Echtzeit gesehen: nichts zu sagen
  const day = st.day || berlinDate(Date.parse(legs[0].from.plan));
  // Ankunft: Prognose am Ziel, sonst die bekannte Abfahrtsverspätung der letzten Fahrt mitnehmen (wie evaluate) – nie „pünktlich“ raten
  const ol = trip.obs?.[legs.length - 1] || {}, depLate = ol.dep?.rt ? Math.max(0, Date.parse(ol.dep.rt) - Date.parse(z.from.plan)) : 0;
  const arrRt = Date.parse(ol.arr?.rt || "") || Date.parse(z.to.plan) + depLate;
  const walk = z.walkTo?.name ? (+z.walk || +z.walkTo.min || 0) : 0, orig = Date.parse(st.origArr || "");
  const late = Math.round(((Number.isFinite(orig) ? arrRt + walk * MIN - orig : arrRt - Date.parse(z.to.plan))) / MIN);
  const moved = !!(st.undo && st.origArr) || !!st.missed;
  const r = st.wst >= 3 || moved ? "weg" : st.wst >= 2 ? "knapp" : late >= 5 ? "spaet" : "ok";
  return { d: day, w: isoDow(day), dep: wallTime(Date.parse(st.undo?.legs?.[0]?.from?.plan || legs[0].from.plan)), r, late: Math.max(-30, Math.min(240, late)), ...(st.wstAt && r !== "ok" && r !== "spaet" ? { at: st.wstAt } : {}) };
}
export async function histLog(env, trip, now = Date.now()) {
  const rid = trip.state?.routine, e = histEntry(trip); if (!rid || !e) return null;
  const r = await db.get(env, "rb_routines", rid); if (!r) return null;
  // der eingestellten Abfahrt zuordnen (nicht dem Zug des Tages: Fahrplan um 2 Min. verschoben oder Ersatzverbindung zählen mit)
  e.dep = r.dep || e.dep;
  const h = (Array.isArray(r.hist) ? r.hist : []).filter(x => x.d !== e.d || x.dep !== e.dep);
  await db.update(env, "rb_routines", rid, { hist: [...h, e].slice(-HIST_MAX) });
  count(`hist_${e.r}`);
  return e;
}
// Zusammenfassung für die App: die letzten 10 Fahrten zur aktuellen Abfahrtszeit
const DOWN = ["", "montags", "dienstags", "mittwochs", "donnerstags", "freitags", "samstags", "sonntags"];
export function histSummary(r) {
  const all = Array.isArray(r.hist) ? r.hist : [];
  const h = (r.week || r.win_to ? all : all.filter(x => !x.dep || x.dep === r.dep)).slice(-10);
  if (!h.length) return null;
  const c = { ok: 0, spaet: 0, knapp: 0, weg: 0 }; h.forEach(x => { c[x.r] = (c[x.r] || 0) + 1; });
  const bad = h.filter(x => x.r === "knapp" || x.r === "weg"), most = (arr, key) => { const m = new Map(); arr.forEach(x => x[key] && m.set(x[key], (m.get(x[key]) || 0) + 1));
    const [k, n] = [...m].sort((a, b) => b[1] - a[1])[0] || []; return n >= 2 && n >= bad.length / 2 ? k : null; };
  const dow = most(bad, "w");
  return { n: h.length, ...c, last: h.map(x => x.r), badDow: dow ? DOWN[dow] : null, badAt: most(bad, "at"),
    tip: h.length >= 6 && bad.length >= 3 && bad.length / h.length >= 0.3 };
}

// Anzeige in der App
const pl = s => ({ name: s.name, eva: s.eva || "", ...(s.lat != null ? { lat: s.lat, lon: s.lon } : {}), ...(s.stopId ? { stopId: s.stopId } : {}) });
const countR = () => count("t_routine");
export function routineView(r, now = Date.now()) {
  const n = nextRun(r, now), today = berlinDate(now);
  return { id: r.id, name: r.name, days: r.days, dep: r.dep, win: r.win_to ? [r.win_from, r.win_to] : null, holidays: r.holidays !== false, land: landOf(r.land), paused: !!r.paused, ticket: r.ticket,
    week: r.week || null, arrBy: r.arr_by || null, pkg: r.pkg || null, pkgName: r.pkg_name || null, pkgShift: r.pkg_shift || 0,
    from: r.tpl[0].from.name, to: r.tpl[r.tpl.length - 1].to.name, label: r.week ? (r.week.mode === "arr" ? "je Tag: Ankunft bis …" : "je Tag: Abfahrt ab …") : r.win_to ? `alle Fahrten zwischen ${r.win_from} und ${r.win_to}` : r.tpl.map(l => l.label).join(" → "),
    next: n, lead: leadOf(r) / 60e3, ...(r.paused && r.auto_pause ? { auto: r.auto_pause } : {}), ...(!r.paused && r.idle_ask ? { idleAsk: r.idle_ask } : {}), today, todayOff: offReason({ ...r, paused: false }, today), skip: (r.skip || []).filter(d => d >= today),
    // für „Alle Fahrten ändern“ (Start/Ziel vorbelegen) und die Umstiege in der Übersicht
    fromPl: pl(r.tpl[0].from), toPl: pl(r.tpl[r.tpl.length - 1].to), via: r.win_to || r.week ? [] : r.tpl.slice(1).map(l => ({ at: l.from.name, label: l.label, platform: l.from.platform || "" })), minT: r.min_t || 0,
    hist: histSummary(r) };
}

// Ruhende Konten (Peter, 17.12.): regelmäßige Fahrten nicht ewig weiter prüfen, wenn sie niemand mehr nutzt.
// Stufe 1 – niemand erreichbar: kein Gerät mehr, oder keines kann Mitteilungen empfangen und die App war 14 Tage zu → pausieren.
// Stufe 2 – 30 Tage kein Lebenszeichen (App geöffnet, auch über eine Mitteilung): einmal fragen; 7 Tage danach immer noch nichts → pausieren.
// Nur pausieren, nie löschen; mit einem Tipp in der App wieder an. Läuft einmal pro Stunde.
export const IDLE = { nopush: 14 * DAY, ask: 30 * DAY, wait: 7 * DAY };
export async function idleRoutines(env, now = Date.now()) {
  const list = await db.activeRoutines(env).catch(() => []), msgs = [];
  if (!list.length) return msgs;
  const accs = [...new Set(list.map(r => r.account_id))];
  const devs = await db.devicesOf(env, accs, "id,push,account_id,created_at,last_seen").catch(() => null);
  if (!devs) return msgs;   // Gerätedaten nicht lesbar: lieber nichts tun
  const h = +new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "numeric", hourCycle: "h23" }).formatToParts(new Date(now)).find(p => p.type === "hour").value;
  for (const acc of accs) {
    const rs = list.filter(r => r.account_id === acc), ds = devs.filter(d => d.account_id === acc);
    const seen = Math.max(0, ...ds.map(d => Date.parse(d.last_seen || d.created_at) || 0));
    const pause = async why => { for (const r of rs) { await db.update(env, "rb_routines", r.id, { paused: true, auto_pause: why, idle_ask: null }).catch(() => {}); count(`idle_${why}`); } };
    if (!ds.length) { await pause("nodev"); continue; }
    if (!ds.some(d => d.push) && now - seen > IDLE.nopush) { await pause("nopush"); continue; }
    const asked = rs.map(r => Date.parse(r.idle_ask || "")).filter(Number.isFinite);
    if (asked.length) {
      const at = Math.min(...asked);
      if (seen > at) { if (now - at > 3 * DAY) for (const r of rs.filter(r => r.idle_ask)) await db.update(env, "rb_routines", r.id, { idle_ask: null }).catch(() => {}); }   // war da: weiter wie bisher
      else if (now - at > IDLE.wait) await pause("idle");
      continue;
    }
    if (now - seen > IDLE.ask && h >= 10 && h < 19) {   // tagsüber fragen, nicht nachts
      for (const r of rs) await db.update(env, "rb_routines", r.id, { idle_ask: new Date(now).toISOString() }).catch(() => {});
      const names = rs.map(r => `„${r.pkg_name || r.name}“`).filter((x, i, a) => a.indexOf(x) === i);
      count("idle_ask");
      msgs.push({ acc, title: names.length === 1 ? `Fährst du ${names[0]} noch?` : "Brauchst du deine regelmäßigen Fahrten noch?",
        body: `Ich prüfe ${names.length === 1 ? "die Strecke" : `${names.slice(0, 3).join(", ")}`} jeden Tag für dich. Tippe hier, wenn du sie noch brauchst – sonst pausiere ich in einer Woche. Mit einem Tipp ist alles wieder an.`,
        url: "/?idle=1", tag: "rb-idle" });
    }
  }
  return msgs;
}
