// Berliner Testnetz für Testläufe (nur MOCK=1): einige echte Haltestellen und Linien mit festem Takt,
// eine kleine Verbindungssuche (bis 2 Umstiege) im MOTIS-Format und einstellbare Verspätungen je Linie.
// Verspätungen: Umgebungsvariable RB_MOCK_DELAY="Bus 115:4,U 7:3" oder zur Laufzeit GET /api/mock/delay?set=… (nur Testserver).
const MIN = 60e3;

export const BSTOPS = {
  smd: ["Rathaus Schmargendorf (Berlin)", 52.4790, 13.2930],
  hzp: ["U Hohenzollernplatz (Berlin)", 52.4943, 13.3248],
  fbp: ["U Fehrbelliner Platz (Berlin)", 52.4903, 13.3146],
  blb: ["U Blissestr. (Berlin)", 52.4864, 13.3207],
  bst: ["U Berliner Str. (Berlin)", 52.4874, 13.3313],
  bay: ["U Bayerischer Platz (Berlin)", 52.4884, 13.3402],
  eis: ["U Eisenacher Str. (Berlin)", 52.4896, 13.3501],
  kle: ["U Kleistpark (Berlin)", 52.4906, 13.3600],
  yor: ["U Yorckstr. (Berlin)", 52.4925, 13.3700],
  mob: ["U Möckernbrücke (Berlin)", 52.4987, 13.3827],
  meh: ["U Mehringdamm (Berlin)", 52.4936, 13.3880],
  gnz: ["U Gneisenaustr. (Berlin)", 52.4914, 13.3955],
  mhp: ["Marheinekeplatz (Berlin)", 52.4889, 13.3954],
  sue: ["U Südstern (Berlin)", 52.4893, 13.4072],
  hal: ["S Halensee (Berlin)", 52.4963, 13.2903],
  ade: ["U Adenauerplatz (Berlin)", 52.4999, 13.3074],
  wil: ["U Wilmersdorfer Str. (Berlin)", 52.5066, 13.3069],
  zoo: ["S+U Zoologischer Garten Bhf (Berlin)", 52.5068, 13.3325],
  wit: ["U Wittenbergplatz (Berlin)", 52.5016, 13.3430],
  nol: ["U Nollendorfplatz (Berlin)", 52.4995, 13.3538],
  gle: ["U Gleisdreieck (Berlin)", 52.4996, 13.3740],
  hal2: ["U Hallesches Tor (Berlin)", 52.4977, 13.3911],
};
// [Linie, Modus, Richtung, Takt (Min.), erste Abfahrt (Min. nach voller Stunde), [[Halt, Min. ab Start, Steig]]]
const LINES = [
  ["115", "BUS", "U Fehrbelliner Platz", 10, 3, [["smd", 0, "Pos. 2"], ["hzp", 9], ["fbp", 12, "Pos. 4"]]],
  ["249", "BUS", "U Berliner Str.", 10, 7, [["smd", 0, "Pos. 1"], ["blb", 9], ["bst", 13, "Pos. 3"]]],
  ["M19", "BUS", "Mehringdamm", 10, 1, [["hal", 0, "Pos. 3"], ["ade", 6], ["nol", 18], ["gle", 24], ["meh", 30, "Pos. 7"]]],
  ["U7", "SUBWAY", "U Rudow", 5, 1, [["wil", 0, "2"], ["ade", 2, "2"], ["fbp", 8, "2"], ["blb", 10, "2"], ["bst", 12, "2"], ["bay", 14, "2"], ["eis", 16, "2"], ["kle", 18, "2"], ["yor", 20, "2"], ["mob", 22, "2"], ["meh", 24, "2"], ["gnz", 26, "2"], ["sue", 28, "2"]]],
  ["U3", "SUBWAY", "U Warschauer Str.", 5, 3, [["hzp", 0, "1"], ["bst", 4, "1"], ["wit", 8, "1"], ["nol", 10, "1"], ["gle", 14, "1"], ["mob", 16, "1"], ["hal2", 18, "1"]]],
  ["U6", "SUBWAY", "U Alt-Mariendorf", 5, 2, [["hal2", 0, "2"], ["meh", 2, "2"]]],
  ["248", "BUS", "Breitenbachplatz", 10, 9, [["meh", 0, "Pos. 5"], ["mhp", 5, "Pos. 1"], ["sue", 9]]],
  ["M41", "BUS", "Sonnenallee/Baumschulenstr.", 10, 6, [["meh", 0, "Pos. 2"], ["gnz", 3], ["sue", 6, "Pos. 2"]]],
];
// Fußwege zwischen nahen Halten (Min.)
const WALKS = [["gnz", "mhp", 9], ["mhp", "gnz", 9]];
let TRANSFER = 2;   // Mindest-Umstiegszeit (Min.)

const km = (a, b) => Math.hypot((a[1] - b[1]) * 111, (a[2] - b[2]) * 68);
export function nearStop(lat, lon, max = 0.6) {
  let best = null, d = Infinity;
  for (const [id, s] of Object.entries(BSTOPS)) { const k = km(s, [0, lat, lon]); if (k < d) { d = k; best = id; } }
  return d <= max ? best : null;
}
// Fußweg (Min.) von einer Koordinate zum Testhalt – für Tür-zu-Tür-Tests (Adresse ≠ Haltestelle)
export const walkTo = (lat, lon, id) => { const k = km(BSTOPS[id], [0, lat, lon]); return k < 0.05 ? 0 : Math.max(1, Math.round(k * 1000 * 1.3 / 75)); };
export const mockDelays = () => {
  const raw = globalThis.RB_MOCK_DELAY ?? (typeof process !== "undefined" ? process.env?.RB_MOCK_DELAY : "") ?? "";
  return Object.fromEntries(String(raw || "").split(",").map(x => x.split(":")).filter(x => x.length === 2 && x[0].trim()).map(([k, v]) => [k.trim().toUpperCase().replace(/\s+/g, " "), +v || 0]));
};
const label = (line, mode) => (mode === "BUS" ? `Bus ${line}` : line.replace(/^([A-Z]+)(\d+)$/, "$1 $2"));
export const delayOf = lbl => { const d = mockDelays(), k = String(lbl || "").toUpperCase().replace(/\s+/g, " ").replace(/^U(\d)/, "U $1"); return d[k] ?? 0; };
export const isBerlinTest = () => Object.keys(mockDelays()).length > 0 || globalThis.RB_MOCK_BERLIN === true || (typeof process !== "undefined" && process.env?.RB_MOCK_BERLIN === "1");

// Fahrten einer Linie im Zeitraum [t0, t1] (Startzeiten)
function runs(L, t0, t1) {
  const [, , , head, first] = L, out = [];
  const h0 = Math.floor((t0 - 2 * 3600e3) / 3600e3) * 3600e3;
  for (let s = h0 + first * MIN; s < t1; s += head * MIN) if (s >= t0 - 90 * MIN) out.push(s);
  return out;
}
function leg(L, start, i, k) {
  const [line, mode, dir, , , stops] = L, lbl = label(line, mode), dl = delayOf(lbl) * MIN, a = stops[i], b = stops[k];
  const pl = (s, ms, tr) => ({ name: BSTOPS[s][0], lat: BSTOPS[s][1], lon: BSTOPS[s][2], stopId: `mock:${s}`, scheduledDeparture: new Date(ms).toISOString(), scheduledArrival: new Date(ms).toISOString(), track: tr || "" });
  const dep = start + a[1] * MIN, arr = start + b[1] * MIN;
  return { mode, routeShortName: line, displayName: mode === "BUS" ? line : undefined, headsign: dir, tripId: `mb|${line}|${start}|${a[0]}|${b[0]}`, realTime: true,
    from: pl(a[0], dep, a[2]), to: pl(b[0], arr, b[2]), scheduledStartTime: new Date(dep).toISOString(), scheduledEndTime: new Date(arr).toISOString(),
    startTime: new Date(dep + dl).toISOString(), endTime: new Date(arr + dl).toISOString(), duration: (arr - dep) / 1e3, _dep: dep + dl, _arr: arr + dl, _to: b[0] };
}
const walkLeg = (a, b, m, at) => ({ mode: "WALK", duration: m * 60, distance: m * 75, from: { name: BSTOPS[a][0], lat: BSTOPS[a][1], lon: BSTOPS[a][2] }, to: { name: BSTOPS[b][0], lat: BSTOPS[b][1], lon: BSTOPS[b][2] }, _arr: at + m * MIN, _to: b });

// Alle Fahrten ab Halt `from` frühestens um `t` (Echtzeit), die bis `maxLegs` Teilstrecken lang zu `to` führen
export function berlinPlan(from, to, t, arriveBy = false, minT = 2, avoid = "") {
  const AV = String(avoid || "").toUpperCase().replace(/\s+/g, "");
  TRANSFER = Math.max(1, minT | 0);
  const tArr = t; if (arriveBy) t -= 75 * MIN;
  const res = [], t1 = t + 75 * MIN;
  const step = (at, ready, legs, used) => {
    if (legs.filter(l => l.mode !== "WALK").length >= 3) return;
    for (const L of LINES) {
      if (used.has(L[0]) || (AV && label(L[0], L[1]).toUpperCase().replace(/\s+/g, "") === AV)) continue;
      const i = L[5].findIndex(s => s[0] === at);
      if (i < 0 || i === L[5].length - 1) continue;
      for (const s of runs(L, ready - 40 * MIN, t1)) {
        const first = leg(L, s, i, i + 1);
        if (first._dep < ready) continue;
        for (let k = i + 1; k < L[5].length; k++) {
          const l = leg(L, s, i, k), next = [...legs, l];
          if (L[5][k][0] === to) { res.push(next); continue; }
          step(L[5][k][0], l._arr + TRANSFER * MIN, next, new Set([...used, L[0]]));
          for (const [a, b, m] of WALKS) if (a === L[5][k][0]) {
            const w = walkLeg(a, b, m, l._arr);
            if (b === to) res.push([...next, w]); else step(b, w._arr + 1 * MIN, [...next, w], new Set([...used, L[0]]));
          }
        }
        break;   // je Linie und Halt nur die nächste Fahrt (spätere kommen über `runs` der Suche ab später)
      }
    }
  };
  // mehrere Startzeiten, damit auch spätere Fahrten erscheinen
  for (let k = 0; k < 6; k++) step(from, t + k * 6 * MIN, [], new Set());
  const seen = new Set(), its = [];
  for (const legs of res.sort((a, b) => a[a.length - 1]._arr - b[b.length - 1]._arr)) {
    const tr = legs.filter(l => l.mode !== "WALK"), key = tr.map(l => l.tripId).join();
    if (seen.has(key)) continue;
    // keine Verbindung, die später losfährt und trotzdem nicht früher ankommt als eine schon gefundene mit gleichem Start
    seen.add(key); its.push(legs);
  }
  // je Abfahrtszeit der ersten Fahrt die schnellste; dann nach Abfahrt sortiert, höchstens 6
  const best = new Map();
  for (const legs of its) { const d = legs.find(l => l.mode !== "WALK")._dep, a = legs[legs.length - 1]._arr, k2 = `${d}`;
    if (!best.has(k2) || a < best.get(k2)[best.get(k2).length - 1]._arr) best.set(k2, legs); }
  const all = [...best.values()].filter(legs => !arriveBy || legs[legs.length - 1]._arr <= tArr);
  const out = all.filter(legs => { const a = legs[legs.length - 1]._arr; return !all.some(o => o !== legs && o.find(l => l.mode !== "WALK")._dep >= legs.find(l => l.mode !== "WALK")._dep && o[o.length - 1]._arr < a); })
    .sort((a, b) => a.find(l => l.mode !== "WALK")._dep - b.find(l => l.mode !== "WALK")._dep).slice(0, 6);
  return { itineraries: out.map(legs => {
    const tr = legs.filter(l => l.mode !== "WALK");
    const clean = legs.map(({ _dep, _arr, _to, ...l }) => l);
    return { startTime: tr[0].startTime, endTime: legs[legs.length - 1].mode === "WALK" ? new Date(legs[legs.length - 1]._arr).toISOString() : tr[tr.length - 1].endTime,
      duration: (legs[legs.length - 1]._arr - tr[0]._dep) / 1e3, legs: clean };
  }) };
}

// Halte zwischen Ein- und Ausstieg einer Testfahrt (für „Halte unterwegs“ und „Wo steigst du aus?“)
export function berlinTripStops(tripId) {
  const [, line, start, a, b] = String(tripId).split("|"), L = LINES.find(x => x[0] === line);
  if (!L) return null;
  const st = L[5], i = st.findIndex(s => s[0] === a), k = b ? st.findIndex(s => s[0] === b) : st.length - 1, dl = delayOf(label(L[0], L[1])) * MIN;
  return st.slice(i + 1, k + 1).map(s => { const p = +start + s[1] * MIN; return { name: BSTOPS[s[0]][0], plan: new Date(p).toISOString(), rt: new Date(p + dl).toISOString(), lat: BSTOPS[s[0]][1], lon: BSTOPS[s[0]][2], eva: "" }; });
}
// Abfahrten an einem Testhalt
export function berlinDepartures(id, fromMs) {
  const out = [];
  for (const L of LINES) { const i = L[5].findIndex(s => s[0] === id); if (i < 0 || i === L[5].length - 1) continue;
    for (const s of runs(L, fromMs - 30 * MIN, fromMs + 40 * MIN)) { const l = leg(L, s, i, L[5].length - 1);
      if (l._dep < fromMs - 2 * MIN) continue;
      out.push({ tripId: l.tripId.replace(/\|[a-z0-9]+$/, ""), stopId: `mock:${id}`, label: label(L[0], L[1]), mode: L[1], plan: l.scheduledStartTime, rt: l.startTime, platform: l.from.track, cancelled: false, direction: [{ name: L[2] }], via: [], realtime: true }); } }
  return out.sort((a, b) => Date.parse(a.rt) - Date.parse(b.rt)).slice(0, 24);
}
// Haltestellensuche nach Namen
export function berlinSearch(q) {
  const f = s => String(s).toLowerCase().replace(/ß/g, "ss").replace(/str\.?/g, "str").replace(/[^a-z0-9äöü]/g, "");
  const k = f(q).replace(/^u|^s/, "");
  return Object.entries(BSTOPS).filter(([, s]) => f(s[0]).includes(k) || f(s[0]).replace(/^u|^s/, "").startsWith(k))
    .slice(0, 6).map(([id, s]) => ({ eva: "", id: `mock:${id}`, name: s[0].replace(/ \(Berlin\)$/, ""), area: "Berlin", lat: s[1], lon: s[2], stop: true }));
}

// Teilausfall im Testnetz: RB_MOCK_CUT="U 7:Mehringdamm" – die Linie erreicht diesen Halt (und alles danach) nicht.
// Wie im echten Fall vom 15.12. (S 2, Sperrung vor Yorckstr.): gestrichen ist nur die Ankunft, wo die Fahrt endet, steht nirgends;
// die Verbindungssuche kennt die Sperrung nicht und bietet die Linie weiter an. Zur Laufzeit: GET /api/mock/cut?set=… (leer = aus)
export function mockCut(leg) {
  const raw = String(globalThis.RB_MOCK_CUT ?? (typeof process !== "undefined" ? process.env?.RB_MOCK_CUT : "") ?? "").trim();
  if (!raw.includes(":")) return null;
  const [ln, stop] = raw.split(":").map(x => x.trim());
  if (!ln || !stop) return null;
  const norm = x => String(x || "").toUpperCase().replace(/\s+/g, "");
  if (norm(ln) !== norm(leg.label)) return null;
  const L = LINES.find(x => norm(label(x[0], x[1])) === norm(ln)); if (!L) return null;
  const f = x => String(x || "").toLowerCase().replace(/\(berlin\)|^s\+u |^u |^s /g, "").replace(/[^a-zäöüß]/g, "");
  const idx = name => L[5].findIndex(st => f(BSTOPS[st[0]][0]) === f(name));
  const c = L[5].findIndex(st => f(BSTOPS[st[0]][0]).startsWith(f(stop))), a = idx(leg.from.name), b = idx(leg.to.name);
  if (c < 0 || a < 0 || b < 0 || b < c) return null;
  const prev = BSTOPS[L[5][Math.max(0, c - 1)][0]][0].replace(/ \(Berlin\)$/, ""), at = BSTOPS[L[5][c][0]][0].replace(/ \(Berlin\)$/, "");
  return { dep: a >= c, arr: true, msg: `Wegen eines Polizeieinsatzes ist der Verkehr auf der Linie ${label(L[0], L[1])} zwischen ${prev} und ${at} unterbrochen.` };
}
