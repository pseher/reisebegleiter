// Störungen und Baustellen auf der eigenen Strecke (offizielle VBB-Schnittstelle, Dienst „himsearch“).
// Abgefragt wird je Linie (der Haltestellen-Filter wird vom VBB ignoriert); passend ist eine Meldung,
// wenn sie zur Fahrtzeit gilt und einen Halt deiner Teilstrecke betrifft – oder die ganze Linie.
import { hafasGet, berlinParts, berlinMs, lineOf } from "./vbbhafas.js";

const MIN = 60e3;
const arr = x => (Array.isArray(x) ? x : x ? [x] : []);
const inVBB = s => s?.lat != null && s.lat > 51.3 && s.lat < 53.6 && s.lon > 11.2 && s.lon < 14.8;
const km = (a, b) => (a?.lat == null || b?.lat == null ? Infinity : Math.hypot((a.lat - b.lat) * 111, (a.lon - b.lon) * 111 * Math.cos(a.lat * Math.PI / 180)));
const plain = t => String(t || "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const LINES = new Map();   // Linie|Tag → { at, list } (20 Min. gemerkt, gilt für alle Fahrten eines Laufs und darüber hinaus)

export async function lineMsgs(env, line, date) {
  const key = `${line}|${date}`, hit = LINES.get(key);
  if (hit && Date.now() - hit.at < 20 * MIN) return hit.list;
  const d = await hafasGet(env, "himsearch", { lines: line, dateB: date, dateE: date });
  if (!d) return hit?.list || null;
  const list = arr(d.Message);
  if (LINES.size > 500) LINES.clear();
  LINES.set(key, { at: Date.now(), list });
  return list;
}

// Gilt die Meldung im Zeitraum [a, b]? Beachtet ein tägliches Zeitfenster („täglich 22–5 Uhr“).
export function activeIn(m, a, b) {
  const s = berlinMs(m.sDate, m.sTime || "00:00:00"), e = berlinMs(m.eDate, m.eTime || "23:59:00");
  if (Number.isFinite(s) && s > b) return false;
  if (Number.isFinite(e) && e < a) return false;
  const dur = String(m.dailyDuration || "").match(/^PT(?:(\d+)H)?(?:(\d+)M)?/);
  if (m.dailyStartingAt && dur) {
    const len = (+(dur[1] || 0) * 60 + +(dur[2] || 0)) * MIN;
    if (len > 0 && len < 23.5 * 60 * MIN) {
      for (let day = -1; day <= 1; day++) {   // Fenster am Vortag, am Tag und am Folgetag (über Mitternacht)
        const d = berlinParts(a + day * 864e5).date, w0 = berlinMs(d, m.dailyStartingAt);
        if (w0 <= b && w0 + len >= a) return true;
      }
      return false;
    }
  }
  return true;
}

// Betrifft die Meldung diese Teilstrecke? Halte der Strecke (Haltestellen-Nummern) oder – ohne Fahrtverlauf – Start/Ziel in der Nähe.
// Meldungen, die nur am Halt selbst zählen (Aufzug, Rolltreppe, verlegte Haltestelle): nur an deinem Ein- oder Ausstieg zeigen
const LOCAL = /aufzug|fahrstuhl|fahrtreppe|rolltreppe|verlegt|ersatzhaltestelle|haltestelle .*entf/i;
export function touches(m, route, leg, ends = []) {
  const stops = arr(m.affectedStops?.StopLocation);
  if (!stops.length) return !LOCAL.test(`${m.head} ${arr(m.messageCategory)[0]?.name || ""}`);   // ganze Linie betroffen (außer Halt-Meldungen ohne Halt)
  const atEnd = s => ends.includes(String(s.extId)) || km(s, leg.from) < 0.3 || km(s, leg.to) < 0.3;
  if (LOCAL.test(`${m.head} ${arr(m.messageCategory)[0]?.name || ""}`)) return stops.some(atEnd);
  return stops.some(s => (route.size ? route.has(String(s.extId)) : false) || atEnd(s));
}

// Einmal je Lauf pro Fahrt (höchstens alle 20 Min.), ab 3 Std. vor der Abfahrt bis zur Ankunft.
// Neue passende Meldungen vor dem Einsteigen → eine Mitteilung.
export async function himCheck(env, trip, now = Date.now()) {
  if (!(env.MOCK === "1" || (env.VBB_ACCESS_ID && env.VBB_HAFAS_LIVE === "1")) || !trip.legs?.length) return null;
  const st = trip.state || {}, h = st.him || {};
  const dep0 = Date.parse(trip.legs[0].from.plan), end = Date.parse(trip.legs[trip.legs.length - 1].to.plan);
  if (dep0 - now > 3 * 3600e3 || end < now - 10 * MIN) return null;
  if (h.at && now - h.at < 20 * MIN && h.key === trip.legs.map(l => l.from.plan).join()) return null;
  const list = [];
  for (const [i, l] of trip.legs.entries()) {
    if (l.jid || !inVBB(l.from)) continue;
    const a = Date.parse(l.from.plan), b = Date.parse(l.to.plan);
    if (b < now) continue;
    const line = lineOf(l.label);
    if (!line || line.length > 8) continue;
    const msgs = env.MOCK === "1" ? [{ id: "TEST_1", act: true, head: "Haltestelle verlegt", text: `Testmeldung: Die Haltestelle ${l.to.name} ist wegen Bauarbeiten um 50 m verlegt.`, messageCategory: [{ name: "Baustelle" }] }]
      : await lineMsgs(env, line, berlinParts(a).date).catch(() => null);
    if (!msgs) continue;
    const mm = trip.obs?.[i]?.mm || [], route = new Set(mm), ends = mm.length ? [mm[0], mm[mm.length - 1]] : [];
    for (const m of msgs) {
      if (m.act === false || !activeIn(m, a - 15 * MIN, b) || !touches(m, route, l, ends)) continue;
      if (list.some(x => x.id === m.id)) continue;
      list.push({ i, id: String(m.id || "").slice(0, 60), head: plain(m.head).slice(0, 120), text: plain(m.text).slice(0, 400), cat: plain(arr(m.messageCategory)[0]?.name).slice(0, 40), line });
    }
  }
  list.splice(6);
  const sent = new Set(h.sent || []), fresh = list.filter(x => !sent.has(x.id));
  trip.state = { ...st, him: { at: now, key: trip.legs.map(l => l.from.plan).join(), list, sent: [...sent, ...fresh.map(x => x.id)].slice(-30) } };
  trip._dirty = true;
  // Mitteilung nur, solange man noch nicht in diesem Fahrzeug sitzt
  // Aufzüge/Rolltreppen nur in der App (Hinweise zur Strecke), nicht als Mitteilung – sonst zu viel für alle anderen
  const tell = fresh.filter(x => Date.parse(trip.legs[x.i].from.plan) > now && !/Aufzug|Fahrtreppe|Rolltreppe/i.test(`${x.head} ${x.cat}`));
  if (!tell.length) return null;
  const x = tell[0], more = tell.length > 1 ? ` (+${tell.length - 1} weitere)` : "";
  return { title: `🚧 ${x.head || "Hinweis"} – ${/^\d/.test(x.line) ? (/TRAM/i.test(trip.legs[x.i].mode || "") ? "Tram" : /SUBWAY/i.test(trip.legs[x.i].mode || "") ? "U" : "Bus") + " " : ""}${x.line}${more}`,
    body: (x.text || x.head).slice(0, 220), tag: `${trip.id}-him` };
}
