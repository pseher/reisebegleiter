// Entscheidungslogik – reine Funktionen, ohne Netz. Wird vom Worker (Überwachung, Anzeige) und von den Tests genutzt.

export const SEV = { DONE: 0, OK: 1, WATCH: 2, RISK: 3, LOST: 4 };
const MIN = 60e3;

// Große Knoten: längere Umstiegszeit (Faustregel, bis offizielle Werte vorliegen)
export const HUBS = new Set(["8011160", "8098160", "8002549", "8000105", "8000207", "8000261", "8000152", "8010205", "8000096",
  "8000284", "8000085", "8000244", "8010101", "8000080", "8000098", "8000191", "8000050", "8000128", "8010159", "8000013"]);

// Zugbindung gilt nur für Fernverkehrszüge (ICE, IC, EC …) – Bus, S-/U-Bahn, Tram und Regionalzüge sind frei
const FV_RE = /^(ICE|IC|EC|ECE|ICD|RJX?|NJ|EN|TGV|EST|D)\s?\d/i;
export const isFV = l => FV_RE.test(String(l?.label || "").trim()) || ["HIGHSPEED_RAIL", "LONG_DISTANCE", "NIGHT_RAIL"].includes(l?.mode);
// Derselbe Zug = gleiche Zugnummer am selben Tag – egal, an welchem Bahnhof man zusteigt
const fvKey = l => `${String(l.label).replace(/\s/g, "").toUpperCase()}@${new Date(Date.parse(l.from?.plan || 0) - 4 * 3600e3).toISOString().slice(0, 10)}`;
// Ändert eine Alternative die gebuchten Fernverkehrszüge? (nur dann ist die Zugbindung ein Thema)
export function changesFV(planLegs, altLegs) {
  const a = planLegs.filter(isFV).map(fvKey).sort().join("|"), b = altLegs.filter(isFV).map(fvKey).sort().join("|");
  return a !== b;
}
export const hm = ms => new Date(ms).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" });
const T = x => (x ? Date.parse(x) : NaN);
const cleanName = n => String(n || "").replace(/\s*\(tief\)$/i, "");

// Haltestellen, Linien, gleicher Weg – gemeinsam für Prüflauf (monitor) und Meldungen (diff)
export const stopKey = n => {
  let x = String(n || "").toLowerCase().replace(/\(.*?\)/g, " ").replace(/^\s*(s\+u|s|u)\s+/, "").replace(/stra(ß|ss)e\b/g, "str").replace(/bahnhof/g, "bhf").replace(/[^a-zäöüß0-9]+/g, " ").trim();
  let t = x.split(" ").filter(Boolean);
  if (t.length > 1) t = t.filter(w => w !== "berlin");
  if (t.length > 1) t = t.filter(w => w !== "bhf");
  return t.join("");
};
export const sameStopKey = (a, b) => !!a && !!b && (a === b || (Math.min(a.length, b.length) >= 5 && (a.startsWith(b) || b.startsWith(a))));
export const lineKey = s => String(s || "").replace(/\s|\(.*\)/g, "").toUpperCase();
export const femLine = l => /^(S|U)\s?\d/i.test(String(l?.label || "").trim()) || /TRAM|SUBWAY|FERRY|SUBURBAN/i.test(String(l?.mode || "")) || /^(Tram|STR|Fähre)\b/i.test(String(l?.label || "").trim());
// Ringbahn: auf dem Zug steht nur „Ring“ – die Richtung ist der Uhrzeigersinn (S 41 / S 42)
export const ringDir = (l, d) => { const lb = String(l?.label || "").replace(/\s+/g, "").toUpperCase();
  return !/^S4[12]$/.test(lb) || (d && !/ring/i.test(d)) ? "" : lb === "S41" ? "Ring im Uhrzeigersinn" : "Ring gegen den Uhrzeigersinn"; };
export const shortName = n => String(n || "").replace(/^(S\+U|S|U)\s+/, "").replace(/\s+Bhf\b/, "").replace(/\s*\((Berlin|tief)\)/g, "").trim();
// Gleicher Weg, nur ein späterer Zug: ab demselben Umsteigehalt dieselben Linien in derselben Reihenfolge wie dein Plan
// (z. B. S 2 um 9:08 statt 8:58). Dann gibt es nichts zu entscheiden – Thomas, 16.12.: „Was passiert, wenn ich das drücke?“
export function sameWay(trip, k, a) {
  if (!a || a.from !== k || a.reach || a.until != null || a.cut || a.kind === "stay" || a.stay) return false;
  const rest = trip.legs.slice(k + 1), L = a.legs || [];
  return rest.length > 0 && L.length === rest.length && L.every((l, j) => lineKey(l.label) === lineKey(rest[j].label))
    && sameStopKey(stopKey(L[0].from?.name), stopKey(rest[0].from.name)) && !L.some(l => l.cancelled) && a.watch?.ok !== false
    && Date.parse(a.depPlan || a.dep) > Date.parse(rest[0].from.plan);
}

// Wichtige Teilstrecken (fahren selten, lange Strecken): Fernverkehr und Regionalzüge – die müssen geschafft werden
export const isMain = l => ["FV", "RV"].includes(lineKind(l));
// Dichter Stadtverkehr tagsüber (5–23 Uhr Berliner Zeit): S, U, Tram, Metro- und Expressbusse – verpasst man ihn, kommt gleich der nächste
export const denseCity = (l, ms = Date.now()) => { const k = lineKind(l), lb = String(l?.label || "").replace(/^Bus\s*/i, "").trim();
  const h = +new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Berlin", hour: "2-digit", hourCycle: "h23" }).format(new Date(ms));
  return h >= 5 && h < 23 && (["S", "U", "Tram"].includes(k) || (k === "Bus" && /^(M|X)\s?\d/i.test(lb))); };
// Art der Linie (für Umstiegszeiten): S, U, Bus, Tram, FV (Fernverkehr), RV (Regionalverkehr), sonst Bahn
export const lineKind = l => { const lb = String(l?.label || "").trim(), m = String(l?.mode || "");
  return /^S\s?\d/i.test(lb) || /SUBURBAN/i.test(m) ? "S" : /^U\s?\d/i.test(lb) || /SUBWAY|METRO/i.test(m) ? "U" : /TRAM/i.test(m) || /^(Tram|STR)\b/i.test(lb) ? "Tram"
    : /BUS|COACH/i.test(m) || /^(Bus|ALT|AST)\b/i.test(lb) ? "Bus" : FV_RE.test(lb) || /HIGHSPEED|LONG_DISTANCE|NIGHT_RAIL/i.test(m) ? "FV" : /^(RE|RB|IRE|MEX|FEX|ODEG|HBX|NWB|ERB|ME|BRB|STB)\b/i.test(lb) || /REGIONAL/i.test(m) ? "RV" : "Bahn"; };
// Umstiegszeit in Minuten
// Gleise 1/2, 3/4, 5/6 … liegen meist am selben Bahnsteig (Faustregel)
// Gleisangaben mit Abschnitt oder Zusatz („5a“, „13 D-G“, „Gl. 7“) zählen wie die Gleisnummer selbst
export const trackNo = pl => { const m = String(pl ?? "").trim().match(/^(?:gl(?:eis)?\.?\s*)?(\d{1,3})(?:\s*[a-z](?:\s*-\s*[a-z])?|\s+[a-z]\s*-\s*[a-z])?$/i); return m ? +m[1] : null; };
const islandOf = pl => { const n = trackNo(pl); return n != null && n > 0 ? Math.ceil(n / 2) : null; };
// city: S-Bahn ↔ S-Bahn bzw. U-Bahn ↔ U-Bahn – kurze Züge, Bahnsteig gegenüber in 1–2 Min. (Thomas, 16.12.: Bornholmer Str. Gleis 4 → 3 „schaffe ich in 1 Min.“)
// hub: großer Knoten auch ohne Eintrag in HUBS (z. B. jeder „Hbf“) – wird von evaluate() über den Namen erkannt
export const hubName = n => /\b(Hbf|Hauptbahnhof)\b/i.test(String(n || ""));
// Ein „Hbf“ außerhalb der festen Liste kann auch klein sein (Eberswalde Hbf, Brandenburg Hbf) – darum nur ein Mittelwert, nicht die 8 Min. der großen Knoten
export function transferMinutes(arrEva, arrPl, depEva, depPl, city = false, hub = false) {
  const big = HUBS.has(arrEva), mid = !big && !!hub;
  if (arrEva && depEva && arrEva !== depEva) return big ? 10 : 8;                  // anderer Bahnhofsteil, z. B. Berlin Hbf oben ↔ tief
  if (arrPl && depPl && arrPl === depPl) return city ? 2 : 3;                      // gleiches Gleis
  const ta = trackNo(arrPl), td = trackNo(depPl);
  if (ta != null && ta === td) return city ? 2 : 3;                                // gleiches Gleis, nur anderer Abschnitt („5a“ → „5“)
  const a = islandOf(arrPl), d = islandOf(depPl);
  if (a != null && a === d) return city ? 2 : big ? 4 : 3;                         // vermutlich gleicher Bahnsteig
  return big ? 8 : mid ? 6 : 5;
}

// Zusätzlicher Puffer: Verspätungen wachsen eher, als dass sie schrumpfen
// Ist der Zug schon verspätet, wächst die Verspätung oft weiter → mehr Puffer, je weiter die Ankunft entfernt ist.
// Ohne Verspätung nur ein kleiner Puffer für weit entfernte Umstiege.
// Gleiche Schwelle wie im Suchergebnis („Umstieg … – knapp“): mit Fußweg zählt die Zeit nach dem Laufen
// „Wie geplant“ (keine eigene Umstiegszeit): die Verbindungssuche (VBB/DB) hat die Mindest-Umstiegszeit schon eingerechnet →
// nur „knapp“, wenn unsere Fußweg-Schätzung länger ist als der geplante Umstieg oder unter 3 Min. Mit eigener Zeit: wie bisher mit Reserve.
export const planKnapp = (g, walk, own) => { if (!(+own > 0)) return walk ? g < walk : g < 3;
  const ownM = Math.max(+own, 2); return walk ? g - walk < Math.max(ownM + 3, 6) : g < Math.max(ownM + 5, 8); };
export const growthBuffer = (minutesUntilArrival, delay = 0) => (minutesUntilArrival <= 0 ? 0
  : delay >= 3 ? Math.min(10, delay, Math.floor(minutesUntilArrival / 20)) : minutesUntilArrival > 90 ? 1 : 0);

// Halt (Abfahrt oder Ankunft) einer Teilstrecke mit Echtzeit zusammenführen
function stop(leg, o, side) {
  const s = leg[side], ob0 = o?.[side === "from" ? "dep" : "arr"] || {}, plan = T(s.plan);
  // Mehr als 20 Min. zu früh gibt es nicht – das ist ein Wert einer anderen Fahrt (z. B. nach einem Wechsel), nicht übernehmen
  const ob = Number.isFinite(T(ob0.rt)) && T(ob0.rt) < plan - 20 * MIN ? {} : ob0;
  const rt = Number.isFinite(T(ob.rt)) ? T(ob.rt) : plan;
  return { eva: s.eva, name: cleanName(s.name), lat: s.lat ?? null, lon: s.lon ?? null, plan, rt, delay: Math.round((rt - plan) / MIN), platformPlan: s.platform || "",
    platform: ob.pl || s.platform || "", cancelled: !!ob.c, live: !!ob.live, checked: ob.t || null, messages: ob.msgs || [], ...(ob.sp ? { sp: ob.sp } : {}), ...(ob.occ ? { occ: ob.occ } : {}), ...(ob.nx ? { nx: ob.nx } : {}),
    // Teilausfall: Ankunft gestrichen, der Zug endet vorher – wo (sicher oder „höchstens bis“)
    ...(side === "to" && ob.c && !o?.dep?.c && o?.end?.name ? { endsAt: { name: cleanName(o.end.name), at: T(o.end.rt || o.end.plan), guess: !!o.end.guess } } : {}) };
}

// Ohne eigene Prognose für die Ankunft: Verspätung bei der Abfahrt desselben Zugs mitnehmen
function carryDelay(dep, arr) {
  if (arr.live || dep.delay <= 0) return arr;
  const rt = Math.max(arr.rt, arr.plan + dep.delay * MIN);
  return { ...arr, rt, delay: Math.round((rt - arr.plan) / MIN), estimated: rt !== arr.rt || arr.estimated };
}

export function evaluate(trip, now = Date.now()) {
  const legs = trip.legs.map((l, i) => {
    const dep = stop(l, trip.obs?.[i], "from");
    const ob = trip.obs?.[i] || {};
    return { i, label: l.label, jid: l.jid, mode: l.mode || "", ...(l.walkAlt ? { walkAlt: l.walkAlt } : {}), ...(l.dir ? { dir: l.dir } : {}), live: !!l.jid || !!ob.dep?.live || !!ob.arr?.live, must: !!l.must, ...(l.walkTo?.name && i === trip.legs.length - 1 ? { walkTo: l.walkTo, walkEnd: +l.walk || +l.walkTo.min || 0 } : {}), ...(l.walkFrom?.name && i === 0 ? { walkFrom: l.walkFrom } : {}), ...(ob.pos && now - ob.pos.t < 6 * MIN && !ob.pos.done ? { pos: ob.pos } : {}), abroad: !!l.to.abroad, abroadLive: !!(l.to.abroad && ob.arr?.live), dep, arr: carryDelay(dep, stop(l, trip.obs?.[i], "to")) };
  });
  const n = legs.length, first = legs[0], last = legs[n - 1];
  const transfers = [];
  for (let i = 0; i < n - 1; i++) {
    const a = legs[i].arr, d = legs[i + 1].dep;
    // Gehzeit: die Verbindungssuche rechnet die eigene Umstiegszeit mit ein – deshalb mit der echten Entfernung gegenprüfen
    const km = a.lat != null && d.lat != null ? Math.hypot((a.lat - d.lat) * 111, (a.lon - d.lon) * 111 * Math.cos(a.lat * Math.PI / 180)) : null;
    const byDist = km == null ? null : Math.max(1, Math.round(km * 1000 * 1.3 / 75)) + 1;   // Umweg-Faktor 1,3, 75 m/Min.
    let walk = trip.legs[i].walk || 0;
    if (byDist != null && (walk === 0 ? km > 0.15 : walk > byDist + 2)) walk = km > 0.15 ? byDist : 0;
    const samePlace = (km != null && km < 0.25) || plainName(a.name) === plainName(d.name);
    const gap = Math.round((d.rt - a.rt) / MIN), planGap = Math.round((d.plan - a.plan) / MIN);
    // Vom Fahrplan so geplante Umstiege gelten als machbar: höchstens die geplante Zeit verlangen (mind. 2 Min.)
    // Eigene Mindest-Umstiegszeit des Reisenden (Einstellung) gilt immer
    const own = +trip.legs[i].minT || 0;
    // Zu einem Fernzug oder zu einer anderen Haltestelle braucht man mehr Luft (Wagen suchen, Weg finden)
    const fv = isFV(legs[i]) || isFV(legs[i + 1]);
    // Stadtverkehr an derselben Haltestelle (Bus ↔ Bus/Tram, mit U-Bahn 1 Min. mehr): wenige Meter – 3 bzw. 4 Min. reichen
    const local = [legs[i], legs[i + 1]].every(l => /^(BUS|TRAM|SUBWAY|FERRY|TROLLEYBUS|CABLE_CAR)$/i.test(String(l.mode || "")));
    const localSame = local && !walk && samePlace, street = isStreet(legs[i]) && isStreet(legs[i + 1]);
    // Gleicher Bahnhof, nur andere Kennung (z. B. S-Bahn-Teil aus VBB-Daten): kein „anderer Bahnhofsteil“ – außer oben ↔ tief
    const sameHall = samePlace && !/tief/i.test(`${a.name} ${d.name}`);
    const city = lineKind(legs[i]) === lineKind(legs[i + 1]) && ["S", "U"].includes(lineKind(legs[i]));
    const usual = localSame ? (street ? 3 : 4) : walk ? Math.max(walk + (fv ? 4 : 2), 4) : Math.max(transferMinutes(a.eva, a.platform, sameHall ? a.eva : d.eva, d.platform, city, hubName(a.name)), fv ? 5 : 0);
    const need = Math.max(2, own, Math.min(usual, planGap));
    const tightPlan = own > 0 ? planGap < own : planGap < usual + 3;   // schon im Fahrplan knapp → Ausweichmöglichkeiten bereithalten (mit eigener Umstiegszeit: erst darunter)
    // Stadtverkehr (Bus, Tram, U-Bahn): kurze Wege, dichter Takt – kein Zusatzpuffer für „wachsende“ Verspätungen (sonst wird ein passender Umstieg rot)
    const until = Math.max(0, Math.round((a.rt - now) / MIN)), growth = local ? 0 : growthBuffer(until, a.delay), spare = gap - need;
    let status, reason = "";
    const cancel = a.cancelled || d.cancelled || legs[i].dep.cancelled;
    if (d.rt < now - MIN && !cancel && gap >= 0) status = "DONE";                 // geschafft (oder zumindest rechtzeitig angekommen)
    else if (d.rt < now - MIN && !cancel) { status = "LOST"; reason = "late"; }   // Anschluss ist weg – bleibt verpasst
    else if (a.cancelled || d.cancelled || legs[i].dep.cancelled) { status = "LOST"; reason = "cancel"; }
    // rechnerisch nicht zu schaffen: mit echter Ankunftsprognose oder kurz vorher sicher verpasst; nur geschätzt und noch weit weg → gefährdet (kann aufgeholt werden)
    else if (gap < 0 && (until <= 45 || !a.estimated)) { status = "LOST"; reason = "late"; }
    // Schon am Umsteigebahnhof angekommen und der Anschluss ist noch da: dann ist es nicht mehr „knapp“, sondern einfach „jetzt umsteigen“
    else if (a.rt <= now && gap >= 0) status = "OK";
    // Eigene Umstiegszeit eingestellt: genau so viel Zeit ist ausreichend – knapp erst darunter (Puffer nur, wenn der Zug schon verspätet ist)
    // Eigene Umstiegszeit: ab dieser Zeit ist alles gut. Darunter „knapp“ (gelb) – „gefährdet“ (rot) erst, wenn es auch praktisch eng wird.
    else if (own > 0) {
      // Genau deine Umstiegszeit reicht – auch wenn der Zug verspätet ist (die Verspätung steckt schon in der Prognose)
      const g2 = a.delay >= 3 ? growth : 0, phys = gap - Math.max(2, Math.min(usual, planGap));
      status = gap >= own ? "OK" : phys < g2 ? "RISK" : "WATCH";
    }
    // Ohne Verspätung ist ein genau passend geplanter Umstieg „knapp“, nicht „gefährdet“ – rot erst bei echter Verspätung oder zu wenig Zeit
    // Vor der Abfahrt warnt der Puffer früh (dann kann man noch einen früheren Zug nehmen). Schon unterwegs und noch über eine
    // Stunde bis zur Ankunft: eine mögliche weitere Verspätung ist nur „knapp“ – die bekannte steckt schon in der Prognose.
    else if (spare < growth && (spare < 0 || (a.delay >= 3 && (until <= 60 || legs[0].dep.rt > now)))) status = "RISK";
    // Ohne Verspätung: nur „knapp“, wenn die Verbindung auch bei der Suche als knapp galt (gleiche Regel wie dort) –
    // sonst zeigt „Passt das so?“ grün und danach die Fahrt gelb
    else if (spare < growth + 2 && (a.delay >= 3 || (localSame ? gap < Math.max(usual, own) : planKnapp(gap, walk, own)))) status = "WATCH";
    else status = "OK";
    // Umstieg auf dichten Stadtverkehr (S, U, Tram, Metro-/Expressbus) tagsüber: kommt gleich der nächste – die App zeigt „knapp“ statt „gefährdet“
    // (Peter 19.12.). Der Status bleibt intern RISK (ruhige Meldungen und Plan B wie bisher); auf wichtige Züge und feste Fahrten bleibt alles streng.
    // Umstieg mit Fußweg: kürzer als der Fußweg ist praktisch verpasst („4 Min., davon 10 zu Fuß“) – wie eine negative Lücke behandeln
    if (walk > 0 && gap >= 0 && gap < walk && gap < planGap && ["OK", "WATCH"].includes(status) && d.rt > now) status = "RISK";   // nur durch Verspätung – geplante Wege hat die Auskunft geprüft
    const easy = status === "RISK" && gap >= walk && !trip.legs[i + 1].must && denseCity(legs[i + 1], d.rt);
    transfers.push({ i, at: a.name, easy, eva: a.eva, gap, planGap, tightPlan, need, own, spare, growth, localSame, until, status, reason, toMust: !!trip.legs[i + 1].must,
      fromLabel: legs[i].label, toLabel: legs[i + 1].label, arrPl: a.platform, depPl: d.platform, depAt: d.name, walk, samePlace,
      fromLeg: { mode: legs[i].mode, label: legs[i].label }, toLeg: { mode: legs[i + 1].mode, label: legs[i + 1].label }, depRt: d.rt, arrRt: a.rt });
  }
  const openTransfers = transfers.filter(t => t.status !== "DONE");
  const lostAny = openTransfers.find(t => t.status === "LOST") || legs.find(l => l.dep.cancelled || l.arr.cancelled);
  // Nach einem verpassten Anschluss ist die Reise nicht „angekommen“, nur weil der verpasste Zug sein Ziel erreicht hat
  const phase = now < first.dep.rt ? "before" : now > last.arr.rt + 2 * MIN && !lostAny ? "done" : "enroute";
  const current = legs.findIndex(l => now < l.arr.rt + MIN);
  const legCancel = legs.find(l => (l.dep.cancelled || l.arr.cancelled) && (l.arr.rt > now - MIN || phase !== "done"));
  let status = openTransfers.reduce((s, t) => (SEV[t.status] > SEV[s] ? t.status : s), phase === "done" ? "DONE" : "OK");
  if (legCancel && phase !== "done") status = "LOST";
  const lostTransfer = openTransfers.find(t => t.status === "LOST");
  const missed = trip.state?.missed && legs[trip.state.missed.i] ? trip.state.missed.i : null;   // vom Reisenden gemeldet: Zug verpasst
  if (missed != null && phase !== "done") status = "LOST";
  const bookedArr = Date.parse(trip.state?.origArr || "") || last.arr.plan + (last.walkEnd || 0) * MIN;   // nach „Übernehmen“: ursprünglich gebuchte Ankunft
  // endet die Fahrt vor dem eigentlichen Ziel (danach zu Fuß): Fußweg zur Ankunft dazurechnen
  const finalDelay = lostTransfer || legCancel ? null : Math.round((last.arr.rt + (last.walkEnd || 0) * MIN - bookedArr) / MIN);
  // Deutlich später: nicht grün. Nach „Übernehmen“ zählt der neue Plan – die Verspätung gegenüber der alten Buchung hast du bewusst gewählt
  const planDelay = lostTransfer || legCancel ? null : Math.round((last.arr.rt - last.arr.plan) / MIN);
  const lateRef = trip.state?.origArr && planDelay != null && finalDelay != null ? Math.min(planDelay, finalDelay) : finalDelay;
  if (status === "OK" && phase !== "done" && ((lateRef ?? 0) >= 10 || (phase === "before" && first.dep.delay >= 10))) status = "WATCH";
  // Zugbindung aufgehoben nur durch echte Störungen: Ausfall, verpasster Anschluss oder ≥ 20 Min. Verspätung der Züge selbst.
  // Ein freiwillig gewählter späterer Plan zählt nicht (Verspätung gegen den eigenen Fahrplan messen, nicht gegen die gebuchte Ankunft).
  // War die Bindung beim Wechsel schon aufgehoben, bleibt das so.
  const realDelay = Math.round((last.arr.rt - last.arr.plan) / MIN);
  // DB: aufgehoben bei Ausfall, absehbar verpasstem Anschluss (auch nur geschätzt) oder ≥ 20 Min. Verspätung
  const absehbar = openTransfers.some(t => t.gap < 0);
  const zbLifted = trip.ticket === "spar" && (!!trip.state?.zbAt || (legs.some(isFV) && (!!lostTransfer || absehbar || !!legCancel || realDelay >= 20)));
  const zbWhy = !zbLifted ? null : trip.state?.zbAt ? trip.state.zbWhy || null : legCancel ? "Zugausfall" : lostTransfer || absehbar ? "absehbar verpasster Anschluss" : "Verspätung ab 20 Min.";
  const v = { zbWhy, status, phase: missed != null && phase === "done" ? "enroute" : phase, legs, transfers, current, finalDelay: missed != null ? null : finalDelay, planDelay: missed != null ? null : planDelay, adopted: !!trip.state?.origArr, bookedArr, zbLifted, legCancel: legCancel ? legCancel.i : null, missed };
  Object.assign(v, headline(v, trip, now));
  v.next = missed != null ? { kind: "missed", label: legs[missed].label, station: legs[missed].dep.name, at: legs[missed].dep.rt, i: missed } : nextStep(v, now);
  return v;
}

// Der eine nächste Schritt für den Reisenden: einsteigen, umsteigen, aussteigen
export function nextStep(v, now = Date.now()) {
  const { legs, transfers } = v;
  if (v.phase === "done") return null;
  for (let i = 0; i < legs.length; i++) {
    const l = legs[i], before = transfers[i - 1];
    // Anschluss verpasst oder fällt aus: kein „Umsteigen in …“ mehr, sondern Hinweis auf Alternativen
    if (i > 0 && before?.status === "LOST" && now >= legs[i - 1].arr.rt - MIN) {
      return { kind: "lost", at: before.arrRt, station: before.at, label: before.toLabel, cancelled: before.reason === "cancel", lat: legs[i - 1].arr.lat, lon: legs[i - 1].arr.lon };
    }
    // Bus/Tram laut Live-Position noch nicht da (die Zeit an der Haltestelle hinkt oft hinterher): weiter „Einsteigen“, nicht schon „Aussteigen“
    const coming = !!(l.pos && !l.pos.est && l.pos.away > 0 && !l.dep.cancelled && now >= l.dep.rt - MIN / 2 && now - l.dep.rt < 20 * MIN);
    if (now < l.dep.rt - MIN / 2 || coming) {                       // noch nicht eingestiegen
      return { i, kind: i === 0 ? "board" : "change", ...(i === 0 && l.walkFrom?.min ? { leave: l.dep.rt - l.walkFrom.min * MIN, walkFrom: l.walkFrom } : {}), mode: l.mode, at: coming ? now : l.dep.rt, ...(coming ? { overdue: true } : {}), plan: l.dep.plan, delay: l.dep.delay, label: l.label, station: l.dep.name,
        platform: l.dep.platform, platformChanged: !isStreet(l) && !!(l.dep.platformPlan && l.dep.platform && l.dep.platformPlan !== l.dep.platform), platformPlan: l.dep.platformPlan,
        cancelled: l.dep.cancelled, from: i > 0 ? { platform: legs[i - 1].arr.platform, gap: transfers[i - 1]?.gap, name: legs[i - 1].arr.name, lat: legs[i - 1].arr.lat, lon: legs[i - 1].arr.lon } : null,
        dest: l.arr.endsAt ? l.arr.endsAt.name : l.arr.name, ...(l.arr.endsAt ? { endsAt: l.arr.endsAt } : {}), lat: l.dep.lat, lon: l.dep.lon, ...(l.pos?.away != null ? { pos: l.pos } : {}), ...(l.dep.sp ? { sp: l.dep.sp } : {}), ...(l.dep.occ ? { occ: l.dep.occ } : {}), ...(l.dep.nx ? { nx: l.dep.nx } : {}) };
    }
    if (l.arr.endsAt && !l.dep.cancelled && now < l.arr.endsAt.at + MIN) {   // Teilausfall: der Zug endet vorher – dort aussteigen
      return { i, depAt: l.dep.rt, kind: "ride-end", at: l.arr.endsAt.at, label: l.label, station: l.arr.endsAt.name, guess: l.arr.endsAt.guess, skipped: l.arr.name, boarded: now >= l.dep.rt - MIN / 2 };
    }
    if (now < l.arr.rt + MIN) {                            // unterwegs in diesem Zug
      const t = transfers[i];
      const nx = legs[i + 1];
      return { i, depAt: l.dep.rt, kind: t ? "ride-change" : "ride-arrive", at: l.arr.rt, plan: l.arr.plan, delay: l.arr.delay, label: l.label, station: l.arr.name, lat: l.arr.lat, lon: l.arr.lon,
        platform: l.arr.platform, cancelled: l.arr.cancelled, ...(l.pos?.toGo != null ? { pos: l.pos } : {}), then: t ? { label: t.toLabel, at: t.depRt, delay: nx.dep.delay, platform: t.depPl, gap: t.gap, station: nx.dep.name, lat: nx.dep.lat, lon: nx.dep.lon,
          platformChanged: !isStreet(nx) && !!(nx.dep.platformPlan && nx.dep.platform && nx.dep.platformPlan !== nx.dep.platform), mode: nx.mode, platformPlan: nx.dep.platformPlan, lost: t.status === "LOST", cancelled: nx.dep.cancelled } : null };
    }
  }
  return null;
}

const mins = m => (m === 1 ? "1 Min." : `${m} Min.`);
// „S Hohenzollerndamm (Berlin)“ und „Hohenzollerndamm“ sind derselbe Ort
const plainName = n => cleanName(n).replace(/^(S\+U|S|U)\s+/i, "").replace(/\s*\([^)]*\)\s*$/, "").replace(/[^a-zäöüß0-9]/gi, "").toLowerCase();
// Bus/Tram/Fähre halten an Steigen, nicht an Gleisen – und deren Positionswechsel sind keine Meldung wert
// Richtiges Wort fürs Verkehrsmittel: „Zug“, „Bus“, „Tram“, „U-Bahn“, „Fähre“ (mit passendem Artikel)
export const vehicle = l => { const m = String(l?.mode || ""), lb = String(l?.label || "").trim();
  if (/FERRY/i.test(m) || /^Fähre\b/i.test(lb)) return { n: "Fähre", fest: "Feste Fähre", dein: "deine Fähre" };
  if (/TRAM/i.test(m) || /^(Tram|STR)\b/i.test(lb)) return { n: "Tram", fest: "Feste Tram", dein: "deine Tram" };
  if (/SUBWAY|METRO/i.test(m) || /^U\s?\d/i.test(lb)) return { n: "U-Bahn", fest: "Feste U-Bahn", dein: "deine U-Bahn" };
  if (/BUS|COACH/i.test(m) || /^(Bus|ALT|AST)\b/i.test(lb)) return { n: "Bus", fest: "Fester Bus", dein: "deinen Bus" };
  return { n: "Zug", fest: "Fester Zug", dein: "deinen Zug" }; };
export const isStreet = l => /BUS|TRAM|COACH|FERRY/i.test(l?.mode || "") || /^(Bus|Tram|STR|Fähre|ALT|AST)\b/i.test(String(l?.label || "").trim());
export const platWord = (l, p) => (!p ? "" : isStreet(l) ? `Steig ${String(p).replace(/^(Pos\.?|Position|Steig|Bstg\.?)\s*/i, "")}` : `Gleis ${p}`);
// „In Leipzig Hbf nur 4 Min. zum Umsteigen (Gleis 12 → 10).“ bzw. mit Fußweg zu einem anderen Halt
function xferText(t, amount) {
  const other = t.depAt && cleanName(t.depAt) !== t.at && !t.samePlace;
  const a = platWord(t.fromLeg, t.arrPl), d = platWord(t.toLeg, t.depPl);
  const pl = a && d ? ` (${a} → ${d})` : d ? ` (weiter von ${d})` : "";
  // Fußweg zu einer anderen Haltestelle: Zeit und Gehzeit getrennt nennen („nur 3 Min., zu Fuß ca. 4 Min.“) – nie „3 Min., davon 4 zu Fuß“
  return other ? `Von ${t.at} zu ${cleanName(t.depAt)}: ${amount}${t.walk ? `, zu Fuß brauchst du ca. ${mins(t.walk)}` : " inklusive Fußweg"}${pl}.`
    : `In ${t.at} ${amount} zum Umsteigen${pl}.`;
}
const at = (s, ms, leg) => `${hm(ms)}${s.platform ? `, ${platWord(leg, s.platform)}` : ""}`;

export function headline(v, trip, now = Date.now()) {
  const { legs, transfers, phase } = v, last = legs[legs.length - 1];
  // Tür zu Tür: Ankunft an der Zieladresse (Haltestelle + Fußweg), sonst an der Haltestelle
  const zW = last.walkTo ? (last.walkEnd || 0) * MIN : 0, zAt = last.arr.rt + zW, zName = last.walkTo?.name || last.arr.name;
  const open = transfers.filter(t => t.status !== "DONE"), first = open[0];
  // Die Überschrift erklärt immer die Farbe: zählt der schlimmste offene Umstieg, nicht nur der nächste
  const next = open.reduce((w, t) => (SEV[t.status] > SEV[w.status] || (SEV[t.status] === SEV[w.status] && SEV[t.status] >= SEV.RISK && t.gap < w.gap) ? t : w), first);
  const later = !!next && next !== first;   // das Problem liegt erst bei einem späteren Umstieg
  const arrive = v.finalDelay == null ? "" : `Ankunft ${zName} ca. ${hm(zAt)}${v.finalDelay >= 3 ? ` (${v.finalDelay} Min. später)` : ""}.`;
  if (v.missed != null) { const l = legs[v.missed]; return { title: `${l.label} verpasst`, sub: `Ab ${cleanName(l.dep.name)}. Deine Möglichkeiten stehen unter „So kommst du jetzt weiter“.` }; }
  if (phase === "done") return { title: "Angekommen", sub: `${last.arr.name} um ${hm(last.arr.rt)}.` };
  if (v.legCancel != null) { const l = legs[v.legCancel];
    // Teilausfall: losgefahren, aber die Ankunft ist gestrichen – der Zug endet vorher
    if (l.arr.cancelled && !l.dep.cancelled) { const end = trip.obs?.[v.legCancel]?.end, before = now < l.dep.rt;   // noch am Bahnsteig oder schon unterwegs?
      const short = n => cleanName(n).replace(/^(S\+U|S|U)\s+/, "").replace(/\s*\(Berlin\)$/, ""), E = end?.name ? short(end.name) : "", at = end?.name ? ` (an ca. ${hm(Date.parse(end.rt || end.plan))})` : "";
      // Endpunkt nur angenommen (gemeldet ist nur „Ankunft gestrichen“): höchstens bis zum Halt davor
      if (end?.name && end.guess) return { title: `${l.label} fährt höchstens bis ${E}`, sub: `${before ? "Steig ein und steig" : "Steig"} spätestens in ${E} aus${at}. Hält ${l.label} schon vorher endgültig, steig dort aus – deine Möglichkeiten ab ${E} stehen gleich darunter.` };
      if (end?.name) return { title: `${l.label} endet schon in ${E}`, sub: `${before ? "Steig ein und fahr bis" : "Steig in"} ${E}${before ? "" : " aus"}${at}. Bis ${l.arr.name} fährt ${l.label} nicht – deine Möglichkeiten ab ${E} stehen gleich darunter.` };
      return { title: `${l.label} fährt nicht bis ${l.arr.name}`, sub: `Die Ankunft in ${l.arr.name} ist gestrichen, wo ${l.label} vorher endet, ist noch nicht gemeldet. Nimm am besten eine der Möglichkeiten gleich darunter${before ? "" : " – oder bleib drin und achte auf die Durchsagen"}.` }; }
    return { title: `${l.label} fällt aus`, sub: `Zwischen ${l.dep.name} und ${l.arr.name}. Deine Möglichkeiten stehen gleich darunter – die empfohlene ist markiert.` }; }
  if (next?.status === "LOST" && next.toMust) return { title: `${vehicle(next.toLeg).fest} ${next.toLabel} in Gefahr`, sub: next.reason === "cancel" ? `${next.toLabel} fällt aus.` : `${next.fromLabel} kommt in ${next.at} erst ${hm(next.arrRt)} an, ${next.toLabel} fährt ${hm(next.depRt)}.` };
  if (next?.status === "LOST" && now > next.depRt && next.reason !== "cancel") return { title: `Anschluss in ${next.at} verpasst`, sub: `${next.toLabel} ist schon weg. Deine Möglichkeiten stehen unter „So kommst du jetzt weiter“.` };
  if (next?.status === "LOST") return { title: `Anschluss in ${next.at} klappt nicht`, sub: next.reason === "cancel" ? `${next.toLabel} in ${next.at} fällt aus.` : `${next.fromLabel} kommt in ${next.at} erst ${hm(next.arrRt)} an, ${next.toLabel} fährt ${hm(next.depRt)}.` };
  if (next?.status === "RISK" && next.gap >= 0 && next.walk > 0 && next.gap < next.walk && next.gap < next.planGap) return { title: next.toMust ? `${vehicle(next.toLeg).fest} ${next.toLabel} klappt wohl nicht` : `Anschluss in ${next.at} klappt wohl nicht`,
    sub: `Nach der aktuellen Verspätung bleiben in ${next.at} nur ${mins(next.gap)} – der Weg zu ${next.toLabel} dauert ca. ${mins(next.walk)} zu Fuß. Deine Möglichkeiten stehen darunter.` };
  if (next?.status === "RISK" && next.gap < 0) return { title: next.toMust ? `${vehicle(next.toLeg).fest} ${next.toLabel} klappt wohl nicht` : `Anschluss in ${next.at} klappt wohl nicht`,
    sub: `Nach der aktuellen Verspätung kommst du in ${next.at} ca. ${mins(-next.gap)} nach der Abfahrt von ${next.toLabel} an. Das kann sich noch ändern – deine Möglichkeiten stehen darunter.` };
  // „8 Min. (Gleis 4 → Gleis 11), etwas weniger als deine 10 Min.“ – ohne den Ort doppelt zu nennen
  const ownNote = t => (t.own > 0 && t.gap < t.own ? `, etwas weniger als deine ${mins(t.own)}` : "");
  const end = x => (x.endsWith(".") ? x : x + ".");
  const short = t => { const x = xferText(t, `nur ${mins(t.gap)}`).replace(/\.$/, "");
    return x.startsWith("In ") ? ": " + end(x.replace(/^In .+? nur /, "nur ").replace(" zum Umsteigen", "") + ownNote(t)) : ". " + end(x + ownNote(t)); };
  const sofar = later ? `Der Umstieg in ${first.at} passt. ` : "";
  if (next?.status === "RISK" && next.easy) return { title: `Umstieg in ${next.at} wird knapp`, sub: `${sofar}Umstieg in ${next.at}${short(next)} Klappt's nicht, kommt gleich ${(n => (n === "Bus" ? "der nächste Bus" : n === "Zug" ? "die nächste S-Bahn" : `die nächste ${n}`))(vehicle(next.toLeg).n)} – ich behalte das im Blick.` };
  if (next?.status === "RISK") return { title: next.toMust ? `${vehicle(next.toLeg).fest} ${next.toLabel} gefährdet` : `Anschluss in ${next.at} gefährdet`,
    sub: `${sofar}Umstieg in ${next.at}${short(next)} Ich behalte das im Blick.` };
  if (next?.status === "WATCH") return { title: later ? "Noch läuft alles nach Plan" : `Umstieg in ${next.at} wird knapp`,
    sub: `${later ? "Aber der" : "Der"} Umstieg in ${next.at} könnte knapp werden${short(next)} Ich behalte das im Blick.` };
  // Kein Umstiegsproblem – aber ehrlich sagen, wenn es am Ziel später wird
  const d = v.finalDelay ?? 0;
  // Vor der Abfahrt zählt zuerst, wann es losgeht: „Abfahrt 22 Min. später“ – nie „nach Plan“, wenn der erste Zug spät ist
  const f0 = legs[0].dep, depLate = phase === "before" && f0.delay >= 3 ? f0.delay : 0;
  // Neuer Plan übernommen und der läuft: so sagen – die spätere Ankunft gegenüber der alten Buchung nur als Info
  if (v.adopted && Math.abs(v.planDelay ?? 0) < 3 && !depLate) {
    const info = d >= 3 ? `Ankunft ${zName} ca. ${hm(zAt)} – ${mins(d)} später als ursprünglich gebucht (${hm(v.bookedArr)}).` : `Ankunft ${zName} ca. ${hm(zAt)}.`;
    return { title: "Neuer Plan läuft", sub: `${info}${next ? ` Dein Umstieg in ${next.at} klappt, ${mins(next.gap)} Zeit.` : ""}` };
  }
  const title = depLate && depLate >= d ? `Abfahrt ${depLate} Min. später` : d >= 10 ? `Ca. ${d} Min. später am Ziel` : d >= 3 ? (phase === "before" ? `Ankunft ca. ${d} Min. später` : `Läuft – ca. ${d} Min. später`) : d <= -3 ? (phase === "before" ? `Ankunft ca. ${-d} Min. früher` : `Läuft – ca. ${-d} Min. früher am Ziel`) : "Alles läuft nach Plan";
  const late = d >= 3 || d <= -3 ? `Ankunft ${zName} ca. ${hm(zAt)} statt ${hm(v.bookedArr)}.` : "";
  if (phase === "before") { const f = legs[0].dep; return { title, sub: `Abfahrt ${f.name} ${at(f, f.rt, legs[0])}${f.delay >= 3 ? ` statt ${hm(f.plan)}` : ""}. ${next ? `Umstieg in ${next.at} mit ${mins(next.gap)} Zeit.` : ""} ${late || (depLate ? `Am Ziel ca. ${hm(zAt)}${d >= 3 ? ` (${d} Min. später als geplant)` : " – wie geplant"}.` : "")}`.replace(/\s+/g, " ").trim() }; }
  if (next) return { title, sub: `${late} Dein Umstieg in ${next.at} klappt, ${mins(next.gap)} Zeit.`.trim() };
  return { title, sub: late || arrive || `Ziel ${last.arr.name}.` };
}

// ---------- „Heute nicht mehr“: die beste Möglichkeit bedeutet eine Übernachtung oder Ankunft erst am nächsten Tag ----------
const bDay = ms => new Date(ms).toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" });
const T0 = x => (typeof x === "number" ? x : Date.parse(x));
// Übernachtung: ein Halt von mindestens 3 Std., in dem 3 Uhr nachts (Berliner Zeit) liegt
export function nightStop(a) {
  const L = a?.legs || [];
  for (let j = 0; j + 1 < L.length; j++) {
    const arr = T0(L[j].to.rt || L[j].to.plan), dep = T0(L[j + 1].from.rt || L[j + 1].from.plan);
    const hm0 = new Intl.DateTimeFormat("de-DE", { timeZone: "Europe/Berlin", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(arr)).split(":").map(Number);
    const to3 = (180 - (hm0[0] * 60 + hm0[1]) + 1440) % 1440;   // Minuten bis 3 Uhr nachts (Berlin)
    if (dep - arr >= 180 * MIN && arr + to3 * MIN <= dep) return { at: String(L[j].to.name || "").replace(/\s*\(tief\)$/i, ""), arr, dep };
  }
  return null;
}
// Alle gefundenen Möglichkeiten führen über die Nacht (oder kommen erst einen Tag später an als geplant)
export function overnight(alts, planArr) {
  const xs = (alts || []).filter(a => a.legs?.length && a.arr);
  return xs.length > 0 && xs.every(a => nightStop(a) || (Number.isFinite(planArr) && bDay(T0(a.arr)) > bDay(planArr) && T0(a.arr) - planArr > 3 * 3600e3));
}
// Ziel für Sätze wie „Heute kommst du nicht mehr nach …“: die Ankunft des letzten Zugs (nicht die U-Bahn-Station danach)
const LOCAL = l => /SUBURBAN|SUBWAY|METRO|TRAM|BUS|COACH|FERRY/.test(l.mode || "") || /^(S|U|STR|Tram|Bus|Fähre)\s?\d*\b/i.test(String(l.label || ""));
export const destName = legs => { const l = [...legs].reverse().find(x => !LOCAL(x)) || legs[legs.length - 1]; return String((l.arr || l.to).name || "").replace(/\s*\(tief\)$/i, ""); };

// ---------- Meldungen: Unterschied zwischen letztem bestätigtem Zustand und jetzt ----------
// state (gespeichert): { tr: [{ conf, pend, pn, sent }], legC: {i: true}, pl: {key: platform}, start: delay, rem: {i: true}, zb, alt: {i: [...]} }
export function diff(trip, v, prev = {}, now = Date.now()) {
  const st = { tr: [], legC: { ...(prev.legC || {}) }, pl: { ...(prev.pl || {}) }, start: prev.start ?? null, rem: { ...(prev.rem || {}) }, zb: !!prev.zb, alt: prev.alt || {}, warned: !!prev.warned };
  const msgs = [], tag = k => `${trip.id}-${k}`;
  const zL = v.legs[v.legs.length - 1], ref = zL.arr.rt + (zL.walkEnd || 0) * MIN, spar = trip.ticket === "spar" && !v.zbLifted;   // an der Haustür (wie die Möglichkeiten)
  // Zugbindung höchstens einmal erwähnen – zusammen mit dem Grund
  const zbNote = () => (trip.ticket === "spar" && v.zbLifted && !st.zb ? ((st.zb = true), " Deine Zugbindung ist damit voraussichtlich aufgehoben.") : "");
  const lostK = v.transfers.findIndex(t => t.status === "LOST");

  // Ausfall einer Teilstrecke – sofort
  v.legs.forEach(l => {
    if ((l.dep.cancelled || l.arr.cancelled) && !st.legC[l.i] && l.arr.rt > now - 5 * MIN) {
      st.legC[l.i] = true; st.warned = true;
      const alt = altText(st.alt[l.i] || st.alt[l.i - 1], ref, spar, v.legs[Math.max(0, v.current)]?.label, v.transfers[l.i] || v.transfers[l.i - 1], now);
      const none = " Ich suche dir die nächsten Möglichkeiten – tippe hier, um sie zu sehen.";
      // Teilausfall: der Zug fährt, kommt aber nicht bis zum Umstieg – das sagen, nicht „fällt aus“ (wer drin sitzt, erschrickt sonst)
      const part = l.arr.cancelled && !l.dep.cancelled, E = l.arr.endsAt;
      msgs.push(part ? { title: `❌ ${l.label} kommt nicht bis ${l.arr.name}`, body: `${E ? `${E.guess ? "Steig spätestens" : "Steig"} in ${E.name} aus (an ca. ${hm(E.at)}).` : "Wo die Fahrt vorher endet, ist noch nicht gemeldet."}${alt || none}${zbNote()}`, tag: tag(`c${l.i}`), urgent: true }
        : { title: `❌ ${l.label} fällt aus`, body: `${l.dep.name} → ${l.arr.name}.${alt || none}${zbNote()}`, tag: tag(`c${l.i}`), urgent: true });
    }
  });

  // Umstiege mit Hysterese: Verschlechterung/Verbesserung erst nach zwei gleichen Messungen (Ausfall sofort)
  v.transfers.forEach((t, k) => {
    const p = prev.tr?.[k] || { conf: "OK", pend: null, pn: 0, sent: null };
    let s = { ...p };
    if (t.status === "DONE") s = { ...p, conf: "DONE", pend: null, pn: 0 };
    else if (t.status === p.conf) s.pend = null, s.pn = 0;
    else if (t.reason === "cancel" || (t.status === p.pend && p.pn + 1 >= 2)) s.conf = t.status, s.pend = null, s.pn = 0;
    else s.pend = t.status, s.pn = t.status === p.pend ? p.pn + 1 : 1;
    if (s.conf !== p.conf && s.conf !== "DONE") {
      // Vor der Abfahrt, noch ohne Live-Daten: keinen Ersatz vorschlagen – dann passt man die Fahrt über „Ändern“ an
      const planOnly = now < v.legs[0].dep.rt && v.legs.every(l => !l.dep.live && !l.arr.live);
      const alt = planOnly ? " Über „Ändern“ kannst du eine andere Fahrt wählen." : altText(st.alt[k], ref, spar, now < v.legs[0].dep.rt ? v.legs[0].label : v.legs[k].label, t, now);
      const night = s.conf === "LOST" && overnight(st.alt[k], v.bookedArr);
      if ((s.conf === "RISK" || s.conf === "LOST") && s.sent !== s.conf && !(s.conf === "LOST" && t.reason === "cancel" && (st.legC[k] || st.legC[k + 1]))) {
        if (night) s.night = true;
        const swa = s.conf === "RISK" && t.gap >= 0 ? (st.alt[k] || []).filter(a => sameWay(trip, k, a)).sort((x, y) => T(x.dep) - T(y.dep))[0] : null;
        const swD = swa?.arr ? Math.round((T(swa.arr) - ref) / MIN) : null, swPl = swa?.depPl ? (t.depPl && String(swa.depPl) === String(t.depPl) ? (isStreet(t.toLeg) ? "gleicher Steig" : "gleiches Gleis") : platWord(t.toLeg, swa.depPl)) : "";
        msgs.push(night ? nightMsg(t, v, tag(`t${k}`)) : swa && p.sent !== "LOST"
          // Knapp, aber der nächste fährt denselben Weg: nichts zu entscheiden – kurz sagen, was passiert, wenn es nicht klappt
          ? { title: `⚠️ Umstieg in ${shortName(t.at)} wird knapp`, body: `Nur ${mins(t.gap)} für ${t.toLabel} um ${hm(t.depRt)}. Klappt's nicht: ${hm(T(swa.dep))}${swPl ? `, ${swPl}` : ""}${swD >= 2 ? ` – ${swD} Min. später da` : ""}. Du musst nichts tun.`, tag: tag(`t${k}`), silent: true }
          : s.conf === "LOST"
          ? { title: t.toMust ? `❌ ${vehicle(t.toLeg).fest} ${t.toLabel} nicht mehr erreichbar` : `❌ Anschluss in ${shortName(t.at)} klappt nicht`, body: `${t.reason === "cancel" ? `${t.toLabel} fällt aus.` : `${t.fromLabel} kommt erst ${hm(t.arrRt)} an, ${t.toLabel} fährt schon ${hm(t.depRt)}.`}${alt || " Ich suche eine andere Verbindung."}${zbNote()}`, tag: tag(`t${k}`), urgent: true }
          : { title: p.sent === "LOST" ? `↩️ Anschluss in ${shortName(t.at)} vielleicht doch noch möglich` : t.gap < 0 ? `⚠️ Anschluss in ${shortName(t.at)} klappt wohl nicht` : t.toMust ? `⚠️ ${vehicle(t.toLeg).fest} ${t.toLabel} gefährdet` : `⚠️ Umstieg in ${shortName(t.at)} wird knapp`,
            body: `${t.gap >= 0 ? `Nur noch ${mins(t.gap)} zum Umsteigen` : `Nach der aktuellen Verspätung ca. ${mins(-t.gap)} zu spät – das kann sich noch ändern`}${t.arrPl && t.depPl ? ` (${platWord(t.fromLeg, t.arrPl)} → ${platWord(t.toLeg, t.depPl)})` : ""}.${alt || " Ich behalte das im Blick."}`, tag: tag(`t${k}`), urgent: true });
        if (!p.sent) msgs[msgs.length - 1].lead = Math.round(((t.arrRt ?? t.depRt) - now) / MIN);   // erste Warnung: so viele Min. vor dem Umstieg (Statistik)
        s.sent = s.conf; st.warned = true;   // für „Hat dir Umstiegsheld heute geholfen?“ nach der Ankunft
      } else if ((s.conf === "OK" || s.conf === "WATCH") && (p.sent === "RISK" || p.sent === "LOST")) {
        msgs.push({ title: `✅ Umstieg in ${shortName(t.at)} klappt wieder`, body: `${mins(t.gap)} zum Umsteigen: weiter mit ${t.toLabel} um ${hm(t.depRt)}${t.depPl ? ` von ${platWord(t.toLeg, t.depPl)}` : ""}. Du musst nichts tun.`, tag: tag(`t${k}`), silent: true });
        s.sent = null;
      }
    }
    // Erst später klar (Möglichkeiten gefunden): heute geht es nicht mehr – einmal deutlich sagen, ersetzt die vorige Meldung
    if (s.conf === "LOST" && s.sent === "LOST" && !s.night && overnight(st.alt[k], v.bookedArr)) { s.night = true; msgs.push(nightMsg(t, v, tag(`t${k}`))); }
    st.tr[k] = s;
  });

  // Gleiswechsel beim Einsteigen – erst, wenn die Abfahrt weniger als 90 Min. entfernt ist
  v.legs.forEach(l => {
    const d = l.dep, key = `d${l.i}`, known = st.pl[key] ?? d.platformPlan;
    if (!d.platform || d.cancelled || d.rt < now || d.rt - now > 90 * MIN) return;
    if (known && d.platform !== known && !isStreet(l)) msgs.push({ title: `🔀 Gleiswechsel: ${l.label}`, body: `In ${d.name} jetzt Gleis ${d.platform} (statt ${known}), Abfahrt ${hm(d.rt)}.`, tag: tag(key), urgent: true });
    st.pl[key] = d.platform;
  });

  // Verspätete Abfahrt vor Reisebeginn
  const f = v.legs[0].dep;
  if (v.phase === "before" && !f.cancelled && f.rt - now < 3 * 3600e3) {
    const d = f.delay, last = st.start ?? 0;
    if ((d >= 10 && Math.abs(d - last) >= 10) || (last >= 10 && d < 5)) {
      msgs.push(d >= 10
        ? { title: `🚆 ${v.legs[0].label} startet später`, body: `Abfahrt ${f.name} ca. ${hm(f.rt)} statt ${hm(f.plan)} (${d} Min. später)${f.platform ? `, ${platWord(v.legs[0], f.platform)}` : ""}.`, tag: tag("start") }
        : { title: `🚆 ${v.legs[0].label} wieder fast pünktlich`, body: `Abfahrt ${f.name} ca. ${hm(f.rt)}.`, tag: tag("start"), silent: true });
      st.start = d;
    }
  }

  // Erinnerung kurz vor dem Aussteigen – im selben Format wie die Ansage in der App: wo, wann, dann was.
  // So kann man das Handy weglegen (Thomas, 16.12.: „… da ich noch nen Podcast hören will“). Ankunftsgleis ist egal.
  v.legs.forEach((l, i) => {
    const left = l.arr.rt - now;
    if (st.rem[i] || l.arr.cancelled || left > 4 * MIN || left < -2 * MIN || now < l.dep.rt) return;
    if (lostK >= 0 && i > lostK) return;                          // Teilstrecken nach einem verpassten Anschluss fährst du nicht
    st.rem[i] = true;
    const t = v.transfers[i], nx = v.legs[i + 1], where = shortName(l.arr.name);
    msgs.push(t?.status === "LOST"
      ? { title: `Gleich aussteigen: ${where}`, body: `${t.reason === "cancel" ? `Dein Anschluss ${t.toLabel} fällt aus.` : `Dein Anschluss ${t.toLabel} klappt nicht.`} In der App siehst du, wie du weiterkommst.`, tag: tag(`r${i}`), urgent: true }
      : t
      ? { title: `Gleich aussteigen: ${where}`, body: `An ${hm(l.arr.rt)}. Dann ${t.toLabel}${nx?.dir ? ` ${ringDir(nx, nx.dir) || shortName(nx.dir)}` : ""}${t.depPl ? ` · ${platWord(t.toLeg, t.depPl)}` : ""} · ${hm(t.depRt)} (${mins(Math.max(0, t.gap))} Zeit)${t.samePlace ? "" : ` ab ${shortName(t.depAt)}`}.`, tag: tag(`r${i}`), urgent: true }
      : { title: `Gleich aussteigen: ${where}`, body: `An ${hm(l.arr.rt)}.${l.walkTo?.name ? ` Dann ca. ${mins(l.walkEnd || +l.walkTo.min || 1)} zu Fuß zum Ziel.` : " Du bist da."}`, tag: tag(`r${i}`), urgent: true });
  });

  // Zugbindung (nur Sparpreise), einmal
  if (v.zbLifted && !st.zb && lostK < 0 && v.legCancel == null) {
    st.zb = true;
    const late = v.transfers.find(t => t.status !== "DONE" && t.gap < 0), d = v.finalDelay ?? 0;
    const why = late ? `Dein Anschluss in ${late.at} klappt voraussichtlich nicht.` : d >= 20 ? `Du kommst ca. ${d} Min. später an.` : "";
    if (why) msgs.push({ title: "🎫 Zugbindung voraussichtlich aufgehoben", body: `${why} Nach den DB-Regeln darfst du dann auch einen anderen Zug nehmen. Angaben ohne Gewähr.`, tag: tag("zb") });
  }
  return { state: st, msgs: msgs.map(m => ({ ...m, body: m.body.replace(/\.\./g, ".") })) };
}

function nightMsg(t, v, tg) {
  return { title: `🌙 Heute kommst du nicht mehr nach ${destName(v.legs)}`, body: `${t.reason === "cancel" ? `${t.toLabel} fällt aus` : `Anschluss in ${t.at} klappt nicht`}, und heute fährt nichts Brauchbares mehr. Tippe, um zu wählen, wie es weitergeht.`, tag: tg, urgent: true };
}
// Kurzer Vorschlag für Meldungen: was tun, wann am Ziel, Unterschied zum Plan
// Welche Möglichkeit die App als „empfohlen“ zeigt – Meldung und Anzeige sollen dasselbe sagen:
// nicht abgefahren, machbar, besser als der Plan (früher am Ziel, mehr Umstiegszeit, Teilstrecke oder Plan geplatzt), dann früheste Ankunft
export function pickAlt(alts, tr, planArr, now = Date.now()) {
  const pg = tr?.gap != null ? Math.round(tr.gap) : null, lost = tr?.status === "LOST";
  const ok = (alts || []).filter(a => a.kind !== "asplanned" && a.watch?.ok !== false && !a.watch?.cancelled && !(a.dep && T(a.dep) - (a.walkStart || 0) * MIN < now - MIN && a.kind !== "stay")
    && (lost || pg == null || pg < 0 || !!a.reach || (a.watch?.minGap ?? a.minGap ?? 99) > pg + 1 || (Number.isFinite(planArr) && T(a.arr || a.dep) < planArr - 2 * MIN)));
  const val = a => T(a.arr || a.dep) - (a.kind === "stay" ? 5 * MIN : 0);
  const roomy = ok.filter(a => (a.watch?.minGap ?? a.minGap ?? 99) >= 3);
  return (roomy.length ? roomy : ok).sort((x, y) => val(x) - val(y))[0] || null;
}
export function altText(alts, refArr, spar = false, curLabel = "", tr = null, now = Date.now()) {
  if (!alts?.length) return "";
  const a = pickAlt(alts, tr, refArr, now);
  if (!a) return "";
  const d = Number.isFinite(refArr) && a.arr ? Math.round((T(a.arr) - refArr) / MIN) : null;
  const delta = d == null ? "" : d <= -2 ? ` – ${d * -1} Min. früher` : d >= 2 ? ` – ${d} Min. später` : " – etwa gleich";
  // Sitzt man schon im vorgeschlagenen Zug (gleicher Zug, nur weiter), heißt es „sitzen bleiben“
  // „sitzen bleiben“ nur, wenn es wirklich dasselbe Fahrzeug ist, in dem du schon sitzt
  const what = a.kind === "stay" ? `im ${a.label} sitzen bleiben bis ${a.legs?.[0]?.to?.name ? String(a.legs[a.legs.length - 1].to.name).replace(/\s*\(Berlin\)/, "") : a.toName || "zum Ziel"}${a.walkEnd ? `, dann ${a.walkEnd} Min. zu Fuß` : ""}` : a.reach ? `ab ${a.at} ${hm(T(a.dep))} mit ${a.label.split(" → ")[0]}, so erreichst du ${a.label.split(" → ").pop()}`
    : `ab ${a.at} ${hm(T(a.dep))}${a.depPl ? ` (${platWord(a.legs?.[0] || { label: a.label }, a.depPl)})` : ""} mit ${a.label}${a.walkEnd ? `, dann ${a.walkEnd} Min. zu Fuß` : ""}`;
  return ` Vorschlag: ${what}${a.arr && !a.reach ? `, Ziel ca. ${hm(T(a.arr))}${delta}` : ""}.${spar && a.zb !== false ? " Achtung Sparpreis: Das ist ein anderer Fernzug – er gilt erst, wenn die Zugbindung aufgehoben ist." : ""}`;
}
