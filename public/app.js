// Reisebegleiter – App (Vanilla JS, ohne Pakete)
const $app = document.getElementById("app");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const hm = iso => new Date(iso).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" });
// Eine Symbolfamilie (24er Raster, Strich 1,8) für alle Bedienelemente – Emojis nur dort, wo Nutzer sie selbst wählen (Meine Orte)
const ICONS = {
  train: '<path d="M8 3h8a4 4 0 0 1 4 4v7a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V7a4 4 0 0 1 4-4z"/><path d="M4 10h16M12 3v7M9 17l-2 4M15 17l2 4M6.5 21h11"/>',
  tram: '<rect x="5" y="6" width="14" height="12" rx="3"/><path d="M5 12h14M9 3h6M12 3v3M8 21l1.5-3M16 21l-1.5-3"/>',
  bus: '<rect x="4" y="3" width="16" height="15" rx="3"/><path d="M4 11h16M8 18v3M16 18v3"/><circle cx="8" cy="14.5" r=".8"/><circle cx="16" cy="14.5" r=".8"/>',
  home: '<path d="M4 11l8-7 8 7v9H4z"/><path d="M10 20v-6h4v6"/>', plus: '<path d="M12 5v14M5 12h14"/>', repeat: '<path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/>',
  ticket: '<path d="M3 7a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v3a2 2 0 0 0 0 4v3a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-3a2 2 0 0 0 0-4z"/><path d="M14 6v2M14 11v2M14 16v2"/>',
  locate: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
  share: '<path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7"/><path d="M16 6l-4-4-4 4"/><path d="M12 2v13"/>',
  star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  cart: '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.5 12h12l2-8H6"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14 6l4 4"/>', trash: '<path d="M4 7h16M10 11v6M14 11v6"/><path d="M6 7l1 13h10l1-13"/><path d="M9 7V4h6v3"/>',
  more: '<circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  alt: '<path d="M4 8h14l-4-4"/><path d="M20 16H6l4 4"/>', swap: '<path d="M7 4v16M3 8l4-4 4 4"/><path d="M17 20V4M13 16l4 4 4-4"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>', moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  bed: '<path d="M3 19V6M3 15h18v4M21 15v-2a3 3 0 0 0-3-3h-7v5"/><circle cx="7" cy="11.5" r="1.8"/>', arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  warn: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/>', calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  walk: '<circle cx="13" cy="4" r="2"/><path d="M10 21l2-6 2 2v4M8 12l2-4 3 1 2 3h3M10 8l-2 4"/>', car: '<path d="M5 16v-5l2-5h10l2 5v5M3 16h18M7 16v2M17 16v2M5 11h14"/>',
  thumb: '<path d="M7 11v9H4v-9z"/><path d="M7 11l4-8a2 2 0 0 1 2 2v4h5a2 2 0 0 1 2 2.3l-1.2 7A2 2 0 0 1 16.8 20H7"/>',
  out: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>', refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>',
  back: '<path d="M19 12H5M11 6l-6 6 6 6"/>', sliders: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>', board: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9h6M7 13h10M7 17h4"/>', chevr: '<path d="M9 6l6 6-6 6"/>', check: '<path d="M5 12l4 4 10-10"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', pin: '<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
};
const ic = (n, cls = "") => `<svg class="ic${cls ? ` ${cls}` : ""}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ""}</svg>`;
// Verspätung ruhig zeigen: bis +3 grau, ab +4 orange; Rot bleibt für Ausfall und gefährdete Anschlüsse
const dCls = d => (d >= 4 ? "dly" : "dly0");
// Trefferliste: „+22 Min.“ statt „+22“ (Ina 19.12.: „ohne Einheit – Verspätung?“)
const dTagMin = d => dTag(d).replace(/>([+−]\d+)</, ">$1 Min.<");
const dTag = d => (d >= 1 ? ` <span class="${dCls(d)}" title="${d} Min. später">+${d}</span>` : d <= -2 ? ` <span class="dly0" title="${-d} Min. früher">−${-d}</span>` : "");
const MIN = 60e3;
const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
// Eingebauter Browser einer App (z. B. Link in der Instagram-Bio): kein „Zum Home-Bildschirm“, keine Mitteilungen, eigener Speicher
const INAPP = (() => { const u = navigator.userAgent;
  return /Instagram/i.test(u) ? "Instagram" : /FBAN|FBAV|FB_IAB|FBIOS/.test(u) ? "Facebook" : /musical_ly|BytedanceWebview|TikTok/i.test(u) ? "TikTok"
    : /LinkedInApp/i.test(u) ? "LinkedIn" : /Snapchat/i.test(u) ? "Snapchat" : /Pinterest/i.test(u) ? "Pinterest" : /\bLine\//.test(u) ? "LINE" : ""; })();

// ---------- Eigene Rückfragen statt der Browser-Fenster (kein Popup, wird nicht blockiert) ----------
// ask("Titel\n\nText", { ok, cancel, danger }) → Promise<boolean>; ohne cancel ist es ein reiner Hinweis
// ask("Name", { input: "Vorgabe" }) → Promise<string|null> (Eingabefeld statt Browser-prompt)
function ask(text, { ok = "OK", cancel = "Abbrechen", danger = false, input = null, alt = null } = {}) {
  return new Promise(res => {
    const [title, ...rest] = String(text).split("\n\n"), body = rest.join("\n\n");
    const prev = document.activeElement, wrap = document.createElement("div"), opened = Date.now();
    wrap.className = "dlg-wrap"; wrap.setAttribute("role", "presentation");
    wrap.innerHTML = `<div class="dlg" role="alertdialog" aria-modal="true" aria-labelledby="dlgT"${body ? ' aria-describedby="dlgB"' : ""}>
      <h2 id="dlgT">${esc(title)}</h2>${body ? `<p id="dlgB">${esc(body).replace(/\n/g, "<br>")}</p>` : ""}
      ${input != null ? `<input type="text" class="dlg-in" maxlength="40" value="${esc(input)}" aria-label="${esc(title)}">` : ""}
      <div class="dlg-btns${alt ? " three" : ""}">${cancel ? `<button class="btn mini quiet" data-no>${esc(cancel)}</button>` : ""}${alt ? `<button class="btn sec" data-alt>${esc(alt)}</button>` : ""}<button class="btn ${danger ? "danger-fill" : ""}" data-yes>${esc(ok)}</button></div></div>`;
    const inp = wrap.querySelector(".dlg-in");
    const done = v => { wrap.remove(); SCREEN_AT = Date.now(); document.removeEventListener("keydown", key, true); removeEventListener("popstate", pop); prev?.focus?.(); res(input != null ? (v ? inp.value.trim() : null) : v); };
    const key = e => {
      if (e.key === "Escape") { e.preventDefault(); done(false); }
      else if (e.key === "Enter" && inp && document.activeElement === inp) { e.preventDefault(); done(true); }
      else if (e.key === "Tab") {   // Fokus bleibt im Fenster
        const f = [...wrap.querySelectorAll("button, input")], k = f.indexOf(document.activeElement);
        e.preventDefault(); f[(k + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
      }
    };
    const pop = () => done(false);   // Handy-Zurück schließt die Rückfrage
    const fresh = () => Date.now() - opened < 300;   // Doppeltipp vom Knopf darunter nicht als Antwort werten
    wrap.addEventListener("click", e => { if (e.target === wrap && !fresh()) done(false); });
    wrap.querySelector("[data-yes]").onclick = () => { if (!fresh()) done(true); };
    wrap.querySelector("[data-no]")?.addEventListener("click", () => { if (!fresh()) done(false); });
    wrap.querySelector("[data-alt]")?.addEventListener("click", () => { if (!fresh()) done("alt"); });
    document.addEventListener("keydown", key, true); addEventListener("popstate", pop, { once: true });
    document.body.appendChild(wrap);
    (inp || wrap.querySelector("[data-no]") || wrap.querySelector("[data-yes]")).focus();   // sicherer Knopf vorausgewählt
    if (inp) inp.select();
  });
}
const alert = msg => ask(msg, { cancel: null });

// ---------- Gerät & Schnittstelle ----------
let AUTH = null;
try { AUTH = JSON.parse(localStorage.getItem("rb_auth") || "null"); } catch {}
// Name fürs Gerät in der Geräteliste („Android-Handy“, „iPhone“, „Windows-PC“ …)
function deviceLabel() {
  const ua = navigator.userAgent;
  if (/iPad/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) return "iPad";
  if (/iPhone|iPod/.test(ua)) return "iPhone";
  if (/Android/.test(ua)) return /Mobile/.test(ua) ? "Android-Handy" : "Android-Tablet";
  if (/Windows/.test(ua)) return "Windows-PC";
  if (/Macintosh/.test(ua)) return "Mac";
  if (/Linux|CrOS/.test(ua)) return "Computer";
  return "Gerät";
}
async function register() {
  const r = await fetch("/api/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ label: `${deviceLabel()}${typeof BROWSER === "string" && BROWSER !== "Browser" ? ` · ${BROWSER}` : ""}` }) });
  if (!r.ok) { const m = await r.json().catch(() => null); throw new Error(m?.error || "Anmeldung des Geräts fehlgeschlagen – bitte gleich noch einmal versuchen."); }
  AUTH = await r.json();
  try { localStorage.setItem("rb_auth", JSON.stringify(AUTH)); } catch {}
}
// Warte-Figur (Peter, 16.12.: „man sieht nicht, dass es lädt – glaubt, es hängt“): nur bei Abfragen, die du gerade selbst angestoßen hast
// (Tipp in den letzten 1,5 s), erst ab 0,5 s, abwechselnd Bus, Bahn und Tram, Text wird mit der Zeit ungeduldiger.
let LAST_TAP = 0, LD_N = 0, LD_T = null, LD_STEP = null, LD_WHO = 0;
document.addEventListener("pointerdown", () => { LAST_TAP = Date.now(); }, true);
document.addEventListener("keydown", e => { if (e.key === "Enter") LAST_TAP = Date.now(); }, true);
const WAIT_TXT = [[0, "Frage nach …"], [4000, "Die Verkehrsbetriebe brauchen heute etwas …"], [10000, "Noch einen Moment – ich bleib dran."]];
// Einfarbig (Peter): Bus, Bahn, Tram im Wechsel – rollt auf der Stelle, Räder drehen sich, Fahrtwind-Striche
function waitFig(k) {
  const W = "var(--card, #fff)", wheel = (x, y, r = 3.4) => `<g class="wv-wheel" style="transform-origin:${x}px ${y}px"><circle cx="${x}" cy="${y}" r="${r}" fill="currentColor"/><path d="M${x - r + 1} ${y}h${2 * r - 2}M${x} ${y - r + 1}v${2 * r - 2}" stroke="${W}" stroke-width="1"/></g>`;
  const wind = `<g class="wv-wind" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M2 14h6"/><path d="M0 20h8"/><path d="M3 26h5"/></g>`;
  const body = [
    // Bus: Kasten, Fensterband, Tür, zwei Räder
    `<rect x="12" y="6" width="44" height="24" rx="5" fill="currentColor"/><rect x="16" y="10" width="7" height="8" rx="1.5" fill="${W}"/><rect x="26" y="10" width="7" height="8" rx="1.5" fill="${W}"/><rect x="36" y="10" width="7" height="8" rx="1.5" fill="${W}"/><rect x="46" y="10" width="7" height="12" rx="1.5" fill="${W}"/>${wheel(21, 31)}${wheel(47, 31)}`,
    // Bahn: lange Wagen mit schräger Nase, Schiene
    `<path d="M10 8h36c5 0 9 4 11 9l1 4v7H10z" fill="currentColor"/><rect x="14" y="12" width="7" height="7" rx="1.5" fill="${W}"/><rect x="24" y="12" width="7" height="7" rx="1.5" fill="${W}"/><rect x="34" y="12" width="7" height="7" rx="1.5" fill="${W}"/><path d="M45 12h3c3 0 5 3 6 7h-9z" fill="${W}"/>${wheel(17, 30, 3)}${wheel(26, 30, 3)}${wheel(44, 30, 3)}${wheel(52, 30, 3)}`,
    // Tram: Stromabnehmer, rundere Form, kleine Räder
    `<path d="M30 6l6-5M36 1h8" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linecap="round"/><rect x="12" y="6" width="44" height="23" rx="9" fill="currentColor"/><rect x="17" y="10" width="8" height="9" rx="2" fill="${W}"/><rect x="28" y="10" width="8" height="9" rx="2" fill="${W}"/><rect x="39" y="10" width="8" height="9" rx="2" fill="${W}"/><rect x="49" y="11" width="4" height="12" rx="1.5" fill="${W}"/>${wheel(22, 30, 2.8)}${wheel(46, 30, 2.8)}`,
  ][k % 3];
  const rail = k % 3 ? `<path d="M6 35h56" stroke="currentColor" stroke-width="1.6"/>` : `<path d="M8 36h52" stroke="currentColor" stroke-width="1" opacity=".35"/>`;   // Schiene bzw. Straße bleibt liegen
  return `<svg class="wf" viewBox="0 -4 62 42" width="62" height="42" aria-hidden="true">${wind}${rail}<g class="wv-body">${body}</g></svg>`;
}
function waitOn() {
  if (LD_N++ > 0) return;
  clearTimeout(LD_T);
  LD_T = setTimeout(() => {
    let el = document.getElementById("waitBox");
    if (!el) { el = document.createElement("div"); el.id = "waitBox"; el.setAttribute("role", "status"); document.body.appendChild(el); }
    const t0 = Date.now(), who = LD_WHO++;
    const step = () => { const txt = [...WAIT_TXT].reverse().find(([ms]) => Date.now() - t0 >= ms)[1]; el.innerHTML = `${waitFig(who)}<span>${txt}</span>`; };
    step(); el.hidden = false; LD_STEP = setInterval(step, 1000);
  }, 500);
}
function waitOff() {
  if (--LD_N > 0) return;
  LD_N = 0; clearTimeout(LD_T); clearInterval(LD_STEP);
  const el = document.getElementById("waitBox"); if (el) el.hidden = true;
}
async function api(path, opts = {}, retry = true) {
  const mine = Date.now() - LAST_TAP < 1500;
  if (mine) waitOn();
  try { return await api1(path, opts, retry); } finally { if (mine) waitOff(); }
}
async function api1(path, opts = {}, retry = true) {
  try { return await api0(path, opts, retry); }
  catch (e) { if (e?.name === "AbortError") throw new Error("Das hat zu lange gedauert – das Netz ist gerade schwach oder der Dienst hakt. Bitte noch einmal versuchen."); if (e instanceof TypeError) throw new Error("Keine Verbindung zum Internet. Bitte gleich noch einmal versuchen."); throw e; }
}
// Erst anmelden, wenn jemand die App wirklich nutzt (sucht, anlegt …) – bloßes Öffnen, Vorschau-Bots oder Testaufrufe zählen so nicht als Nutzer
const EMPTY = { "/api/trips": [], "/api/routines": [], "/api/favs": [], "/api/prefs": {}, "/api/places": [], "/api/devices": [] };
let REG = null;
// Handy/Tablet oder Laptop/PC? (Warnungen unterwegs gehen automatisch nur an Handys)
function isMobileDev() { const ua = navigator.userAgent || ""; return /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(ua)); }
async function api0(path, { method = "GET", body } = {}, retry = true) {
  if (!AUTH && method === "GET" && path in EMPTY) return structuredClone(EMPTY[path]);
  if (!AUTH) await (REG ||= register().finally(() => { REG = null; }));   // nur EINE Anmeldung, auch wenn mehrere Anfragen gleichzeitig starten
  const ac = new AbortController(), to = setTimeout(() => ac.abort(), 45000);   // nie endlos warten (z. B. Netz weg, Server hängt)
  const r = await fetch(path, { signal: ac.signal, method, headers: { Authorization: `Bearer ${AUTH.id}.${AUTH.token}`, ...(standalone ? { "X-RB-App": "1" } : {}), "X-RB-Env": `${typeof BNAME === "function" ? BNAME() : ""}|${typeof pushHere === "function" && pushHere() ? 1 : 0}|${isMobileDev() ? 1 : 0}`, ...(body ? { "Content-Type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined });
  if (r.status === 401 && retry) { AUTH = null; try { localStorage.removeItem("rb_auth"); } catch {} return api0(path, { method, body }, false); }   // Gerät unbekannt (z. B. aufgeräumt): neu anfangen
  const data = await r.json().catch(() => ({})); clearTimeout(to);
  if (!r.ok) throw Object.assign(new Error(data.error || (r.status >= 500 ? "Umstiegsheld ist gerade nicht erreichbar. Deine Fahrten bleiben gespeichert – bitte in ein paar Minuten noch einmal versuchen." : "Das hat nicht geklappt. Bitte die Seite neu laden und noch einmal versuchen.")), { status: r.status });   // nie nur „Fehler 500“ (Nielsen-Prüfung 27.12.)
  return data;
}

// Eigene Mindest-Umstiegszeit (Minuten, 0 = wie vom Fahrplan geplant)
const MINT_OPTS = [[0, "wie geplant"], [5, "5 Min."], [8, "8 Min."], [10, "10 Min."], [15, "15 Min."]];
// Standard: „wie geplant“ (0). Bis Dezember 2026 war 5 Min. Standard – einmalig auf „wie geplant“ umstellen.
let MINT = 0, MINT_MIG = false; try { MINT_MIG = !!localStorage.getItem("rb_mint_v2"); const v = localStorage.getItem("rb_mint"); if (v != null) MINT = MINT_MIG || +v !== 5 ? +v : 0; } catch {}
let EVE = (() => { try { return localStorage.getItem("rb_eve") !== "0"; } catch { return true; } })();   // abends Bescheid für morgen (Standard: an)
const setMinT = (m, sync = true) => { MINT = m; try { localStorage.setItem("rb_mint", String(m)); } catch {} if (sync) api("/api/prefs", { method: "PUT", body: { minT: m } }).catch(() => {}); };
// Einstellungen des Kontos (gleich auf allen verbundenen Geräten)
async function syncPrefs() { try { const p = await api("/api/prefs");
  if (p && Array.isArray(p.places) && JSON.stringify(p.places) !== JSON.stringify(PLACES)) { PLACES = p.places; try { localStorage.setItem("rb_places", JSON.stringify(PLACES)); } catch {} if (view === "add" && W?.step === "route") render(); }
  if (p && typeof p.eve === "boolean" && p.eve !== EVE) { EVE = p.eve; try { localStorage.setItem("rb_eve", EVE ? "1" : "0"); } catch {} }
  if (p && !MINT_MIG) { MINT_MIG = true; try { localStorage.setItem("rb_mint_v2", "1"); } catch {} if (p.minT === 5 || p.minT == null) { setMinT(0, !!AUTH); return true; } }   // ohne Konto nicht hochladen – sonst legt schon das bloße Öffnen ein Konto an
  if (p && Number.isFinite(p.minT) && p.minT !== MINT) { setMinT(p.minT, false); return true; }
  if (p && p.minT == null && AUTH) api("/api/prefs", { method: "PUT", body: { minT: MINT } }).catch(() => {}); } catch {} return false; }
const minTChips = (attr = "data-mt") => `<div class="chips">${MINT_OPTS.map(([m, l]) => `<button class="chip" ${attr}="${m}" aria-pressed="${MINT === m}">${l}</button>`).join("")}</div>`;

// Darstellung: auto | light | dark
let THEME = "auto"; try { THEME = localStorage.getItem("rb_theme") || "auto"; } catch {}
function applyTheme() {
  if (THEME === "auto") document.documentElement.removeAttribute("data-theme"); else document.documentElement.setAttribute("data-theme", THEME);
  const dark = THEME === "dark" || (THEME === "auto" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#0b1f2d" : "#0f2a3d");
}
applyTheme();

// ---------- Zustand ----------
let trips = [], loadedAt = 0, view = "home", W = null, timer = null;
let UNDO = null;   // offenes Löschen mit „Rückgängig“ (siehe undoable)
const go = v => { view = v; render(); scrollTo(0, 0); if (v === "add") syncFavs(true).then(ch => { if (ch && view === "add") render(); }); };
document.addEventListener("click", e => { const b = e.target.closest("[data-go]"); if (!b) return;
  if (b.dataset.go === "home" && view === "add" && W && (W.legs?.length || W.rFrom || W.imported)) {
    return ask("Eingaben verwerfen?\n\nDu kommst zur Startseite, deine Eingaben gehen verloren.", { ok: "Verwerfen", danger: true }).then(ok => { if (ok) { W = null; go("home"); } }); }
  if (b.dataset.go === "home") W = null; go(b.dataset.go); });

let ROUTINES = [], OFFLINE = null;
try { ROUTINES = JSON.parse(localStorage.getItem("rb_routines_cache") || "[]") || []; } catch {}   // Anzahl stimmt auch im Funkloch
const offlineBox = () => (OFFLINE ? `<div class="banner info small"><b>Keine Verbindung.</b> Du siehst den Stand von ${hm(new Date(OFFLINE).toISOString())} Uhr – Zeiten können sich geändert haben.</div>`
  : navigator.onLine === false ? `<div class="banner info small"><b>Keine Internetverbindung.</b> Zum Suchen und Anlegen brauche ich Netz.</div>` : "");   // auch ohne gespeicherte Fahrt (Testrunde 23.12., Bastian)
// Suche dauert länger als die Wartezeit der App: der Server rechnet weiter und speichert das Ergebnis – dann einfach nachladen statt Fehler
async function searchSlow(id, e) {
  if (!/zu lange/.test(e?.message || "")) return alert(e.message);
  for (let k = 0; k < 3; k++) { await loadTrips().catch(() => {}); if (trips.find(x => x.id === id)?.here?.list) return render(); await new Promise(r => setTimeout(r, 8000)); }
  alert("Die Suche dauert gerade länger als sonst. Tipp gleich noch einmal auf „Aktualisieren“.");
}
async function loadTrips() {
  api("/api/routines").then(r => { r = pendHide(r); const ch = JSON.stringify(r) !== JSON.stringify(ROUTINES); ROUTINES = r; try { localStorage.setItem("rb_routines_cache", JSON.stringify(r)); } catch {} if (ch && view === "home" && !openId) render(); }).catch(() => {});
  try {
    trips = (await api("/api/trips")).sort((a, b) => Date.parse(a.legs[0].dep.plan) - Date.parse(b.legs[0].dep.plan)); loadedAt = Date.now(); OFFLINE = null;
    try { localStorage.setItem("rb_trips_cache", JSON.stringify({ at: Date.now(), trips })); } catch {}
  } catch (e) {
    // Funkloch: zuletzt bekannten Stand zeigen (mit Uhrzeit), statt einer leeren App
    if (!trips.length) { try { const c = JSON.parse(localStorage.getItem("rb_trips_cache") || "null"); if (c?.trips?.length) { trips = c.trips; OFFLINE = c.at; } } catch {} }
    else OFFLINE = OFFLINE || loadedAt;
    if (!trips.length) throw e;
  }
}
// Netz weg/wieder da (Testrunde 21.12., Bastian): sofort zeigen, nicht erst beim nächsten Nachladen
addEventListener("offline", () => { if (!OFFLINE && trips.length) OFFLINE = loadedAt || Date.now(); if (view === "home") render(); });
addEventListener("online", async () => { if (OFFLINE) await loadTrips().catch(() => {}); if (view === "home") render(); });
const offStamp = () => `Keine Verbindung · Stand ${hm(new Date(OFFLINE).toISOString())}`;
function schedule() {
  clearTimeout(timer);
  timer = setTimeout(async () => { if (document.visibilityState === "visible") syncFavs(true).catch(() => {}); if (view === "home" && document.visibilityState === "visible") { await loadTrips().catch(() => {}); render(); } schedule(); }, Math.max(5e3, 60e3 - (Date.now() % 60e3) + 300));   // zur vollen Minute – sonst hinkt „in N Min.“ bis zu einer Minute hinterher
}
document.addEventListener("visibilitychange", async () => {
  if (document.visibilityState !== "visible") return;
  // Favoriten können auf einem anderen Gerät geändert worden sein
  if (typeof syncFavs === "function") { syncFavs(true).catch(() => {}); syncPrefs(); }   // Liste still erneuern (beim Tippen nicht neu zeichnen)
  if (view === "home" && Date.now() - loadedAt > 30e3) { await loadTrips().catch(() => {}); render(); } });

// ---------- Zurück-Taste (Handy/Browser) ----------
// Solange man nicht auf der Startseite ist, liegt ein Eintrag im Verlauf. „Zurück“ macht dann einen Schritt in der App.
let guard = false, skipPop = false;
// Aufgeklappte Möglichkeiten/Einstellungen zählen als eigener Schritt: „Zurück“ klappt sie erst zu, statt die App zu verlassen
const subOpen = () => !!(BLK || openCmp || sheetId || document.querySelector("[data-pbclose]"));
const atRoot = () => view === "home" && !openId;
function syncHistory() {
  if (!atRoot() && !guard) { history.pushState({ rb: 1 }, ""); guard = true; }
  else if (atRoot() && guard) { guard = false; skipPop = true; history.back(); }
}
addEventListener("popstate", () => {
  if (skipPop) { skipPop = false; return; }
  if (HELP) return closeHelp(true);
  if (document.querySelector(".picker")) { history.pushState({ rb: 1 }, ""); guard = true; document.querySelector(".picker [data-pclose]")?.click(); return; }   // offene Ortssuche: nur sie schließen (Nielsen-Prüfung 27.12.)
  if (document.querySelector(".dlg-wrap")) { history.pushState({ rb: 1 }, ""); guard = true; return; }   // offene Rückfrage: nur sie schließen
  if (view === "add" && W?.busy) { history.pushState({ rb: 1 }, ""); guard = true; return; }               // wird gerade gespeichert/gesucht: dableiben
  guard = false;
  if (view === "add" && W) { const bk = document.getElementById("wBack"); if (bk) return bk.click(); W = null; return go("home"); }
  if (view !== "home") return go("home");
  if (openId && subOpen()) { const hx = document.querySelector("[data-pbclose]"); if (BLK) { blkLeave().then(ok => ok ? render() : history.pushState({ rb: 1 }, "")); } else if (openCmp || sheetId) { openCmp = null; sheetId = null; render(); } else if (hx) hx.click(); return; }
  if (openId) { openId = null; sheetId = null; }
  render();
});
// Assistent übersteht Neuladen (nur in diesem Tab)
// Während „… wird vorbereitet“ den letzten Stand behalten (Morgentest 27.12.: Neuladen in dem Moment → Auswahl weg, Startseite)
const saveW = () => { try { if (view === "add" && W) { if (!W.busy) { sessionStorage.setItem("rb_w", JSON.stringify(W)); sessionStorage.setItem("rb_w_at", String(Date.now())); } } else { sessionStorage.removeItem("rb_w"); sessionStorage.removeItem("rb_w_at"); } } catch {} };

// ---------- Darstellung ----------
let openId = null, sheetId = null, openLeg = null, flash = "";
const chevI = open => `<svg class="ic chev${open ? " up" : ""}" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>`;
let HOME = false, MORE = null;   // MORE: welches „⋯“-Menü gerade offen ist
// „⋯“-Menü überall gleich: Hauptaktion sichtbar, seltene Aktionen hier drin
const moreBtn = (key, items) => `<span class="menu-wrap"><button class="btn sec mini act2 only-ic" data-more="${esc(key)}" aria-expanded="${MORE === key}" aria-haspopup="menu" aria-label="Weitere Aktionen">${ic("more")}</button>${MORE === key ? `<span class="act-menu" role="menu">${items.filter(Boolean).map(x => `<button role="menuitem" ${x.attr}${x.danger ? ' class="danger"' : ""}>${ic(x.icon)}${x.label}</button>`).join("")}</span>` : ""}</span>`;
function bindMore() {
  $app.querySelectorAll("[data-more]").forEach(b => b.onclick = e => { e.stopPropagation(); MORE = MORE === b.dataset.more ? null : b.dataset.more; render(); });
  if (MORE) setTimeout(() => document.addEventListener("click", ev => { if (!MORE) return; MORE = null;
    if (ev.target.closest(".act-menu")) document.querySelectorAll(".act-menu").forEach(m => m.remove()); else render(); }, { once: true }), 0);
}   // Startseite: nur dort die ausführliche Fußzeile mit allen Links
function render() { if (UNDO && view !== UNDO.view) flushUndo(); HOME = false; $app.classList.remove("home-wide"); render0(); bindMore(); loadRides(); bindFb(); bindPlEdit(); document.body.classList.toggle("in-app", !HOME); syncHistory(); saveW(); headerBack(); markScreen(); }
// Schutz vor Doppeltipp: Wechselt der Bildschirm, zählt ein Tipp in den ersten 350 ms nicht (sonst trifft der zweite Tipp den Knopf, der jetzt dort liegt)
let SCREEN_AT = 0, SCREEN_SIG = "";
function markScreen() { const sig = `${view}|${W?.step || ""}|${W?.preDone ? 2 : 1}|${openId || ""}|${sheetId || ""}`; if (sig !== SCREEN_SIG) { SCREEN_SIG = sig; SCREEN_AT = Date.now(); } }
document.addEventListener("click", e => { if (Date.now() - SCREEN_AT < 350 && e.isTrusted && e.target.closest?.("#app button, #app a, #app input, #app label, .top button")) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);

// ---------- Hilfe oben rechts: Frage zur gerade offenen Seite, Fenster über der App – Schließen führt genau dorthin zurück ----------
function helpCtx() {
  const st = W?.step || "";
  if (view === "add") {
    if (st.startsWith("pk")) return ["Paket anlegen", ["Was ist ein Paket?", "Wie mache ich einen Nachtdienst?", "Was bedeutet Zeitfenster?"]];
    if (st.startsWith("reg")) return ["Regelmäßige Fahrt anlegen", ["Was ist der Unterschied zu einem Paket?", "Was heißt Ankunft bis?"]];
    if (st === "place") return ["Ort anlegen", ["Wofür sind Orte?", "Wie lösche ich einen Ort?"]];
    if (st === "conns") return ["Verbindung wählen", ["Was bedeutet die Umstiegszeit?", "Warum werden keine Verbindungen gefunden?"]];
    if (/imp|ticket|shot/.test(st) || W?.impOpen) return ["Gebuchte Fahrt überwachen", ["Wie lese ich ein Ticket ein?", "Was passiert mit meinem Screenshot?"]];
    return ["Neue Fahrt anlegen", ["Wie wähle ich Start und Ziel?", "Kann ich eine Fahrt als Favorit speichern?"]];
  }
  if (view === "routines") return ["Regelmäßige Fahrten", ["Was ist ein Paket?", "Wie ordne ich Pakete den Tagen zu?", "Wie pausiere ich im Urlaub?"]];
  if (view === "settings") return ["Einstellungen", ["Wie sichere ich meine Fahrten?", "Wie verbinde ich ein zweites Gerät?", "Warum kommen keine Mitteilungen?"]];
  if (openId) return ["Ansicht einer Fahrt", ["Was ist Plan B?", "Was bedeutet „Knapp“?", "Wie teile ich meine Ankunft?"]];
  return ["Startseite", ["Wie lege ich eine Fahrt an?", "Was ist Plan B?", "Wie bekomme ich Mitteilungen?"]];
}
let HELP = null;   // { ctx, q, busy, ans, err, rated, sent }
function openHelp() { const [ctx, ex] = helpCtx(); HELP = { ctx, ex, q: "" }; history.pushState({ rb: 1, help: 1 }, ""); drawHelp(); setTimeout(() => document.getElementById("hQ")?.focus(), 50); }
// Zurück-Taste schließt nur die Hilfe (eigener Eintrag im Verlauf); Schließen per Knopf nimmt diesen Eintrag wieder heraus
function closeHelp(fromPop = false) {
  if (!HELP && !document.getElementById("helpSheet")) return;
  HELP = null; document.getElementById("helpSheet")?.remove(); document.body.classList.remove("no-scroll");
  if (!fromPop && history.state?.help) { skipPop = true; history.back(); }
}
function drawHelp() {
  if (!HELP) return closeHelp();
  let el = document.getElementById("helpSheet");
  if (!el) { el = document.createElement("div"); el.id = "helpSheet"; el.className = "help-wrap"; document.body.appendChild(el); document.body.classList.add("no-scroll");
    el.addEventListener("click", e => { if (e.target === el) closeHelp(); }); }
  const H = HELP, a = H.ans;
  el.innerHTML = `<div class="help-sheet" role="dialog" aria-modal="true" aria-label="Hilfe">
    <div class="help-top"><b>Hilfe</b><button class="help-x" data-hclose aria-label="Hilfe schließen">✕</button></div>
    <p class="small muted" style="margin:0 0 8px">Du bist gerade bei: <b>${esc(H.ctx)}</b>. Frag einfach in deinen Worten.</p>
    <textarea id="hQ" maxlength="500" rows="3" placeholder="z. B. ${esc(H.ex[0])}">${esc(H.q)}</textarea>
    ${a || H.busy ? "" : `<div class="rchips" style="margin-top:6px">${H.ex.map(x => `<button class="rchip" data-hex>${esc(x)}</button>`).join("")}</div>`}
    <p class="small muted help-ki" style="margin:6px 0 0">Antworten schreibt eine KI (Claude von Anthropic). Sie kann sich irren. Deine Frage wird mit deinem anonymen Konto gespeichert, um die Hilfe zu verbessern. Bitte keine Namen oder Adressen eingeben. <a href="/datenschutz#hilfe" target="_blank" rel="noopener">Mehr dazu</a></p>
    <button class="btn big-btn" data-hgo ${H.busy ? "disabled" : ""} style="margin-top:8px">${H.busy ? "Einen Moment …" : "Frage stellen"}</button>
    ${H.err ? `<div class="help-ans err">${esc(H.err)}</div>` : ""}
    ${a ? `<div class="help-ans">${esc(a.a)}</div>
      <p class="small muted" style="margin:4px 0 0">KI-Antwort – bei Fahrgastrechten im Zweifel bei der Bahn nachfragen.</p>
      ${a.id && !H.rated ? `<div class="help-rate"><span>Hat das geholfen?</span><button class="btn sec mini" data-hr="1">${ic("thumb", "i-in")} Ja</button><button class="btn sec mini" data-hr="0">Nein</button></div>` : ""}
      ${H.rated === "yes" ? `<p class="small muted">Danke!</p>` : ""}
      ${H.rated === "no" && !H.sent ? `<p class="small" style="margin:8px 0 6px">Dann schick die Frage an Umstiegsheld – sie wird für die nächsten Updates berücksichtigt.</p>
        <textarea id="hNote" maxlength="1000" rows="2" placeholder="Was fehlt dir noch? (freiwillig)"></textarea>
        <button class="btn sec" data-hsend style="margin-top:6px">An Umstiegsheld senden</button>` : ""}
      ${H.sent ? `<p class="small ok-t">Danke, ist angekommen!</p>` : ""}` : ""}
    <p class="small" style="margin:12px 0 0"><a href="/hilfe"${standalone ? "" : ' target="_blank" rel="noopener"'}>Alle Hilfe-Themen ansehen</a></p>
    <button class="btn sec" data-hclose style="margin-top:12px">Hilfe schließen</button></div>`;
  el.querySelectorAll("[data-hclose]").forEach(b => b.onclick = () => closeHelp());
  const q = el.querySelector("#hQ"); q.oninput = () => { H.q = q.value; };
  q.onkeydown = e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); ask0(); } };
  el.querySelectorAll("[data-hex]").forEach(b => b.onclick = () => { H.q = b.textContent; ask0(); });
  el.querySelector("[data-hgo]").onclick = ask0;
  el.querySelectorAll("[data-hr]").forEach(b => b.onclick = () => { const yes = b.dataset.hr === "1"; H.rated = yes ? "yes" : "no";
    api(`/api/help/${a.id}/rate`, { method: "POST", body: { helpful: yes } }).catch(() => {}); drawHelp(); });
  el.querySelector("[data-hsend]")?.addEventListener("click", async e => { e.target.disabled = true;
    try { await api(`/api/help/${a.id}/send`, { method: "POST", body: { note: el.querySelector("#hNote")?.value || "" } }); H.sent = true; drawHelp(); }
    catch (x) { e.target.disabled = false; alert(x.message); } });
  async function ask0() {
    const v = (H.q || "").trim(); if (v.length < 3) return q.focus();
    H.busy = true; H.err = ""; H.ans = null; H.rated = null; H.sent = false; drawHelp();
    try { H.ans = await api("/api/help/ask", { method: "POST", body: { q: v, ctx: H.ctx, ver: "app" } }); } catch (e) { H.err = e.message; }
    if (HELP !== H) return; H.busy = false; drawHelp();
  }
}
document.getElementById("hdrHelp")?.addEventListener("click", () => openHelp());
// Suchfeld angetippt: nach oben holen, damit die Treffer darunter nicht unter der Tastatur liegen (Peter 19.12., Android)
document.addEventListener("focusout", e => { if (e.target instanceof HTMLInputElement && e.target.type === "search") setTimeout(() => { if (!(document.activeElement instanceof HTMLInputElement && document.activeElement.type === "search")) document.body.classList.remove("kb-open"); }, 400); });
document.addEventListener("focusin", e => { const el = e.target; if (!(el instanceof HTMLInputElement) || el.type !== "search") return;
  document.body.classList.add("kb-open");   // Platz unten, damit sich das Feld überhaupt nach oben schieben lässt
  setTimeout(() => { const hd = document.querySelector("header.top")?.getBoundingClientRect().bottom || 0, y = el.getBoundingClientRect().top + scrollY - hd - 44;
    if (el.getBoundingClientRect().top > hd + 160) scrollTo({ top: Math.max(0, y), behavior: "smooth" }); }, 350); });
document.addEventListener("keydown", e => { if (e.key === "Escape" && HELP) closeHelp(); });
// Zurück immer oben links in der Kopfleiste (außer auf der Startseite)
function headerBack() {
  const b = document.getElementById("hdrBack"), brand = document.querySelector(".brand"); if (!b) return;
  const root = atRoot(); b.hidden = root; if (brand) brand.hidden = !root;
}
document.getElementById("hdrBack")?.addEventListener("click", () => { if (guard) history.back(); else { const bk = document.getElementById("wBack"); if (view === "add" && bk) bk.click(); else { openId = null; sheetId = null; go("home"); } } });
const flashBox = () => offlineBox() + (typeof undoBox === "function" ? undoBox() : "") + flashBox0();
let SHARE_AFTER = null;   // Fahrt gerade geändert: neue Ankunft gleich teilen können
const flashBox0 = () => pushBox() + (() => { if (!flash) return ""; const f = flash, sh = SHARE_AFTER && openId === SHARE_AFTER ? SHARE_AFTER : null; flash = ""; SHARE_AFTER = null;
  const bad = /ließen sich nicht|nicht einschalten|geht gerade nicht|fehlgeschlagen|hat nicht geklappt/i.test(f);   // Fehler nicht im grünen Erfolgs-Kasten (Jule 19.12.)
  return `<div class="banner ${bad ? "warnbox" : "ok"} small" role="status">${esc(f)}${sh ? ` <button class="btn sec small-btn share-after" data-share="${esc(sh)}">${ic("share", "i-in")} Neue Ankunft teilen</button>` : ""}</div>`; })();
// Meldung, während die App offen ist: hier oben statt als Benachrichtigung (bleibt 2 Min. oder bis ✕)
let PUSH_NOTE = null, AN_PULSE = null;
const pushBox = () => { const n = PUSH_NOTE; if (!n || Date.now() - n.at > 120e3) return "";
  return `<div class="banner push-note${n.urgent ? " urgent" : ""}" role="alert"><button class="pn-x" data-pushx aria-label="Meldung schließen">✕</button>
    <button class="pn-main" data-pushopen><b>${esc(n.title)}</b>${n.body ? `<span>${esc(n.body)}</span>` : ""}</button></div>`; };
document.addEventListener("click", e => {
  if (e.target.closest("[data-pushx]")) { PUSH_NOTE = null; e.target.closest(".push-note")?.remove(); return; }
  if (e.target.closest("[data-pushopen]")) { const id = PUSH_NOTE && tripFromUrl(PUSH_NOTE.url); PUSH_NOTE = null;
    if (id && !(view === "add" && W)) { openId = id; sheetId = null; openLeg = null; go("home"); scrollTo(0, 0); } else render(); }
});
// Umstiegszeit für die Bewertung: in einer Reise deren eigene, sonst die übliche
let CUR_OWN = null, CUR_ZB = false;
const ownMin = () => (CUR_OWN != null ? CUR_OWN : MINT);
function render0() {
  CUR_OWN = null; CUR_ZB = false;
  if (view === "add") { if (!W) startWizard(); return renderWizard(); }
  if (view === "settings") return renderSettings();
  if (view === "routines") return renderRoutines();
  const active = trips.filter(t => t.active !== false);
  if (openId && !active.some(t => t.id === openId)) openId = null;
  if (openId) return renderTrip(active.find(t => t.id === openId), active.length > 1);
  renderList(active);
}

// Überall dieselben Worte: „Anschluss gefährdet“ → „Anschluss klappt wohl nicht“ → „Anschluss klappt nicht“
const KICKER = { OK: "Alles gut", WATCH: "Knapp", RISK: "Anschluss gefährdet", LOST: "Plan B nötig", DONE: "Angekommen" };
// Problem erst bei einem späteren Umstieg: in der Liste direkt sagen, wo es knapp wird
const knappLine = t => { const w = (t.transfers || []).find(x => x.status === "WATCH"); return w ? `Umstieg ${cleanStop(w.at || "")} knapp · ${w.gap} Min.` : t.title; };
const listState = t => {
  const tr = (t.transfers || []).find(x => x.status === t.status);
  if (t.status === "LOST" && stuckOf(t)) return "Heute nicht mehr – bitte wählen";
  if (t.status === "LOST") return t.missed != null ? "Verpasst – Plan B" : t.legCancel != null || tr?.reason === "cancel" ? "Fällt aus – Plan B" : "Anschluss klappt nicht – Plan B";
  if (t.status === "RISK") return tr && tr.gap < 0 ? "Anschluss klappt wohl nicht" : KICKER.RISK;
  if (t.status === "WATCH" && !t.transfers.some(x => x.status === "WATCH") && t.finalDelay >= 3) return `${t.finalDelay} Min. später`;
  if (planOnly(t)) return "Geplant";
  if (t.status === "OK" && t.phase !== "done" && Math.abs(t.finalDelay || 0) >= 3) return t.finalDelay > 0 ? `ca. ${t.finalDelay} Min. später` : `ca. ${-t.finalDelay} Min. früher`;
  return KICKER[t.status] || "";
};
// Vor der Abfahrt ohne Live-Daten nicht „Alles gut“ behaupten – es ist erst der Fahrplan
const planOnly = t => t.status === "OK" && t.phase === "before" && t.legs.every(l => !l.dep.live && !l.arr.live);
const heroKicker = t => (t.phase === "before" ? "Vor der Abfahrt" : t.phase === "done" ? "Fahrt beendet" : "Unterwegs");
const day = iso => new Date(iso).toLocaleDateString("de-DE", { weekday: "short", day: "2-digit", month: "2-digit", timeZone: "Europe/Berlin" });
const inMin = iso => { const m = Math.round((Date.parse(iso) - Date.now()) / MIN);
  if (m >= 18 * 60) return sameDay(Date.parse(iso), Date.now() + 864e5) ? "morgen" : `am ${new Date(iso).toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Berlin" })}`;
  return m <= 0 ? "jetzt" : m < 60 ? `in ${m} Min.` : `in ${Math.floor(m / 60)} Std.${m % 60 ? ` ${m % 60} Min.` : ""}`; };
const lateTag = d => dTag(d);
// Im großen „nächster Schritt“: neue Zeit groß, darunter in Worten „13 Min. später, geplant 22:10“
const lateLine = (d, plan) => (d >= 1 ? `<div class="small"><span class="${dCls(d)}">+${d} Min.</span> <span class="muted">· geplant ${hm(plan)}</span></div>` : "");
// Bus/Tram/Fähre halten an Steigen, Züge an Gleisen
// Ringbahn: auf dem Zug steht nur „Ring“ – die Richtung ist der Uhrzeigersinn (Peter, 16.12.: „S 41 Ringbahn S 41“ sagt nichts)
const ringDir = (l, d) => { const lb = String(l?.label || "").replace(/\s+/g, "").toUpperCase();
  return !/^S4[12]$/.test(lb) || (d && !/ring/i.test(d)) ? "" : lb === "S41" ? "Ring im Uhrzeigersinn" : "Ring gegen den Uhrzeigersinn"; };
const dirTxt = (l, d) => ringDir(l, d) || cleanStop(d || "");
const richtung = (l, d) => ringDir(l, d) || (d ? `Richtung ${cleanStop(d)}` : "");
// Richtung (Endhaltestelle) – wichtig bei Bus und Tram, um nicht in die Gegenrichtung zu steigen
const dirLine = (l, cls = "dirl") => l?.dir ? `<div class="${cls}">${ic("arrow", "i-in")}${esc(richtung(l, l.dir))}</div>` : "";
const isStreet = l => /BUS|TRAM|COACH|FERRY/i.test(l?.mode || "") || /^(Bus|Tram|STR|Fähre|ALT|AST)\b/i.test(String(l?.label || "").trim());
const platWord = (l, p) => (!p ? "" : isStreet(l) ? `Steig ${String(p).replace(/^(Pos\.?|Position|Steig|Bstg\.?)\s*/i, "")}` : `Gleis ${p}`);
const gl = (p, l) => (p ? `<span class="gl">${esc(platWord(l, p))}</span>` : "");
const route = t => `${esc(t.legs[0].walkFrom?.name || t.legs[0].dep.name)} → ${esc(t.legs[t.legs.length - 1].walkTo?.name || t.legs[t.legs.length - 1].arr.name)}`;

// Liste bei mehreren Reisen
function renderList(active) {
  HOME = true;
  const fresh = !active.length && !ROUTINES.length;
  // „Jetzt“: die laufende oder nächste Fahrt der kommenden Stunden
  const now = Date.now(), cur = active.filter(t => t.phase !== "done" && (t.phase === "enroute" || Date.parse(t.legs[0].dep.rt) - now < 6 * 3600e3
      || ((t.status === "LOST" || t.status === "RISK") && Date.parse(t.legs[0].dep.rt) - now < 48 * 3600e3)))   // Ausfall schon heute Abend für morgen früh: gleich oben zeigen
    .sort((a, b) => (a.phase === "enroute" ? -1 : 0) - (b.phase === "enroute" ? -1 : 0) || Date.parse(a.legs[0].dep.rt) - Date.parse(b.legs[0].dep.rt))[0];
  // Mehrere gleichzeitig (Familie, geteiltes Gerät): alle, die gerade laufen oder in 30 Min. starten, oben zeigen – Probleme zuerst
  const RANK = { LOST: 0, RISK: 1, WATCH: 2 };
  const nowList = !cur ? [] : [cur, ...active.filter(t => t !== cur && t.phase !== "done" && (t.phase === "enroute" || Date.parse(t.legs[0].dep.rt) - now < 30 * MIN))]
    .sort((a, b) => (RANK[a.status] ?? 3) - (RANK[b.status] ?? 3) || (a.phase === "enroute" ? -1 : 0) - (b.phase === "enroute" ? -1 : 0) || Date.parse(a.legs[0].dep.rt) - Date.parse(b.legs[0].dep.rt));
  const nowShown = NOW_MORE ? nowList : nowList.slice(0, 3);
  // Nach Kalendertag: Heute · Morgen · Später (jeweils nach Abfahrt sortiert)
  const depOf = t => Date.parse(t.legs[0].dep.plan), rest = active.filter(t => !nowList.includes(t)).sort((a, b) => depOf(a) - depOf(b));
  const isToday = ms => sameDay(ms, now), isTomorrow = ms => sameDay(ms, now + 864e5);
  // Regelmäßige Fahrten, die heute/morgen anstehen, aber erst kurz vorher (1 bzw. 3 Std.) angelegt werden: schon mal zeigen
  const pend = ROUTINES.filter(r => !r.paused && r.next?.at && (isToday(Date.parse(r.next.at)) || isTomorrow(Date.parse(r.next.at)))
      && !active.some(t => t.rname === r.name && sameDay(depOf(t), Date.parse(r.next.at))))
    .map(r => ({ pend: true, r, at: Date.parse(r.next.at) }));
  // Angekommen: kurz noch oben zeigen (15 Min.), danach eingeklappt unter „Erledigt“
  const arrOf = t => Date.parse(t.legs[t.legs.length - 1].arr.rt), gone = t => t.phase === "done" && arrOf(t) < now - 15 * MIN;
  const doneL = rest.filter(gone).map(t => ({ t, at: depOf(t) })).sort((a, b) => b.at - a.at);
  // Gerade angekommen gehört nicht unter „Demnächst“: eigene kleine Zeile, nach 15 Min. unter „Erledigt“
  const justDone = rest.filter(t => t.phase === "done" && !gone(t)).map(t => ({ t, at: depOf(t) }));
  const items = [...rest.filter(t => t.phase !== "done").map(t => ({ t, at: depOf(t) })), ...pend].sort((a, b) => a.at - b.at);
  // Sichtbar nur, was bald ansteht (≤ 3 Std.), schon Live-Daten hat oder ein Problem – alles andere eingeklappt
  const soonT = t => depOf(t) - now <= 3 * 3600e3 || !planOnly(t) || t.status !== "OK";
  let soon = items.filter(x => !x.pend && soonT(x.t)), later = items.filter(x => !x.pend && !soonT(x.t)), pendL = items.filter(x => x.pend);
  // Die nächste Fahrt ist immer zu sehen – auch wenn sie erst morgen ist (sonst denkt man, sie sei weg)
  if (!soon.length && !nowList.length && later.length) { soon = [later[0]]; later = later.slice(1); }
  const dayHead = x => (isToday(x.at) ? "Heute" : isTomorrow(x.at) ? "Morgen" : day(new Date(x.at).toISOString()));
  const grouped = list => list.map((x, i) => `${!i || dayHead(list[i - 1]) !== dayHead(x) ? `<li class="day-sub">${esc(dayHead(x))}</li>` : ""}${row(x)}`).join("");
  const row = x => x.pend
    ? `<li class="crow-li"><button data-ropenr="${x.r.id}" class="crow pend"><span class="sdot d-pend"></span>
      <span class="tr-main"><b>${x.r.win ? `${esc(x.r.win[0])}–${esc(x.r.win[1])}` : x.r.next.arrBy ? `an ${esc(x.r.next.arrBy)}` : x.r.week ? `ab ${esc(x.r.next.time || hm(x.r.next.at))}` : hm(x.r.next.at)} ${ic("repeat", "i-in")} ${esc(x.r.name)}${x.r.pkg ? ` → ${esc(cleanStop(x.r.to))}` : ""}</b>${x.r.win ? `<span class="muted small">eine Fahrt in diesem Zeitfenster</span>` : x.r.next.arrBy ? `<span class="muted small">Verbindung zur Ankunft suche ich kurz vorher</span>` : ""}</span>
      <span class="tr-state small">${pendText(x.r)}</span></button></li>`
    : `<li class="crow-li"><button data-open="${x.t.id}" class="crow"><span class="sdot d-${planOnly(x.t) ? "PLAN" : x.t.status}"></span>
      <span class="tr-main"><b>${hm(x.t.legs[0].dep.rt)} ${x.t.follow === true ? `${ic("eye", "i-in")} ` : ""}${x.t.rname ? `${ic("repeat", "i-in")} ${esc(x.t.rname)}` : `${esc(cleanStop(x.t.legs[0].walkFrom?.name || x.t.legs[0].dep.name))} → ${esc(cleanStop(x.t.legs[x.t.legs.length - 1].walkTo?.name || x.t.legs[x.t.legs.length - 1].arr.name))}`}</b></span>
      <span class="tr-state small">${esc(listState(x.t))}</span></button></li>`;
  // Alte Adresse (…workers.dev): Hinweis auf den Umzug mit Anleitung zum Mitnehmen
  const moved = /workers\.dev$/.test(location.hostname) ? `<section class="card move"><div class="k">Neue Adresse</div>
      <p style="margin:0 0 8px">Umstiegsheld wohnt jetzt unter <b>umstiegsheld.de</b>. So nimmst du deine Fahrten und Favoriten mit:</p>
      <ol class="small" style="margin:0 0 10px;padding-left:20px"><li>Hier: Einstellungen → „Gerät hinzufügen“ → Code anzeigen.</li><li>umstiegsheld.de öffnen → Einstellungen → „Code eingeben“.</li><li>Dort Mitteilungen erlauben und die App neu zum Startbildschirm hinzufügen.</li></ol>
      <div class="row"><button class="btn sec small-btn" data-go="settings">Code anzeigen</button><a class="btn small-btn" href="https://umstiegsheld.de/" target="_blank" rel="noopener">umstiegsheld.de öffnen</a></div></section>` : "";
  const hero = fresh && NEWHOME; $app.classList.toggle("home-wide", hero);
  $app.innerHTML = `${flashBox()}${moved}
    ${hero ? `<div class="fh"><div class="fh-a">${freshTop()}</div><div class="fh-b">${freshTiles()}${freshFoot()}${!(DEV.list && DEV.list.length > 1) ? joinBtn() : ""}</div></div>` : fresh ? `<h1 class="hero-h">Dein Weg. Ich pass auf.</h1><p class="lead">Fällt dein Bus oder Zug aus oder wird der Umstieg knapp, sag ich dir sofort Bescheid – mit Plan B.</p>` : ""}
    ${nowShown.map((t, i) => jetztCard(t, i > 0 || nowList.length > 1)).join("")}
    ${nowList.length > 3 ? `<button class="link small now-more" data-nowmore>${NOW_MORE ? "Weniger zeigen" : `+ ${nowList.length - 3} weitere jetzt`}</button>` : ""}
    ${fresh && NEWHOME ? "" : inAppCard()}
    ${idleCard()}
    ${hero ? "" : fresh ? freshTiles() : `<button class="btn cta-big cta-mid" data-quick>${ic("locate", "i-in")} Schnell weg – wohin?</button>${tiles(cur, nowShown)}`}
    ${hero ? "" : fresh ? `<ul class="trust">${["Kostenlos und ohne Anmeldung", "Live-Daten von DB, Verkehrsverbünden und Transitous", "Unabhängig – verkauft keine Tickets, zeigt keine Werbung"].map(x => `<li>${ic("check")}<span>${x}</span></li>`).join("")}</ul>${demoCard()}` : ""}
    ${justDone.length ? `<div class="sec-row"><span>Gerade angekommen</span></div><ul class="trips compact">${justDone.map(row).join("")}</ul>` : ""}
    ${justDone.map(x => fbTripCard(x.t)).find(Boolean) || ""}
    ${!nowList.length && !justDone.some(x => x.t.helped) ? fbTopCard() : ""}
    ${soon.length ? `<div class="sec-row"><span>Demnächst</span></div><ul class="trips compact">${grouped(soon)}</ul>` : ""}
    ${iosCard()}
    ${later.length ? `<div class="sec-row"><span>Später · ${later.length} ${later.length === 1 ? "Fahrt" : "Fahrten"}</span>${later.length > 2 ? `<button class="link" data-later>${LATER_OPEN ? "Weniger" : `Alle ${later.length} zeigen ›`}</button>` : ""}</div>
      <ul class="trips compact">${grouped(LATER_OPEN ? later : later.slice(0, 2))}</ul>${LATER_OPEN || later.length <= 2 ? `<p class="small muted" style="margin:2px 2px 6px">Live geprüft wird ab ca. 3 Std. vor der Abfahrt.</p>` : ""}` : ""}
    ${pendL.length ? `<div class="sec-row"><span>Regelmäßige Fahrten demnächst · ${pendL.length}</span><button class="link" data-pendopen>${PEND_OPEN ? "Weniger" : "Zeigen ›"}</button></div>
      ${PEND_OPEN ? `<ul class="trips compact">${grouped(pendL)}</ul>` : ""}` : ""}
    ${fresh && isIOS ? "" : hintCard()}
    ${doneL.length ? `<div class="sec-row"><span>Erledigt · ${doneL.length}</span><button class="link" data-doneopen>${DONE_OPEN ? "Weniger" : "Zeigen ›"}</button></div>
      ${DONE_OPEN ? `<ul class="trips compact">${doneL.map(row).join("")}</ul>` : ""}` : ""}
    ${fresh && !hero && !(DEV.list && DEV.list.length > 1) ? joinBtn() : ""}`;
  if (fresh && !DEV.list && !DEV.asked) { DEV.asked = true; api("/api/devices").then(l => { DEV.list = l; if (view === "home" && !openId && l.length > 1) render(); }).catch(() => {}); }
  $app.querySelectorAll("[data-open]").forEach(b => b.onclick = () => { openId = b.dataset.open; openLeg = null; render(); scrollTo(0, 0); });
  $app.querySelector("[data-later]")?.addEventListener("click", () => { LATER_OPEN = !LATER_OPEN; render(); });
  $app.querySelector("[data-doneopen]")?.addEventListener("click", () => { DONE_OPEN = !DONE_OPEN; render(); });
  $app.querySelector("[data-nowmore]")?.addEventListener("click", () => { NOW_MORE = !NOW_MORE; render(); });
  $app.querySelector("[data-pendopen]")?.addEventListener("click", () => { PEND_OPEN = !PEND_OPEN; render(); });
  bindTiles(cur);
  bindHints();
  bindRoutines();
  bindCommon();
}

// Regelmäßige Fahrten: verwalten oder neu anlegen
function renderRoutines() {
  const SINGLE = ROUTINES.filter(r => !r.pkg);   // Fahrten aus Paketen stehen unten bei den Paketen
  $app.innerHTML = `${flashBox()}<h1>Regelmäßige Fahrten</h1>
    <p class="muted small" style="margin-top:0">An jedem Fahrtag lege ich die Fahrt vorher an und sag dir Bescheid, wenn etwas nicht klappt. Zwei Möglichkeiten:</p>
    <div class="choose2">
      <button class="choose" data-regstart><b>${ic("repeat")} Fester Weg</b><span>Ein Weg, immer zur selben Zeit – z. B. Mo–Fr um 7:30.</span><em>${ic("plus")} Anlegen</em></button>
      <button class="choose" data-pkstart><b>${ic("calendar")} Pakete</b><span>Hin und zurück, Zeiten je nach Tag – z. B. Früh- und Spätdienst.</span><em>${ic("plus")} Paket anlegen</em></button>
    </div>
    ${retCard(RET?.routine)}
    ${SINGLE.length ? `<div class="sec-row"><span>${SINGLE.some(r => r.paused) ? `Deine regelmäßigen Fahrten · ${SINGLE.length}${SINGLE.filter(r => r.paused).length ? ` (${SINGLE.filter(r => r.paused).length} pausiert)` : ""}` : `Werden überwacht · ${SINGLE.length}`}</span></div><div class="card flat rlist">${SINGLE.map(routineRow).join("")}</div>`
      : ""}
    ${pkSection()}`;
  bindRoutines(); bindRet(); bindPk();
  bindCommon();
}

// Die laufende/nächste Fahrt groß – Ampelfarbe, Uhrzeit, Steig/Gleis, ein Satz
// „Wann muss ich los?“ – vom aktuellen Standort, zu Fuß oder mit dem Auto. Gemerkt werden nur Minuten und Art (auf dem Gerät), nie der Standort.
const PARK = 5;   // Auto: Zeit zum Parken und zum Bahnsteig
let ACC = {}; try { ACC = JSON.parse(localStorage.getItem("rb_access") || "{}"); } catch {}
const saveAcc = () => { try { localStorage.setItem("rb_access", JSON.stringify(ACC)); } catch {} };
// Bei regelmäßigen Fahrten gilt das Ergebnis auch für die nächsten Tage (gleicher Start) – Art und Minuten werden gemerkt
const accOf = (t, pick) => (pick ? ACC[`${t.id}:pick`] : ACC[t.id] || (t.routine && ACC[`r:${t.routine}`])) || null;
const accBuf = () => 2;   // kleine feste Reserve zum Losgehen – keine Einstellung (Thomas, 16.12.: „Was stelle ich beim Puffer ein?“)
// Tür zu Tür: eine einzige Los-Zeit überall – Abfahrt minus Fußweg minus Puffer
const leaveAt = (dep, wmin) => Date.parse(dep) - ((+wmin || 0) + accBuf()) * MIN;
// „Los um“ mit Puffer; rot („los – seit“) erst, wenn auch ohne Puffer die Zeit vorbei ist – sonst ruhig „Jetzt los!“
const leaveTxt = (dep, wmin, Cap = "Los") => { const go = leaveAt(dep, wmin), hard = Date.parse(dep) - (+wmin || 0) * MIN, now = Date.now();
  return now > hard ? { cls: "late", txt: `${Cap === "Los" ? "Los" : "los"} – seit ${Math.round((now - hard) / MIN)} Min.` } : go - now <= MIN ? { cls: "warn-t", txt: "Jetzt los!" } : { cls: go - now <= 10 * MIN ? "warn-t" : "", txt: `${Cap} um ${hm(new Date(go).toISOString())}` }; };
let ACC_OPEN = null;   // aufgeklappte Einstellungen von „Wann muss ich los?“ (sonst nur eine Zeile)
function accessBox(t, pick = false) {
  const wf = !pick && t.legs[0].walkFrom;
  if (wf?.min) { const buf = accBuf(), go = leaveAt(t.legs[0].dep.rt, wf.min), left = Math.round((go - Date.now()) / MIN);
    const lt = leaveTxt(t.legs[0].dep.rt, wf.min);
    return `<div class="acc"><div class="acc-line"><b class="${lt.cls}">${lt.txt}</b>
      <span class="small muted">ab ${esc(cleanStop(wf.name))} · ${wf.min} Min. zu Fuß</span></div>
      <div class="chips">${walkBtn(wf, t.legs[0].dep)}</div></div>`; }
  const a = accOf(t, pick), dep = pick ? Date.parse(t.legs[t.legs.length - 1].arr.rt) : Date.parse(t.legs[0].dep.rt), pref = t.routine && ACC[`r:${t.routine}`]?.mode, pk = pick ? "|pick" : "";
  if (a?.busy) return `<div class="acc"><div class="spinner"></div></div>`;
  if (!a?.min) { const ch = [["WALK", `${ic("walk", "i-in")} Zu Fuß`], ["CAR", `${ic("car", "i-in")} Mit dem Auto`]].sort((x, y) => (y[0] === pref) - (x[0] === pref));
    return `<div class="acc"><span class="small"><b>${pick ? "Wann muss ich zum Abholen los?" : "Wann muss ich los?"}</b> Ab deinem Standort${pick ? ` zu ${esc(cleanStop(t.legs[t.legs.length - 1].arr.name))}` : ""}:</span>
    <div class="chips">${ch.map(([m, l]) => `<button class="chip" data-acc="${t.id}|${m}${pk}">${l}</button>`).join("")}</div>${a?.err ? `<div class="small late">${esc(a.err)}</div>` : ""}</div>`; }
  const buf = accBuf(), park = a.mode === "CAR" ? PARK : 0, need = a.min + park + buf, go = dep - need * MIN, left = Math.round((go - Date.now()) / MIN);
  const how = `${a.rough ? "grob " : "ca. "}${a.min} Min. ${a.mode === "CAR" ? "mit dem Auto" : "zu Fuß"}${park ? ` + ${park} Min. Parken` : ""}`;
  const old = !ACC[t.id] ? ` · wie beim letzten Mal (${day(new Date(a.at).toISOString())})` : "";
  const open = ACC_OPEN === t.id;
  // kompakt: eine Zeile – Details erst auf Tipp
  return `<div class="acc"><button class="acc-line" data-accopen="${t.id}" aria-expanded="${open}"><b class="${left < 0 ? "late" : left <= 10 ? "warn-t" : ""}">${pick ? "Zum Abholen " : ""}${left < 0 ? `los – seit ${-left} Min.` : left <= 1 ? (pick ? "jetzt los!" : "Jetzt los!") : `${pick ? "los" : "Los"} um ${hm(go)}`}</b>
    <span class="small muted">${how.replace(/^(ca\.|grob) /, "")}</span>${chevI(open)}</button>
    ${!open ? "" : `<div class="small muted" style="margin-top:4px">${a.rough ? "Grob geschätzt" : "Geschätzt"} ab deinem Standort um ${hm(a.at)}${old}. Der Standort wird nur dafür genutzt und nicht gespeichert.</div>
    <div class="chips"><button class="chip" data-acc="${t.id}|${a.mode}${pk}">${ic("refresh", "i-in")} Neu berechnen</button><button class="chip" data-acc="${t.id}|${a.mode === "CAR" ? "WALK" : "CAR"}${pk}">${a.mode === "CAR" ? "🚶 Lieber zu Fuß" : "🚗 Lieber Auto"}</button>${walkBtn(null, { name: t.legs[0].dep.name, lat: t.legs[0].dep.lat, lon: t.legs[0].dep.lon }, a.mode)}</div>`}</div>`;
}
function bindAccess(t) {
  $app.querySelectorAll("[data-accopen]").forEach(b => b.onclick = () => { ACC_OPEN = ACC_OPEN === b.dataset.accopen ? null : b.dataset.accopen; render(); });
  $app.querySelectorAll("[data-acc]").forEach(b => b.onclick = () => {
    const [id, mode, pk] = b.dataset.acc.split("|"), pick = pk === "pick", k = pick ? `${id}:pick` : id;
    if (!navigator.geolocation) { ACC[k] = { err: "Dein Gerät gibt keinen Standort heraus." }; return render(); }
    ACC[k] = { busy: true }; render();
    navigator.geolocation.getCurrentPosition(async pos => {
      try { const r = await api(`/api/trips/${id}/access`, { method: "POST", body: { lat: pos.coords.latitude, lon: pos.coords.longitude, mode, ...(pick ? { to: "arr" } : {}) } });
        ACC[k] = { min: r.min, mode: r.mode, rough: r.rough, at: Date.now() };
        if (t?.routine && !pick) ACC[`r:${t.routine}`] = ACC[k]; ACC_OPEN = null; }   // gilt auch für die nächsten Fahrten dieser Serie
      catch (e) { ACC[k] = { err: e.message }; }
      saveAcc(); render();
    }, () => { ACC[k] = { err: "Ohne Standort kann ich den Weg nicht schätzen. Bitte den Standort für Umstiegsheld erlauben." }; render(); }, { enableHighAccuracy: false, timeout: 15000, maximumAge: 60000 });
  });
}
// Mitverfolgen: aus Sicht der abholenden Person – Ankunft, Gleis, Tag, Abweichung und „Wann muss ich zum Abholen los?“
function followHero(t) {
  const L = t.legs, z = L[L.length - 1].arr, a = L[0].dep, d = t.finalDelay ?? 0, dest = cleanStop(z.name);
  const wd = ms => new Date(ms).toLocaleDateString("de-DE", { weekday: "short", day: "2-digit", month: "2-digit", timeZone: "Europe/Berlin" });
  const tr = (t.transfers || []).find(x => x.status === "RISK" || x.status === "WATCH");
  const state = t.phase === "done" ? `Angekommen um ${hm(z.rt)}.` : t.status === "LOST" ? "Ein Anschluss klappt nicht – die Ankunft ändert sich noch. Ich sage Bescheid, sobald die neue Verbindung steht."
    : planOnly(t) ? "Laut Fahrplan – Live-Zeiten kommen kurz vor der Abfahrt."
    : `${d >= 3 ? `ca. ${d} Min. später als geplant (${hm(z.plan)})` : d <= -3 ? `ca. ${-d} Min. früher als geplant` : "Alles läuft nach Plan"}${tr ? `, Umstieg in ${esc(cleanStop(tr.at))} ist ${tr.status === "RISK" ? "gefährdet" : "knapp"}` : ""}.`;
  const cls = planOnly(t) ? `PLAN${planTight(t) ? " tight" : ""}` : t.status;
  return `<section class="hero s-${cls}"><div class="k">${t.phase === "before" ? `Abfahrt ${wd(Date.parse(a.rt))} ${hm(a.rt)} ab ${esc(cleanStop(a.name))}` : t.phase === "done" ? "Angekommen" : "Unterwegs"}</div>
    <h2>Ankunft ${esc(dest)}: ${hm(z.rt)}</h2>
    <p><b>${wd(Date.parse(z.rt))}${z.platform ? ` · ${esc(platWord(t.legs[t.legs.length - 1], z.platform))}` : ""}</b></p><p>${state}</p>
    ${t.phase !== "done" && t.status !== "LOST" ? accessBox(t, true) : ""}</section>`;
}
function jetztCard(t, slim = false) {
  if (t.follow === true) { const z = t.legs[t.legs.length - 1].arr;   // mitverfolgt: Ankunft statt eigener Schritte
    return `<button class="hero jetzt${slim ? " slim" : ""} s-${planOnly(t) ? `PLAN${planTight(t) ? " tight" : ""}` : t.status}" data-open="${t.id}"><div class="jk"><span>${ic("eye", "i-in")} Mitverfolgt · ${esc(cleanStop(t.legs[0].dep.name))} → ${esc(cleanStop(z.name))}</span><span>${esc(listState(t))}</span></div>
      <div class="jt"><b>${hm(z.rt)}</b> <span>Ankunft${z.platform ? ` · ${esc(platWord(t.legs[t.legs.length - 1], z.platform))}` : ""}</span></div></button>`; }
  // Knapp, aber der nächste fährt denselben Weg: ruhig (gelb), ohne Plan B – „klappt's nicht: 11:12“
  const rn0 = t._pb || t._sw ? null : recNow(t), swH = rn0 ? sameWayAlt(t, rn0.k) : null;
  if (swH) { const trH = t.transfers[rn0.k], lostH = trH.status === "LOST" || trH.gap < 0; return jetztCard({ ...t, status: lostH ? "RISK" : "WATCH", _sw: { a: swH, at: trH.at, lost: lostH } }, slim); }
  const rn = rn0;
  // Du sitzt in einem Zug, der laut Daten vorher endet, und es gibt keinen stimmigen Vorschlag: genau das sagen (nicht „aussteigen in …“)
  const cr = !rn ? cutRide(t) : -1;
  if (cr >= 0) { const l = t.legs[cr];
    return `<button class="hero jetzt${slim ? " slim" : ""} s-WATCH" data-open="${t.id}"><div class="jk"><span>${t.rname ? `${ic("repeat", "i-in")} ${esc(t.rname)}` : `${esc(shortPlace(t.legs[0].walkFrom?.name || t.legs[0].dep.name))} → ${esc(shortPlace(t.legs[t.legs.length - 1].walkTo?.name || t.legs[t.legs.length - 1].arr.name))}`}</span><span class="jpill">Achtung</span></div>
      <div class="jt"><b>${esc(nice(l))}</b> <span>laut Daten nicht bis ${esc(cleanStop(l.arr.name))}</span></div>
      <div class="js">Bleibst du drin? Antippen</div></button>`; }
  // Gefährdet (noch nicht geplatzt): deine Fahrt bleibt oben, Plan B als Zeile darunter – erst wenn es nicht mehr klappt, ersetzt Plan B die Karte
  if (rn && t.status === "RISK") return jetztCard({ ...t, status: "RISK", _pb: rn }, slim);
  if (rn) return `<button class="hero jetzt${slim ? " slim" : ""} s-${t.status}" data-open="${t.id}"><div class="jk"><span>${t.rname ? `${ic("repeat", "i-in")} ${esc(t.rname)}` : `${esc(shortPlace(t.legs[0].walkFrom?.name || t.legs[0].dep.name))} → ${esc(shortPlace(t.legs[t.legs.length - 1].walkTo?.name || t.legs[t.legs.length - 1].arr.name))}`}</span><span class="jpill">Plan B</span></div>
    <div class="jt"><b>${hm(rn.a.dep)}</b> <span>ab ${esc(cleanStop(rn.a.legs?.[0]?.from?.name || (rn.a.from === "start" ? t.legs[0].dep.name : rn.a.at)))} · ${esc((rn.a.legs || []).map(l => nice(l)).join(" → "))}</span></div>
    ${rn.a.walkStart >= 1 ? `<div class="jpos">${ic("walk", "i-in")}<span><b>Los um ${hm(new Date(leaveAt(rn.a.dep, rn.a.walkStart)).toISOString())}</b> · ${rn.a.walkStart} Min. zu Fuß</span></div>` : ""}
    <div class="js">${esc(t.title)} – besser so, antippen</div></button>`;
  const n = t.next, lbl = n ? (/^\d/.test(n.label) && n.mode && MODE[n.mode] ? `${MODE[n.mode][0]} ${n.label}` : n.label) : "";
  const wf0 = t.legs[0].walkFrom?.min, when = t.phase === "enroute" ? "unterwegs" : wf0 ? (leaveAt(t.legs[0].dep.rt, wf0) <= Date.now() + MIN ? "jetzt los!" : `los ${inMin(new Date(leaveAt(t.legs[0].dep.rt, wf0)).toISOString())}`) : inMin(t.legs[0].dep.rt);
  const what = !n ? "" : n.cancelled ? `<span class="late">${esc(lbl)} fällt aus</span>` : `${esc(lbl)}${n.platform ? ` · ${esc(platWord(n, n.platform))}` : ""}`;
  return `<button class="hero jetzt${slim ? " slim" : ""} s-${planOnly(t) ? `PLAN${planTight(t) ? " tight" : ""}` : t.status}" data-open="${t.id}">
    <div class="jk"><span>${t.rname ? `${ic("repeat", "i-in")} ${esc(t.rname)}` : `${esc(shortPlace(t.legs[0].walkFrom?.name || t.legs[0].dep.name))} → ${esc(shortPlace(t.legs[t.legs.length - 1].walkTo?.name || t.legs[t.legs.length - 1].arr.name))}`} · ${esc(when)}</span><span class="jpill${t.status === "OK" && (t.finalDelay || 0) >= 3 ? " late-ok" : ""}">${esc(t._sw ? (t._sw.lost ? "Neuer Weg" : "Knapp") : listState(t))}</span></div>
    ${n?.leave && n.kind === "board" && t.phase === "before" ? (() => { const go = leaveAt(n.at, n.walkFrom.min), left = Math.round((go - Date.now()) / MIN);
      const lt = leaveTxt(n.at, n.walkFrom.min);
      return `<div class="jpos">${ic("walk", "i-in")}<span><b class="${lt.cls}">${lt.txt}</b> · ${n.walkFrom.min} Min. zu Fuß</span></div>`; })() : ""}
    ${n ? `<div class="jt"><b>${hm(n.at)}</b> <span>${n.kind === "board" || n.kind === "change" ? `ab ${esc(cleanStop(n.station || ""))} · ` : n.kind === "ride-change" ? `aussteigen ${esc(cleanStop(n.station || ""))}` : n.kind === "ride-arrive" ? `an ${esc(cleanStop(n.station || ""))}` : ""}${n.kind === "board" || n.kind === "change" ? what : n.platform ? ` · ${esc(platWord(n, n.platform))}` : ""}</span></div>` : ""}
    ${n ? posShort(n, t.legs[n.i]) : ""}
    ${t._pb ? `<div class="jpb">${ic("swap", "i-in")}<span><b>Plan B:</b> ${hm(t._pb.a.dep)} ab ${esc(cleanStop(t._pb.a.legs?.[0]?.from?.name || (t._pb.a.from === "start" ? t.legs[0].dep.name : t._pb.a.at)))} · ${esc((t._pb.a.legs || []).map(l => nice(l)).join(" → "))}${t._pb.a.arr ? ` · an ${hm(t._pb.a.arr)}` : ""}</span></div>` : ""}
    <div class="js">${t._sw ? esc(t._sw.lost ? `Umstieg ${cleanStop(t._sw.at)} klappt nicht · nimm den um ${hm(t._sw.a.dep)}` : `Umstieg ${cleanStop(t._sw.at)} knapp · sonst der um ${hm(t._sw.a.dep)}`) : esc(t.status === "OK" ? (n?.then && !n.then.lost ? `Umstieg ${cleanStop(n.then.station || "")} klappt · ${n.then.gap} Min.` : (() => { const z = t.legs[t.legs.length - 1], w = z.walkTo ? (z.walkEnd || 0) * MIN : 0; return `${t.phase === "enroute" ? "an" : "Ankunft"} ${hm(new Date(Date.parse(z.arr.rt) + w).toISOString())} ${shortPlace(z.walkTo?.name || z.arr.name)}`; })()) : t.status === "WATCH" && /^Noch läuft/.test(t.title || "") ? knappLine(t) : t.title === listState(t) ? String(t.sub || "").split(/(?<=\.) /)[0] : t.title)}${t.status === "LOST" ? " – antippen" : ""}</div></button>`;
}

// Angekündigte regelmäßige Fahrt: ab wann sie überwacht wird (überall derselbe Begriff)
const leadMs = r => (r.lead || 180) * MIN, leadTxt = r => ((r.lead || 180) >= 120 ? "ca. 3 Std." : "ca. 1 Std.");
const pendAt = r => Date.parse(r.next.at) - leadMs(r);
const pendText = r => (pendAt(r) > Date.now() ? `Überwachung ab ${hm(new Date(pendAt(r)).toISOString())}` : "Überwachung startet gleich");
// Vier Kacheln: alles, was man starten kann
// ---------- Startseite für neue Besucher (Testrunde 19.12.) ----------
// Ein Hauptweg statt vier gleich lauter Kacheln, das stärkste Argument (Plan B) über der Falz, Installieren mit Nutzen, Instagram-Hinweis klein.
const NEWHOME = true;   // neue Startseite für alle freigegeben (Peter 19.12.)
function freshTop() {
  const inapp = INAPP && !standalone ? `<p class="inapp-line small">${ic("info", "i-in")} Im ${esc(INAPP)}-Browser kann ich dich später nicht warnen. <button class="link small" data-inappcopy>Link kopieren</button> und in ${isIOS ? "Safari" : "Chrome"} öffnen – oder erst hier ausprobieren.</p>` : "";
  // Design-Testrunde 27.12.: Worum es geht steht über der Überschrift, „Kostenlos …“ direkt unter dem Hauptknopf, Plan B wird erklärt, Beispiel ohne Video-Versprechen
  return `<p class="hero-eyebrow">Anschluss-Wächter für Bus und Bahn</p>
    <h1 class="hero-h">Dein Weg. Ich pass auf.</h1>
    <p class="lead">Fahrplan-Apps zeigen dir alles – wenn du nachschaust. <b>Ich schau für dich</b> und sag Bescheid, wenn's knapp wird. Gleich mit Plan B: der besten anderen Verbindung.</p>
    <button class="btn cta-big" data-quick>${ic("locate", "i-in")} Schnell weg – wohin?</button>
    <p class="small muted cta-sub">Start ist dein Standort, du tippst nur das Ziel.</p>
    <ul class="trust-row" aria-label="Kosten und Datenschutz">${["Kostenlos", "Ohne Anmeldung", "Ohne Werbung"].map(x => `<li>${ic("check", "i-in")}${x}</li>`).join("")}</ul>
    ${inapp}
    ${demoGone() ? "" : `<button class="demo-mini" data-demo><span class="dm-play" aria-hidden="true">${ic("chevr")}</span><span><b>So hilft Umstiegsheld, wenn ein Anschluss wackelt</b><span class="small muted">Beispiel in 4 Bildern</span></span></button>`}`;
}
function freshTiles() {
  const tile = (attr, icon, title, sub) => `<button class="tile" ${attr}><span class="ti-ic" aria-hidden="true">${icon}</span><b>${title}</b><span>${sub}</span></button>`;
  return `<div class="tiles4 tiles-sm">
    ${tile('data-go="add"', ic("plus"), "Fahrt planen", "Von – nach, auch später")}
    ${tile('data-go="routines"', ic("repeat"), "Regelmäßige Fahrten", "Arbeitsweg, Schulweg, Dienste …")}
    ${tile("data-tnear", ic("clock"), "Abfahrten in der Nähe", "Was fährt gleich?")}
    ${tile("data-fboard", ic("home"), "Meine Orte", PLACES.some(x => x.place) ? "Antippen oder von Ort zu Ort ziehen" : "Zuhause, Arbeit … mit einem Tipp")}
  </div>`;
}
const whoLine = () => `<p class="who-line small">Unabhängig, aus Berlin · <a href="/ueber">Wer steckt dahinter? ›</a></p>`;
const joinBtn = () => `<button class="join-link" data-linkjoin>${isIOS && standalone ? "In Safari angelegt? Code eingeben" : "Code von einem anderen Gerät eingeben"} ›</button>`;
function freshFoot() {
  const can = !standalone && (INSTALL || isIOS || isAndroid);
  if (can && INSTALLED && !INSTALL) return `<div class="inst-done small">✓ <b>Liegt auf deinem Startbildschirm.</b> Öffne Umstiegsheld ab jetzt am besten dort. ${isAndroid && !INAPP ? `<a class="btn inst-open" href="intent://${location.host}/#Intent;scheme=https;category=android.intent.category.BROWSABLE;end" data-instopen>In der App öffnen</a><span class="small muted">Tut sich nichts: das Umstiegsheld-Symbol auf dem Startbildschirm antippen.</span>` : `Öffne sie über das Symbol auf dem Startbildschirm – nur dort warne ich dich auch bei gesperrtem Handy.`}</div>
    ${whoLine()}`;
  return `${can ? `<button class="inst-card" data-finstall><img src="/icon-192.png" alt="" width="44" height="44"><span class="ic-txt"><b>Als App aufs Handy</b><span class="small muted">Warnt dich auch bei gesperrtem Handy · ohne App-Store</span></span><span class="inst-go">Installieren</span></button>` : ""}
    ${whoLine()}`;
}
// ---------- „Meine Orte“ als Fahrplan zum Antippen (Peter 19.12., Idee wie SBB-Touch-Fahrplan, eigenes Aussehen) ----------
// Antippen = von hier dorthin, jetzt. Mit dem Finger von Ort zu Ort ziehen = diese Strecke, jetzt. Darunter die gespeicherten Strecken.
function placesBoard() {
  const has = PLACES.filter(x => x.place), lower = has.map(x => `${x.icon} ${x.name}`.toLowerCase());
  const nodes = [{ k: "here", icon: "📍", name: "Hier", sub: "dein Standort" },
    ...has.map(pl => ({ k: `p${PLACES.indexOf(pl)}`, icon: pl.icon || "📍", name: pl.name, sub: cleanStop(pl.place.name) })),
    ...(!lower.some(x => /zuhause|🏠/.test(x)) ? [{ k: "new|🏠|Zuhause", icon: "🏠", name: "Zuhause", sub: "Adresse eintragen", add: true }] : []),
    ...(!lower.some(x => /arbeit|💼/.test(x)) ? [{ k: "new|💼|Arbeit", icon: "💼", name: "Arbeit", sub: "Adresse eintragen", add: true }] : []),
    { k: "new|📍|", icon: "＋", name: "Ort", sub: "hinzufügen", add: true }];
  const ov = document.createElement("div"); ov.className = "pb-wrap"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-label", "Meine Orte");
  ov.innerHTML = `<div class="pb-tt"><h1 class="pb-title">Meine Orte</h1>${has.length ? `<button class="link" data-pbedit>Bearbeiten</button>` : ""}</div>
    <p class="small muted pb-hint pb-hint-edit">Tippe auf einen Ort, um Name, Symbol oder Adresse zu ändern – oder ihn zu löschen.</p>
    <p class="small muted pb-hint pb-hint-go">Antippen: von hier dorthin, jetzt. ${has.length ? "<b>Oder mit dem Finger von einem Ort zum anderen ziehen.</b>" : "Erst Zuhause oder Arbeit eintragen – dann reicht ein Tipp."}</p>
    <div class="pb-grid">${nodes.map(n => `<button class="pb-node${n.add ? " add" : ""}${n.k === "here" ? " here" : ""}" data-pbk="${esc(n.k)}"><span class="pb-emo" aria-hidden="true">${n.icon}</span><b>${esc(n.name)}</b><span class="small muted">${esc(n.sub)}</span></button>`).join("")}</div>
    <svg class="pb-line" aria-hidden="true"><line x1="0" y1="0" x2="0" y2="0"/></svg>
    ${FAVS.length ? `<p class="pk-h" style="margin-top:16px">Deine Strecken</p><ul class="pb-favs">${FAVS.slice(0, 8).map((f, i) => `<li><button data-pbfav="${i}"><b>${esc(cleanStop(f.from.name))} → ${esc(cleanStop(f.to.name))}</b><span class="small muted">sonst ${esc(f.time)} · ${esc(f.trains.join(" → "))}</span></button></li>`).join("")}</ul>` : ""}`;
  const hd = document.querySelector("header.top");   // Menüleiste oben bleibt sichtbar (Peter 19.12.)
  if (hd) { ov.style.top = `${Math.max(0, hd.getBoundingClientRect().bottom)}px`; ov.style.paddingTop = "12px"; }
  document.body.appendChild(ov); document.body.classList.add("pb-open");
  const hb = document.getElementById("hdrBack"), brand = document.querySelector(".brand");
  if (hb) hb.hidden = false; if (brand) brand.hidden = true;   // „‹ Zurück“ oben in der blauen Leiste wie auf allen Unterseiten (Peter 19.12.)
  const close = () => { ov.remove(); document.body.classList.remove("pb-open"); hd?.removeEventListener("click", onHd, true); headerBack(); };
  const onHd = e => { const back = e.target.closest("#hdrBack"); close(); if (back) { e.stopPropagation(); e.preventDefault(); } };
  hd?.addEventListener("click", onHd, true);   // Zurück schließt nur die Orte; Hilfe/Einstellungen schließen sie und gehen ganz normal weiter
  const nodeOf = k => nodes.find(n => n.k === k);
  const here = () => new Promise(res => { if (!navigator.geolocation) return res(null);
    navigator.geolocation.getCurrentPosition(p => res({ eva: "", name: "Mein Standort", area: "genau hier", lat: p.coords.latitude, lon: p.coords.longitude, stop: true, here: true }), () => res(null), { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }); });
  const placeOf = async n => (n.k === "here" ? here() : placeObj(PLACES[+n.k.slice(1)]));
  const go2 = async (a, b) => {   // Strecke a → b, ab jetzt
    if (b.add || a.add) return addPlace(b.add ? b : a);
    const [A, B] = [await placeOf(a), await placeOf(b)];
    if (!A) return alert("Standort gerade nicht verfügbar\n\nZiehe stattdessen von einem deiner Orte los – oder erlaube den Standort.");
    close(); startWizard(); W.quick = a.k === "here"; W.rFrom = A; W.rTo = B; W.when = Date.now(); W.conns = null; W.step = "conns"; go("add");
  };
  const addPlace = n => { close(); startWizard(); go("add"); const [, icon, name] = n.k.split("|"); W.step = "@board"; startPlace(); if (W?.pl) { W.pl.icon = icon || "📍"; W.pl.name = name || ""; W.plIconSet = !!name; render(); } };
  ov.querySelectorAll("[data-pbfav]").forEach(b => b.onclick = () => { const f = FAVS[+b.dataset.pbfav]; close(); startWizard(); W.rFrom = f.from; W.rTo = f.to; W.when = Date.now(); W.conns = null; W.step = "conns"; go("add"); });
  // Bearbeiten (Peter 19.12.): Umschalter oben rechts, dann führt ein Tipp auf einen Ort zur Ort-Maske (ändern/löschen) und zurück hierher
  const editBtn = ov.querySelector("[data-pbedit]");
  editBtn?.addEventListener("click", () => { const on = ov.classList.toggle("editing"); editBtn.textContent = on ? "Fertig" : "Bearbeiten"; });
  const editPlace = n => { close(); startWizard(); W.step = "@board"; view = "add"; startPlace(+n.k.slice(1)); };
  // Ziehen von Ort zu Ort (Zeiger: Finger, Maus, Stift) – kurzer Tipp ohne Bewegung = von hier dorthin
  const line = ov.querySelector(".pb-line line"), svg = ov.querySelector(".pb-line");
  let drag = null;
  const center = el => { const r = el.getBoundingClientRect(), o = svg.getBoundingClientRect(); return [r.left + r.width / 2 - o.left, r.top + r.height / 2 - o.top]; };
  const under = (x, y) => document.elementFromPoint(x, y)?.closest?.("[data-pbk]");
  ov.querySelectorAll("[data-pbk]").forEach(el => {
    el.addEventListener("pointerdown", e => { drag = { el, x: e.clientX, y: e.clientY, moved: false }; el.setPointerCapture?.(e.pointerId); });
    el.addEventListener("pointermove", e => { if (!drag || drag.el !== el || ov.classList.contains("editing")) return;
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 12) drag.moved = true;
      if (!drag.moved) return;
      const [x1, y1] = center(el), o = svg.getBoundingClientRect(); svg.classList.add("on");
      line.setAttribute("x1", x1); line.setAttribute("y1", y1); line.setAttribute("x2", e.clientX - o.left); line.setAttribute("y2", e.clientY - o.top);
      ov.querySelectorAll(".pb-node.hot").forEach(n => n.classList.remove("hot")); const t = under(e.clientX, e.clientY); if (t && t !== el) t.classList.add("hot"); });
    el.addEventListener("pointerup", e => { if (!drag || drag.el !== el) return;
      const d = drag; drag = null; svg.classList.remove("on"); ov.querySelectorAll(".pb-node.hot").forEach(n => n.classList.remove("hot"));
      const a = nodeOf(el.dataset.pbk);
      if (ov.classList.contains("editing")) { if (a.add) return addPlace(a); if (a.k !== "here") return editPlace(a); return; }
      if (!d.moved) { if (a.add) return addPlace(a); if (a.k === "here") { close(); return quickAway(); } return go2(nodeOf("here"), a); }
      const t = under(e.clientX, e.clientY); if (t && t !== el) go2(a, nodeOf(t.dataset.pbk)); });
    el.addEventListener("pointercancel", () => { drag = null; svg.classList.remove("on"); });
  });
}
function tiles(cur, shown = []) {
  // Knapp, aber der nächste fährt denselben Weg: kein Alarm (keine rote SOS-Kachel) – die Karte sagt schon, was dann passiert
  const sosTrip = trips.find(t => t.active !== false && sosAvailable(t) && !(() => { const r = recNow(t); return r && sameWayAlt(t, r.k); })());
  const redTop = sosTrip && shown.some(x => x.id === sosTrip.id);   // rote Karte steht schon oben -> Kachel nicht auch noch rot
  const tile = (attr, icon, title, sub, cls = "") => `<button class="tile ${cls}" ${attr}><span class="ti-ic" aria-hidden="true">${icon}</span><b>${title}</b><span>${sub}</span></button>`;
  return `<div class="tiles4">
    ${tile('data-go="add"', ic("plus"), "Fahrt planen", "Von – nach, auch später")}
    ${(() => { const cnt = L => { const np = new Set(L.filter(r => r.pkg).map(r => r.pkg)).size, ns = L.filter(r => !r.pkg).length; return { np, ns, n: np + ns }; };   // Paket zählt einmal
      const all = cnt(ROUTINES), on = cnt(ROUTINES.filter(r => !r.paused)), txt = c => [c.ns ? `${c.ns} ${c.ns === 1 ? "Fahrt" : "Fahrten"}` : "", c.np ? `${c.np} ${c.np === 1 ? "Paket" : "Pakete"}` : ""].filter(Boolean).join(" · ");
      return tile('data-go="routines"', `${ic("repeat")}${all.n ? `<em class="cnt">${all.n}</em>` : ""}`, "Regelmäßige Fahrten", !all.n ? "Arbeitsweg, Schulweg, Dienste …" : on.n ? `${txt(on)} überwacht` : `${txt(all)} pausiert`); })()}
    ${tile("data-tnear", ic("clock"), "Abfahrten in der Nähe", "Was fährt gleich?")}
    ${sosTrip && (sosTrip.status === "RISK" || sosTrip.status === "LOST") ? tile(`data-sos="${sosTrip.id}" data-sosopen`, "!", "SOS: Anschluss in Gefahr", "Dein Plan klappt wohl nicht – ich suche sofort eine andere Verbindung", redTop ? "quick" : "sos")
      : sosTrip && sosTrip.status === "WATCH" ? tile(`data-sos="${sosTrip.id}" data-sosopen`, ic("alt"), "Anschluss wird knapp", "Möglichkeiten ab deinem Zug ansehen", "quick")
      : tile("data-fboard", ic("home"), "Meine Orte", PLACES.some(x => x.place) ? "Antippen oder von Ort zu Ort ziehen" : "Zuhause, Arbeit … mit einem Tipp")}
  </div>`;
}
function bindTiles() {
  $app.querySelector("[data-demo]")?.addEventListener("click", demoPlay);
  $app.querySelector("[data-demohide]")?.addEventListener("click", () => { demoHide(); render(); });
  $app.querySelectorAll("[data-idle]").forEach(b => b.onclick = async () => { const k = b.dataset.idle, rs = (ROUTINES || []).filter(r => k === "ok" || k === "pause" ? r.idleAsk : r.auto);
    if (k === "keep") { try { localStorage.setItem("rb_idlekeep", rs.map(r => r.id).join()); } catch {} return render(); }
    for (const r of rs) await rCall(`/api/routines/${r.id}`, { method: "PATCH", body: k === "ok" ? { idleOk: true } : { paused: k === "pause" } });
    if (k === "ok") flash = "Danke – deine regelmäßigen Fahrten laufen weiter."; else if (k === "on") flash = "Wieder an – ich passe wieder auf.";
    reloadRoutines(); });
  $app.querySelectorAll("[data-tnear]").forEach(b => b.onclick = () => { startWizard(); W.mode = "train"; W.step = "station"; W.nearAuto = true; W.nearTile = true; go("add"); });
  $app.querySelectorAll("[data-sosopen]").forEach(b => b.addEventListener("click", () => { openId = b.dataset.sos; }, true));
  $app.querySelectorAll("[data-quick]").forEach(b => b.onclick = quickAway);
  $app.querySelector("[data-fboard]")?.addEventListener("click", placesBoard);
  $app.querySelector("[data-inappcopy]")?.addEventListener("click", async e => { try { await navigator.clipboard.writeText("https://umstiegsheld.de/"); e.currentTarget.textContent = "Kopiert ✓"; } catch { alert("Adresse: umstiegsheld.de"); } });
  $app.querySelector("[data-finstall]")?.addEventListener("click", doInstall);
}
// „Schnell weg von hier“: Start = Standort, ab jetzt, Ziel aus deinen Wegen/Favoriten oder eintippen
function quickAway() {
  startWizard(); W.quick = true; W.when = Date.now();
  if (!navigator.geolocation) { go("add"); return; }
  go("add");
  navigator.geolocation.getCurrentPosition(pos => { if (!W?.quick) return; W.rFrom = { eva: "", name: "Mein Standort", area: "genau hier", lat: pos.coords.latitude, lon: pos.coords.longitude, stop: true, here: true }; render(); },
    err => { if (!W?.quick) return; W.geoNote = err?.code === 1 ? "Dein Standort ist aus. Tipp bei „Von“ deinen Start ein – oder erlaube den Standort für umstiegsheld.de in den Browser-Einstellungen." : "Dein Standort ist gerade nicht zu finden. Tipp bei „Von“ deinen Start ein."; render(); },
    { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
}

// Wann? „heute“ nicht nennen, sonst „morgen“ bzw. Wochentag – damit eine Ankunft am nächsten Tag nicht übersehen wird
const dayPre = iso => { const ms = Date.parse(iso), now = Date.now(); return sameDay(ms, now) ? "" : sameDay(ms, now + 864e5) ? "morgen " : `${new Date(ms).toLocaleDateString("de-DE", { weekday: "short", timeZone: "Europe/Berlin" })} `; };
// Übernachtung: ein langer Halt über die Nacht (≥ 3 Std., Weiterfahrt an einem anderen Tag)
// Übernachtung = mindestens 3 Std. Warten, und 3 Uhr nachts (Berliner Zeit) liegt in der Wartezeit
const berlinMin = ms => { const [h, m] = new Intl.DateTimeFormat("de-DE", { timeZone: "Europe/Berlin", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(ms)).split(":").map(Number); return h * 60 + m; };
function nightGap(arr, dep, at) {
  const a = Date.parse(arr), d = Date.parse(dep), g = Math.round((d - a) / MIN);
  if (g < 180) return null;
  const to3 = (180 - berlinMin(a) + 1440) % 1440;   // Minuten bis zum nächsten 3:00 Uhr
  return a + to3 * MIN <= d ? { at, arr, dep, gap: g } : null;
}
const nightOf = a => { const L = a?.legs || []; for (let j = 0; j + 1 < L.length; j++) { const n = nightGap(L[j].to.rt || L[j].to.plan, L[j + 1].from.rt || L[j + 1].from.plan, cleanStop(L[j].to.name)); if (n) return n; } return null; };
// Ziel im Ausland? (Bahnhofsnummern in Deutschland beginnen mit 80)
const abroad = t => { const z = t.legs[t.legs.length - 1].arr; return !/^80\d{5}$/.test(String(z.eva || "")); };
// Plan geht nicht mehr: die Empfehlung gleich im roten Kasten – ein Tipp genügt. Daneben genau ein zweiter Weg: bei der Bahn gegenprüfen.
function bestRec(t) {
  let a = null, data = "", list = null;
  const hl = t.here && (t.here.mode === "cancel" || t.here.mode === "missed") ? t.here.list : null;
  if (hl?.length) { const i = bestIdx(hl); if (i >= 0) { a = hl[i]; data = `${t.id}|0|${i}|here`; list = hl; } }
  if (!a) { const k = t.transfers.findIndex(x => x.status === "LOST" && x.alt?.length); if (k >= 0) { const i = bestIdx(t.transfers[k].alt, t.plan.dep); if (i >= 0) { a = t.transfers[k].alt[i]; data = `${t.id}|${k}|${i}`; list = t.transfers[k].alt; } } }
  return { a, data, list };
}
function heroRec(t, SK = false) {
  if (t.follow !== true && !SK && recNow(t)) return "";   // die Plan-B-Karte direkt darunter zeigt die Empfehlung schon – nicht doppelt
  if (t.status !== "LOST" || t.phase === "done") return "";
  const { a, data, list } = bestRec(t);
  const bc = bahnCheck(t);
  if (bc?.cut) resolveForeign(t.legs).then(ok => ok && render());
  const bahnBtn = bc ? `<a class="btn sec small-btn bahn-check" href="${esc(bc.url)}" target="_blank" rel="noopener" data-bahncheck>Bei der Bahn gegenprüfen <span>ab ${esc(bc.from)} ${hm(bc.at)}${bc.cut ? ` · bis ${esc(bc.to)} (Ausland fehlt)` : ""}</span></a>` : "";
  if (!a) return bahnBtn ? `<div class="hero-rec"><div class="small">Ich finde gerade keine passende Möglichkeit und suche weiter.</div>${bahnBtn}</div>` : "";
  const zb = t.ticket === "spar" && !t.zbLifted && a.zb;
  const l0 = a.legs?.[0], pl = a.depPl ? ` · ${platWord(l0 || { label: a.label }, a.depPl)}` : "";
  const night = nightOf(a), dest = cleanStop(t.legs[t.legs.length - 1].arr.name), more = (list?.length || 0) - dupAlts(list, list ? list.indexOf(a) : -1).size > 1;
  const head = night
    ? `<div class="rec-night"><b>Heute kommst du nicht mehr nach ${esc(dest)}.</b> Früheste Ankunft: <b>${esc(dayPre(a.arr))}${hm(a.arr)}</b>, mit Übernachtung in ${esc(night.at)}.</div><div class="small">Empfohlen:</div>`
    : `<div class="small">Empfohlen:</div>`;
  const notes = [
    night ? `${ic("bed", "i-in")} Hotel: Bei durchgehend gebuchtem Ticket zahlt meist die Bahn – frag im Reisezentrum (bei einzeln gebuchten Teilstrecken oft nicht).` : "",
    bc && (night || abroad(t)) ? `Ins Ausland fehlen mir manchmal Züge – prüf das kurz bei der Bahn${night ? ", bevor du ein Hotel nimmst" : ""}.` : "",
  ].filter(Boolean).map(x => `<p class="small rec-note">${x}</p>`).join("");
  return `<div class="hero-rec">${head}<div><b>${esc(a.label)}</b> ab ${hm(a.dep)}${esc(pl)} → an ${esc(dayPre(a.arr))}${hm(a.arr)}</div>
    <button class="btn small-btn" data-adopt="${data}" data-zb="${zb ? "1" : ""}" data-adopt-text="${esc(`${a.label}: ab ${hm(a.dep)}, an ${dayPre(a.arr)}${hm(a.arr)}`)}">Die nehme ich</button>
    ${bahnBtn}${notes}${more ? `<button class="link small" data-optopen="${t.id}" data-optonly>Andere Möglichkeiten ansehen</button>` : ""}</div>`;
}
// ---------- „Heute nicht mehr“: die beste Möglichkeit führt über Nacht. Dann nüchtern sagen, was los ist, und wählen lassen ----------
let STUCK_ORIG = null;          // Fahrt-ID, deren ursprüngliche Fahrt aufgeklappt ist
const STUCK_REQ = new Set();     // pro Sitzung nur einmal automatisch suchen
const destOf = t => cleanStop((([...t.legs].reverse().find(isTrainLeg)) || t.legs[t.legs.length - 1]).arr.name);
function stuckOf(t) {
  if (t.follow === true || t.status !== "LOST" || t.phase === "done") return null;
  const r = bestRec(t), morning = t.here?.mode === "morning";
  const night = r.a ? nightOf(r.a) : null;
  const late = r.a && !sameDay(Date.parse(r.a.arr), Date.parse(t.planArr)) && Date.parse(r.a.arr) - Date.parse(t.planArr) > 3 * 3600e3;
  return night || late || morning ? { ...r, night } : null;
}
async function loadStuck(id) {
  try { const v = await api(`/api/trips/${id}/stuck`, { method: "POST" }); trips = trips.map(x => (x.id === id ? v : x)); }
  catch (e) { trips = trips.map(x => (x.id === id ? { ...x, stuckErr: e.message } : x)); }
  if (openId === id) render();
}
const tile = (icon, title, sub, attrs, extra = "") => `<button class="sk-tile" ${attrs}><span class="sk-i" aria-hidden="true">${icon}</span><span><b>${title}</b><span>${sub}</span>${extra}</span></button>`;
function stuckView(t, sk) {
  const now = Date.now(), dest = esc(destOf(t)), k = t.transfers.findIndex(x => x.status === "LOST");
  const S = k >= 0 ? t.legs[k].arr : t.legs[0].dep, at = esc(cleanStop(S.name)), arrAt = Date.parse(S.rt);
  const ml = t.here?.mode === "morning" ? t.here.list || [] : null;
  if (!ml && !t.stuckErr && !STUCK_REQ.has(t.id)) { STUCK_REQ.add(t.id); setTimeout(() => loadStuck(t.id), 0); }
  const m = ml?.[0] || null;
  const tiles = [];
  // 1. Hier übernachten, morgen früh weiter
  if (m) tiles.push(tile("🛏️", `In ${at} übernachten, morgen früh weiter`, `${esc(dayPre(m.dep))}ab ${hm(m.dep)} → ${dest} an ${sameDay(Date.parse(m.arr), Date.parse(m.dep)) ? "" : esc(dayPre(m.arr))}${hm(m.arr)}`,
    `data-adopt="${t.id}|0|0|here" data-zb="${t.ticket === "spar" && !t.zbLifted && m.zb ? "1" : ""}" data-adopt-text="${esc(`In ${cleanStop(S.name)} übernachten. Weiter ${dayPre(m.dep)}ab ${hm(m.dep)} mit ${m.label}, an ${dayPre(m.arr)}${hm(m.arr)}`)}"`));
  else if (!ml && !t.stuckErr) tiles.push(`<div class="sk-tile pending"><span class="sk-i" aria-hidden="true">🛏️</span><span><b>In ${at} übernachten, morgen früh weiter</b><span>Ich suche die erste Verbindung morgen früh …</span></span></div>`);
  // 2. Heute noch so weit wie möglich – nur, wenn du damit früher ankommst
  const a = sk.a;
  if (a && Date.parse(a.dep) > now - MIN && (!m || Date.parse(a.arr) < Date.parse(m.arr) - 5 * MIN)) {
    const n = sk.night, soon = Date.parse(a.dep) - now < 3 * 3600e3;
    tiles.push(tile("➡️", n ? `Heute noch bis ${esc(n.at)}, dort übernachten` : "Heute noch weiter fahren",
      n ? `ab ${hm(a.dep)}, ${esc(n.at)} an ${hm(n.arr)} · ${esc(dayPre(n.dep))}${hm(n.dep)} weiter → an ${sameDay(Date.parse(a.arr), Date.parse(n.dep)) ? "" : esc(dayPre(a.arr))}${hm(a.arr)}` : `ab ${hm(a.dep)} → ${dest} an ${esc(dayPre(a.arr))}${hm(a.arr)}`,
      `data-adopt="${sk.data}" data-zb="${t.ticket === "spar" && !t.zbLifted && a.zb ? "1" : ""}" data-adopt-text="${esc(`${a.label}: ab ${hm(a.dep)}${n ? `, Übernachtung in ${n.at}` : ""}, an ${dayPre(a.arr)}${hm(a.arr)}`)}"`,
      soon ? `<span class="sk-dl">Nur noch bis ${hm(a.dep)} möglich</span>` : ""));
  }
  // 3. Zurück nach Hause – nur früh in der Fahrt (sucht der Server nur dann)
  const h = t.stuck?.home?.[0], home = esc(cleanStop(t.legs[0].dep.name));
  if (h) tiles.push(tile("🏠", `Fahrt abbrechen, zurück nach ${home}`, `ab ${hm(h.dep)} → ${home} an ${hm(h.arr)}`, `data-gohome="${t.id}"`));
  const none = ml && !tiles.length;
  const bc = bahnCheck(t);
  if (bc?.cut) resolveForeign(t.legs).then(ok => ok && render());
  return `<section class="stuck">
    <h2>Heute kommst du nicht mehr nach ${dest}.</h2>
    <p>${k >= 0 ? `Dein Anschluss in ${at} klappt nicht, und heute fährt nichts Brauchbares mehr dorthin.` : "Heute fährt nichts Brauchbares mehr dorthin."}</p>
    <p class="small muted">${arrAt > now ? `Du bist ab ${hm(S.rt)} in ${at}.` : `Du bist in ${at}.`}</p>
    ${none ? `<p>Ich finde auch morgen früh ab ${at} keine Verbindung. Prüf es bitte bei der Bahn oder frag im Reisezentrum.</p>`
      : t.stuckErr && !tiles.length ? `<p class="small">${esc(t.stuckErr)}</p>` : `<p class="sk-q">Wie möchtest du weiter?</p><div class="sk-tiles">${tiles.join("")}</div>`}
    ${h && tiles.length === 1 ? "" : `<p class="sk-note small">${ic("info", "i-in")} Hotel: Bei durchgehend gebuchtem Ticket zahlt meist die Bahn. Frag im Reisezentrum oder beim Zugpersonal.</p>`}
    ${bc ? `<a class="sk-link" href="${esc(bc.url)}" target="_blank" rel="noopener">${ic("out", "i-in")} Bei der Bahn gegenprüfen <span class="muted">ab ${esc(bc.from)}${bc.cut ? ` · bis ${esc(bc.to)}` : ""}</span></a>` : ""}
    ${abroad(t) ? `<p class="small muted">Ins Ausland fehlen mir manchmal Züge – ein Blick bei der Bahn lohnt sich, bevor du ein Hotel nimmst.</p>` : ""}
    <div class="sk-foot"><button class="link small" data-skorig="${t.id}" aria-expanded="${STUCK_ORIG === t.id}">${STUCK_ORIG === t.id ? "▴ Ursprüngliche Fahrt ausblenden" : "▾ Ursprüngliche Fahrt"}</button>
      <button class="link small muted" data-del="${t.id}" data-end>Fahrt beenden</button></div>
  </section>`;
}

// Zeitfenster: alle Fahrten im Fenster mit Live-Stand, du wählst, welche du nimmst
function windowCard(t) {
  if (!t.win || t.phase === "done") return "";
  if (t.win.picked) return `<div class="banner info small row" style="align-items:center"><span style="flex:3">${ic("repeat", "i-in")} Du nimmst diese Fahrt (Zeitfenster ${esc(t.win.from)}–${esc(t.win.to)}).</span><button class="chip" data-unpick="${t.id}" style="flex:0 0 auto">Andere wählen</button></div>`;
  const zb0 = t.ticket === "spar" && !t.zbLifted;
  const prev = t.win.prev ? `<div class="banner info small row" style="align-items:center"><span style="flex:3">Die ${hm(t.win.prev.dep)} ist abgefahren – ich überwache jetzt die ${hm(t.legs[0].dep.plan)}.</span><button class="chip" data-winprev="${t.id}" style="flex:0 0 auto">Ich sitze in der ${hm(t.win.prev.dep)}</button></div>` : "";
  if (!(t.win.list || []).length) return prev;
  const rows = (t.win.list || []).map((a, i) => `<div class="cmp-row"><div class="cmp-tag">Später</div><div class="cmp-main">
      ${losZiel(a.dep, a.arr)}${stepsHtml(altSteps(a))}<div class="cmp-live">${liveBadge(a)}${zb0 && a.zb ? ` ${zbBadge}` : ""}</div>
      ${infeasible(a) ? `<div class="small late" style="margin-top:6px">Geht so nicht mehr</div>` : `<div class="row cmp-act"><button class="btn sec small-btn" data-adopt="${t.id}|0|${i}|win">Die nehme ich</button></div>`}</div></div>`).join("");
  return `${prev}<h3 class="sec-h">${ic("repeat", "i-in")} ${esc(t.rname || "Regelmäßig")} · weitere Fahrten bis ${esc(t.win.to)}</h3>
    <p class="small muted" style="margin:-2px 0 8px">Ich überwache automatisch die nächste. Nimmst du eine spätere, tipp sie an.</p><div class="tiles">${rows}</div>`;
}
// Ticket-Frage nur, wenn Fernverkehr dabei ist (Zugbindung gibt es nur dort) – bei Bus, S-/U-Bahn, Tram, Regionalzug gleich anlegen
const FV_RE_C = /^(ICE|IC|EC|ECE|ICD|RJX?|NJ|EN|TGV|EST|D)\s?\d/i;
const isFVc = l => FV_RE_C.test(String(l?.label || "").trim()) || ["HIGHSPEED_RAIL", "LONG_DISTANCE", "NIGHT_RAIL"].includes(l?.mode);
// Flixtrain ist kein DB-Zug: keine Zugbindung, DB-Tickets gelten dort nicht
const isFlixL = l => /^FLX\s?\d/i.test(String(l?.label || "").trim());
const isFlixC = c => !!c?.flix || (c?.legs || []).some(isFlixL);
const isDBFV = l => isFVc(l) && !isFlixL(l);
// Hinweis, wenn eine ausgeblendete Flixtrain-Verbindung deutlich besser wäre
function flixBetter(fx, db, byArr) {
  if (!fx.length) return null;
  const dep = c => Date.parse(c.legs[0].from.plan), arr = c => Date.parse(c.legs[c.legs.length - 1].to.plan), dur = c => arr(c) - dep(c), m = ms => Math.round(ms / 60e3);
  if (!db.length) { const c = [...fx].sort((a, b) => dep(a) - dep(b))[0]; return { c, why: "Ohne Flixtrain habe ich hier keine Verbindung gefunden." }; }
  if (byArr) { const f = fx.reduce((a, b) => dep(b) > dep(a) ? b : a), d = Math.max(...db.map(dep));
    if (dep(f) - d >= 15 * 60e3) return { c: f, why: `${m(dep(f) - d)} Min. später los` }; }
  else { const f = fx.reduce((a, b) => arr(b) < arr(a) ? b : a), d = Math.min(...db.map(arr));
    if (d - arr(f) >= 15 * 60e3) return { c: f, why: `${m(d - arr(f))} Min. früher am Ziel` }; }
  const f = fx.reduce((a, b) => dur(b) < dur(a) ? b : a), d = Math.min(...db.map(dur));
  if (d - dur(f) >= 20 * 60e3) return { c: f, why: `${m(d - dur(f))} Min. kürzer unterwegs` };
  return null;
}
function flixNote() {
  if (W.flix) return `<p class="small muted row" style="align-items:center;gap:8px;margin:0 2px 10px"><span style="flex:1">Flixtrain wird mit angezeigt – dafür brauchst du ein eigenes Flixtrain-Ticket.</span><button class="chip sm-chip" id="flixOff" style="flex:0 0 auto">Nur DB anzeigen</button></p>`;
  const h = W.flixHint; if (!h || !W.conns) return "";
  const L = h.c.legs;
  return `<div class="banner info small"><b>Mit Flixtrain ginge es besser:</b> ab ${hm(L[0].from.plan)}, an ${hm(L[L.length - 1].to.plan)} – ${esc(h.why)}. Flixtrain ist ein eigenes Unternehmen: DB-Tickets (auch Sparpreis, Deutschlandticket) gelten dort nicht.
    <div style="margin-top:8px"><button class="btn sec mini" id="flixOn">Flixtrain-Verbindungen zeigen</button></div></div>`;
}
// Ticketfrage – überall dieselben Antworten in derselben Reihenfolge; „Weiß ich nicht“ steht oben, damit man ohne Scrollen weiterkommt (Testrunde 23.12.)
const TICKETS = [["flex", "Weiß ich nicht", "Kein Problem – dann gibt es keine Hinweise zur Zugbindung."],
  ["spar", "Sparpreis / Super Sparpreis", "Mit Zugbindung – ich sage dir, wann sie voraussichtlich aufgehoben ist."],
  ["flex", "Flexpreis", "Freie Zugwahl auf der Strecke."], ["dticket", "Deutschlandticket", "Auch Schüler- oder Jobticket. Gilt nur im Nahverkehr."], ["bc100", "BahnCard 100", "Freie Zugwahl."]];
// Deutschlandticket + Fernzug: ehrlich warnen (im ICE/IC gilt es nicht)
async function dticketOk(ticket, legs) {
  const fv = legs.filter(isFVc).map(l => l.label);
  return ticket !== "dticket" || !fv.length || (await ask(`Deutschlandticket gilt nicht im ${fv[0]}\n\nIm Fernverkehr (${[...new Set(fv)].join(", ")}) brauchst du ein anderes Ticket.`, { ok: "Anderes Ticket wählen", alt: "Trotzdem so überwachen", cancel: null })) === "alt";
}
// Geteilte Fahrt übernehmen: jeder hat sein eigenes Ticket. Gefragt wird nur bei Fernzügen der Bahn (nur dort gibt es Zugbindung); Schließen = weiß nicht
async function askTicket(legs) {
  if (!legs.some(isDBFV)) return "flex";
  for (;;) {
    const k = await new Promise(res => {
      const w = document.createElement("div"), opened = Date.now(); w.className = "dlg-wrap";
      w.innerHTML = `<div class="dlg dlg-tickets" role="dialog" aria-modal="true" aria-labelledby="tkT"><h2 id="tkT">Welches Ticket hast du?</h2>
        <p>Mit Sparpreis oder Gruppenticket darfst du oft nur in den gebuchten Zug. Dann sage ich dir, wann du ausnahmsweise einen anderen nehmen darfst.</p>
        <ul class="list">${TICKETS.map(([t, n, d]) => `<li><button data-tk0="${t}"><b>${n}</b><br><span class="small muted">${d}</span></button></li>`).join("")}</ul></div>`;
      const done = v => { w.remove(); document.removeEventListener("keydown", key, true); removeEventListener("popstate", pop); res(v); };
      const pop = () => done("flex"), key = e => {
        if (e.key === "Escape") { e.preventDefault(); done("flex"); }
        else if (e.key === "Tab") { const f = [...w.querySelectorAll("button")], i = f.indexOf(document.activeElement); e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus(); } };
      w.addEventListener("click", e => { if (Date.now() - opened < 300) return; const b = e.target.closest("[data-tk0]"); if (b) done(b.dataset.tk0); else if (e.target === w) done("flex"); });
      document.addEventListener("keydown", key, true); addEventListener("popstate", pop, { once: true });
      document.body.appendChild(w); w.querySelector("button").focus();
    });
    if (await dticketOk(k, legs)) return k;
  }
}
function toTicket() {
  const all = (W.multi || [W.legs]).flat();
  if (W.quick || !all.some(isDBFV)) return saveTrip(W.regIntent && REGIONAL ? "dticket" : W.oldTicket || "flex");
  if (W.replaceR && W.oldTicket) return saveTrip(W.oldTicket);   // fester Weg geändert: Ticket von vorher übernehmen, nicht neu fragen
  W.step = "ticket"; render();
}
// Zeitfenster aus „Neue regelmäßige Fahrt“: direkt speichern (die Fahrten im Fenster sucht die App an jedem Fahrtag selbst)
async function saveWindowRoutine() {
  const R = W.reg; W.busy = "Wird gespeichert …"; render();
  try {
    const r = await api("/api/routines", { method: "POST", body: { from: W.rFrom, to: W.rTo, name: R.name.trim(), days: R.days, winFrom: R.from, winTo: R.to, ticket: REGIONAL ? "dticket" : "flex", holidays: R.hol, land: LAND, minT: MINT, replace: W.replaceR || undefined } });
    ROUTINES = await api("/api/routines").catch(() => ROUTINES);
    flash = `Gespeichert: „${r.name}“, ${daysText(r.days)} ${r.win[0]}–${r.win[1]}. Die Fahrt erscheint jeweils ein paar Stunden vorher auf der Startseite.`;
    if (!W.retNo) offerReturn({ routine: r.id, from: W.rFrom, to: W.rTo, reg: { name: r.name, days: r.days, hol: r.holidays, kind: "win", from: "16:00", to: "18:00" } });
    W = null; go("routines");
  } catch (e) { if (!W) return; W.busy = null; W.error = e.message; render(); }
}
async function saveWeekRoutine() {
  const R = W.reg; W.busy = "Wird gespeichert …"; render();
  try {
    const r = await api("/api/routines", { method: "POST", body: { from: W.rFrom, to: W.rTo, name: R.name.trim(), days: R.days, week: { mode: R.wmode === "arr" ? "arr" : "dep", t: R.wt, base: R.at }, ticket: REGIONAL ? "dticket" : undefined, ticket: "flex", holidays: R.hol, land: LAND, minT: MINT, replace: W.replaceR || undefined } });
    ROUTINES = await api("/api/routines").catch(() => ROUTINES);
    flash = `Gespeichert: „${r.name}“, ${weekWord(r.week)} ${weekText(r.week)}. Die Fahrt erscheint jeweils ${leadTxt(r)} vorher auf der Startseite.`;
    if (!W.retNo) offerReturn({ routine: r.id, from: W.rFrom, to: W.rTo, reg: { name: r.name, days: r.days, hol: r.holidays, kind: "fix", at: "" } });   // Rückweg: Zeiten bewusst neu eingeben
    W = null; go("routines");
  } catch (e) { if (!W) return; W.busy = null; W.error = e.message; render(); }
}
// Frage „Fährst du das regelmäßig?“ nur bei einer neuen, einzelnen Reise
const canRegular = () => !!W && !W.editId && !W.multi && !W.quick && W.legs?.length > 0 && (W.regIntent || !ROUTINES.some(r => plainStop(r.from) === plainStop(W.legs[0].from.name) && plainStop(r.to) === plainStop(W.legs[W.legs.length - 1].to.name)));
// ---------- Regelmäßige Fahrten ----------
let NOW_MORE = false, LATER_OPEN = false, PEND_OPEN = false, DONE_OPEN = false, R_OPEN = null, R_LIST_OPEN = false;
try { R_LIST_OPEN = localStorage.getItem("rb_rlist") === "1"; } catch {}
const DOW = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
// [1,2,3,4,5] → „Mo–Fr“, alle → „täglich“, sonst „Mo, Mi, Fr“ (Folgen ab 3 Tagen zusammengefasst)
function daysText(d) {
  const s = [...d].sort();
  if (s.length === 7) return "täglich";
  const runs = []; for (const x of s) { const r = runs[runs.length - 1]; if (r && x === r[1] + 1) r[1] = x; else runs.push([x, x]); }
  return runs.map(([a, b]) => (b - a >= 2 ? `${DOW[a - 1]}–${DOW[b - 1]}` : a === b ? DOW[a - 1] : `${DOW[a - 1]}, ${DOW[b - 1]}`)).join(", ");
}
const dateWord = date => { const d = new Date(`${date}T12:00:00Z`), t = new Date(), f = x => x.toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" });
  const tm = new Date(Date.now() + 864e5); return date === f(t) ? "heute" : date === f(tm) ? "morgen" : d.toLocaleDateString("de-DE", { weekday: "short", day: "numeric", month: "numeric", timeZone: "UTC" }); };
const dayChips = (sel, attr) => `<div class="chips days">${DOW.map((n, i) => `<button class="chip" ${attr}="${i + 1}" aria-pressed="${sel.includes(i + 1)}">${n}</button>`).join("")}</div>`;
// ---------- Pakete: „Früh“, „Spät“, „Schule“, „Training“ … mit Hin- und Rückweg; einem Tag können mehrere zugeordnet sein ----------
const PK_NAMES = ["Früh", "Spät", "Nacht", "Schule", "Training", "Arbeit", "Arzt", "Verein"];
const PK_WHAT = `<p class="small">Ein Paket fasst Hin- und Rückweg mit ihren Zeiten zusammen – z. B. <b>„Früh“</b>: hin 6:35–6:55, zurück 16:20–16:50, und <b>„Spät“</b>: hin 15:10–15:30, zurück 22:00–22:20. Oder <b>„Physio“</b>: hin – da sein um 10:00, zurück ab 11:15.</p>
  <ol class="small"><li>Paket einmal anlegen: Name, von wo nach wo, Zeit hin, Zeit zurück.</li><li>In „Deine Woche“ jedem Tag die passenden Pakete zuordnen – ein Tipp auf den Tag. Auch mehrere an einem Tag, z. B. morgens „Schule“, nachmittags „Training“.</li>
  <li>Ändert sich dein Dienstplan, hakst du in „Deine Woche“ einfach um. Die Zeiten musst du nicht neu eingeben.</li></ol>
  <p class="small">An manchen Tagen geht es woanders hin, z. B. dienstags nach der Schule direkt zum Training? Dann leg dafür ein eigenes Paket an („Schule + Training“) und ordne es nur diesen Tagen zu.</p>
  <p class="small muted">Tipp: Leg vorher deine Orte an (🏠 Zuhause, 💼 Arbeit, 🎓 Schule …) – dann geht jedes Paket mit ein paar Tipps.</p>`;
let PK_DAY = null, PK_SAVE = "";   // geöffneter Tag in der Wochenübersicht; Speicherstand („saving“ / „ok“)
// Pakete aus den regelmäßigen Fahrten zusammensetzen (gleiche pkg-Kennung)
function packages() {
  const m = new Map();
  for (const r of ROUTINES) if (r.pkg) { if (!m.has(r.pkg)) m.set(r.pkg, { id: r.pkg, name: r.pkgName || r.name, days: null, holidays: r.holidays, land: r.land, ways: [] }); const k = m.get(r.pkg); k.ways.push(r);
    if (!r.pkgShift) k.days = r.days; if (r.paused) k.paused = true; }
  for (const k of m.values()) if (!k.days) k.days = (k.ways[0].days || []).map(d => ((d + 5) % 7) + 1).sort();   // nur Folgetag-Weg: Tage zurückrechnen
  for (const k of m.values()) k.ways.sort((a, b) => (/\(zurück\)$/.test(a.name) ? 1 : 0) - (/\(zurück\)$/.test(b.name) ? 1 : 0));
  return [...m.values()].sort((a, b) => pkStart(a).localeCompare(pkStart(b)));
}
// Zeit eines Wegs: Zeitfenster, Abfahrt ab, Ankunft bis
const wayKind = r => (r.win ? "win" : r.week?.mode === "arr" ? "arr" : "dep");
const wayTime = r => (r.win ? `${r.win[0]}–${r.win[1]}` : r.week?.mode === "arr" ? `an ${r.week.base || r.dep}` : `ab ${r.week?.base || r.dep}`);
const wayMin = r => { const t = r.win ? r.win : [r.week?.base || r.dep, r.week?.base || r.dep]; return t.map(x => +x.slice(0, 2) * 60 + +x.slice(3)); };
const pkStart = k => (k.ways[0].win ? k.ways[0].win[0] : k.ways[0].week?.base || k.ways[0].dep);
const pkLabel = k => { const r = k.ways[0]; return r.win ? `${r.win[0]}–${r.win[1]}` : r.week?.mode === "arr" ? `an ${r.week.base || r.dep}` : `ab ${r.week?.base || r.dep}`; };
// Überschneidung an einem Tag: zwei Wege aus verschiedenen Paketen liegen weniger als 10 Min. auseinander.
// Gezählt wird, wann ein Weg wirklich fährt – der Rückweg vom Nachtdienst also am Folgetag. only: nur Konflikte mit diesem Paket.
function pkClash(P, d, only = null) {
  // je Paket die Spanne des Tages: vom ersten Weg bis zum Ende des letzten (z. B. Früh 05:00–14:30)
  const w = P.map(k => { const m = k.ways.filter(r => (r.days || []).includes(d)).map(wayMin); return m.length ? { k: k.id, n: k.name, m: [Math.min(...m.map(x => x[0])), Math.max(...m.map(x => x[1]))] } : null; }).filter(Boolean);
  for (let i = 0; i < w.length; i++) for (let j = i + 1; j < w.length; j++)
    if (w[i].k !== w[j].k && (!only || w[i].k === only || w[j].k === only) && w[i].m[0] < w[j].m[1] + 10 && w[j].m[0] < w[i].m[1] + 10)
      return `„${w[i].n}“ und „${w[j].n}“ liegen zeitlich sehr nah beieinander – wenn das nicht passt, wähle eins davon an diesem Tag ab.`;
  return "";
}
function pkSection() {
  const P = packages();
  if (!P.length) return `<details class="pk-what"><summary>Was ist ein Paket?</summary>${PK_WHAT}</details>`;
  const rows = DOW.map((nm, i) => { const d = i + 1, on = P.filter(k => k.days.includes(d)), clash = pkClash(P, d), open = PK_DAY === d;
    return `<li class="pk-day${open ? " open" : ""}"><button class="pk-dbtn" data-pkday="${d}" aria-expanded="${open}"><b>${nm}</b>
      <span class="pk-chips">${ROUTINES.filter(r => !r.pkg && !r.paused && r.days.includes(d)).map(r => `<span class="pk-chip solo" title="Fester Weg">${ic("repeat", "i-in")} ${esc(r.name)}</span>`).join("")}${on.length ? on.map(k => `<span class="pk-chip${k.paused ? " off" : ""}">${esc(k.name)} <span class="muted">${k.paused ? "pausiert" : esc(pkLabel(k))}</span></span>`).join("") : ROUTINES.some(r => !r.pkg && !r.paused && r.days.includes(d)) ? "" : `<span class="muted">frei</span>`}</span>
      ${clash ? `<span class="warn-t" aria-label="Überschneidung">${ic("warn", "i-in")}</span>` : ""}${chevI(open)}</button>
      ${open ? `<div class="pk-pick">${clash ? `<p class="small warn-t" style="margin:0 0 6px">${ic("warn", "i-in")} ${esc(clash)}</p>` : ""}<p class="small muted" style="margin:0 0 6px">Was gilt am ${["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"][i]}?</p>
        <div class="chips">${P.map(k => `<button class="chip" data-pkon="${k.id}|${d}" aria-pressed="${k.days.includes(d)}">${k.days.includes(d) ? "✓ " : ""}${esc(k.name)}</button>`).join("")}</div>
        <div class="row" style="align-items:center;margin-top:10px;gap:10px"><button class="btn mini" data-pkdone style="flex:0 0 auto">Fertig</button>
          <span class="small ${PK_SAVE === "ok" ? "ok-t" : "muted"}" aria-live="polite">${PK_SAVE === "saving" ? "Wird gespeichert …" : PK_SAVE === "ok" ? "✓ Gespeichert" : "Antippen zum An- und Abwählen · gilt ab sofort für jede Woche"}</span></div></div>` : ""}</li>`; }).join("");
  const cards = P.map(k => `<li class="pk-card${k.paused ? " paused" : ""}" id="pk-${k.id}"><div class="pk-top"><div class="pk-ttl"><b>${esc(k.name)}</b><span class="small muted">${k.days.length ? daysText(k.days) : "keinem Tag zugeordnet"}${k.paused ? " · pausiert" : ""}</span></div>
      <span class="pk-acts"><button class="btn sec mini act2" data-pkedit="${k.id}">${ic("edit")}Ändern</button>${moreBtn(`pk:${k.id}`, [{ attr: `data-pkshare="${k.id}"`, icon: "share", label: "Teilen" }, { attr: `data-pkpause="${k.id}"`, icon: k.paused ? "refresh" : "clock", label: k.paused ? "Fortsetzen" : "Pausieren" }, { attr: `data-pkdel="${k.id}"`, icon: "trash", label: "Löschen", danger: true }])}</span></div>
    <div class="ways">${k.ways.map(r => { const back = k.ways.length > 1 && /\(zurück\)$/.test(r.name);
      return `<div class="way"><span class="way-d">${ic(back ? "back" : "arrow")}${k.ways.length < 2 ? "Weg" : back ? "Zurück" : "Hin"}</span><span class="way-r">${esc(cleanStop(r.from))} → ${esc(cleanStop(r.to))}${r.pkgShift ? `<small>am nächsten Tag</small>` : ""}</span><b class="way-t">${esc(wayTime(r))}</b></div>`; }).join("")}</div></li>`).join("");
  return `<div class="sec-row"><span>Deine Woche</span></div>
    <ul class="card flat pk-week">${rows}</ul>
    <div class="sec-row"><span>Pakete · ${P.length}</span></div><ul class="card flat pk-list">${cards}</ul>
    <details class="pk-what"><summary>Was ist ein Paket?</summary>${PK_WHAT}</details>`;
}
function bindPk() {
  $app.querySelectorAll("[data-pkstart]").forEach(b => b.onclick = () => pkWizard());
  $app.querySelectorAll("[data-pkday]").forEach(b => b.onclick = () => { PK_DAY = PK_DAY === +b.dataset.pkday ? null : +b.dataset.pkday; PK_SAVE = ""; render(); });
  $app.querySelector("[data-pkdone]")?.addEventListener("click", () => { PK_DAY = null; PK_SAVE = ""; render(); });
  $app.querySelectorAll("[data-pkon]").forEach(b => b.onclick = () => { const [id, d0] = b.dataset.pkon.split("|"), d = +d0, k = packages().find(x => x.id === id); if (!k) return;
    const days = k.days.includes(d) ? k.days.filter(x => x !== d) : [...k.days, d].sort();
    for (const r of ROUTINES) if (r.pkg === id) r.days = r.pkgShift ? days.map(x => (x % 7) + 1).sort() : days;   // sofort zeigen
    PK_WANT[id] = days; PK_SAVE = "saving"; render(); pkFlush(); });
  $app.querySelectorAll("[data-pkshare]").forEach(b => b.onclick = () => sharePackage(packages().find(x => x.id === b.dataset.pkshare), b));
  $app.querySelectorAll("[data-pkpause]").forEach(b => b.onclick = async () => { const k = packages().find(x => x.id === b.dataset.pkpause); if (!k) return;
    await rCall(`/api/packages/${k.id}`, { method: "PATCH", body: { paused: !k.paused } }); reloadRoutines(); });
  $app.querySelectorAll("[data-pkedit]").forEach(b => b.onclick = () => pkWizard(packages().find(k => k.id === b.dataset.pkedit)));
  $app.querySelectorAll("[data-pkdel]").forEach(b => b.onclick = async () => { const k = packages().find(x => x.id === b.dataset.pkdel);
    if (!k || !(await ask(`Paket „${k.name}“ löschen? Seine Fahrten werden nicht mehr überwacht.`, { ok: "Löschen", danger: true }))) return;
    undoable(`Paket „${k.name}“ gelöscht.`, { kind: "pkg", id: k.id }, () => { ROUTINES = ROUTINES.filter(x => x.pkg !== k.id); }); });
}
// Umhaken nacheinander speichern: immer nur den neuesten Stand je Paket, erst am Ende neu laden (sonst überholen sich die Anfragen)
const PK_WANT = {}; let PK_BUSY = false;
async function pkFlush() {
  if (PK_BUSY) return; PK_BUSY = true; let ok = true;
  try { for (let id = Object.keys(PK_WANT)[0]; id; id = Object.keys(PK_WANT)[0]) { const days = PK_WANT[id]; delete PK_WANT[id];
      if (!(await rCall(`/api/packages/${id}`, { method: "PATCH", body: { days } }))) ok = false; } }
  finally { PK_BUSY = false; }
  PK_SAVE = ok ? "ok" : ""; ROUTINES = await api("/api/routines").catch(() => ROUTINES); if (!Object.keys(PK_WANT).length) render(); else pkFlush();
}
// Assistent: Name → Hinweg (Von/Nach) → Wann hin? → Rückweg? → Tage
function pkWizard(k = null) {
  if (!k && ROUTINES.length >= 24) return alert("Du hast schon 24 regelmäßige Fahrten – das ist die Höchstzahl. Lösch erst eine Fahrt oder ein Paket.");
  const last = packages()[0]?.ways[0];   // Orte des ersten Pakets vorschlagen – meist dieselben (Zuhause → Arbeit)
  const plN = n => { const pl = PLACES.find(x => x.name === n); return pl ? placeObj(pl) : null; };
  startWizard(); W.regIntent = true; W.pkMode = true; W.step = k ? "pksum" : "pkname";   // Ändern: Übersicht, nur antippen, was sich ändert
  const way = r => r && { from: r.fromPl, to: r.toPl, kind: wayKind(r), a: r.win ? r.win[0] : r.week?.base || r.dep, b: r.win ? r.win[1] : "", next: !!r.pkgShift };
  if (k?.land && LAENDER[k.land]) LAND = k.land;   // beim Ändern: Land dieses Pakets vorbelegen (nicht merken)
  W.pk = k ? { id: k.id, name: k.name, days: [...k.days], hol: k.holidays, nv: k.ways[0].ticket === "dticket", w1: way(k.ways[0]), ret: k.ways.length > 1, w2: way(k.ways[1]) || null }
    : { name: "", days: [], hol: true, nv: REGIONAL, w1: { from: last?.fromPl || plN("Zuhause"), to: last?.toPl || null, kind: "win", a: "", b: "" }, ret: true, w2: null };
  go("add");
}
const pkPlaceKey = x => (x ? `${cleanStop(x.name || "")}|${x.lat ?? ""},${x.lon ?? ""},${x.eva || ""}` : "");
function pkPlaces(sel, attr, otherKey, label = "") {
  // gleiche Auswahl wie bei „Neue Fahrt“: Feld, darunter in der Karte die Schnellreihe; Pakete verbinden nur eigene Orte
  const chips = a => quickPlaces(a, 3, otherKey, `data-${a}`).replace(new RegExp(`data-${a}\\|`, "g"), `data-${a}="`);
  return `<div class="route-card">${pickField(`pk:${attr}`, label, sel, "Ort wählen", otherKey, "", !sel ? chips(attr) : "")}</div>`;
}
// Von + Nach in einer Karte (wie bei „Neue Fahrt“)
function pkPair(w, fa, ta) {
  const chips = (a, skip) => quickPlaces(a, 3, skip, `data-${a}`).replace(new RegExp(`data-${a}\\|`, "g"), `data-${a}="`);
  return `<div class="route-card">${pickField(`pk:${fa}`, "Von", w.from, "Ort wählen", pkPlaceKey(w.to), "", !w.from ? chips(fa, pkPlaceKey(w.to)) : "")}${pickField(`pk:${ta}`, "Nach", w.to, "Ort wählen", pkPlaceKey(w.from), "", w.from && !w.to ? chips(ta, pkPlaceKey(w.from)) : "")}</div>`;
}
function pkTimeEd(w, pre) {
  const seg = [["win", "Zeitfenster", "alle von–bis"], ["dep", "Abfahrt ab", "losfahren um"], ["arr", "Ankunft bis", "da sein um"]];
  return `<div class="seg">${seg.map(([k, t, s]) => `<button data-pkk="${pre}|${k}" aria-pressed="${w.kind === k}"><b>${t}</b><span>${s}</span></button>`).join("")}</div>
    ${w.kind === "win" ? `<div class="win-row"><input type="time" id="${pre}A" value="${esc(w.a)}" aria-label="von"><span>bis</span><input type="time" id="${pre}B" value="${esc(w.b)}" aria-label="bis"></div>`
      : `<div class="win-row"><span>${w.kind === "arr" ? "Ankunft bis" : "Abfahrt ab"}</span><input type="time" id="${pre}A" value="${esc(w.a)}"></div>`}`;
}
function pkCheckTime(w) {
  if (!w.a) return "Bitte eine Uhrzeit eintragen.";
  if (w.kind === "win" && !(w.b > w.a)) return "Beim Zeitfenster muss „bis“ nach „von“ liegen.";
  return "";
}
async function pkSave() {
  const K = W.pk, way = w => ({ from: w.from, to: w.to, kind: w.kind, a: w.a, b: w.kind === "win" ? w.b : undefined, next: !!w.next });
  W.busy = "Wird gespeichert …"; render();
  try {
    await api("/api/packages", { method: "POST", body: { name: K.name.trim(), days: K.days, holidays: K.hol, land: LAND, minT: MINT, ticket: K.nv ? "dticket" : "flex", replace: K.id || undefined, ways: [way(K.w1), ...(K.ret ? [way(K.w2)] : [])] } });
    ROUTINES = await api("/api/routines").catch(() => ROUTINES);
    flash = `Paket „${K.name.trim()}“ gespeichert${K.days.length ? ` für ${daysText(K.days)}` : " – ordne es unten den Tagen zu"}.`;
    W = null; go("routines");
  } catch (e) { if (!W) return; W.busy = null; W.error = e.message; render(); }
}
// Wochenplan: Zeiten je Tag kurz zusammenfassen, z. B. „Mo–Do 07:40 · Fr 06:50“
function weekText(w) {
  const by = {}; for (const [d, t] of Object.entries(w.t)) (by[t] ||= []).push(+d);
  return Object.entries(by).sort((a, b) => a[1][0] - b[1][0]).map(([t, ds]) => `${daysText(ds)} ${t}`).join(" · ");
}
const weekWord = w => (w.mode === "arr" ? "Ankunft" : "Abfahrt");
// „Ankunft bis“: die Verbindungen, die kurz vor der Zeit ankommen – keine, die mitten in der Nacht losfahren,
// und keine, die früher los- und trotzdem nicht früher ankommen als eine andere (dann lieber länger schlafen)
function arrPick(c, by, after = null) {
  const arr = x => Date.parse(x.legs[x.legs.length - 1].to.plan), dep = x => Date.parse(x.legs[0].from.plan);
  let l = c.filter(x => arr(x) <= by + MIN && dep(x) > Date.now() - MIN && (after == null || arr(x) > after + MIN));
  l = l.filter(x => !l.some(y => y !== x && dep(y) > dep(x) && arr(y) <= arr(x)));
  const near = l.filter(x => arr(x) >= by - 60 * MIN && dep(x) >= by - 3 * 60 * MIN);
  return (near.length >= 2 ? near : l.slice(-2)).slice(-6);
}
// Geführte Eingabe: aus gespeicherten Werten (neu, ändern, Rückweg) die Schritt-Felder ableiten
function regNorm(R) {
  if (R.g) return R;
  R.picked = !!(R.mode || R.wmode || R.kind === "win" || W.replaceR);   // ganz neu: noch nichts vorausgewählt
  R.mode = R.kind === "win" ? "win" : R.kind === "week" ? (R.wmode === "arr" ? "arr" : "dep") : R.mode || "dep";
  R.ddays = []; R.dt = {}; R.dsame = true; R.diff = false; R.dall = "";
  if (R.kind === "week" && R.wt && Object.keys(R.wt).length) {
    const cnt = {}; for (const t of Object.values(R.wt)) cnt[t] = (cnt[t] || 0) + 1;
    R.at = R.wbase && Object.values(R.wt).includes(R.wbase) ? R.wbase : Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a] || Object.values(R.wt).indexOf(a) - Object.values(R.wt).indexOf(b))[0];
    R.days = Object.keys(R.wt).map(Number).sort();
    for (const d of R.days) if (R.wt[d] !== R.at) { R.ddays.push(d); R.dt[d] = R.wt[d]; }
    R.diff = R.ddays.length > 0; R.dsame = new Set(Object.values(R.dt)).size <= 1; if (R.dsame) R.dall = R.dt[R.ddays[0]] || "";
  }
  R.g = true; return R;
}
// Schritte fertig: Art festlegen (feste Verbindung, Zeitfenster oder Wochenplan) und zu den Haltestellen
function regToRoute() {
  const R = W.reg;
  if (R.mode === "win") R.kind = "win";
  else {
    const wt = Object.fromEntries(R.days.map(d => [d, R.diff && R.ddays.includes(d) ? (R.dsame || R.ddays.length === 1 ? R.dall : R.dt[d]) : R.at]));
    const one = new Set(Object.values(wt)).size === 1;   // am Ende doch überall gleich: eine feste Verbindung
    if (R.diff && !one) { R.kind = "week"; R.wmode = R.mode; R.wt = wt; } else { R.kind = "fix"; R.wt = {}; R.at = Object.values(wt)[0]; }
  }
  regWhen(); W.regPreset = true; W.step = "route"; render();
}
// Suchzeit aus der regelmäßigen Fahrt: nächster Fahrtag zur gewählten Uhrzeit (bei Abfahrt ein paar Minuten vorher, damit die Verbindung sicher dabei ist)
function regWhen() {
  const R = W.reg; W.byArr = R.kind === "fix" && R.mode === "arr"; W.arrAfter = null;
  const [h, m] = (R.mode === "win" ? R.from : R.at).split(":").map(Number);
  for (let i = 0; i < 8; i++) { const d = new Date(); d.setDate(d.getDate() + i); d.setHours(h, m, 0, 0); const dow = ((d.getDay() + 6) % 7) + 1;
    if (R.days.includes(dow) && d.getTime() > Date.now() + 5 * MIN) { W.when = d.getTime() - (W.byArr ? 0 : 10 * MIN); break; } }
}
// „Dein Anschluss in Zahlen“: die letzten Fahrten dieser Strecke (Server merkt sich das Ergebnis jeder überwachten Fahrt)
const HIST_WORD = { ok: "pünktlich", spaet: "später da", knapp: "knapp", weg: "Anschluss weg" };
function histShort(h) { if (!h?.n) return ""; const good = h.ok + h.spaet; return ` · ${good} von ${h.n} geklappt`; }
function histBlock(r) {
  const h = r.hist; if (!h?.n) return "";
  const dot = x => `<span class="hdot h-${x}" title="${esc(HIST_WORD[x] || x)}"></span>`;
  const parts = ["ok", "spaet", "knapp", "weg"].filter(k => h[k]).map(k => `${h[k]}× ${HIST_WORD[k]}`).join(" · ");
  const why = [h.badDow ? `meist ${h.badDow}` : "", h.badAt ? `meist in ${cleanStop(h.badAt)}` : ""].filter(Boolean).join(", ");
  return `<div class="hist"><p class="small muted" style="margin:0 0 4px">Dein Anschluss in Zahlen – letzte ${h.n} ${h.n === 1 ? "Fahrt" : "Fahrten"}</p>
    <div class="hdots" aria-hidden="true">${h.last.map(dot).join("")}</div>
    <p class="small" style="margin:4px 0 0">${esc(parts)}${why ? `<br><span class="muted">Kritisch ${esc(why)}.</span>` : ""}</p>
    ${h.tip ? `<p class="small explain" style="margin:6px 0 0">Hier wird es oft eng. Mit einer Verbindung früher wärst du entspannter – unter „Zeit oder Strecke ändern“.</p>` : ""}</div>`;
}
// Morgentest 31.12.: „schon angelegt“ nur, wenn es die Fahrt für den nächsten Fahrtag wirklich gibt – nicht nur, weil die Uhrzeit dafür spricht
function routineMade(r) {
  const nx = r.next; if (!nx) return false;
  return trips.some(t => t.active !== false && t.routine === r.id && t.legs?.[0]?.dep?.plan && new Date(Date.parse(t.legs[0].dep.plan)).toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" }) === nx.date);
}
function routineRow(r) {
  const open = R_OPEN === r.id, nx = r.next, tm = r.week ? `${weekWord(r.week)} ${weekText(r.week)}` : r.win ? `${r.win[0]}–${r.win[1]}` : r.arrBy ? `Ankunft bis ${r.arrBy} (ab ${r.dep})` : r.dep;
  const nextTxt = nx ? `${dateWord(nx.date)}${nx.arrBy ? "," : ""} ${r.win ? tm : nx.arrBy ? `Ankunft ${nx.arrBy}` : r.week ? `ab ${nx.time || hm(nx.at)}` : hm(nx.at)}` : "";
  const state = r.paused ? `<span class="badge">pausiert</span>` : nx ? `nächste: <b>${esc(nextTxt)}</b>` : "keine Fahrt in den nächsten 3 Wochen";
  const off = !r.paused && r.todayOff && r.todayOff !== "kein Fahrtag" ? ` · heute nicht (${esc(r.todayOff)})` : "";
  const t0 = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" });
  return `<div class="rrow ${open ? "open" : ""}" id="r-${r.id}"><div class="rhead-row"><button class="rhead" data-ropen="${r.id}" aria-expanded="${open}">
      <span class="tr-main"><b>${ic("repeat", "i-in")} ${esc(r.name)}</b><span class="small muted">${r.week ? "" : `${daysText(r.days)} · `}${esc(tm)} · ${esc(cleanStop(r.from))} → ${esc(cleanStop(r.to))}</span>
      <span class="small">${state}${off}${esc(histShort(r.hist))}</span></span>${chevI(open)}</button><button class="rshare" data-rshare="${r.id}" aria-label="„${esc(r.name)}“ teilen" title="Teilen">${ic("share")}</button></div>
    ${open ? `<div class="rbody">
      ${histBlock(r)}
      ${nx && !r.paused ? `<p class="small explain">Am Fahrtag lege ich die Fahrt ${leadTxt(r)} vorher selbst an – du musst nichts tun. ${Date.parse(nx.at) - leadMs(r) > Date.now() ? `Nächste: ${esc(nextTxt)}, Überwachung ab ${hm(new Date(Date.parse(nx.at) - leadMs(r)).toISOString())}.` : routineMade(r) ? `Die Fahrt ${esc(nextTxt)} ist schon angelegt, du findest sie auf der Startseite.` : `Die Fahrt ${esc(nextTxt)} lege ich in den nächsten Minuten an, dann steht sie auf der Startseite.`}${r.win ? " Im Zeitfenster schlage ich dir die passenden Fahrten vor; die erste nehme ich, wenn du nichts wählst." : ""}${r.week ? " Die passende Verbindung suche ich an jedem Tag neu." : ""}</p>` : ""}
      ${r.week ? `<p class="small muted" style="margin:0 0 2px">Wochenplan (${r.week.mode === "arr" ? "Ankunft bis" : "Abfahrt ab"})</p>
      <table class="week-tab">${DOW.map((nm, i) => r.week.t[i + 1] ? `<tr><td style="padding-right:12px"><b>${nm}</b></td><td>${esc(r.week.t[i + 1])}</td></tr>` : "").join("")}</table>` : `
      <p class="small muted" style="margin:0 0 2px">${r.win ? "Zeitfenster (Abfahrt)" : "Verbindung"}</p>
      ${r.win ? `<div class="win-row"><input type="time" id="rwf-${r.id}" data-rwin="${r.id}" value="${esc(r.win[0])}" aria-label="von"><span>bis</span><input type="time" id="rwt-${r.id}" data-rwin="${r.id}" value="${esc(r.win[1])}" aria-label="bis"></div>`
        : `<p class="small" style="margin:0 0 4px">${esc(r.dep)} ab ${esc(cleanStop(r.from))} · ${esc(r.label)}${r.via?.length ? `<br><span class="muted">Umstieg: ${r.via.map(v => `${esc(cleanStop(v.at))}${v.platform ? ` (${esc(platWord(v, v.platform))})` : ""} → ${esc(v.label)}`).join(", ")}</span>` : ""}</p>`}
      <p class="small muted" style="margin:8px 0 0">Fahrtage</p>${dayChips(r.days, `data-rday="${r.id}" data-d`)}`}
      <label class="small chk"><input type="checkbox" data-rhol="${r.id}" ${r.holidays ? "checked" : ""}> An Feiertagen nicht fahren</label>${landSel(`data-rland="${r.id}"`, r.land || "BE")}
      <p class="small muted" style="margin:10px 0 2px">Aussetzen (z. B. Urlaub, Ferien)</p>
      <div class="win-row"><input type="date" id="rsf-${r.id}" min="${t0}" value="${nx ? nx.date : t0}" aria-label="von"><span>bis</span><input type="date" id="rst-${r.id}" min="${t0}" value="${nx ? nx.date : t0}" aria-label="bis"></div>
      <button class="btn sec mini" data-rrange="${r.id}" style="margin:6px 0 0">Diese Tage aussetzen</button>
      ${r.skip.length ? `<p class="small" style="margin:6px 0 0">Ausgesetzt: ${skipChips(r)}</p>` : ""}
      <button class="btn sec" data-rchange="${r.id}" style="margin:14px 0 8px">${r.week ? "Wochenplan oder Strecke ändern" : "Zeit oder Strecke ändern"}</button>
      <div class="acts-row"><span class="sp"></span>${moreBtn(`r:${r.id}`, [{ attr: `data-rname="${r.id}"`, icon: "edit", label: "Umbenennen" }, { attr: `data-rpause="${r.id}"`, icon: r.paused ? "refresh" : "clock", label: r.paused ? "Wieder überwachen" : "Pausieren" }, { attr: `data-rdel="${r.id}"`, icon: "trash", label: "Löschen", danger: true }])}</div>
      </div>` : ""}</div>`;
}
// Ausgesetzte Tage: aufeinanderfolgende Tage als Zeitraum zusammenfassen
function skipChips(r) {
  const groups = []; for (const d of [...r.skip].sort()) { const g = groups[groups.length - 1], prev = g && new Date(Date.parse(g[1] + "T12:00:00Z") + 864e5).toISOString().slice(0, 10);
    if (g && prev === d) g[1] = d; else groups.push([d, d]); }
  return groups.map(([a, b]) => `<button class="chip" data-runskip="${r.id}|${a}|${b}" title="Wieder fahren">${a === b ? dateWord(a) : `${dateWord(a)} – ${dateWord(b)}`} ✕</button>`).join(" ");
}
async function rCall(path, opts) { try { const v = await api(path, opts); return v; } catch (e) { alert(e.message); return null; } }
// Löschen mit „Rückgängig“ (Nielsen-Prüfung 27.12.): sofort ausblenden, 7 Sekunden „Rückgängig“ anbieten.
// Morgentest 30.12.: Der Löschauftrag liegt sofort im Gerät und geht spätestens beim Wechsel des Bildschirms, beim Verlassen
// oder Neuladen der Seite (keepalive) oder beim nächsten Start raus – wer „gelöscht“ liest, bekommt keine Warnungen mehr dazu.
const PEND_KEY = "rb_pending_del";
const pendRead = () => { try { return JSON.parse(localStorage.getItem(PEND_KEY) || "null"); } catch { return null; } };
const pendWrite = v => { try { if (v) localStorage.setItem(PEND_KEY, JSON.stringify(v)); else localStorage.removeItem(PEND_KEY); } catch {} };
function pendHide(list) { const p = UNDO?.pend || pendRead(); if (!p || !Array.isArray(list)) return list; return list.filter(r => (p.kind === "pkg" ? r.pkg : r.id) !== p.id); }
async function pendSend(p, keepalive) {
  if (!p || !AUTH || !/^[0-9a-f-]{36}$/i.test(p.id || "")) { if (p && !/^[0-9a-f-]{36}$/i.test(p.id || "")) pendWrite(null); return; }
  const r = await fetch(p.kind === "pkg" ? `/api/packages/${p.id}` : `/api/routines/${p.id}`, { method: "DELETE", keepalive: !!keepalive, headers: { Authorization: `Bearer ${AUTH.id}.${AUTH.token}` } });
  if (r.ok || r.status === 404) { if (pendRead()?.id === p.id) pendWrite(null); }
}
function undoable(text, pend, hide) {
  if (UNDO) flushUndo();
  hide(); pendWrite(pend);
  const u = { text, pend, view, timer: 0 };
  u.timer = setTimeout(() => flushUndo(false, true), 7000);
  UNDO = u; render();
}
function flushUndo(keepalive = false, reload = false) {
  const u = UNDO; if (!u) return; clearTimeout(u.timer); UNDO = null;
  const done = pendSend(u.pend, keepalive).catch(() => {});
  if (!keepalive) done.then(() => loadTrips().catch(() => {})).then(() => { if (reload) reloadRoutines(); });
}
const undoBox = () => (UNDO ? `<div class="banner ok small undo-bar" role="status">${esc(UNDO.text)} <button class="link" data-undo>Rückgängig</button></div>` : "");
document.addEventListener("click", e => { if (!e.target.closest?.("[data-undo]") || !UNDO) return; clearTimeout(UNDO.timer); UNDO = null; pendWrite(null); reloadRoutines(); });
addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flushUndo(true); });
addEventListener("pagehide", () => flushUndo(true));
async function reloadRoutines() { ROUTINES = pendHide(await api("/api/routines").catch(() => ROUTINES)); render(); }
function bindRoutines() {
  const R = id => ROUTINES.find(r => r.id === id);
  $app.querySelectorAll("[data-ropen]").forEach(b => b.onclick = () => { R_OPEN = R_OPEN === b.dataset.ropen ? null : b.dataset.ropen; render(); });
  if (R_SCROLL) { const pk = ROUTINES.find(r => r.id === R_SCROLL)?.pkg, el = document.getElementById(`r-${R_SCROLL}`) || (pk && document.getElementById(`pk-${pk}`));
    el?.scrollIntoView({ block: "start" }); if (pk) el?.classList.add("pk-hi"); R_SCROLL = null; }
  $app.querySelectorAll("[data-rday]").forEach(b => b.onclick = async () => { const r = R(b.dataset.rday), d = +b.dataset.d;
    const days = r.days.includes(d) ? r.days.filter(x => x !== d) : [...r.days, d]; if (!days.length) return alert("Mindestens ein Tag.");
    const ok = await rCall(`/api/routines/${r.id}`, { method: "PATCH", body: { days } }); if (ok) flash = `${["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"][d - 1]} ${days.includes(d) ? "hinzugefügt" : "entfernt"} – gespeichert.`; reloadRoutines(); });
  // Zeitfenster speichert sofort (wie Tage und Feiertage)
  $app.querySelectorAll("[data-rwin]").forEach(b => b.onchange = async () => { const id = b.dataset.rwin, f = document.getElementById(`rwf-${id}`).value, t = document.getElementById(`rwt-${id}`).value;
    if (!f || !t || t <= f) return alert("Das Ende des Zeitfensters muss nach dem Beginn liegen.");
    await rCall(`/api/routines/${id}`, { method: "PATCH", body: { winFrom: f, winTo: t } }); flash = "Zeitfenster gespeichert."; reloadRoutines(); });
  $app.querySelectorAll("[data-rrange]").forEach(b => b.onclick = async () => { const id = b.dataset.rrange, f = document.getElementById(`rsf-${id}`).value, t = document.getElementById(`rst-${id}`).value || f;
    if (!f) return; if (t < f) return alert("Das Ende des Zeitraums muss am oder nach dem Anfang liegen.");
    const txt = f === t ? dateWord(f) : `${dateWord(f)} bis ${dateWord(t)}`;
    if (!(await ask(`${txt[0].toUpperCase()}${txt.slice(1)} aussetzen?\n\nIn dieser Zeit lege ich keine Fahrten an und überwache nichts. Danach geht es automatisch weiter.`, { ok: "Aussetzen" }))) return;
    await rCall(`/api/routines/${id}/skip`, { method: "POST", body: { date: f, to: t } }); await loadTrips().catch(() => {}); reloadRoutines(); });
  $app.querySelectorAll("[data-rchange]").forEach(b => b.onclick = () => changeRoutine(R(b.dataset.rchange)));
  $app.querySelectorAll("[data-rhol]").forEach(b => b.onchange = async () => { await rCall(`/api/routines/${b.dataset.rhol}`, { method: "PATCH", body: { holidays: b.checked } }); reloadRoutines(); });
  $app.querySelectorAll("[data-rland]").forEach(b => b.onchange = async () => { LAND = b.value; try { localStorage.setItem("rb_land", LAND); } catch {} await rCall(`/api/routines/${b.dataset.rland}`, { method: "PATCH", body: { land: b.value } }); reloadRoutines(); });
  $app.querySelectorAll("[data-rpause]").forEach(b => b.onclick = async () => { const r = R(b.dataset.rpause); await rCall(`/api/routines/${r.id}`, { method: "PATCH", body: { paused: !r.paused } }); reloadRoutines(); });
  $app.querySelectorAll("[data-rname]").forEach(b => b.onclick = async () => { const r = R(b.dataset.rname), n = await ask("Neuer Name", { input: r.name, ok: "Speichern" }); if (!n) return;
    await rCall(`/api/routines/${r.id}`, { method: "PATCH", body: { name: n } }); reloadRoutines(); });
  $app.querySelectorAll("[data-rskip]").forEach(b => b.onclick = async () => { const [id, date] = b.dataset.rskip.split("|");
    const dw = dateWord(date), when = dw === "heute" || dw === "morgen" ? dw[0].toUpperCase() + dw.slice(1) : `Am ${dw}`;
    if (!(await ask(`${when} aussetzen?\n\nIch überwache diese Fahrt dann an dem Tag nicht. Danach geht es automatisch weiter.`, { ok: "Aussetzen" }))) return;
    await rCall(`/api/routines/${id}/skip`, { method: "POST", body: { date } }); await loadTrips().catch(() => {}); reloadRoutines(); });
  $app.querySelectorAll("[data-runskip]").forEach(b => b.onclick = async () => { const [id, date, to] = b.dataset.runskip.split("|");
    await rCall(`/api/routines/${id}/skip`, { method: "POST", body: { date, to: to || date, on: false } }); reloadRoutines(); });
  $app.querySelectorAll("[data-rshare]").forEach(b => b.onclick = () => shareRoutine(R(b.dataset.rshare), b));
  $app.querySelectorAll("[data-rdel]").forEach(b => b.onclick = async () => { const r = R(b.dataset.rdel);
    if (!(await ask(`„${r.name}“ löschen?\n\nEs werden keine neuen Fahrten mehr angelegt. Schon angelegte Fahrten bleiben, bis sie vorbei sind.`, { ok: "Löschen", danger: true }))) return;
    const pkNote = ROUTINES.some(x => x.pkg && x.pkgName === r.name) ? ` Dein Paket „${r.name}“ läuft weiter.` : "";
    undoable(`Fester Weg „${r.name}“ gelöscht.${pkNote}`, { kind: "routine", id: r.id }, () => { ROUTINES = ROUTINES.filter(x => x.id !== r.id); R_OPEN = null; }); });
}
function changeRoutine(r) {
  if (!r) return;
  startWizard(); W.regIntent = true; W.step = "regsetup"; W.replaceR = r.id; W.rFrom = r.fromPl; W.rTo = r.toPl;
  const [h, m] = (r.win ? r.win[0] : r.dep).split(":").map(Number), pad = x => String(x).padStart(2, "0");
  W.oldTicket = r.ticket;
  if (r.land && LAENDER[r.land]) LAND = r.land;   // beim Ändern: Land dieser Fahrt vorbelegen (nicht merken)
  W.reg = { name: r.name, days: [...r.days], kind: r.week ? "week" : r.win ? "win" : "fix", at: r.arrBy || r.dep, mode: r.arrBy ? "arr" : undefined, from: r.win ? r.win[0] : r.dep, to: r.win ? r.win[1] : `${pad(Math.min(23, h + 1))}:${pad(m)}`, hol: r.holidays,
    wmode: r.week?.mode || "dep", wt: { ...(r.week?.t || {}) }, wbase: r.week?.base || "" };
  go("add");
}
// In den Einstellungen einer Reise: „Regelmäßig überwachen“
const RF = { days: [1, 2, 3, 4, 5], name: "", hol: true };
function routineForm(t) {
  const r = t.routine && ROUTINES.find(x => x.id === t.routine);
  if (r) {
    const date = new Date(t.legs[0].dep.plan).toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" }), dw = dateWord(date);
    return `<div class="rform"><p class="k" style="margin:14px 0 4px">Regelmäßig: ${esc(r.name)}</p>
      <p class="small muted" style="margin:0 0 6px">${r.week ? `${weekWord(r.week)} ${esc(weekText(r.week))}` : `${daysText(r.days)} · ${r.win ? `${esc(r.win[0])}–${esc(r.win[1])}` : r.arrBy ? `Ankunft bis ${esc(r.arrBy)} (ab ${esc(r.dep)})` : esc(r.dep)}`} · ${r.paused ? "pausiert" : "wird überwacht"}</p>
      ${t.phase === "before" ? `<button class="btn sec small-btn" data-rskip="${r.id}|${date}">${dw === "heute" || dw === "morgen" ? `${dw[0].toUpperCase()}${dw.slice(1)}` : `Am ${dw}`} nicht fahren</button>` : ""}
      ${r.pkg ? `<div class="mini-row"><button class="btn sec mini" data-ropenr="${r.id}">Paket „${esc(r.pkgName || r.name)}“ ansehen</button></div></div>`
      : `<div class="mini-row"><button class="btn sec mini" data-rpause="${r.id}">${r.paused ? "Wieder überwachen" : "Pausieren (bis du wieder einschaltest)"}</button>
      <button class="btn danger mini" data-rstop="${r.id}">Regelmäßig beenden</button></div>`}</div>`;
  }
  if (t.routine) return "";
  if (t.phase === "done" || t.follow) return "";
  // Tage passend zur Fahrt vorbelegen: Werktag → Mo–Fr, Wochenende → nur dieser Tag
  if (RF.for !== t.id) { const dow = ((new Date(new Date(t.legs[0].dep.plan).toLocaleDateString("en-CA", { timeZone: "Europe/Berlin" }) + "T12:00:00Z").getUTCDay() + 6) % 7) + 1;
    RF.for = t.id; RF.days = dow <= 5 ? [1, 2, 3, 4, 5] : [dow]; }
  return `<div class="rform"><p class="k" style="margin:14px 0 4px">Regelmäßig überwachen</p>
    <p class="small muted" style="margin:0 0 6px">Z. B. für den Weg zur Arbeit: An jedem Fahrtag lege ich diese Verbindung vorher an und überwache sie – mit Fernzug ca. 3 Std., sonst ca. 1 Std. vor der Abfahrt.</p>
    <input class="txt" id="rfName" maxlength="40" placeholder="Name, z. B. Schule oder Arbeit" value="${esc(RF.name)}">
    ${dayChips(RF.days, "data-rfd")}
    <label class="small chk"><input type="checkbox" id="rfHol" ${RF.hol ? "checked" : ""}> An Feiertagen nicht fahren</label>${landSel("data-landpick")}
    <button class="btn sec" id="rfSave">${esc(daysText(RF.days))} um ${hm(t.legs[0].dep.plan)} überwachen</button></div>`;
}
function bindRoutineForm(t) {
  const $ = id => document.getElementById(id);
  bindRoutines();
  $app.querySelectorAll(".rform [data-ropenr]").forEach(b => b.onclick = () => { R_OPEN = R_SCROLL = b.dataset.ropenr; go("routines"); });
  $app.querySelectorAll("[data-rstop]").forEach(b => b.onclick = async () => { const r = ROUTINES.find(x => x.id === b.dataset.rstop);
    if (!(await ask(`Regelmäßige Überwachung „${r.name}“ beenden?\n\nEs werden keine neuen Fahrten mehr angelegt. Diese Fahrt bleibt, bis sie vorbei ist – du kannst sie unten auch löschen.`, { ok: "Beenden", danger: true }))) return;
    await rCall(`/api/routines/${r.id}`, { method: "DELETE" }); flash = `„${r.name}“ wird nicht mehr regelmäßig überwacht.`;
    ROUTINES = await api("/api/routines").catch(() => ROUTINES); await loadTrips().catch(() => {}); render(); });
  $("rfName")?.addEventListener("input", e => { RF.name = e.target.value; });
  $app.querySelectorAll("[data-rfd]").forEach(b => b.onclick = () => { const d = +b.dataset.rfd; RF.days = RF.days.includes(d) ? RF.days.filter(x => x !== d) : [...RF.days, d].sort(); render(); });
  $("rfHol")?.addEventListener("change", e => { RF.hol = e.target.checked; });
  $("rfSave")?.addEventListener("click", async () => {
    if (!RF.days.length) return alert("Bitte mindestens einen Tag wählen.");
    const tpl = t.legs.map(l => `${nice(l)} ${hm(l.dep.plan)}`).join(" → ");
    const tight = (t.transfers || []).filter(x => x.status === "WATCH" || x.status === "RISK" || x.tightPlan).map(x => `${cleanStop(x.at || "")} (${Math.round(x.gap)} Min.)`);
    if (!(await ask(`Regelmäßig überwachen?\n\n${daysText(RF.days)} um ${hm(t.legs[0].dep.plan)} gilt diese Verbindung als Muster:\n${tpl}${tight.length ? `\n\nAchtung: Umstieg in ${tight.join(", ")} ist knapp. Wenn du sonst anders fährst, ändere die Fahrt vorher.` : ""}\n\nIch lege die Fahrt an jedem dieser Tage ein paar Stunden vorher selbst an.`, { ok: "Ja, so jeden Tag", cancel: "Vorher ändern" }))) return;
    const r = await rCall("/api/routines", { method: "POST", body: { tripId: t.id, name: RF.name.trim(), days: RF.days, holidays: RF.hol, land: LAND } });
    if (!r) return;
    Object.assign(RF, { days: [1, 2, 3, 4, 5], name: "", hol: true });
    await loadTrips().catch(() => {}); ROUTINES = await api("/api/routines").catch(() => ROUTINES);
    flash = `„${r.name}“ wird jetzt ${daysText(r.days)} um ${r.dep} überwacht.`; sheetId = null; render(); scrollTo(0, 0);
  });
}

// Der nächste Schritt – groß und eindeutig
// Nach dem Aussteigen: klar zeigen, womit es weitergeht – Zug und Ziel, Abfahrt, Gleis, Zeit zum Umsteigen
function thenBox(n, t) {
  const th = n.then, nl = t?.legs?.[n.i + 1], tr = t?.transfers?.[n.i];
  const cls = th.gap < 0 || tr?.status === "RISK" || tr?.status === "LOST" ? "bad" : tr?.status === "WATCH" ? "watch" : "ok";
  const name = esc(/^\d/.test(th.label) && nl?.mode && MODE[nl.mode] ? `${MODE[nl.mode][0]} ${th.label}` : th.label);
  const late = nl ? Math.round((Date.parse(nl.dep.rt) - Date.parse(nl.dep.plan)) / MIN) : 0;
  const fromPl = n.platform, toPl = th.platform;
  return `<div class="then-box">
    <div class="tb-k">Weiter mit</div>
    <div class="tb-main"><b>${name}</b>${nl?.arr?.name ? ` <span class="muted">→ ${esc(cleanStop(nl.arr.name))}</span>` : ""}</div>
    ${dirLine(nl)}
    ${n.then && n.then.station && sameStation(n.then.station, n.station) ? `<div class="stop-pin">${stopBtn(nl?.dep, nl)}</div>` : ""}
    <div class="tb-row"><span class="tb-t">${hm(th.at)}</span>${toPl ? gl(toPl, th) : ""}<span class="muted small">${inMin(th.at)}</span></div>
    ${late >= 1 ? `<div class="small"><span class="${dCls(late)}">+${late} Min.</span> <span class="muted">· geplant ${hm(nl.dep.plan)}</span></div>` : ""}
    ${th.platformChanged ? `<div class="small"><span class="dly">${isStreet(nl) ? "Steigwechsel" : "Gleiswechsel"} (statt ${esc(platWord(nl || {}, th.platformPlan))})</span></div>` : ""}
    <div class="tb-gap ${cls}">${ic("walk", "i-in")} ${th.gap >= 0 ? `${dur(th.gap)} zum Umsteigen` : `voraussichtlich ${-th.gap} Min. zu spät`}${fromPl && toPl ? (String(fromPl).trim() === String(toPl).trim() && !isStreet(nl) && !isStreet(t?.legs?.[n.i]) ? ` · am selben Gleis` : ` · ${esc(platWord(t?.legs?.[n.i] || {}, fromPl))} → ${esc(platWord(nl || {}, toPl))}`) : ""}</div>
  </div>`;
}
function nextCard(n, t) {
  if (!n) return "";
  if (n.kind === "missed") return `<section class="card next"><div class="k">${vehicleOf(t?.legs?.[n.i]).n} verpasst</div>
      <div><b>${esc(n.label)}</b> ab ${esc(cleanStop(n.station))} hast du nicht bekommen.</div>
      <button class="btn quiet small-btn" data-caught="${t.id}">Doch erwischt – zurück zum Plan</button></section>`;
  // erst nach der Abfahrt sinnvoll – und nur bis 2 Std. danach
  const since = n.depAt ? Date.now() - Date.parse(n.depAt) : -1, leg = t?.legs?.[n.i];
  const missBtn = t && t.follow !== true && n.i != null && (n.kind === "ride-change" || n.kind === "ride-arrive") && since >= 0 && since <= 3 * MIN && !CAUGHT.has(caughtKey(t))
    ? `<button class="link small miss" data-missed="${t.id}|${n.i}">Doch nicht eingestiegen? Neu suchen</button> ${sitBtn(t, n)}` : "";
  if (n.kind === "lost") return `<section class="card next"><div class="k">${n.cancelled ? "Anschluss fällt aus" : "Anschluss verpasst"}</div>
      <div><b>${esc(n.label)}</b> ${n.cancelled ? "fällt aus" : "ist schon weg"}. Bleib in <b>${esc(n.station)}</b>. Deine Möglichkeiten stehen oben und unter „Plan B“.</div></section>`;
  // Teilausfall: dein Zug endet vorher – eine klare Ansage, wo du aussteigst (der gestrichene Halt kommt hier nicht mehr vor)
  if (n.kind === "ride-end") return `<section class="card next"><div class="k">${n.guess ? "Aussteigen – spätestens hier" : "Aussteigen"}</div>
      <div class="big">${hm(n.at)}</div><div>${n.boarded ? "" : `Steig in ${esc(n.label)} ein und `}${n.boarded ? "Aussteigen" : "steig"} in <b>${esc(cleanStop(n.station))}</b>${n.boarded ? "" : " aus"}${n.guess ? " – oder früher, wenn der Zug dort endgültig hält" : ""}.</div>
      <div class="muted small">${esc(n.label)} fährt nicht bis ${esc(dot(cleanStop(n.skipped)))} Wie es danach weitergeht, steht oben.</div></section>`;
  const head = { board: "Einsteigen", change: "Umsteigen", "ride-change": n.then?.lost ? "Nächster Halt" : "Nächster Halt: umsteigen", "ride-arrive": "Ankunft" }[n.kind];
  const pc = n.platformChanged ? `<span class="dly">${isStreet(leg) ? "Steigwechsel" : "Gleiswechsel"}${n.platformPlan ? ` (statt ${esc(platWord(leg || {}, n.platformPlan))})` : ""}</span>` : "";
  let body;
  if ((n.kind === "board" || n.kind === "change") && n.cancelled) body = `<div class="big"><s>${hm(n.at)}</s> <span class="late">fällt aus</span></div>
      <div><b>${esc(n.label)}</b> ab ${esc(n.station)} fährt nicht. Nimm eine der Möglichkeiten darunter.</div>`;
  else if (n.kind === "board" || n.kind === "change") body = `<div class="big">${hm(n.at)} ${gl(n.platform, n)}</div>${pc ? `<div class="small">${pc}</div>` : ""}${lateLine(n.delay, n.plan)}
      <div><b>${esc(/^\d/.test(n.label) && n.mode && MODE[n.mode] ? `${MODE[n.mode][0]} ${n.label}` : n.label)}</b> ab ${esc(n.station)}${n.dest ? ` <span class="muted">→ ${esc(n.dest)}</span>` : ""}</div>
      ${dirLine(t?.legs?.[n.i])}
      <div class="muted small">${n.cancelled ? `<span class="late">fällt aus</span>` : inMin(n.at)}</div>
      ${posLine(n.pos, leg)}${occLine(n, leg)}
      ${!(n.from && !sameStation(n.from.name, n.station)) ? `<div class="stop-pin">${stopBtn(spStop(t?.legs?.[n.i]?.dep), t?.legs?.[n.i])}</div>` : ""}
      ${t && n.kind === "board" && t.phase === "before" && (Date.parse(t.legs[0].dep.rt) - Date.now() < 2 * 3600e3 || accOf(t)?.min) ? accessBox(t) : ""}
      ${n.from && !sameStation(n.from.name, n.station) ? `<div class="walk-box">Zu Fuß von ${esc(cleanStop(n.from.name))} zu ${esc(cleanStop(n.station))} ${walkBtn(n.from, spStop({ name: n.station, lat: n.lat, lon: n.lon, sp: n.sp }))}</div>` : ""}`;
  else body = `<div class="big">${hm(n.at)} ${gl(n.platform, n)}</div>${lateLine(n.delay, n.plan)}
      <div>${n.kind === "ride-change" ? "Aussteigen in" : "Ankunft in"} <b>${esc(cleanStop(n.station))}</b></div>
      ${posLine(n.pos, leg)}
      ${n.then && n.then.station && !sameStation(n.then.station, n.station) ? `<div class="walk-box">Danach zu Fuß zu ${esc(cleanStop(n.then.station))} ${walkBtn({ name: n.station, lat: n.lat, lon: n.lon }, { name: n.then.station, lat: n.then.lat, lon: n.then.lon })}</div>` : ""}
      ${n.then ? (n.then.lost ? `<div class="muted small">${inMin(n.at)}</div>`
        : thenBox(n, t)) : `<div class="muted small">${inMin(n.at)}</div>`}`;
  return `<section class="card next"><div class="k">${head}</div>${body}${missBtn}</section>`;
}

// Orte aus der Adresssuche („Garner Hotel …, Charlottenstraße 66, 10117 Berlin-M“): nur der Name
const shortPlace = n => cleanStop(n).split(",")[0].trim();
let PB_FULL = null;   // „Alle Möglichkeiten“ (die volle Plan-B-Liste) nur auf ausdrücklichen Wunsch
// Bester Weg ab hier: aus allen gefundenen Möglichkeiten (ab dem nächsten Halt bzw. ab dem Umstieg) genau einer
// Dieselben Linien ab demselben Halt wie dein Plan, nur irgendwo ein späterer Zug (z. B. gleiche S 41, dann die S 2 zehn Minuten später)
const sameLines = (t, a) => { const rest = a.from === "start" ? t.legs : t.legs.slice(+a.from + 1);
  return rest.length > 0 && a.until == null && (a.legs || []).length === rest.length && a.legs.every((l, j) => lineK(l.label) === lineK(rest[j].label)) && sameStation(a.legs[0].from?.name || "", rest[0].dep.name); };
function bestPick(t, noSame = false) {
  const cand = [];
  // noSame: der nächste Zug auf demselben Weg ist kein Vorschlag – der kommt von selbst, falls der Umstieg nicht klappt (steht schon in der Ansage)
  (t.here?.list || []).forEach((a, i) => { if (!(noSame && sameLines(t, a))) cand.push({ a, data: `${t.id}|0|${i}|here` }); });
  if (t.here?.mode !== "now") (t.transfers || []).forEach((x, k) => { if (x.status !== "DONE") (x.alt || []).forEach((a, i) => { if (!(noSame && (isSameWay(t, k, a) || sameLines(t, a)))) cand.push({ a, data: `${t.id}|${k}|${i}` }); }); });
  // nur, was nach dem Übernehmen auch „Läuft“ zeigt (grün) – sonst wählt man und es bleibt gelb
  const green = cand.filter(c => c.a.green === true), pool0 = green.length ? green : cand.filter(c => c.a.green !== false);
  // „Ich bin woanders“: lieber ein knapper Weg als gar keiner (Morgentest 30.12., Dammtor mit 8 Min. Umstiegszeit: alles „knapp“ → „kein Weg“)
  const pool = pool0.length || t.here?.mode !== "now" ? pool0 : cand;
  const i = bestIdx(pool.map(c => c.a), t.plan.dep);
  return i >= 0 ? pool[i] : null;
}
// Unterwegs statt Plan-B-Liste: ein Vorschlag, entspannt – oder „Dein Weg bleibt der beste“
const REC_HIDE = (() => { try { return JSON.parse(localStorage.getItem("rb_rechide") || "{}") || {}; } catch { return {}; } })();
const recKey = (t, r) => `${r.k}|${t.transfers?.[r.k]?.status || ""}|${t.legs?.[r.k + 1]?.dep?.plan || ""}`;
function bestCard(t) {
  if (hereBusy === t.id) return `<section class="best"><p class="an-k">Ich suche den besten Weg ab hier …</p><div class="spinner"></div></section>`;
  const k = (t.transfers || []).findIndex(x => x.status !== "DONE" && x.status !== "OK"), bad = t.transfers?.[k];
  // „Ich bin woanders“: der Plan zählt nicht mehr – der beste Weg ab dem Standort
  const away = t.here?.mode === "now", works = !away && (!bad || (bad.status !== "LOST" && bad.gap >= 0)), planArr = Date.parse(t.plan.arr), b0 = bestPick(t, works);
  // Läuft alles: nur ein schnellerer Weg lohnt. Wackelt der Plan (gelb/rot): ein sicherer (grüner) Weg auch, wenn er etwas später ankommt (bis 20 Min.)
  const b = b0 && (!works || (b0.a.green === true && Date.parse(b0.a.arr || b0.a.dep) <= planArr + (bad ? 20 : 1) * MIN)) ? b0 : null;
  // Morgentest 30.12.: wer doch im geplanten Zug sitzt, kann das sagen – zurück zum Plan (wie „Doch erwischt“)
  const right = away ? `<button class="link small" data-caught="${t.id}">Ich bin doch richtig – zurück zum Plan</button>` : "";
  const links = `<div class="an-links">${right}<button class="link small" data-pbmore="${t.id}">Alle Möglichkeiten</button><button class="link small" data-optclose="${t.id}">Schließen</button></div>`;
  if (!b) {
    const sw = bad ? sameWayAlt(t, k) : null, nl = bad ? t.legs[k + 1] : null;
    const pl = sw?.depPl ? (bad.depPl && String(sw.depPl) === String(bad.depPl) ? (isStreet(nl) ? "gleicher Steig" : "gleiches Gleis") : platWord(nl, sw.depPl)) : "";
    if (away) return `<section class="best"><p class="an-k">Ab deinem Standort gerade kein Weg</p><p class="an-sub">Versuch es gleich noch einmal – oder unter „Alle Möglichkeiten“ ab einem Halt.</p>${links}</section>`;
    return `<section class="best"><p class="an-k">${bad ? "Kein sichererer Weg" : "Dein Weg bleibt der beste"}</p>
      <p class="an-sub">${sw ? `Bleib bei deinem Weg. Klappt der Umstieg in ${esc(cleanStop(bad.at))} nicht, nimm einfach ${femLineC(nl) ? "die" : "den"} ${esc(nice(nl))} um ${hm(sw.dep)}${pl ? ` – ${esc(pl)}` : ""}.` : bad ? "Bleib bei deinem Weg – ich sage dir Bescheid, sobald es etwas Besseres gibt." : "Ich sage dir Bescheid, wenn sich das ändert."}</p>${links}</section>`;
  }
  const a = b.a, l0 = a.legs?.[0] || {}, d = Math.round((Date.parse(a.arr || a.dep) - planArr) / MIN);
  const from = cleanStop(l0.from?.name || a.firstStop || a.at || "");
  return `<section class="best"><p class="an-k">${works ? "Sicherer so" : "So geht es weiter"}</p>
    <p class="cl-lines">${(a.legs || []).filter(l => !/WALK/i.test(l.mode || "")).map(l => `<span class="cl-l">${esc(nice(l))}</span>`).join(`<span class="cl-sep">›</span>`)}</p>
    <p class="an-sub">${a.walkStart >= 1 ? `${a.walkStart} Min. zu Fuß, dann ` : ""}ab <b>${esc(from)}</b> um <b>${hm(a.dep)}</b>${a.depPl ? ` · ${esc(platWord(l0, a.depPl))}` : ""}</p>
    <p class="an-sub">an <b>${hm(a.arr || a.dep)}</b>${d >= 2 ? ` · ${d} Min. später als geplant` : d <= -2 ? ` · ${-d} Min. früher` : ""}${a.green === true ? ` · <span class="ok-t">Umstiege entspannt</span>` : a.green === false ? ` · <span class="late">Umstieg knapp</span>` : ""}</p>
    <button class="btn" data-adopt="${b.data}" data-zb="${a.zb ? "1" : ""}" data-adopt-text="${esc(`${a.label}: ab ${from} ${hm(a.dep)}, an ${hm(a.arr || a.dep)}`)}">So fahren</button>${links}</section>`;
}
const femLineC = l => /^(S|U)\s?\d/i.test(String(l?.label || "").trim()) || /TRAM|SUBWAY|FERRY|SUBURBAN/i.test(String(l?.mode || "")) || /^(Tram|STR|Fähre)\b/i.test(String(l?.label || "").trim());
// „Was gerade kommt“: die nächsten Abfahrten an der Haltestelle, an der du wartest – bringt dich die hin? (✓ / passt nicht)
const COMING = new Map();
// Vor dem ersten Einsteigen nur, wenn du an der Haltestelle bist: laut Standort (nur wenn schon erlaubt, ohne Rückfrage) –
// sonst, wenn du laut Plan dort sein müsstest (nach dem Fußweg bzw. in den letzten 10 Min.). Zu Hause hilft „in 1 Min. ✓“ nicht.
const nearPos = s => { const p = HERE_POS && Date.now() - HERE_POS.at < 3 * MIN ? HERE_POS : null; return !!(p && s?.lat != null && Math.hypot((p.lat - s.lat) * 111, (p.lon - s.lon) * 68) < 0.25); };
function atStop(t) {
  const n = t.next;
  if (n?.kind !== "board") return true;
  primePos(2 * MIN, () => { if (openId === t.id) render(); });
  const p = HERE_POS && Date.now() - HERE_POS.at < 3 * MIN ? HERE_POS : null, s = t.legs[0].dep;
  if (p && s?.lat != null) return Math.hypot((p.lat - s.lat) * 111, (p.lon - s.lon) * 68) < 0.25;
  return n.walkFrom?.min ? Date.now() >= leaveAt(n.at, n.walkFrom.min) + (n.walkFrom.min - 1) * MIN : Date.parse(n.at) - Date.now() <= 10 * MIN;
}
function comingBox(t) {
  if (!atStop(t)) return "";
  const key = `${t.id}|${t.legs.map(l => l.dep.plan).join()}|${t.next?.kind || ""}`, c = COMING.get(key);
  if ((!c || Date.now() - c.at > 60e3) && !c?.busy) {
    COMING.set(key, { ...(c || { at: 0, rows: [] }), busy: true });
    api(`/api/trips/${t.id}/coming`).then(r => { COMING.set(key, { at: Date.now(), rows: r?.rows || [] }); if (openId === t.id) render(); }).catch(() => COMING.set(key, { at: Date.now(), rows: [] }));
  }
  let rows = c?.rows || [];
  if (rows.length < 2) return "";
  // Läuft alles (grün): nur zeigen, wenn vor deiner Bahn eine passende fährt – und dann nur die passenden (kein „passt nicht“-Rauschen)
  if (t.status === "OK" && t.next?.kind !== "lost") {
    // … und nur, wenn sie wirklich etwas bringt: mindestens 3 Min. früher am Ziel (Mara-Test: zwei ✓-Busse ohne Vorteil verwirrten)
    const mi = rows.findIndex(r => r.mine), mineArr = Date.parse(rows[mi]?.arr), gain = r => r.ok && !r.mine && Date.parse(r.arr) <= mineArr - 3 * MIN;
    if (!(mi > 0 && rows.slice(0, mi).some(gain))) return "";
    rows = rows.filter(r => gain(r) || r.mine);
  }
  return `<div class="coming"><p class="cm-h">Was gerade kommt</p>${rows.map(r => {
    const right = r.mine ? `<span class="cm-ok">✓ dein Plan</span>` : r.ok ? `<span class="cm-ok">✓ ${r.via ? `${esc(cleanStop(r.via.name))} ${hm(r.via.at)}` : `an ${hm(r.arr)}`}${r.idx != null ? " ›" : ""}</span>` : r.tight ? `<span class="cm-no">knapp</span>` : `<span class="cm-no">passt nicht</span>`;
    const inner = `<span class="cl-l">${esc(nice(r))}</span><span class="cm-dir">${esc(dirTxt(r, r.dir))}</span>${right}<span class="cm-t">${anIn(r.rt)}${r.platform ? ` · ${esc(platWord(r, r.platform))}` : ""}</span>`;
    return r.idx != null ? `<button class="cm-row ok" data-adopt="${t.id}|0|${r.idx}|here" data-adopt-text="${esc(`${nice(r)} ${dirTxt(r, r.dir)}: ab ${hm(r.rt)}, an ${hm(r.arr)}`)}">${inner}</button>`
      : `<div class="cm-row ${r.mine ? "mine" : r.ok ? "ok" : "no"}">${inner}</div>`; }).join("")}</div>`;
}
// ---------- Ansage: unterwegs genau eine Ansage in fester Form (Thomas, 16.12.: „In der Schnelle liest man nur Ort, Zeit und Verkehrsmittel“) ----------
// Zeile 1: was tun + wo (groß) · Zeile 2: wann (Countdown) · Zeile 3: „Dann …“. Farbe nur für den Zustand.
const lineK = s => String(s || "").replace(/\s|\(.*\)/g, "").toUpperCase();
// Gleicher Weg, nur ein späterer Zug: ab demselben Halt dieselben Linien wie dein Plan (z. B. S 2 um 9:08 statt 8:58)
const isSameWay = (t, k, a) => { const rest = t.legs.slice(k + 1);
  return !!a && rest.length > 0 && a.from === k && !a.reach && a.until == null && a.kind !== "stay" && (a.legs || []).length === rest.length
    && a.legs.every((l, j) => lineK(l.label) === lineK(rest[j].label)) && sameStation(a.legs[0].from?.name || "", rest[0].dep.name)
    && !a.legs.some(l => l.cancelled) && a.watch?.ok !== false && !infeasible(a) && Date.parse(a.depPlan || a.dep) > Date.parse(rest[0].dep.plan); };
// Der ruhigste Ausweg für einen knappen Umstieg: machbar, nicht wackelig, genug Zeit zum Umsteigen; derselbe Zug (nur anders umsteigen)
// und derselbe Weg später kommen vor fremden Wegen, sonst zählt die Ankunft
function calmAlt(t, k) {
  const tr = t.transfers?.[k]; if (!tr) return null;
  const need = Math.max(ownMin(), 3);
  const ok = (tr.alt || []).filter(a => !infeasible(a) && a.kind !== "asplanned" && !shakyOf(a) && (gapOf(a) ?? 99) >= need && (a.legs?.length || 0) >= 1);
  const v = a => Date.parse(a.arr || a.dep) - (sameTrainAlt(t, a) ? 3 * MIN : 0) - (isSameWay(t, k, a) ? 1 * MIN : 0);
  return ok.sort((x, y) => v(x) - v(y))[0] || null;
}
// „Klappt's nicht: …“ – der ruhigste Ausweg in einem Satz
function calmText(t, k) {
  const a = calmAlt(t, k); if (!a) return "";
  const nl = t.legs[k + 1], st = sameTrainAlt(t, a), d = Math.round((Date.parse(a.arr || a.dep) - Date.parse(t.plan.arr)) / MIN);
  const later = d >= 2 ? ` – ${d} Min. später da` : "";
  if (st) return `einfach ${femLineC(t.legs[st.i]) ? "in der" : "im"} ${esc(st.label)} bis ${esc(cleanStop(st.at))} bleiben, dort ${esc(nice(a.legs[1]))}${later}`;
  if (isSameWay(t, k, a)) { const pl = a.depPl || a.legs?.[0]?.from?.track || "";
    const same = pl && nl?.dep?.platform && String(pl).trim() === String(nl.dep.platform).trim();
    return `${femLineC(nl) ? "die" : "den"} ${esc(nice(nl))} um ${hm(a.dep)}${pl ? `, ${same ? (isStreet(nl) ? "gleicher Steig" : "gleiches Gleis") : esc(platWord(nl, pl))}` : ""}${later}`; }
  return `${esc(nice(a.legs[0]))} um ${hm(a.dep)} ab ${esc(cleanStop(a.legs[0].from?.name || a.at))}${later}`;
}
function sameWayAlt(t, k) {
  const tr = t.transfers?.[k];
  if (!tr) return null;
  return (tr.alt || []).filter(a => isSameWay(t, k, a)).sort((x, y) => Date.parse(x.dep) - Date.parse(y.dep))[0] || null;
}
// „S 85“ + was auf dem Zug steht („Waidmannslust“) – so erkennt man ihn am Bahnsteig
const trainTag = (l, dir) => `<span class="an-line">${esc(nice(l))}</span>${dir ? ` <span class="an-dir">${esc(dirTxt(l, dir))}</span>` : ""}`;
const anIn = iso => { const m = Math.round((Date.parse(iso) - Date.now()) / MIN); return m <= 0 ? "jetzt" : m < 60 ? `in ${m} Min.` : inMin(iso); };
const anDelay = d => (d >= 2 ? ` <span class="${dCls(d)}">+${d}</span>` : "");
// Woanders (Standort weit weg von der Strecke): Weg ab hier als Ansage, ein Tipp übernimmt ihn
// Satzende ohne doppelten Punkt („Yorckstr..“)
// „Nicht ausgestiegen?“ nicht fragen, wenn der Standort (falls erlaubt) zeigt, dass du am Umstieg bist (Mara-Test)
function overOk(t, pk) { primePos(2 * MIN, () => { if (openId === t.id) render(); }); return nearPos(t.legs[pk].arr) || nearPos(t.legs[pk + 1]?.dep); }
function dot(x) { return /[.!?]$/.test(String(x)) ? String(x) : `${x}.`; }
function offCard(t) {
  const o = (t.here?.list || []).map((a, i) => ({ a, i })).find(x => x.a.kind !== "asplanned" && !infeasible(x.a) && x.a.legs?.length);
  if (!o) return null;
  const a = o.a, l0 = a.legs[0], walk = (a.walkStart || 0) >= 1, dep = Date.parse(a.dep), at = new Date(walk ? dep - a.walkStart * MIN : dep).toISOString();
  const near = t.here.from?.name ? cleanStop(t.here.from.name) : "";
  const end = a.legs.length > 1 ? `umsteigen in ${esc(cleanStop(l0.to.name))}` : `aussteigen ${esc(cleanStop(l0.to.name))}`;
  return `<section class="ansage an-new" aria-live="polite">
    <span class="an-pill">Neuer Weg</span>
    <p class="an-note" style="margin-top:8px">${near ? `Du bist offenbar in der Nähe von ${esc(dot(near))}` : "Du bist offenbar nicht mehr auf deiner Strecke."} So geht es von hier weiter:</p>
    <p class="an-do">${walk ? "Losgehen" : "Einsteigen"}</p>
    <p class="an-where">${walk ? esc(cleanStop(l0.from.name)) : trainTag(l0, l0.dir || l0.headsign)}</p>
    <p class="an-sub">${walk ? `${a.walkStart} Min. zu Fuß, dann ${trainTag(l0, l0.dir || l0.headsign)}` : `${esc(cleanStop(l0.from.name))}${a.depPl ? ` · <b>${esc(platWord(l0, a.depPl))}</b>` : ""}`}</p>
    <p class="an-t"><b>${anIn(at)}</b> <span>${hm(at)}</span></p>
    <p class="an-then"><span class="an-k">Dann</span> ${end} · an ${hm(a.arr || a.dep)}</p>
    <button class="btn" data-adopt="${t.id}|0|${o.i}|here" data-adopt-text="${esc(`${a.label}: ab ${cleanStop(l0.from.name)} ${hm(a.dep)}, an ${hm(a.arr || a.dep)}`)}">So weiterfahren</button>
    <div class="an-links"><button class="link small" data-hereok="${t.id}">Ich bin doch richtig</button><button class="link small" data-othertrain="${t.id}">Ich sitze in einer Bahn</button></div></section>`;
}
// Nach einem knappen Umstieg kurz nachfragen (Peter, 16.12.): erwischt? – „Nein“ übernimmt sofort den nächsten Zug auf demselben Weg
// (sonst den besten anderen Weg) und passt alle Anschlüsse danach an. Keine Antwort: nach 5 Min. weg, es gilt „geklappt“.
const CAUGHT = (() => { try { return new Set(JSON.parse(localStorage.getItem("rb_caught") || "[]")); } catch { return new Set(); } })();
const caughtKey = t => `${t.id}|${t.next?.i}|${t.legs[t.next?.i]?.dep?.plan}`;
// Morgentest 30.12.: „Ich sitze in der S 1“ – bestätigt den Plan, „Doch nicht eingestiegen?“ verschwindet
const sitBtn = (t, n) => { const l = t.legs?.[n.i]; return l ? `<button class="link small" data-caughtok="${t.id}">Ich sitze ${femLineC(l) ? "in der" : "im"} ${esc(nice(l))} ✓</button>` : ""; };
function caughtAsk(t) {
  const n = t.next;
  if (!n || !["ride-change", "ride-arrive"].includes(n.kind) || !(n.i >= 1) || t.preview) return null;
  const tr = t.transfers?.[n.i - 1];
  if (!tr || tr.status !== "DONE" || !(tr.spare < 2)) return null;
  const since = Date.now() - Date.parse(n.depAt);
  if (!(since >= 0 && since <= 5 * MIN) || CAUGHT.has(caughtKey(t))) return null;
  const leg = t.legs[n.i], sw = sameWayAlt(t, n.i - 1), fem = femLineC(leg);
  return `<section class="ansage an-watch" aria-live="polite"><span class="an-pill">Kurze Frage</span>
    <p class="an-where">${esc(nice(leg))} um ${hm(leg.dep.rt)} erwischt?</p>
    <div class="an-ask"><button class="btn" data-caughtok="${t.id}">Ja</button>
      <button class="btn sec" data-missnext="${t.id}|${n.i}">${sw ? `Nein – ${fem ? "die" : "den"} um ${hm(sw.dep)} nehmen` : "Nein – nächste Verbindung nehmen"}</button></div></section>`;
}
// Anschluss klappt nicht (Mara-Test, 17.12.): statt der alten Ansicht mit zwei roten Kästen eine ruhige Ansage im selben Stil –
// was jetzt zu tun ist (der beste neue Weg), warum, und EIN Knopf „So fahren“ (ohne zweite Rückfrage). Ohne Vorschlag: alte Ansicht.
function lostAnsage(t, stayI = -1) {
  const r = recNow(t); if (!r) return null;
  const a = r.a, tr = t.transfers[r.k], first = a.legs?.[0] || {}, cutL = t.legs[tr.i], nx = t.legs[tr.i + 1];
  const gone = cutL?.dep.cancelled, cut = cutL && cutL.arr.cancelled && !gone;
  const why = gone ? `${nice(cutL)} fällt aus.` : cut ? `${nice(cutL)} fährt nicht bis ${dot(cleanStop(tr.at))}` : nx ? `${femLineC(nx) ? "Die" : "Den"} ${nice(nx)} um ${hm(nx.dep.rt)} in ${cleanStop(tr.at)} schaffst du nicht.` : "Dein Anschluss klappt nicht.";
  const from = cleanStop(first.from?.name || a.at || tr.at), pl = a.depPl || first.from?.track || "";
  const leave = a.walkStart >= 1 ? new Date(Date.parse(a.dep) - a.walkStart * MIN).toISOString() : null;
  const goal = t.legs[t.legs.length - 1], d = Math.round((Date.parse(a.arr || a.dep) - Date.parse(t.plan.arr)) / MIN);
  // Schon weiter? (Thomas 18.12.: saß längst in der Ringbahn, die Karte schickte ihn zurück nach Treptower Park) – Standort nur, wenn schon erlaubt
  primePos(2 * MIN, () => { if (openId === t.id) render(); });
  const st0 = first.from?.lat != null ? first.from : cutL?.arr, P = HERE_POS && Date.now() - HERE_POS.at < 3 * MIN ? HERE_POS : null;
  const far = farAway(t), away = !far && !!(P && st0?.lat != null && Math.hypot((P.lat - st0.lat) * 111, (P.lon - st0.lon) * 68) > 0.6);
  uiev(away ? "away" : "lost", `${away ? "a" : "l"}|${t.id}|${tr.i}`);
  if (away) return `<section class="ansage an-new" aria-live="polite" data-lostan="1">
    <span class="an-pill">Neuer Weg</span>
    <p class="an-do">Bist du schon weiter?</p>
    <p class="an-note">${esc(why)} Du bist aber offenbar nicht mehr in ${esc(dot(from))} Sag mir, in welcher Bahn du sitzt – dann plane ich ab dort.</p>
    <div class="an-ask"><button class="btn" data-othertrain="${t.id}">Ich sitze in einer Bahn</button></div>
    <div class="an-links"><button class="link small" data-here="${t.id}" data-mode="now" data-woanders="1">Weg ab hier</button><button class="link small" data-optopen="${t.id}">Andere Wege</button></div></section>`;
  return `<section class="ansage an-new" aria-live="polite" data-lostan="1">
    <span class="an-pill">Neuer Weg</span>
    <p class="an-do">${leave ? `Losgehen · ${a.walkStart} Min. zu Fuß, dann einsteigen` : "Einsteigen"}</p>
    <p class="an-where">${trainTag(first, first.headsign || first.dir || "")}</p>
    <p class="an-sub">${esc(from)}${pl ? ` · <b>${esc(platWord(first, pl))}</b>` : ""}</p>
    <p class="an-t"><b>${anIn(leave || a.dep)}</b> <span>${hm(leave || a.dep)}</span></p>
    <p class="an-then"><span class="an-k">Ziel</span> an ${hm(a.arr || a.dep)} ${esc(cleanStop(goal.walkTo?.name || goal.arr.name))}${d >= 2 ? ` · ${d} Min. später` : ""}${(a.legs?.length || 1) > 1 ? ` · ${a.legs.length - 1} Umstieg${a.legs.length > 2 ? "e" : ""}` : ""}</p>
    <p class="an-note">${esc(stayI >= 0 && cut ? `Laut Daten ${cutL.arr.endsAt && !cutL.arr.endsAt.guess ? `endet ${nice(cutL)} in ${dot(cleanStop(cutL.arr.endsAt.name))}` : `fährt ${nice(cutL)} nicht bis ${dot(cleanStop(tr.at))}`} Ohne Durchsage? Dann bleib drin.` : why)}</p>
    <div class="an-ask"><button class="btn" data-adopt="${t.id}|${r.k}|${r.ai}" data-zb="${a.zb ? "1" : ""}" data-quick="1" data-adopt-text="${esc(`${a.label}: ab ${hm(a.dep)}, an ${hm(a.arr || a.dep)}`)}">So fahren</button></div>
    <div class="an-links">${stayI >= 0 ? `<button class="link small" data-stay="${t.id}|${stayI}">Ich bleibe drin</button>` : far ? "" : `<button class="link small" data-othertrain="${t.id}">Ich bin schon in einer anderen Bahn</button>`}<button class="link small" data-optopen="${t.id}">Andere Wege</button></div></section>`;
}
function ansageCard(t) {
  const n = t.next;
  const cq = caughtAsk(t); if (cq) return cq;
  if (t.follow === true || t.phase === "done") return null;
  if (t.here?.off && t.status !== "OK") { const oc = offCard(t); if (oc) return oc; }   // läuft wieder alles: kein „Neuer Weg“ mehr
  { const ci = cutRide(t); if (ci >= 0) return (recNow(t) && lostAnsage(t, ci)) || cutAnsage(t, ci); }
  if (n?.kind === "lost" || (t.status === "LOST" && n && n.kind !== "ride-change" && !n.cancelled)) return lostAnsage(t);
  if (!n || !["board", "change", "ride-change", "ride-arrive"].includes(n.kind)) return null;
  if (t.phase === "done" || n.cancelled) return null;
  // vor der Abfahrt erst kurz vorher (vorher ist der Überblick wichtiger als eine Ansage)
  if (t.phase === "before" && Date.parse(n.leave || n.at) - Date.now() > 90 * MIN) return null;
  const leg = t.legs[n.i], nl = t.legs[n.i + 1], tr = t.transfers?.[n.i];
  const sw = (n.kind === "ride-change" && tr && tr.status !== "OK") ? sameWayAlt(t, n.i) : null;
  const late = n.kind === "ride-change" && tr && tr.status !== "OK" && tr.status !== "LOST" && tr.gap >= 0, lostNow = n.kind === "ride-change" && (n.then?.lost || tr?.status === "LOST" || (tr && tr.gap < 0));
  // Anschluss weg und kein gleicher Weg: das ist eine echte Entscheidung – die bisherige Ansicht (Plan B) übernimmt
  if (lostNow && !sw) return lostAnsage(t);
  const vn = vehicleOf(nl).n, nextWord = `${["U-Bahn", "Tram", "Fähre"].includes(vn) ? "Nächste" : "Nächster"} ${vn}`;
  const tone = t.auto || lostNow ? "new" : planOnly(t) ? "plan" : t.status === "RISK" ? "risk" : late || t.status === "WATCH" ? "watch" : "ok";   // gleiche Stufe wie auf der Startseite (Peter 19.12.)
  const pill = lostNow ? nextWord : { new: "Neuer Weg", plan: "Laut Fahrplan", watch: late ? "Knapp" : (t.finalDelay || 0) >= 3 ? `${t.finalDelay} Min. später` : "Knapp", risk: KICKER.RISK, ok: "Läuft" }[tone];
  let doW, where, sub = "", at, delay = 0, then = "", extra = "";
  const leaveFirst = n.kind === "board" && n.leave && Date.now() < leaveAt(n.at, n.walkFrom.min);
  if (leaveFirst) {
    doW = "Losgehen"; where = esc(cleanStop(n.station)); at = new Date(leaveAt(n.at, n.walkFrom.min)).toISOString();
    sub = `${n.walkFrom.min} Min. zu Fuß ${toStopWord(leg)}`;
    then = `${trainTag(leg, leg.dir)} · ${hm(n.at)}${n.platform ? ` · ${esc(platWord(leg, n.platform))}` : ""}`;
  } else if (n.kind === "board" || n.kind === "change") {
    doW = "Einsteigen"; where = trainTag(leg, leg.dir); at = n.at; delay = n.delay || 0;
    sub = `${esc(cleanStop(n.station))}${n.platform ? ` · <b>${esc(platWord(leg, n.platform))}</b>` : ""}${n.platformChanged ? ` <span class="dly">${isStreet(leg) ? "Steigwechsel" : "Gleiswechsel"}</span>` : ""}${n.overdue && n.pos?.away > 0 ? ` · <b>noch ${halte(n.pos.away)} entfernt</b>` : ""}`;   // Fußweg nur vor der Losgeh-Zeit (danach bist du unterwegs oder schon da)
    const end = leg.arr.endsAt?.name || leg.arr.name;
    then = `aussteigen ${esc(cleanStop(end))} · ${hm(leg.arr.endsAt?.at || leg.arr.rt)}`;
  } else {
    doW = "Aussteigen"; where = esc(cleanStop(n.station)); at = n.at; delay = n.delay || 0;
    // Wo ist das Fahrzeug gerade (nur mit Live-Position): „noch 2 Halte“ – hilft, wenn die Uhrzeit im Stau falsch prognostiziert ist (Thomas, 16.12.)
    { const p = leg.pos; if (p && !p.est && p.toGo > 0) sub = p.toGo === 1 ? "<b>Nächster Halt: aussteigen</b>" : `noch <b>${halte(p.toGo)}</b>`; }
    if (n.kind === "ride-arrive") then = leg.walkTo?.name ? `zu Fuß zum Ziel · ${leg.walkEnd || leg.walkTo.min || ""} Min.`.replace(/ · Min\.$/, "") : "";
    else if (lostNow && sw) {
      // Der geplante Anschluss ist weg, der nächste fährt denselben Weg: einfach den nehmen – keine Entscheidung nötig
      const l0 = sw.legs[0], pl = sw.depPl || l0.from?.track || "";
      then = `${trainTag(nl, nl.dir)} · <b>${hm(sw.dep)}</b>${pl ? ` · ${esc(platWord(nl, pl))}` : ""}`;
      const fem = /^(S|U)\s?\d/i.test(String(nl.label || "").trim()) || /TRAM|SUBWAY|FERRY|SUBURBAN/i.test(String(nl.mode || "")) || /^(Tram|STR|Fähre)\b/i.test(String(nl.label || "").trim());
      extra = `<p class="an-note">${fem ? "Die" : "Den"} um ${hm(n.then?.at || nl.dep.rt)} schaffst du ${tr?.status === "LOST" ? "" : "wohl "}nicht – ${fem ? "die" : "der"} um ${hm(sw.dep)} fährt denselben Weg.</p>`;
    } else if (n.then) {
      const th = n.then, gap = Math.round(th.gap), samePl = n.platform && th.platform && String(n.platform).trim() === String(th.platform).trim() && !isStreet(leg) && !isStreet(nl);
      const walkTo = th.station && !sameStation(th.station, n.station) ? ` · zu Fuß zu ${esc(cleanStop(th.station))}` : "";
      then = `${trainTag(nl, nl.dir)} · <b>${hm(th.at)}</b>${anDelay(th.delay || 0)}${th.platform ? ` · ${esc(platWord(nl, th.platform))}` : ""}${samePl ? " (gleiches Gleis)" : ""}${walkTo}`
        + ` · <span class="${late ? "warn-t" : ""}">${late ? "nur " : ""}${gap} Min. Zeit</span>`;
      if (t.auto && t.auto.k === n.i) extra = `<p class="an-note">statt ${esc(t.auto.was)}</p>`;
      if (late) { const c = calmText(t, n.i); if (c) extra = `<p class="an-note">Klappt's nicht: ${c}.</p>`; }
    }
  }
  // Ein späterer Umstieg wird knapp: ein Satz, was dann passiert (statt nur „Knapp“ ohne Erklärung)
  const dsFrom = n.kind === "ride-change" ? n.i + 1 : n.i, dk = (t.transfers || []).findIndex((x, k) => k >= dsFrom && x.status !== "DONE" && x.status !== "OK");
  if (dk >= 0 && n.kind !== "ride-arrive") { const x = t.transfers[dk], nl2 = t.legs[dk + 1], lost = x.status === "LOST" || x.gap < 0 || (x.walk > 0 && x.gap < x.walk && x.gap < x.planGap);
    const alt2 = calmText(t, dk);
    extra += `<p class="an-note">${lost ? `Anschluss in ${esc(cleanStop(x.at))} klappt wohl nicht${x.walk > 0 && x.gap >= 0 && x.gap < x.walk ? ` (${Math.round(x.gap)} Min., aber ${Math.round(x.walk)} zu Fuß)` : ""}.` : `Umstieg in ${esc(cleanStop(x.at))} wird knapp: ${Math.round(x.gap)} Min.${x.walk ? `, davon ${Math.round(x.walk)} zu Fuß – nur ${Math.max(0, Math.round(x.gap - x.walk))} Min. Luft` : ""}.`}</p>`;
    // Das Wichtigste – was du dann nimmst – deutlich abgesetzt (Peter 19.12.)
    if (alt2) { const cut = alt2.indexOf(" – "), main = cut > 0 ? alt2.slice(0, cut) : alt2, rest = cut > 0 ? alt2.slice(cut) : "";
      // Ein Tipp übernimmt diese Teilverbindung in den Plan – dann ist die Fahrt wieder grün (Peter 19.12.)
      const aa = calmAlt(t, dk), ai = aa ? (t.transfers[dk].alt || []).indexOf(aa) : -1;
      const take = ai >= 0 && t.follow !== true ? `<button class="btn small-btn an-take" data-adopt="${t.id}|${dk}|${ai}" data-zb="${aa.zb ? "1" : ""}" data-adopt-text="${esc(`${aa.label}: ab ${hm(aa.dep)}, an ${hm(aa.arr || aa.dep)}`)}">Übernehmen</button>` : "";
      extra += `<div class="an-fallback">${ic("alt", "i-in")}<span>${lost ? "Dann nimmst du" : "Klappt's nicht:"} <b>${main}</b>${rest}.</span>${lost ? take : ""}</div>`; } }
  const since = n.depAt ? Date.now() - Date.parse(n.depAt) : -1;
  // Ausstieg verpasst? Bis 4 Min. nach der Ankunft am Umstieg: Weg ab dem nächsten Halt dieses Zugs (ohne Standort)
  const pk = n.kind === "change" && n.i > 0 ? n.i - 1 : n.kind === "ride-change" ? n.i : -1, pv = pk >= 0 ? t.legs[pk] : null, sinceArr = pv ? Date.now() - Date.parse(pv.arr.rt) : -1;
  // Höchstens zwei Links (Mara-Test: vier waren zu viel) – zeitkritische zuerst; „Zurück“ nur, wenn der alte Plan noch erreichbar ist (prüft der Server)
  const links = [
    (n.kind === "ride-change" || n.kind === "ride-arrive") && since >= 0 && since <= 3 * MIN && !CAUGHT.has(caughtKey(t)) ? `<button class="link small" data-missed="${t.id}|${n.i}">Doch nicht eingestiegen?</button>` : "",
    (n.kind === "ride-change" || n.kind === "ride-arrive") && since >= 0 && since <= 3 * MIN && !CAUGHT.has(caughtKey(t)) && t.follow !== true ? sitBtn(t, n) : "",
    pv && sinceArr >= 0 && sinceArr <= 4 * MIN && !overOk(t, pk) ? `<button class="link small" data-overshot="${t.id}|${pk}">Nicht ausgestiegen?</button>` : "",
    t.canUndo ? `<button class="link small" data-undo="${t.id}">Zurück zum alten Plan</button>` : t.canFirst ? `<button class="link small" data-undo="${t.id}" data-first="1">Zurück zum alten Plan</button>` : "",
    tone === "watch" || tone === "risk" || tone === "new" ? `<button class="link small" data-optopen="${t.id}">Andere Wege</button>` : "",
  ].filter(Boolean).slice(0, 2);
  // Immer erreichbar, aber still: falls du ganz woanders bist (falscher Zug, falsch ausgestiegen …) – nur wenn sonst kein Link da ist
  if (!links.length && t.follow !== true && !farAway(t)) links.push(`<button class="link small" data-here="${t.id}" data-mode="now" data-woanders="1">Ich bin woanders</button>`);
  const pulse = AN_PULSE && AN_PULSE.id === t.id && Date.now() - AN_PULSE.at < 4e3;
  return `<section class="ansage an-${tone}${pulse ? " an-pulse" : ""}" aria-live="polite">
    <span class="an-pill">${esc(pill)}</span>
    <p class="an-do">${doW}</p><p class="an-where">${String(where).replace(/(?<![<"=])\/(?![>"])/g, "/<wbr>")}</p>${sub ? `<p class="an-sub">${sub}</p>` : ""}
    <p class="an-t"><b>${anIn(at)}</b> <span>${hm(at)}${anDelay(delay)}</span></p>
    ${then ? `<p class="an-then"><span class="an-k">Dann</span> ${then}</p>` : ""}${extra}
    ${(n.kind === "board" || n.kind === "change") && !leaveFirst ? comingBox(t) : ""}
    ${n.kind === "board" && t.phase === "before" && !n.leave && Date.parse(n.at) - Date.now() > 10 * MIN && !nearPos(t.legs[0].dep) ? accessBox(t) : ""}
    ${links.length ? `<div class="an-links">${links.join("")}</div>` : ""}</section>`;
}

// Vergleich: pro Option nur das Entscheidende – der knappste Umstieg (an → weiter) und die Ankunft am Ziel.
// Züge, Gleise, Startbahnhof erst auf Antippen.
let openCmp = null;
const stKey = n => cleanStop(n).replace(/^Berlin[- ]/, "").toLowerCase().replace(/stra(ß|ss)e\b/g, "str").replace(/[^a-zäöüß0-9]/g, "");
const sameStation = (a, b) => stKey(a) === stKey(b);
const cleanStop = n => String(n || "").replace(/^(S\+U|S|U)\s+/, "").replace(/\s+Bhf\b/, "").replace(/\s*\((Berlin|tief)\)/g, "").trim();
function tightest(legs) {   // aus Plan-B-Teilstrecken (MOTIS)
  let best = null;
  for (let j = 0; j + 1 < legs.length; j++) {
    const arr = legs[j].to.plan, dep = legs[j + 1].from.plan, gap = Math.round((Date.parse(dep) - Date.parse(arr)) / MIN);
    if (!best || gap < best.gap) best = { at: cleanStop(legs[j].to.name), arr, dep, gap };
  }
  return best;
}
function planBCard(t) {
  // Der Umstieg mit dem größten Problem zählt (nicht einfach der erste mit Möglichkeiten) – sonst erklärt Plan B den falschen Umstieg
  const SEVB = { LOST: 3, RISK: 2, WATCH: 1, OK: 0 };
  const openT = t.transfers.map((x, i) => ({ x, i })).filter(o => o.x.status !== "DONE");
  const worst = openT.reduce((w, o) => (!w || (SEVB[o.x.status] || 0) > (SEVB[w.x.status] || 0) ? o : w), null);
  const withAlt = openT.filter(o => o.x.alt?.length).sort((a, b) => (SEVB[b.x.status] || 0) - (SEVB[a.x.status] || 0) || a.i - b.i)[0];
  // Schlimmster Umstieg hat (noch) keine Möglichkeiten: dafür suchen, nicht die eines anderen, entspannten Umstiegs zeigen
  const k = worst && (SEVB[worst.x.status] || 0) >= 2 && !worst.x.alt?.length ? -1 : withAlt ? withAlt.i : -1;
  const calm = k >= 0 && t.transfers[k].status === "OK";
  const open = t.transfers.find(x => (x.status === "RISK" || x.status === "LOST") && !x.alt?.length);
  if (k < 0) return !open ? "" : `<section class="card"><div class="k">Umstieg in ${esc(cleanStop(open.at))}</div><p class="muted small">${open.altChecked
    ? (open.toMust ? `Ich finde keinen Weg, der dich rechtzeitig zu ${esc(open.toLabel)} bringt. Ich prüfe weiter.` : "Gerade keine bessere Möglichkeit. Ich prüfe weiter.")
    : "Ich suche Möglichkeiten …"}</p></section>`;
  const tr = t.transfers[k], lost = tr.status === "LOST", need = t.minT || 3, zbOn = t.ticket === "spar" && !t.zbLifted;
  const before = Date.now() < Date.parse(t.legs[0].dep.rt), curLeg = before ? t.legs[0] : t.legs[k];
  const curArr = Date.parse(t.plan.arr);
  const tone = g => (g < need ? "late" : g < need + 3 ? "warn-t" : "ok-t");
  const point = p => p ? `<div class="cmp-point">${esc(p.at)}: an <b>${hm(p.arr)}</b> → weiter <b>${hm(p.dep)}</b> · <span class="${tone(p.gap)}"><b>${p.gap} Min.</b></span></div>`
    : `<div class="cmp-point">ohne Umstieg</div>`;
  const goal = (arr, d) => `<div class="cmp-goal">Ziel <b>${hm(arr)}</b>${d}</div>`;
  const delta = a => { const d = Math.round((Date.parse(a.arr) - curArr) / MIN); return lost ? "" : d < -1 ? ` · <b class="ok-t">${-d} Min. früher</b>` : d > 1 ? ` · ${d} Min. später` : " · gleich"; };
  const firstPlan = Date.parse(t.legs[0].dep.plan);
  // Titel = was du tust; die Wirkung steht in der Zeile darunter
  const nextFirst = Math.min(...(tr.alt || []).filter(x => x.kind === "next").map(x => Date.parse(x.dep)));
  const tag = a => sameTrainAlt(t, a) ? `Gleicher Zug, in ${esc(cleanStop(sameTrainAlt(t, a).at))} umsteigen` : a.from === "start" && Date.parse(a.depPlan || a.dep) < firstPlan - MIN && a.kind !== "later" ? "Früher losfahren" : a.kind === "stay" || (a.legs?.length === 1 && a.label === curLeg.label) ? (a.from === "start" || t.phase === "before" ? `Mit ${esc(a.legs?.[0]?.label || a.label || curLeg.label)} direkt ans Ziel` : `Im ${esc(a.legs?.[0]?.label || a.label || curLeg.label)} sitzen bleiben`) : ({ safer: "Mehr Zeit zum Umsteigen", faster: "Schneller da", later: Date.parse(a.dep) <= firstPlan + MIN ? "Anders umsteigen" : (a.legs?.length || 1) > 1 ? "Spätere Verbindung" : "Später, direkt ans Ziel", must: "Rechtzeitig zum festen Zug", rejoin: `Anders zu deinem ${esc(String(a.joinLabel || "Zug").split(" ")[0])}`, next: Date.parse(a.dep) > nextFirst + MIN ? `Später: ab ${hm(a.dep)}` : a.transfers ? "Nächste Möglichkeit" : `Ab ${esc(cleanStop(a.firstStop || a.legs?.[0]?.from?.name || a.at || ""))}: ${esc(nice(a.legs?.[0] || { label: a.label }))} direkt ans Ziel`.replace(/^Ab : /, "") }[a.kind] || "Andere Verbindung");
  const rec = bestIdx(tr.alt, t.plan.dep);
  // Dein Plan: der knappste offene Umstieg mit Echtzeit
  const cur = t.transfers.filter(x => x.status !== "DONE").sort((a, b) => a.gap - b.gap)[0];
  const curNext = t.legs.find(l => Date.parse(l.dep.rt) > Date.now() - MIN) || t.legs[0];
  const curState = curNext.dep.cancelled ? `<span class="badge bad">fällt aus</span>` : tr.status === "LOST" ? `<span class="badge bad">Anschluss in ${esc(cleanStop(tr.at))} klappt nicht</span>`
    : tr.status === "RISK" ? `<span class="badge warn">Anschluss in ${esc(cleanStop(tr.at))} ${tr.gap < 0 ? "klappt wohl nicht" : "gefährdet"}</span>` : curNext.dep.delay >= 3 ? `<span class="badge warn">${esc(nice(curNext))} ${curNext.dep.delay} Min. später</span>` : curNext.live ? `<span class="badge good">pünktlich</span>` : "";
  const curRow = lost ? "" : `<div class="pb-plan"><span class="muted">Dein Plan:</span> an <b>${hm(t.plan.arr)}</b>${curState ? ` · ${curState}` : ""}</div>`;
  const hide = dupAlts(tr.alt, rec);
  // Kandidaten: machbar, keine Doppelten; die empfohlene zuerst, dann früh am Ziel mit genug Zeit zum Umsteigen
  const better = a => betterAlt(a, tr, t);
  const cand0 = tr.alt.map((a, ai) => ({ a, ai })).filter(x => !hide.has(x.ai) && !infeasible(x.a) && x.a.kind !== "asplanned" && better(x.a));
  // Gleicher erster Zug, nur später am Ziel: bringt nichts (Peter 17.12.: zweimal „S 2 → S 41“, einmal 10 Min. später)
  const first = a => { const l = (a.legs || []).find(isRide); return l ? `${String(l.label).replace(/\s/g, "")}@${Date.parse(l.from?.plan)}` : ""; };
  const cand = cand0.filter(x => x.ai === rec || !cand0.some(y => y !== x && first(y.a) && first(y.a) === first(x.a) && Date.parse(y.a.arr || y.a.dep) < Date.parse(x.a.arr || x.a.dep) - MIN && (y.a.legs?.length || 1) <= (x.a.legs?.length || 1)));
  const score = x => (x.ai === rec ? -1e15 : 0) + Date.parse(x.a.arr || x.a.dep) - Math.min(gapOf(x.a) ?? 15, 15) * MIN;
  cand.sort((x, y) => score(x) - score(y));
  const all = PB_ALL === t.id, top = all ? cand : cand.slice(0, 2);   // höchstens zwei – die beste zuerst
  const pg = tr.gap != null ? Math.round(tr.gap) : null;
  // Warum diese Möglichkeit eher klappt als dein Plan – höchstens drei kurze Gründe
  const whyOf = a => { const out = [], n = Math.max(0, (a.legs?.length || 1) - 1), g = gapOf(a), w = a.watch;
    if (a.reach) out.push({ ok: 1, t: esc(a.reach) });
    if (!n && !a.reach) out.push({ ok: 1, t: a.walkEnd ? `Ohne Umstieg – danach ${a.walkEnd} Min. zu Fuß` : lost ? "Ohne Umstieg – direkt ans Ziel" : "Ohne Umstieg – kein Anschluss, der platzen kann" });
    else if (g != null) out.push(g < Math.max(need, 3) ? { bad: 1, t: `Umstieg auch knapp: ${g} Min.` }
      : { ok: 1, t: `${g} Min. zum Umsteigen${!lost && pg != null && g > pg ? ` statt ${pg < 0 ? "zu spät" : `nur ${pg} Min.`}` : ""}` });
    // Nur was zählt (Peter 17.12.): eine Zeile – ein Problem geht vor dem Grund; keine Füllzeilen zu Live-Daten
    const sh = shakyOf(a);
    if (w?.cancelled) out.unshift({ bad: 1, t: "Fällt aus" });
    else if (sh) out.unshift({ bad: 1, t: `${esc(sh.label)} ist ${sh.d} Min. zu spät – kann sich ändern` });
    const one = [out.find(o => o.bad) || out[0]].filter(Boolean);
    if (zbOn && a.zb) one.push({ bad: 1, t: "Sparpreis gilt hier evtl. nicht" });
    return one; };
  const ref = Date.parse(lost ? t.planArr || t.plan.arr : t.plan.arr);
  const arrNote = a => { const d = Math.round((Date.parse(a.arr || a.dep) - ref) / MIN);
    return Math.abs(d) < 2 ? "gleich am Ziel" : d < 0 ? `<b class="ok-t">${fmtSpan(-d)} früher am Ziel</b>` : `${fmtSpan(d)} später${lost ? " als geplant" : ""}`; };
  const rows = top.map(({ a, ai }) => { const id = `${t.id}:${k}:${ai}`, isOpen = openCmp === id, r = ai === rec;
    return `<div class="pb-alt${r ? " is-rec" : ""}"><div class="pa-h"><b>${tag(a)}</b>${recTag(r, a)}</div>
      <div class="pa-lines">${altLines(a)}</div>
      <div class="pa-t">ab <b>${hm(a.dep)}</b>${a.from === "start" ? "" : ` ${esc(cleanStop(a.at))}`}${a.depPl ? ` <span class="muted">(${esc(platWord(a.legs?.[0] || {}, a.depPl))})</span>` : ""} → an <b>${esc(dayPre(a.arr || a.dep))}${hm(a.arr || a.dep)}</b> <span class="muted">· ${arrNote(a)}</span></div>
      <ul class="pa-why">${whyOf(a).map(w => `<li class="${w.bad ? "bad" : w.muted ? "mut" : "ok"}">${w.t}</li>`).join("")}</ul>
      <div class="pa-act"><button class="btn ${r ? "small-btn" : "sec mini"}" data-adopt="${t.id}|${k}|${ai}" data-zb="${a.zb !== false && a.zb ? "1" : ""}" data-adopt-text="${esc(`${tag(a)}: ab ${hm(a.dep)}, an ${hm(a.arr || a.dep)}\n${a.label}`)}">Diese nehmen</button>
        <button class="link small" data-cmp="${id}" aria-expanded="${isOpen}">${isOpen ? "Details ausblenden" : "Details zeigen"}</button></div>
      ${isOpen ? stepsHtml(altSteps(a)) : ""}</div>`; }).join("")
    + (cand.length > 2 ? `<button class="link small pb-more" data-pball="${t.id}">${all ? "Weniger zeigen" : `${cand.length - 2} weitere Möglichkeit${cand.length - 2 > 1 ? "en" : ""}`}</button>` : "")
    || (calm ? `<p class="small" style="margin:0">Gerade ist keine davon besser als dein Plan. Ich prüfe weiter und melde mich, wenn es nicht mehr reicht.</p>`
      : `<p class="small" style="margin:0">Dein Plan ist gerade die beste Möglichkeit – keine andere Verbindung gibt dir mehr Zeit zum Umsteigen. Ich prüfe weiter und melde mich, wenn es nicht mehr reicht.</p>`);
  const zb = zbOn && tr.alt.some(a => a.zb !== false) ? `<p class="small zb-warn tile-note"><b>Sparpreis:</b> Wo „Sparpreis gilt hier evtl. nicht“ steht, fährst du mit einem anderen Fernzug. Das ist erst erlaubt, wenn die Zugbindung aufgehoben ist. Bus, S-/U-Bahn und Regionalzüge darfst du immer frei wählen.</p>` : "";
  const here = farAway(t) ? "" : `<button class="chip here-chip" data-here="${t.id}">${PIN} Ab meinem Standort suchen</button>`;
  if (calm) {
    // Plan ist knapp, aber gerade in Ordnung: ruhig zeigen, dass es Ausweichmöglichkeiten gibt
    const shown = cand.map(x => x.a), n = shown.length, good = shown.filter(a => a.watch?.ok && a.watch.live && !a.watch.legs.some(l => l.delay >= 3)).length, liveN = shown.filter(a => a.watch?.live).length, open = openCmp === `calm:${t.id}`;
    // Gezählt wird, was die Liste auch zeigt (Morgentest 23.12.: „4 gefunden“, nur 2 zu sehen)
    const sum = !n ? "Ich prüfe weiter und melde mich, wenn es nicht mehr reicht." : shown.some(a => a.watch) ? `${n} Ausweichmöglichkeit${n > 1 ? "en" : ""} im Blick – ${!liveN ? "noch ohne Live-Daten" : good === n ? (n > 1 ? "alle pünktlich" : "pünktlich") : `${good} davon pünktlich`}.` : `${n} Ausweichmöglichkeit${n > 1 ? "en" : ""} gefunden. Live prüfe ich sie, sobald es eng wird.`;
    const nowGap = tr.gap != null && tr.gap !== tr.planGap ? ` – gerade sind es ${tr.gap} Min.` : "";
    return `<section class="card calm"><div class="k">Falls es knapp wird</div><p class="small" style="margin:0">Dein Umstieg in ${esc(cleanStop(tr.at))} ist mit ${tr.planGap} Min. knapp geplant${nowGap}. ${esc(sum)}</p>
      <button class="btn sec mini" data-cmp="calm:${t.id}">${open ? "Möglichkeiten zuklappen" : "Möglichkeiten zeigen"}</button></section>${open ? `<div class="pb-list">${zb}${rows}</div>` : ""}`;
  }
  // im Rahmen wie Plan B, mit ✕ zum Ausblenden (kommt von selbst wieder, wenn es schlimmer wird)
  return `${curRow}${top.length ? `<div class="pb-sub">${lost ? "So kommst du jetzt weiter" : top.length > 1 ? "Diese Möglichkeiten sind sicherer" : "Diese Möglichkeit ist sicherer"}</div>` : ""}<div class="pb-list">${zb}${rows}</div>`;
}
// Kurz: Umstiege und Übernachtung in einer Zeile, die Züge erst auf Antippen
function altSummary(a, id, isOpen) {
  const n = Math.max(0, (a.legs?.length || 1) - 1), night = nightOf(a);
  const bits = [n ? `${n} Umstieg${n > 1 ? "e" : ""}` : "ohne Umstieg", night ? `${ic("moon", "i-in")} Übernachtung in ${esc(night.at)}` : ""].filter(Boolean).join(" · ");
  return `<div class="alt-sum small">${bits} <button class="link small" data-cmp="${id}" aria-expanded="${isOpen}">${isOpen ? "Züge ausblenden" : "Züge zeigen"}</button></div>`;
}
// Fast gleiche Möglichkeiten nur einmal: dieselben Züge (ohne Bus/Tram/U-Bahn am Ende), es bleibt die empfohlene bzw. die früher ankommende
function dupAlts(list, rec) {
  const key = a => (a.legs || []).filter(l => isTrainLeg(l)).map(l => `${l.label}@${l.from.plan}`).join("|");
  const seen = new Map(), hide = new Set();
  (list || []).forEach((a, i) => { const kk = key(a); if (!kk) return;
    if (!seen.has(kk)) { seen.set(kk, i); return; }
    const j = seen.get(kk), keepI = i === rec || (j !== rec && Date.parse(a.arr || a.dep) < Date.parse(list[j].arr || list[j].dep));
    if (keepI) { hide.add(j); seen.set(kk, i); } else hide.add(i); });
  return hide;
}

// „S Hohenzollerndamm (Berlin)“ = „Hohenzollerndamm“
const plainStop = n => cleanStop(n).replace(/^(S\+U|S|U)\s+/i, "").replace(/\s*\([^)]*\)\s*$/, "").replace(/[^a-zäöüß0-9]/gi, "").toLowerCase();
// Kompakte Übersicht einer Verbindung: je Zug eine Zeile „16:51 Bus M19 S Halensee → U Adenauerplatz 16:56“, dazwischen der Umstieg
// Echtzeit je Teilstrecke: „pünktlich“, „+4 Min.“ oder „fällt aus“ – ohne Prognose nichts behaupten
function stepLive(x) {
  if (x.c) return ` <span class="badge bad">fällt aus</span>`;
  if (!x.live) return "";   // „noch ohne Live-Daten“ steht einmal unter der Verbindung
  return (x.delay || 0) >= 4 ? ` <span class="badge warn">+${x.delay} Min.</span>` : ` <span class="badge good">pünktlich</span>`;
}
const stepTime = (rt, plan, live) => { const d = plan ? Math.round((Date.parse(rt) - Date.parse(plan)) / MIN) : 0;
  return live && d >= 1 ? `${hm(plan)}${dTag(d)}` : hm(rt); };
function stepsHtml(steps) {
  const d0 = steps[0] ? Date.parse(steps[0].dep) : 0;
  const dTag = iso => sameDay(Date.parse(iso), d0) ? "" : `<span class="st-day">${new Date(iso).toLocaleDateString("de-DE", { weekday: "short", timeZone: "Europe/Berlin" })}</span>`;
  return `<ol class="steps-l">${steps.map((x, i) => `<li><span class="st-t">${dTag(x.dep)}${stepTime(x.dep, x.depPlan, x.live)}</span><span class="st-b"><b>${esc(x.label)}</b>${stepLive(x)}${x.pl ? ` <span class="muted">${esc(platWord({ label: x.label, mode: x.mode }, x.pl))}</span>` : ""} ${esc(cleanStop(x.from))} → ${esc(cleanStop(x.to))} <span class="muted">an ${stepTime(x.arr, x.arrPlan, x.live)}</span></span></li>
    ${i < steps.length - 1 ? `<li class="st-x"><span class="st-t"></span><span class="st-b muted">${(() => { const g = Math.round((Date.parse(steps[i + 1].dep) - Date.parse(x.arr)) / MIN);
      const walk = plainStop(x.to) !== plainStop(steps[i + 1].from) && (x.walk == null || x.walk > 0);
      if (g < 0) return `<span class="late">Anschluss klappt wohl nicht – ${-g} Min. zu spät</span>`;
      const walkTxt = walk ? `, zu Fuß zu ${esc(cleanStop(steps[i + 1].from))}${x.walk ? ` (ca. ${x.walk} Min.)` : ""}` : "";
      if (nightGap(x.arr, steps[i + 1].dep)) return `<b class="warn-t">${ic("moon", "i-in")} Übernachtung in ${esc(cleanStop(x.to))}</b> · weiter ${esc(dayPre(steps[i + 1].dep))}${hm(steps[i + 1].dep)}${walkTxt}`;
      if (g >= 60) return `Aufenthalt ${fmtSpan(g)}${walkTxt}`;
      return `<span class="${g < 3 ? "late" : (ownMin() ? g < ownMin() : g < 6) ? "warn-t" : ""}">Umstieg ${g} Min.</span>${walk ? `, zu Fuß zu ${esc(cleanStop(steps[i + 1].from))}${x.walk ? ` (ca. ${x.walk} Min.)` : ""}` : ""}`; })()}</span></li>` : ""}`).join("")}</ol>`;
}
// Teilstrecken einer Möglichkeit (MOTIS) mit Echtzeit aus der Beobachtung
const altSteps = a => (a.legs || []).map((l, i) => { const w = a.watch?.legs?.[i], d = w?.delay || 0, shift = ms => new Date(Date.parse(ms) + Math.max(0, d) * MIN).toISOString();
  const dep = w?.dep || l.from.rt || shift(l.from.plan), arr = w?.arr || l.to.rt || shift(l.to.plan);
  const live = !!w?.live;
  return { label: l.label, mode: l.mode, from: l.from.name, to: l.to.name, pl: l.from.track || "", walk: l.walk || 0, dep, arr, depPlan: l.from.plan, arrPlan: l.to.plan,
    live, watched: !!w, c: !!(w?.c || l.cancelled), delay: Math.max(Math.round((Date.parse(dep) - Date.parse(l.from.plan)) / MIN), Math.round((Date.parse(arr) - Date.parse(l.to.plan)) / MIN)) }; });
// Deine Reise in derselben Form
const planSteps = t => t.legs.map((l, i) => ({ mode: l.mode, label: nice(l), from: l.dep.name, to: l.arr.name, pl: l.dep.platform, walk: t.transfers[i]?.walk || 0,
  dep: l.dep.rt, arr: l.arr.rt, depPlan: l.dep.plan, arrPlan: l.arr.plan, live: !!(l.dep.live || l.arr.live), c: !!(l.dep.cancelled || l.arr.cancelled), delay: Math.max(l.dep.delay || 0, l.arr.delay || 0) }));
// „Los 16:51 → Ziel 18:50“ mit Unterschied zu deinem Plan
function losZiel(dep, arr, refDep, refArr) {
  const dd = refDep ? Math.round((Date.parse(dep) - Date.parse(refDep)) / MIN) : 0, da = refArr ? Math.round((Date.parse(arr) - Date.parse(refArr)) / MIN) : 0;
  const w = (m, a, b) => (Math.abs(m) < 2 ? "" : m < 0 ? `${fmtSpan(-m)} ${a}` : `${fmtSpan(m)} ${b}`);
  const notes = [refDep && w(dd, "früher los", "später los"), refArr && (Math.abs(da) < 2 ? "gleich am Ziel" : da > 0 && !sameDay(Date.parse(arr), Date.parse(refArr)) ? `statt ${sameDay(Date.parse(refArr), Date.now()) ? "heute " : ""}${hm(refArr)}` : da < 0 ? `<b class="ok-t">${fmtSpan(-da)} früher am Ziel</b>` : `${fmtSpan(da)} später am Ziel`)].filter(Boolean);
  const nd = sameDay(Date.parse(arr), Date.parse(dep)) ? "" : `${new Date(arr).toLocaleDateString("de-DE", { weekday: "short", timeZone: "Europe/Berlin" })} `;
  return `<div class="cmp-times">ab <b>${hm(dep)}</b> <span class="muted">→</span> an <b>${nd}${hm(arr)}</b></div>${notes.length ? `<div class="cmp-goal">${notes.join(" · ")}</div>` : ""}`;
}
const fmtSpan = m => (m >= 60 ? `${Math.floor(m / 60)} Std.${m % 60 ? ` ${m % 60} Min.` : ""}` : `${m} Min.`);

// Umstiegszeit für die Suche: eingestellte Zeit, mit „Mehr Puffer“ 10 Min. mehr (mind. 15)
const searchMin = () => { const base = W?.editId ? +W.minT || 0 : MINT; return W?.buf ? Math.max(15, Math.max(base, 5) + 10) : base; };
// Fahrrad, Rollstuhl & Co. sind (noch) nicht berücksichtigt – dezent darauf hinweisen
const SPECIAL = `<p class="small muted special-note">${ic("info", "i-in")} Fahrrad, Rollstuhl, Kinderwagen oder großes Gepäck? Das berücksichtige ich noch nicht – bitte bei der Bahn bzw. deinem Verkehrsverbund prüfen. <a href="/hilfe">Mehr</a></p>`;
// Knopf „Diese Verbindung nehmen“: nur die empfohlene Möglichkeit gefüllt, nicht machbare ohne Knopf
const gone = a => !!a?.dep && a.kind !== "stay" && !a.stay && !a.cut && Date.parse(a.dep) - (a.walkStart || 0) * MIN < Date.now() - 30e3;   // schon abgefahren (bzw. zu Fuß nicht mehr zu schaffen)
const infeasible = a => gone(a) || !!(a.watch && (a.watch.cancelled || !a.watch.ok));
// Empfehlung: früheste Ankunft – aber möglichst ohne Umstieg, der rot (zu knapp) angezeigt wird
const gapOf = a => a.watch?.minGap ?? a.minGap;
// Sitzenbleiben/Durchfahren bekommt 5 Min. Vorsprung (kein Umsteigen, kein Rennen); viel früher losfahren zählt als Nachteil.
// Gilt der Sparpreis bei keiner Möglichkeit, wird keine empfohlen.
// Hängt eine Möglichkeit an einem Zug mit 10 Min. Verspätung oder mehr? Dann ist sie wackelig – holt er auf, ist der Anschluss weg (Peter 17.12.: S 41 +16)
const SHAKY = 10;
const isRide = l => !!l?.label && !/WALK|FOOT/i.test(l.mode || "");
function shakyOf(a) {
  const w = a?.watch?.legs || [];
  let worst = null;
  (a?.legs || []).forEach((l, i) => { if (!isRide(l)) return;
    const d = w[i]?.live ? Math.max(w[i].delay || 0, w[i].arrDelay || 0) : Math.round((Date.parse(l.from?.rt || l.from?.plan) - Date.parse(l.from?.plan)) / MIN) || 0;
    if (d >= SHAKY && (!worst || d > worst.d)) worst = { d, label: nice(l) }; });
  return worst;
}
// Gleicher Zug wie in deinem Plan, nur woanders umsteigen (z. B. „in der S 2 bis Gesundbrunnen bleiben“)
function sameTrainAlt(t, a) {
  const f = a?.legs?.[0]; if (!f || (a.legs.length || 0) < 2) return null;
  const i = t.legs.findIndex(l => String(l.label).replace(/\s/g, "") === String(f.label).replace(/\s/g, "") && Math.abs(Date.parse(l.dep.plan) - Date.parse(f.from?.plan)) <= MIN);
  return i >= 0 && stKey(f.to?.name || "") !== stKey(t.legs[i].arr.name) ? { i, at: f.to.name, label: nice(t.legs[i]) } : null;
}
const bestIdx = (list, refDep) => {
  const ref = refDep ? Date.parse(refDep) : NaN;
  const pick = strict => { let b = -1, best = Infinity; (list || []).forEach((a, i) => { if (infeasible(a) || a.kind === "asplanned") return;
    const g = gapOf(a); if (CUR_ZB && a.zb) return; if (strict && g != null && g < Math.max(ownMin(), 3)) return;   // nicht empfehlen: Sparpreis gilt evtl. nicht / zu knapp
    if (strict && shakyOf(a)) return;   // hängt an einem stark verspäteten Zug: nie „empfohlen“
    const early = Number.isFinite(ref) ? Math.max(0, (ref - Date.parse(a.dep)) / MIN - 10) : 0;
    const v = Date.parse(a.arr || a.dep) - ((a.kind === "stay" || a.stayOn || a.stay) ? 5 * MIN : 0) + early * MIN + (shakyOf(a) ? 15 * MIN : 0);
    if (v < best) { best = v; b = i; } }); return b; };
  const s = pick(true); return s >= 0 ? s : pick(false); };
function takeBtn(data, a, rec, text) {
  if (infeasible(a)) return `<div class="small late" style="margin-top:6px">${gone(a) ? "Schon abgefahren" : "Geht so nicht mehr"} – nicht wählbar</div>`;
  return `<div class="row cmp-act"><button class="btn ${rec ? "" : "sec"} small-btn" data-adopt="${data}" data-zb="${a.zb ? "1" : ""}" data-adopt-text="${esc(text)}">Diese Verbindung nehmen</button></div>`;
}
const recTag = (rec, a) => (rec && !shakyOf(a) ? ` <span class="rec">empfohlen</span>` : "");
const zbBadge = `<span class="badge warn">Sparpreis gilt hier evtl. nicht</span>`;
// „Ab nächstem Halt“: wartest du gerade am Umstieg, ist es dieser Bahnhof, sonst der Ausstieg des aktuellen Zugs
function nextStop(t) {
  const ci = Math.max(0, t.current), l = t.legs[ci] || t.legs[0], waiting = Date.now() < Date.parse(l.dep.rt);
  return waiting ? { name: l.dep.name, at: l.dep.rt, fromIdx: ci } : { name: l.arr.name, at: l.arr.rt, fromIdx: Math.min(ci + 1, t.legs.length - 1) };
}

// Dezente Farbe je Möglichkeit: kommt sie (laut Plan bzw. Echtzeit) rechtzeitig an oder später als deine gebuchte Ankunft?
const arrTone = (arr, planArr, w) => { if (w && (w.cancelled || !w.ok)) return "arr-much"; const d = Math.round((Date.parse(arr) - Date.parse(planArr)) / MIN);
  return !Number.isFinite(d) ? "" : d <= 2 ? "arr-ok" : d <= 20 ? "arr-late" : "arr-much"; };

// Live-Zustand einer Möglichkeit (wird ab 3 Std. vor Abfahrt mitbeobachtet)
function liveBadge(a) {
  const w = a.watch;
  if (!w) return `<span class="muted small">nur Fahrplan · live, sobald es eng wird</span>`;
  if (w.cancelled) return `<span class="badge bad">fällt aus</span>`;
  if (!w.ok) return `<span class="badge bad">Anschluss klappt nicht</span>`;
  // Einzelne Verspätungen stehen bei den Teilstrecken – hier nur, was am Ende zählt: die Ankunft
  if (!w.live) return `<span class="muted small">noch ohne Live-Daten</span>`;
  const ad = a.arrPlan && a.arr ? Math.max(w.arrDelay || 0, Math.round((Date.parse(a.arr) - Date.parse(a.arrPlan)) / MIN)) : (w.arrDelay || 0);
  return ad >= 2 ? `<span class="badge warn">verspätet, +${ad} Min.</span>` : `<span class="badge good">pünktlich</span>`;
}

// ---------- SOS: im Zug, Verspätung angesagt → sofort Ausstiege und Alternativen ----------
let sosBusy = null;
// „Ich sitze im …“-Knopf: rot nur, wenn wirklich Gefahr besteht – sonst zurückhaltend
// Plan B: ein zentraler Knopf. Beim Öffnen der Fahrt immer zu; farbig, wenn Plan B gebraucht wird. Ein Tipp öffnet den Kasten.
let OPT_OPEN = null, PB_WANT = null;   // PB_WANT: aus einer Meldung geöffnet → Plan B gleich aufgeklappt
const pbFromUrl = u => { try { return new URL(u, location.origin).searchParams.get("pb") === "1"; } catch { return false; } };
const RANK = { OK: 0, PLAN: 0, WATCH: 1, RISK: 2, LOST: 3 };
// Laut Fahrplan schon knapp geplant? (dann die Plan-Kachel nicht grün)
const planTight = t => { const own = +t.minT || 0; return (t.transfers || []).some(x => Math.round(x.gap) < Math.max(own, 5)); };
// „klappt eher“ als dein Plan: ohne Umstieg, mehr Zeit zum Umsteigen, früher am Ziel oder rechtzeitig zum festen Zug – sonst nicht anbieten
// Gefährdet/geplatzt und es gibt eine empfohlene Möglichkeit? → { k, ai, a } (sonst null)
function recNow(t) {
  if (!t || !["RISK", "LOST"].includes(t.status) || t.phase === "done" || t.follow === true || t.missed != null || t.sos || planOnly(t)) return null;
  const k = t.transfers.findIndex(x => (x.status === "RISK" || x.status === "LOST") && x.alt?.length);
  if (k < 0) return null;
  const L = t.transfers[k].alt, ai = bestIdx(L, t.plan.dep), a = L[ai];
  // Zug endet laut Daten vorher, wo genau ist unklar: kein Vorschlag ab dem Bahnhof, den er nicht erreicht (Thomas 17.12.: „S 42 fährt nicht bis
  // Schönhauser Allee – besser so: U 2 ab Schönhauser Allee“ widerspricht sich)
  const cl = t.legs[t.transfers[k].i];
  if (a && cl?.arr.cancelled && !cl.dep.cancelled && !cl.arr.endsAt && a.from !== "start" && stKey(a.legs?.[0]?.from?.name || a.at) === stKey(t.transfers[k].at)) return null;
  return a && !infeasible(a) && betterAlt(a, t.transfers[k], t) ? { k, ai, a } : null;
}
// Du sitzt in einem Zug, der laut Daten vorher endet? (Teilausfall, nicht ganz ausgefallen)
function cutRide(t) {
  const i = ridingLeg(t), l = i >= 0 ? t.legs[i] : null;
  return l && l.arr.cancelled && !l.dep.cancelled && Date.now() >= Date.parse(l.dep.rt) - MIN ? i : -1;
}
// Laut Daten endet dein Zug vorher, ohne guten Vorschlag: ehrlich sagen und dich entscheiden lassen – drinbleiben oder woanders aussteigen
function cutAnsage(t, i) {
  const l = t.legs[i], e = l.arr.endsAt;
  return `<section class="ansage an-watch" aria-live="polite" data-cutan="1"><span class="an-pill">Achtung</span>
    <p class="an-where">Laut Daten ${e && !e.guess ? `endet ${esc(nice(l))} in ${esc(dot(cleanStop(e.name)))}` : `fährt ${esc(nice(l))} nicht bis ${esc(dot(cleanStop(l.arr.name)))}`}</p>
    <p class="an-note">Hörst du keine Durchsage, bleib ruhig drin – die Daten sind bei Störungen oft unsicher.</p>
    <div class="an-ask"><button class="btn sec" data-stay="${t.id}|${i}">Ich bleibe drin</button>${sosAvailable(t) ? `<button class="btn sec" data-sos="${t.id}">Woanders aussteigen</button>` : ""}</div></section>`;
}
// Oben in der Fahrt: was du JETZT tun solltest – statt des geplatzten Plans
// „zur Haltestelle“ nur bei Bus/Tram – zum Zug geht man zum Bahnhof (Peter 18.12.: „Magdeburg Hbf · 1 Min. zu Fuß zur Haltestelle“)
const toStopWord = l => !l || isStreet(l) ? "zur Haltestelle" : /SUBWAY|METRO/.test(l.mode || "") || /^U\s?\d/.test(String(l.label || "")) ? "zum U-Bahnhof" : "zum Bahnhof";
function recCard(t, r) {
  const a = r.a, tr = t.transfers[r.k], first = a.legs?.[0] || {};
  const cutL = t.legs[tr.i], cut = cutL && cutL.arr.cancelled && !cutL.dep.cancelled;   // Teilausfall: der Zug kommt am Umstieg gar nicht an
  const gone = cutL && cutL.dep.cancelled;   // ganz ausgefallen
  // Der vorgeschlagene Weg klappt: grün, nicht in der Farbe des geplatzten Plans (Peter 19.12.)
  const works = a.watch?.ok !== false && !(a.legs || []).some(l => l.cancelled);
  return `<section class="card rec-now ${works ? "rec-good" : `s-${t.status}`}"><div class="k">${gone ? `${esc(cutL.label)} fällt aus – so geht es weiter` : cut ? `${esc(cutL.label)} kommt nicht bis ${esc(cleanStop(tr.at))} – so geht es weiter` : t.status === "LOST" ? "Dein Anschluss klappt nicht – jetzt besser" : "Sicherer: anderer Weg"}</div>
    <div class="rn-t"><b>${hm(a.dep)}</b> <span>ab ${esc(cleanStop(a.legs?.[0]?.from?.name || (a.from === "start" ? t.legs[0].dep.name : a.at)))}${a.depPl ? ` · ${esc(platWord(first, a.depPl))}` : ""}</span></div>
    ${a.walkStart >= 1 ? `<div class="small"><b>Los um ${hm(new Date(leaveAt(a.dep, a.walkStart)).toISOString())}</b> · ${a.walkStart} Min. zu Fuß ${toStopWord(first)}</div>` : ""}
    <div class="pa-lines">${altLines(a)}</div>
    <div class="small">Ankunft <b>${hm(a.arr || a.dep)}</b> ${esc(cleanStop(t.legs[t.legs.length - 1].walkTo?.name || t.legs[t.legs.length - 1].arr.name))}${a.reach ? ` · ${esc(a.reach)}` : ""}</div>
    <div class="row cmp-act"><button class="btn" data-adopt="${t.id}|${r.k}|${r.ai}" data-zb="${a.zb ? "1" : ""}" data-adopt-text="${esc(`${a.label}: ab ${hm(a.dep)}, an ${hm(a.arr || a.dep)}`)}">Die nehme ich</button>
    <button class="btn sec small-btn" data-optopen="${t.id}">Andere ansehen</button></div>
    <p class="muted small" style="margin:6px 0 0">${gone ? `Dein bisheriger Weg mit ${esc(cutL.label)} fällt aus.` : cut ? `Dein bisheriger Weg über ${esc(cleanStop(tr.at))} geht gerade nicht.` : `Dein bisheriger Plan: ${esc(nice(t.legs[tr.i + 1] || t.legs[0]))} in ${esc(cleanStop(tr.at))}${tr.gap < 0 ? " – nicht mehr erreichbar" : ` – nur ${tr.gap} Min. zum Umsteigen`}`}</p></section>`;
}
function betterAlt(a, tr, t) {
  const pg = tr.gap != null ? Math.round(tr.gap) : null;
  return tr.status === "LOST" || pg == null || pg < 0 || !!a.reach || (a.legs?.length || 1) <= 1 || (gapOf(a) ?? 99) > pg + 1 || Date.parse(a.arr || a.dep) < Date.parse(t.plan.arr) - 2 * MIN;
}
function optionsBlock(t) {
  if (t.phase === "done") return "";
  const busy = t.missed != null || t.sos || sosBusy === t.id || t.here || hereBusy === t.id;
  if (t.win && !t.win.picked && t.phase === "before") return `${sosButton(t)}${windowCard(t)}`;
  // Plan B erst, wenn es live Abweichungen gibt (knapp, gefährdet, verpasst) – vorher passt man die Fahrt über „Ändern“ an
  if (!busy && OPT_OPEN !== t.id && (planOnly(t) || !["WATCH", "RISK", "LOST"].includes(t.status))) return "";
  // Schon im letzten Zug, kein Umstieg mehr offen: eine Verspätung lässt sich dann nicht mehr umgehen – kein Plan B
  const lastL = t.legs[t.legs.length - 1], inLast = lastL && Date.parse(lastL.dep.rt || lastL.dep.plan) <= Date.now() && !(t.transfers || []).some(x => x.status !== "DONE");
  if (!busy && inLast && t.status !== "LOST") return "";
  const st = planOnly(t) ? "OK" : t.status, k = t.transfers.findIndex(x => x.status !== "DONE" && x.alt?.length), nAlt = k >= 0 ? (() => { const L = t.transfers[k].alt, h = dupAlts(L, bestIdx(L, t.plan.dep)); return L.filter((a, i) => !h.has(i) && !infeasible(a) && a.kind !== "asplanned" && betterAlt(a, t.transfers[k], t)).length; })() : 0;
  const tone = st === "LOST" ? "bad" : st === "RISK" ? "risk" : st === "WATCH" ? "watch" : "calm";
  const sub = st === "LOST" ? "Anschluss weg – so kommst du weiter" : st === "RISK" ? "Anschluss gefährdet – Möglichkeiten ansehen" : st === "WATCH" ? (t.transfers.some(x => x.status === "WATCH") ? "Umstieg knapp – Möglichkeiten ansehen" : "Verspätung – Möglichkeiten ansehen") : "Andere Verbindung suchen";
  if (!busy && OPT_OPEN !== t.id && recNow(t)) return "";   // oben steht schon die Empfehlung mit „Andere ansehen“ – kein zweiter Weg zu Plan B
  if (!busy && OPT_OPEN !== t.id) return `<button class="planb-btn ${tone}" data-optopen="${t.id}"><span class="pb-ic">${ic("alt")}</span><span class="pb-tx"><b>Plan B</b><span>${nAlt && tone !== "calm" && st !== "LOST" ? `${sub.replace(" – Möglichkeiten ansehen", "")} · ${nAlt} ${nAlt > 1 ? "Möglichkeiten" : "Möglichkeit"} ansehen` : sub}</span></span><span class="chev">›</span></button>`;
  const body = t.missed != null ? hereCard(t) : t.sos || sosBusy === t.id ? sosCard(t) : t.here || hereBusy === t.id ? hereCard(t) : planBCard(t) + hereCard(t);
  // Frühestens los: Plan B schlägt nichts vor, das vorher abfährt (z. B. weil du bis dahin arbeitest)
  const nb = t.phase === "before" && t.missed == null && !t.sos && (SELF_OPEN === t.id || t.notBefore) ? `<div class="pb-nb">${ic("clock")}<label for="nb-${t.id}">Frühestens los</label><input type="time" id="nb-${t.id}" data-nb="${t.id}" value="${t.notBefore ? hm(t.notBefore) : ""}">${t.notBefore ? `<button class="link" data-nb0="${t.id}">egal</button>` : `<span class="muted small">egal</span>`}</div>` : "";
  // „Frühestens los“ gehört zum Selbst-Suchen (Peter 17.12.) – oben nur, wenn schon eine Zeit gesetzt ist
  const selfAt = body.indexOf('<div class="k">Selbst suchen</div>');
  const body2 = nb && selfAt >= 0 && !t.notBefore ? body.replace('<div class="k">Selbst suchen</div>', `<div class="k">Selbst suchen</div>${nb}`) : body;
  return `<section class="planb-box ${tone}"><div class="pb-head"><b>Plan B</b><button class="card-x" data-pbclose="${t.id}" aria-label="Plan B schließen">✕</button></div>${body2 === body ? nb : ""}${body2}</section>`;
}
function sosButton(t) {
  if (!sosAvailable(t) || t.sos || sosBusy === t.id || t.missed != null) return "";
  const urgent = t.status === "RISK" || t.status === "LOST";
  return `<button class="btn ${urgent ? "sos-btn" : "sec"} sos-big" data-sos="${t.id}"><b>${urgent ? "Jetzt neu suchen" : "Neue Verbindung suchen"}</b><span>Ich sitze ${vehicleOf(t.legs[ridingLeg(t)]).im} – such mir ab hier eine andere Verbindung</span></button>`;
}
// In welcher Fahrt sitzt du gerade? (auch: Zug steht mit Verspätung noch am Startbahnhof) – sonst -1
function ridingLeg(t) {
  const now = Date.now(), i = t.legs.findIndex(l => now >= Date.parse(l.dep.rt) - MIN && now < Date.parse(l.arr.rt));
  if (i > 0 && t.transfers[i - 1]?.status === "LOST") return -1;   // Anschluss verpasst: du sitzt nicht in diesem Zug, sondern wartest am Umstieg
  if (i >= 0) return i;
  const f = t.legs[0];
  return t.phase === "before" && now >= Date.parse(f.dep.plan) && f.dep.delay >= 3 ? 0 : -1;
}
// Nur sinnvoll, wenn du drin sitzt und danach noch umsteigst – auf der letzten Fahrt direkt zum Ziel bringt Aussteigen nichts
const sosAvailable = t => { const i = ridingLeg(t); return i >= 0 && i < t.legs.length - 1; };
function sosCard(t) {
  const bad = t.status === "RISK" || t.status === "LOST";
  if (sosBusy === t.id) return `<section class="card ${bad ? "sos" : "planb"}"><div class="k">Plan B</div><p style="margin:0">Ich suche, wo du aussteigen kannst und wie du am schnellsten ans Ziel kommst …</p><div class="spinner"></div></section>`;
  const s = t.sos; if (!s) return "";
  const i = s.info || {}, zb0 = t.ticket === "spar" && !t.zbLifted;
  const where = i.onTrain ? `Du sitzt wohl im <b>${esc(i.label)}</b>${i.near ? ` bei ${esc(i.near)}` : ""}` : `Als Nächstes laut Plan: <b>${esc(i.label)}</b>`;
  const exits = (s.exits || []).slice(0, 4).map(x => `${esc(x.name)} ${hm(x.arr)}${dTag(x.delay || 0)}`).join(" · ");
  const ci = Math.max(0, t.current), mine = { ...t, legs: t.legs.slice(ci), transfers: t.transfers.slice(ci) };
  const rec = bestIdx(s.list);
  const plan = `<div class="cmp-row cur"><div class="cmp-tag">${s.plan && !s.plan.ok ? `Dein Plan klappt nicht: ${esc(t.title)}` : "Dein Plan"}</div><div class="cmp-main">${losZiel(mine.legs[0].dep.rt, s.plan?.arr || t.plan.arr)}${stepsHtml(planSteps(mine))}</div></div>`;
  const rows = (s.list || []).map((a, k) => `<div class="cmp-row ${arrTone(a.arr, t.planArr || t.plan.arr, a.watch)}"><div class="cmp-tag">${a.stayOn ? `Im ${esc(i.label)} sitzen bleiben` : `In ${esc(cleanStop(a.at))} aussteigen`}${recTag(k === rec)}</div><div class="cmp-main">
      <div class="small">${a.stayOn ? `Bis ${esc(cleanStop(a.at))}, an ca. <b>${hm(a.exitAt)}</b>` : `Mit ${esc(i.label)} bis ${esc(cleanStop(a.at))}, an <b>${hm(a.exitAt)}</b>`}${a.exitDelay >= 3 ? ` <span class="late">${a.exitDelay} Min. später</span>` : ""}</div>
      ${a.stayOn ? "" : losZiel(a.dep, a.arr, null, t.planArr)}${a.stayOn ? "" : stepsHtml(altSteps(a))}
      <div class="cmp-live">${a.stayOn ? "" : liveBadge(a)}${zb0 && a.zb ? ` ${zbBadge}` : ""}</div>
      ${takeBtn(`${t.id}|${a.from}|${k}|sos`, a, k === rec, a.stayOn ? `Im ${i.label} sitzen bleiben bis ${cleanStop(a.at)}, an ca. ${hm(a.exitAt)}` : `In ${cleanStop(a.at)} aussteigen (an ${hm(a.exitAt)}), dann ${a.label} – Ziel ca. ${hm(a.arr)}`)}
    </div></div>`).join("");
  const ok = !s.plan || s.plan.ok !== false;
  return `<section class="card ${bad ? "sos" : "planb"}">
      <p style="margin:0 0 4px">${where} <span class="small muted">(${i.located && i.near ? "per Standort" : "geschätzt nach Fahrplan"})</span>.</p>
      ${exits ? `<p class="small muted" style="margin:0">Nächste Halte: ${exits}</p>` : ""}
      ${rows ? `<div class="tiles" style="margin-top:8px">${plan}${rows}</div>` : `<p style="margin:8px 0 0"><b>${ok ? "Keine bessere Verbindung – dein Plan klappt." : recNow(t) ? "Ab den nächsten Halten nichts Besseres – nimm die Empfehlung oben." : "Gerade keine andere Verbindung gefunden."}</b> <span class="small muted">Ich behalte ${vehicleOf(t.legs[Math.max(0, t.current)]).dein} im Blick.</span></p>`}
      <div class="seg-info small"><span class="muted">Stand ${hm(new Date(s.at).toISOString())}</span><button class="link" data-sos="${t.id}">${ic("refresh", "i-in")} Erneut suchen</button></div></section>`;
}

// Möglichkeiten ab dem eigenen Standort (nur auf Knopfdruck)
let hereBusy = null, SELF_OPEN = null, PB_ALL = null;
// Drei gleich große Knöpfe nebeneinander: ab Start (zur Reisezeit) · mein Standort zur Reisezeit · mein Standort jetzt
function searchSeg(t, cur) {
  const enroute = t.phase === "enroute", ns = nextStop(t);
  // Sitzt du drin und steigst danach noch um: „Woanders aussteigen“ sucht Ausstiege entlang der Fahrt (früher der große Knopf „Jetzt neu suchen“)
  const sos = sosAvailable(t) && !t.sos && sosBusy !== t.id && t.missed == null ? [["sos", "Woanders aussteigen", `${vehicleOf(t.legs[ridingLeg(t)]).im} suchen`]] : [];
  // unterwegs: am nächsten Halt aussteigen (der Server kennt den Halt) – am Bahnsteig wartend: ab hier, sofort
  const waitHere = Date.now() < Date.parse((t.legs[Math.max(0, t.current)] || t.legs[0]).dep.rt);
  const opts = enroute ? [...sos, waitHere ? ["next", `Ab ${cleanStop(ns.name)}`, "jetzt"] : ["next", "Ab nächstem Halt", "dort aussteigen"], ["now", "Mein Standort", "jetzt"]]
    : Date.parse(t.legs[0].dep.rt) - Date.now() < 30 * MIN ? [["start", `Ab ${cleanStop(t.legs[0].dep.name).replace(/\//g, "/\u200b")}`, "jetzt"], ["now", "Mein Standort", "jetzt"]]   // gleich geht's los: „zur Reisezeit“ = jetzt
    : [["start", `Ab ${cleanStop(t.legs[0].dep.name).replace(/\//g, "/\u200b")}`, "zur Reisezeit"], ["trip", "Mein Standort", "zur Reisezeit"], ["now", "Mein Standort", "jetzt"]];
  if (farAway(t)) { const k = opts.filter(o => o[0] !== "now" && o[0] !== "trip"); opts.length = 0; opts.push(...k); }   // aus der Ferne: dein Standort zählt nicht
  return `<div class="seg" role="group" aria-label="Selbst suchen" style="grid-template-columns:repeat(${opts.length},1fr)">${opts.map(([m, a, b]) =>
    m === "sos" ? `<button data-sos="${t.id}"><b>${esc(a)}</b><span>${esc(b)}</span></button>`
    : `<button data-here="${t.id}" data-mode="${m}" aria-pressed="${m === cur}"><b>${m === "trip" || m === "now" ? PIN : ""}${esc(a)}</b><span>${esc(b)}</span></button>`).join("")}</div>`;
}
const hereStale = t => t.here?.mode === "next" && !!t.here.from?.at && Date.parse(t.here.from.at) < Date.now() - 30e3 && t.phase === "enroute";
let HERE_AUTO = "";
function hereCard(t) {
  if (t.phase === "done") return "";
  if (hereBusy === t.id) return `<section class="card"><div class="k">Andere Verbindungen</div><div class="spinner"></div></section>`;
  if (!t.here) return SELF_OPEN === t.id ? `<div class="self-search"><div class="k">Selbst suchen</div>${searchSeg(t, null)}</div>`
    : `<div class="self-search"><button class="btn sec mini" data-selfopen="${t.id}">${ic("search", "i-in")} Selbst suchen</button></div>`;
  const ref = Date.parse(t.plan.arr), zb0 = t.ticket === "spar" && !t.zbLifted;
  const span = m => (m >= 120 ? `${Math.floor(m / 60)} Std. ${m % 60 ? `${m % 60} Min.` : ""}`.trim() : `${m} Min.`);
  const mode = t.here.mode || "trip";
  // „Ab nächstem Halt“, aber der Halt ist schon vorbei: nichts Veraltetes zeigen – die App sucht gleich neu (siehe hereStale)
  if (hereStale(t)) return `<section class="card"><div class="k">Andere Verbindungen</div>${searchSeg(t, mode)}<p class="small muted">${esc(cleanStop(t.here.from.name))} ist schon vorbei – ich suche ab dem nächsten Halt neu …</p><div class="spinner"></div></section>`;
  // unterwegs: dein Plan ab dem nächsten Halt (der Zug, in dem du sitzt, ist schon gesetzt)
  const ci = Math.max(0, t.current), ns = nextStop(t), fromIdx = mode === "next" ? ns.fromIdx : 0;
  const mine = { ...t, legs: t.legs.slice(fromIdx), transfers: t.transfers.slice(fromIdx) };
  const isMissed = mode === "missed" || mode === "cancel";
  const planTile = isMissed ? "" : `<div class="cmp-row cur"><div class="cmp-tag">Dein Plan${t.status === "LOST" ? ` <span class="badge bad">klappt so nicht</span>` : ""}</div><div class="cmp-main">${losZiel(mine.legs[0].dep.rt, t.plan.arr)}${stepsHtml(planSteps(mine))}</div></div>`;
  const rec = bestIdx(t.here.list);
  // Was nicht mehr geht, gar nicht erst zeigen (Thomas 17.12.: „Geht so nicht mehr – nicht wählbar“ ist nur Text, der verwirrt)
  const rows = t.here.list.map((a, i) => { if (a.kind === "asplanned" || infeasible(a)) return "";
    const d = Math.round((Date.parse(a.arr) - ref) / MIN);
    return `<div class="cmp-row ${arrTone(a.arr, t.planArr || t.plan.arr, a.watch)}"><div class="cmp-tag">${mode === "next" && a.legs?.[0] && a.legs[0].label.replace(/\s/g, "") === t.legs[ci].label.replace(/\s/g, "") ? `Im ${esc(t.legs[ci].label)} sitzen bleiben` : a.kind === "rejoin" ? `Zu deinem ${esc(a.joinLabel || "Anschluss")}` : a.kind === "samefv" ? `Zu deinem ${esc(a.legs.find(l => /^(ICE|IC|EC|RJ|NJ|EN|TGV)\b/i.test(l.label))?.label.split(" ")[0] || "Zug")}` : a.transfers ? (Date.parse(a.arr) < ref - MIN ? "Schneller da" : "Andere Verbindung") : "Direkt ans Ziel"}${recTag(i === rec)}</div><div class="cmp-main">
      ${a.reach ? `<div class="small ok-t" style="margin-bottom:4px">${esc(a.reach)}</div>` : ""}
      ${losZiel(a.dep, a.arr, mode === "now" || isMissed ? null : mine.legs[0].dep.rt, isMissed ? t.planArr : t.plan.arr)}
      ${a.walkStart > 2 && mode !== "start" && mode !== "next" ? `<div class="small muted">Vorher ${a.walkStart} Min. zu Fuß zu ${esc(cleanStop(a.firstStop))}</div>` : ""}
      ${stepsHtml(altSteps(a))}
      <div class="cmp-live">${liveBadge(a)}</div>
      ${zb0 && a.zb ? `<div class="cmp-live">${zbBadge}</div>` : ""}
      ${takeBtn(`${t.id}|0|${i}|here`, a, i === rec, `${a.label}: ab ${hm(a.dep)}, an ${hm(a.arr)}`)}
    </div></div>`; }).join("");
  const title = mode === "start" ? `Ab ${esc(cleanStop(t.legs[0].dep.name))} · ${Date.parse(t.legs[0].dep.rt) - Date.now() < 30 * MIN ? "jetzt" : `zur Reisezeit (${day(t.legs[0].dep.plan)})`}` : mode === "now" ? "Ab deinem Standort · ab jetzt" : `Ab deinem Standort · zur Reisezeit (${day(t.legs[0].dep.plan)})`;
  // Auswahl der Suche oben, darunter die Ergebnisse
  if (isMissed) return `<h3 class="sec-h">So kommst du jetzt weiter</h3>
    <div class="seg-info small muted"><span>ab ${esc(cleanStop(t.legs[mode === "cancel" ? t.here.idx ?? 0 : t.missed ?? 0].dep.name))}${mode === "cancel" ? " · ich aktualisiere das laufend" : " · sofort"}</span>${mode === "cancel" ? "" : `<button class="link" data-missed="${t.id}|${t.missed ?? 0}">${ic("refresh", "i-in")} Aktualisieren</button>`}</div>
    <div class="tiles">${rows.trim() || `<div class="cmp-row"><p class="small muted" style="margin:0">Gerade finde ich ab hier keine weitere Verbindung. Ich suche weiter und melde mich – achte auch auf Durchsagen zum Ersatzverkehr.</p></div>`}</div>`;
  return `<section class="card"><div class="k">Andere Verbindungen</div>
    ${searchSeg(t, mode)}
    <div class="seg-info small muted"><span>${mode === "now" ? "ab sofort" : mode === "next" ? (t.here.from ? `aussteigen in ${esc(cleanStop(t.here.from.name))}, an ${hm(t.here.from.at)}` : `ab ${esc(cleanStop(ns.name))}, ${Date.now() < Date.parse(ns.at) && ns.fromIdx === Math.max(0, t.current) ? "jetzt" : `an ${hm(ns.at)}`}`) : `geplante Zeit · ${day(t.legs[0].dep.plan)}`}</span>
      <button class="link" data-here="${t.id}" data-mode="${mode}">${ic("refresh", "i-in")} Aktualisieren</button></div></section>
    <div class="tiles">${planTile}${rows.trim() || `<div class="cmp-row"><p class="small muted" style="margin:0">Keine andere Verbindung gefunden.</p></div>`}</div>`;
}

// Fußweg-Navigation: iPhone → Apple Karten, sonst Google Maps
// Ziel: genaue Koordinaten des Bahnhofs (sonst Name + „Bahnhof“). Start: Koordinaten der Haltestelle, sonst der eigene Standort.
function walkUrl(a, b, mode) {
  const car = mode === "CAR";
  const has = x => x && x.lat != null && x.lon != null;
  const dest = has(b) ? `${b.lat},${b.lon}` : `${cleanStop(b.name)} Bahnhof`;
  const orig = has(a) ? `${a.lat},${a.lon}` : "";
  if (isIOS) return `https://maps.apple.com/?${orig ? `saddr=${encodeURIComponent(orig)}&` : ""}daddr=${encodeURIComponent(dest)}&dirflg=${car ? "d" : "w"}`;
  return `https://www.google.com/maps/dir/?api=1${orig ? `&origin=${encodeURIComponent(orig)}` : ""}&destination=${encodeURIComponent(dest)}&travelmode=${car ? "driving" : "walking"}`;
}
// ---------- Rückmeldungen: kurz, im passenden Moment, nie mitten in einer Fahrt ----------
// trip: nach der Ankunft, wenn Umstiegsheld gewarnt oder Plan B übernommen wurde · top: einmal nach 2 Wochen · free: Einstellungen
const FB = { open: null, sent: {}, busy: false };   // open: Schlüssel mit offenem Textfeld
const lsGet = k => { try { return localStorage.getItem(k); } catch { return null; } }, lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
(() => { if (!lsGet("rb_first")) lsSet("rb_first", String(Date.now())); })();
const TOP_OPTS = [["warn", "Warnungen, wenn's knapp wird"], ["planb", "Plan B mit fertigen Möglichkeiten"], ["pakete", "Regelmäßige Fahrten und Pakete"], ["teilen", "Live-Link zum Teilen"], ["ticket", "Ticket einlesen"], ["other", "Etwas anderes"]];
async function sendFb(kind, value, text) {
  FB.busy = true; render();
  try { await api("/api/feedback", { method: "POST", body: { kind, value, text: text || "", ver: "app" } }); return true; }
  catch (e) { alert(e.message); return false; } finally { FB.busy = false; }
}
function fbTripCard(t) {
  if (!t?.helped || t.phase !== "done" || t.follow === true) return "";
  const key = `rb_fb_t_${t.id}`, done = lsGet(key), k = `t:${t.id}`;
  if (done === "x") return "";
  if (done && FB.open !== k) return `<section class="card fb-card"><p class="small" style="margin:0">${ic("check", "i-in")} Danke für deine Rückmeldung!</p></section>`;
  if (FB.open === k) return `<section class="card fb-card"><div class="k">Magst du kurz sagen, warum?</div>
    <textarea class="fb-text" id="fbText" rows="3" maxlength="1000" placeholder="${done === "yes" ? "Was war heute hilfreich?" : "Was hätte besser sein können?"}"></textarea>
    <div class="row"><button class="btn small-btn" data-fbsend="trip|${done}|${t.id}"${FB.busy ? " disabled" : ""}>Senden</button><button class="link" data-fbclose="${t.id}">Fertig</button></div></section>`;
  return `<section class="card fb-card"><div class="k">Kurze Frage</div><p style="margin:0 0 10px">Hat dir Umstiegsheld heute geholfen?</p>
    <div class="row fb-row"><button class="btn sec small-btn" data-fbtrip="yes|${t.id}">${ic("thumb", "i-in")} Ja</button><button class="btn sec small-btn" data-fbtrip="no|${t.id}"><span class="flip">${ic("thumb", "i-in")}</span> Nicht wirklich</button>
    <button class="link small" data-fbtrip="x|${t.id}">Nicht fragen</button></div></section>`;
}
function fbTopCard() {
  if (!hasSomething() || lsGet("rb_fb_top") || Date.now() < (+lsGet("rb_later_fbtop") || 0)) return "";
  if (Date.now() - (+lsGet("rb_first") || Date.now()) < 14 * 864e5) return "";
  if (FB.open === "top") return `<section class="card fb-card"><div class="k">Was ist es für dich?</div>
    <textarea class="fb-text" id="fbText" rows="3" maxlength="1000" placeholder="Was ist dir an Umstiegsheld am wichtigsten?"></textarea>
    <div class="row"><button class="btn small-btn" data-fbsend="top|other|"${FB.busy ? " disabled" : ""}>Senden</button><button class="link" data-fbtopclose>Abbrechen</button></div></section>`;
  return `<section class="card fb-card"><div class="k">Kurze Frage</div><p style="margin:0 0 10px">Was ist dir an Umstiegsheld am wichtigsten?</p>
    <div class="fb-chips">${TOP_OPTS.map(([v, l]) => `<button class="chip" data-fbtop="${v}">${esc(l)}</button>`).join("")}</div>
    <button class="link small" data-fbtoplater>Nicht jetzt</button></section>`;
}
function fbFreeCard() {
  return FB.open === "free" ? `<div class="fb-free"><textarea class="fb-text" id="fbText" rows="4" maxlength="1000" placeholder="Was gefällt dir, was fehlt, was nervt? Alles hilft."></textarea>
    <div class="row"><button class="btn small-btn" data-fbsend="free||"${FB.busy ? " disabled" : ""}>Senden</button><button class="link" data-fbfreeclose>Abbrechen</button></div></div>`
    : FB.sent.free ? `<p class="small" style="margin:6px 0 0">${ic("check", "i-in")} Danke – ist angekommen.</p>` : `<button class="btn sec small-btn" data-fbfree>${ic("edit", "i-in")} Rückmeldung geben</button>`;
}
function bindFb() {
  const on = (sel, fn) => $app.querySelectorAll(sel).forEach(b => b.addEventListener("click", () => fn(b)));
  on("[data-fbtrip]", async b => { const [v, id] = b.dataset.fbtrip.split("|");
    if (v === "x") { lsSet(`rb_fb_t_${id}`, "x"); return render(); }
    if (await sendFb("trip", v)) { lsSet(`rb_fb_t_${id}`, v); FB.open = `t:${id}`; } render(); });
  on("[data-fbclose]", () => { FB.open = null; render(); });
  on("[data-fbtop]", async b => { const v = b.dataset.fbtop; if (v === "other") { FB.open = "top"; return render(); }
    if (await sendFb("top", v)) { lsSet("rb_fb_top", v); flash = "Danke! Das hilft mir, die App besser zu machen."; } render(); });
  on("[data-fbtoplater]", () => { lsSet("rb_later_fbtop", String(Date.now() + LATER_MS)); render(); });
  on("[data-fbtopclose]", () => { FB.open = null; render(); });
  on("[data-fbfree]", () => { FB.open = "free"; render(); $app.querySelector("#fbText")?.focus(); });
  on("[data-fbfreeclose]", () => { FB.open = null; render(); });
  on("[data-fbsend]", async b => { const [kind, value, id] = b.dataset.fbsend.split("|"), text = ($app.querySelector("#fbText")?.value || "").trim();
    if (kind === "trip" && !text) { FB.open = null; return render(); }
    if ((kind === "free" || kind === "top") && text.length < 3) return alert("Schreib bitte ein paar Worte.");
    if (await sendFb(kind === "trip" ? "free" : kind, kind === "trip" ? "" : value, kind === "trip" ? `[Fahrt, ${value === "yes" ? "geholfen" : "nicht geholfen"}] ${text}` : text)) {
      if (kind === "top") lsSet("rb_fb_top", "other"); if (kind === "free") FB.sent.free = true; FB.open = null;
      flash = "Danke! Das hilft mir, die App besser zu machen."; }
    render(); });
}
// Langer Fußweg beim Umstieg (z. B. Charlottenburg → Adenauerplatz): gibt es einen Bus/eine Bahn dazwischen?
// Der Planer nimmt oft den Fußweg, weil er nicht länger dauert – angenehmer ist meist die Fahrt. Nur Hinweis, der Plan bleibt.
const RIDES = new Map();
const hasLL = x => x && x.lat != null && x.lon != null;
function rideSlot(a, b) {
  if (!hasLL(a) || !hasLL(b)) return "";
  const km = Math.hypot((a.lat - b.lat) * 111.32, (a.lon - b.lon) * 111.32 * Math.cos(a.lat * Math.PI / 180));
  if (km < 0.55) return "";   // unter ca. 8 Min. zu Fuß lohnt das Umsteigen nicht
  const arr = a.rt || a.plan, dep = b.rt || b.plan, k = `${a.lat},${a.lon}|${b.lat},${b.lon}|${arr}|${dep}`, r = RIDES.get(k);
  if (r === undefined) return `<span class="ride-alt" data-ride="${esc(k)}"></span>`;
  if (!r) return "";
  const l0 = r.legs[0], lz = r.legs[r.legs.length - 1];
  return `<span class="ride-alt">${ic("bus", "i-in")}<span><b>Lieber fahren:</b> ${r.legs.map(x => `<b>${esc(nice(x))}</b>`).join(" → ")} ab ${esc(cleanStop(l0.from.name))} ${hm(l0.from.plan)} → an ${hm(lz.to.plan)}${r.walkStart ? ` <span class="muted">(ca. ${r.walkStart} Min. zur Haltestelle)</span>` : ""}</span></span>`;
}
async function loadRides() {
  const els = [...$app.querySelectorAll("[data-ride]")].filter(e => !RIDES.has(e.dataset.ride));
  if (!els.length) return;
  for (const e of els) RIDES.set(e.dataset.ride, null);
  let any = false;
  await Promise.all(els.map(async e => {
    const [pa, pb, arr, dep] = e.dataset.ride.split("|"), arrMs = Date.parse(arr), depMs = Date.parse(dep);
    try {
      const cs = await api(`/api/connections?from=@${pa}&to=@${pb}&regional=1&time=${encodeURIComponent(new Date(arrMs + MIN).toISOString())}`);
      const ok = (cs || []).filter(c => c.legs.length && c.legs.length <= 2 && Date.parse(c.legs[0].from.plan) >= arrMs + 2 * MIN && Date.parse(c.legs[c.legs.length - 1].to.plan) <= depMs - 2 * MIN)
        .sort((x, y) => x.legs.length - y.legs.length || Date.parse(x.legs[x.legs.length - 1].to.plan) - Date.parse(y.legs[y.legs.length - 1].to.plan))[0];
      if (ok) { RIDES.set(e.dataset.ride, ok); any = true; }
    } catch {}
  }));
  if (any) render();
}
// Genau dieser Haltepunkt (an Kreuzungen gibt es oft mehrere – je Richtung einen): Karte mit Weg dorthin
// genauer Haltepunkt laut VBB (Koordinate + Beschreibung, z. B. „Bushalt Hardenbergplatz hinter Hardenbergstraße Position 10“)
const spStop = st => (st?.sp?.lat != null && st?.sp?.lon != null ? { ...st, lat: st.sp.lat, lon: st.sp.lon } : st);
const spLine = st => (st?.sp?.d ? `<div class="spl small">${ic("pin", "i-in")}<span>${esc(st.sp.d.replace(/\s*Position\s+(\S+)\s*$/i, " · Steig $1"))}</span></div>` : "");
const deinN = l => ({ Bus: "Dein Bus", Tram: "Deine Tram", "U-Bahn": "Deine U-Bahn", "Fähre": "Deine Fähre" }[vehicleOf(l).n] || "Dein Zug");
const halte = n => (n === 1 ? "1 Halt" : `${n} Halte`);
// Wo ist das Fahrzeug? (aus dem Fahrtverlauf der VBB-Schnittstelle)
function posLine(p, l) {
  if (!p || (p.est && !p.start)) return "";   // unterwegs nur mit Live-Daten; „startet um … an der Endhaltestelle“ auch vor der Abfahrt
  if (p.away != null) {
    if (p.start && p.away > 0) return `<div class="posl small">${ic("bus", "i-in")}<span><b>${deinN(l)} fährt ${p.start.at ? `um ${hm(new Date(p.start.at).toISOString())} ` : ""}an der Endhaltestelle los</b> (${esc(cleanStop(p.start.name))}) · dann ${halte(p.away)} bis zu dir</span></div>`;
    if (p.away <= 0) return "";
    return `<div class="posl small">${ic("bus", "i-in")}<span><b>${deinN(l)} ist noch ${halte(p.away)} entfernt</b></span></div>`;
  }
  if (p.toGo != null) return `<div class="posl small">${ic("bus", "i-in")}<span>${p.toGo === 1 ? "<b>Nächster Halt: aussteigen</b>" : `<b>Noch ${halte(p.toGo)} bis zum Aussteigen</b>`}</span></div>`;
  return "";
}
// Auslastung (Prognose der Verkehrsbetriebe)
const OCC = { L: "wenig los", M: "mittel voll", H: "voll" };
function occLine(n, l) {
  if (!n?.occ || n.occ.s === "L") return "";   // „wenig los“ ist keine Nachricht
  const nx = n.occ.s === "H" && n.nx && n.nx.occ !== "H" ? ` · der nächste ${esc(nice(l || { label: n.label, mode: n.mode }))} um ${hm(n.nx.rt)} ist ${n.nx.occ === "L" ? "voraussichtlich leerer" : n.nx.occ === "M" ? "voraussichtlich weniger voll" : "auch eine Möglichkeit"}` : "";
  return `<div class="occl small occ-${n.occ.s}"><span class="occ-dots" aria-hidden="true">${[1, 2, 3].map(k => `<i class="${k <= { L: 1, M: 2, H: 3 }[n.occ.s] ? "on" : ""}"></i>`).join("")}</span><span>Auslastung: <b>${OCC[n.occ.s]}</b>${n.occ.rt ? "" : " <span class=\"muted\">(Prognose)</span>"}${nx}</span></div>`;
}
// Kurzfassung für die Karte auf der Startseite
function posShort(n, l) {
  const p = n?.pos && (!n.pos.est || n.pos.start) ? n.pos : null, v = vehicleOf(l).n, out = [];
  if (p?.away > 0) out.push(p.start ? `${v} fährt ${p.start.at ? `um ${hm(new Date(p.start.at).toISOString())} ` : ""}an der Endhaltestelle los · dann ${halte(p.away)} bis zu dir` : `${v} noch ${halte(p.away)} entfernt`);
  else if (p?.toGo != null) out.push(p.toGo === 1 ? "Nächster Halt: aussteigen" : `Noch ${halte(p.toGo)} bis zum Aussteigen`);
  if (n?.occ && n.occ.s !== "L" && (n.kind === "board" || n.kind === "change")) out.push(OCC[n.occ.s]);
  return out.length ? `<div class="jpos">${ic("bus", "i-in")}<span>${esc(out.join(" · "))}</span></div>` : "";
}
// Störungen und Baustellen auf der eigenen Strecke (VBB)
let himOpen = null;
function himCard(t) {
  const list = t.him || [];
  if (!list.length || t.phase === "done") return "";
  const open = himOpen === t.id;
  return `<section class="card him-card"><button class="link him-h" data-him="${esc(t.id)}" aria-expanded="${open}">${ic("warn", "i-in")} ${list.length === 1 ? `Hinweis: ${esc(list[0].head || "zu deiner Strecke")}` : `${list.length} Hinweise zu deiner Strecke`}<svg class="ic chev${open ? " up" : ""}" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>
    ${open ? `${list.map(x => `<div class="him-i"><div><span class="lbadge">${esc(nice({ label: x.label, mode: t.legs[x.i]?.mode }))}</span> <b>${esc(x.head || x.cat || "Hinweis")}</b></div><p class="small">${esc(x.text)}</p></div>`).join("")}
    <p class="muted small">Quelle: Verkehrsverbund Berlin-Brandenburg (VBB)</p>` : ""}</section>`;
}
// Halte unterwegs (beim Aufklappen einer Teilstrecke geladen)
const LEGSTOPS = new Map();
// Schlüssel hängt an der Teilstrecke selbst, nicht nur an ihrer Nummer: nach dem Umplanen zeigte Abschnitt 1 sonst
// die Halte des alten Busses weiter (Peter, 29.12.: X10 mit den Halten des Busses von 06:39)
const stopsKey = (t, i) => { const l = t.legs[i] || {}; return `${t.id}:${i}:${l.label || ""}|${l.from?.name || ""}|${l.from?.plan || ""}|${l.to?.name || ""}`; };
// Sitzt man gerade in dieser Teilstrecke?
const curLeg = (t, i) => { const l = t.legs[i], n = Date.now(); return !!l && Date.parse(l.dep.rt) <= n && n < Date.parse(l.arr.rt); };
// Zugeklappt: wo bin ich? „Nächster Halt: Lynarstr.“ (Halte werden dafür einmal geladen)
const LEGSTOPS_AT = new Map();
function nextStopTag(t, i) {
  if (!curLeg(t, i)) return "";
  const l = t.legs[i], p = l.pos;
  // Live-Position des Fahrzeugs geht vor (die Halte-Zeiten laufen im Stau sonst „davon“)
  if (p && !p.est && p.toGo > 0) return `<span class="now-at">${ic("pin", "i-in")} Nächster Halt: <b>${esc(cleanStop(p.toGo === 1 || !p.nxt ? l.arr.name : p.nxt))}</b>${p.toGo > 1 ? ` · noch ${halte(p.toGo)}` : ""}</span>`;
  const k = stopsKey(t, i), d = LEGSTOPS.get(k), old = Date.now() - (LEGSTOPS_AT.get(k) || 0) > 2 * MIN;
  if (!d || (old && Array.isArray(d))) { if (!d) LEGSTOPS.set(k, "…"); LEGSTOPS_AT.set(k, Date.now());
    api(`/api/legstops?trip=${encodeURIComponent(t.id)}&i=${i}`).then(r => { LEGSTOPS.set(k, r?.stops || []); if (openId === t.id) render(); }).catch(() => { if (!Array.isArray(LEGSTOPS.get(k))) LEGSTOPS.set(k, []); }); if (!d) return ""; }
  if (!Array.isArray(d)) return "";
  // ohne Live-Zeit am Halt: Fahrplan um die aktuelle Verspätung verschieben, sonst gilt im Stau alles als „schon vorbei“
  const late = Math.max(0, Date.parse(l.arr.rt) - Date.parse(l.arr.plan), Date.parse(l.dep.rt) - Date.parse(l.dep.plan));
  const when = s => (s.rt && s.rt !== s.plan ? Date.parse(s.rt) : Date.parse(s.plan) + late);
  const x = d.find(s => !s.cancelled && when(s) > Date.now() - 30e3);
  return `<span class="now-at">${ic("pin", "i-in")} Nächster Halt: <b>${esc(cleanStop(x ? x.name : l.arr.name))}</b></span>`;
}
function legStopsHtml(t, i) {
  const k = stopsKey(t, i), ol = `${t.id}:${i}`; let d = LEGSTOPS.get(k);
  if (!d) { LEGSTOPS.set(k, "…"); api(`/api/legstops?trip=${encodeURIComponent(t.id)}&i=${i}`).then(r => { LEGSTOPS.set(k, r?.src ? r.stops || [] : "fail"); if (openLeg === ol) render(); }).catch(() => { LEGSTOPS.set(k, "fail"); if (openLeg === ol) render(); }); return `<div class="muted">Halte werden geladen …</div>`; }
  if (d === "…") return `<div class="muted">Halte werden geladen …</div>`;
  // Nichts bekommen (Quelle gedrosselt o. Ä.): sagen statt schweigen – und beim nächsten Tipp neu fragen
  if (d === "fail") return `<div class="muted small">Halte gerade nicht abrufbar. <button class="link small" data-lsretry="${esc(k)}">Noch einmal versuchen</button></div>`;
  // Sicherheitsnetz: Halte, die zeitlich gar nicht in diese Teilstrecke passen (vor der Abfahrt / nach der Ankunft), nicht zeigen
  const l0 = t.legs[i], d0 = Date.parse(l0.dep.plan) - MIN, a0 = Date.parse(l0.arr.plan) + MIN;
  if (Array.isArray(d)) d = d.filter(x => x.noTime || !x.plan || (Date.parse(x.plan) >= d0 && Date.parse(x.plan) <= a0));
  if (!d.length) return "";
  // Wo ist das Fahrzeug? Live-Position geht vor; sonst Fahrplan um die aktuelle Verspätung verschoben (im Stau liefen die Zeiten sonst „davon“)
  const now = Date.now(), l = t.legs[i], p = l.pos, cur = curLeg(t, i);
  const late = Math.max(0, Date.parse(l.arr.rt) - Date.parse(l.arr.plan), Date.parse(l.dep.rt) - Date.parse(l.dep.plan));
  const when = x => (x.rt && x.rt !== x.plan ? Date.parse(x.rt) : Date.parse(x.plan) + late);
  const key = n => cleanStop(n || "").toLowerCase().replace(/[^a-zäöüß0-9]/g, "");
  let nx = -1;
  if (cur && p && !p.est && p.toGo > 0) nx = p.toGo === 1 || !p.nxt ? d.length : d.findIndex(x => key(x.name) === key(p.nxt));
  const noTime = d.some(x => x.noTime);   // nur Namen (Notlösung DB-Tafel): ohne Zeiten wissen wir nicht, wo der Zug ist
  if (cur && nx < 0 && !noTime) nx = d.findIndex(x => !x.cancelled && when(x) > now - 30e3);
  if (cur && nx < 0 && !noTime) nx = d.length;   // alle Zwischenhalte vorbei: als Nächstes der Ausstieg
  // Du sitzt drin und steigst danach noch um: jeder kommende Halt lässt sich antippen – „Hier steige ich aus“
  const out = cur && sosAvailable(t) && ridingLeg(t) === i;
  return `<details class="legstops" open><summary>${d.length === 1 ? "1 Halt" : `${d.length} Halte`} unterwegs${noTime ? ` <span class="muted small">· Zeiten gerade nicht abrufbar</span>` : out ? ` <span class="muted small">· Halt antippen, um dort auszusteigen</span>` : ""}</summary><ol>${d.map((x, j) => x.cancelled ? `<li class="ls-x"><span class="ls-t">${x.noTime ? "" : hm(x.plan)}</span><span>${esc(cleanStop(x.name))} · <b>Halt fällt aus</b></span></li>`
    : `<li class="${j === nx ? "ls-next" : cur && j < nx ? "ls-past" : ""}${out && !noTime && j >= nx ? " ls-out" : ""}"${out && !noTime && j >= nx ? ` data-exitat="${t.id}|${esc(x.name)}" role="button" tabindex="0"` : ""}><span class="ls-t">${x.noTime ? "" : hm(x.rt || x.plan)}</span><span>${esc(cleanStop(x.name))}${j === nx ? ` <b class="ls-tag">nächster Halt</b>` : ""}</span></li>`).join("")}</ol></details>`;
}
const stopBtn = (st, l) => st && st.lat != null && st.lon != null && isStreet(l) ? `<a class="walk" href="${walkUrl(null, st)}" target="_blank" rel="noopener">${ic("pin", "i-in")} Genaue Haltestelle zeigen</a>` : "";
const walkBtn = (a, b, mode) => `<a class="walk" href="${walkUrl(a, b, mode)}" target="_blank" rel="noopener">Weg zeigen ${ic("out", "i-in")}</a>`;

// Verkehrsmittel vor reine Liniennummern schreiben (auch für ältere Reisen)
const MODE = { BUS: ["Bus", "Bus"], COACH: ["Bus", "Bus"], TRAM: ["Tram", "Tram"], FERRY: ["Fähre", "Fähre"], SUBWAY: ["U", "U-Bahn"], METRO: ["U", "U-Bahn"] };
// Linien einer Möglichkeit in einer Zeile: „Bus 249 → U 7 → 9 Min. zu Fuß“ bzw. „… → dann wie geplant (Bus 248)“
const altLines = a => [...(a.walkStart >= 1 ? [`<span class="muted">${a.walkStart} Min. zu Fuß</span>`] : []), ...(a.legs || []).map(l => `<span class="lbadge">${esc(nice(l))}</span>`), ...(a.walkEnd ? [`<span class="muted">${a.walkEnd} Min. zu Fuß</span>`] : []), ...(a.reach ? [`<span class="muted">dann wie geplant</span>`] : [])].join(" → ");
// Ohne Linienangabe in den Daten (z. B. zusätzlicher Zug der Bahn): „Zug“ statt „?“
// Ersatzverkehr: Bus mit S-/U-/RE-/RB-Liniennamen (z. B. „Bus S42“ ab Kaiser-Friedrich-Str.) heißt „Ersatzbus S 42“ – sonst läuft man zum Gleis (Peter 19.12.)
const sevName = lb => { const m = /^Bus\s+((?:S|U|RE|RB)\s?\d+\w*)$/i.exec(lb); return m ? `Ersatzbus ${m[1].replace(/^([A-Za-z]+)\s?(\d)/, "$1 $2")}` : null; };
const nice = l => { const m = MODE[l.mode], lb = String(l.label || "").trim(); if (!lb || lb === "?") return /BUS/i.test(l.mode || "") ? "Bus" : "Zug"; return sevName(lb) || (m && /^\d/.test(lb) ? `${m[0]} ${lb}` : lb); };
// Richtiges Wort fürs Verkehrsmittel (wie im Server): Zug, Bus, Tram, U-Bahn, Fähre
const isTrain = l => /RAIL/.test(String(l?.mode || "")) || /^(ICE|IC|EC|ECE|RJX?|NJ|EN|IRE|RE|RB|S|FLX|D|TGV|ES|EST|MEX|ALX|ODEG|HEX)\s*\d/i.test(String(l?.label || "").trim());
const vehicleOf = l => { const m = String(l?.mode || ""), lb = String(l?.label || "").trim();
  if (/FERRY/i.test(m) || /^Fähre\b/i.test(lb)) return { n: "Fähre", fest: "Feste Fähre", dein: "deine Fähre", im: "auf der Fähre" };
  if (/TRAM/i.test(m) || /^(Tram|STR)\b/i.test(lb)) return { n: "Tram", fest: "Feste Tram", dein: "deine Tram", im: "in der Tram" };
  if (/SUBWAY|METRO/i.test(m) || /^U\s?\d/i.test(lb)) return { n: "U-Bahn", fest: "Feste U-Bahn", dein: "deine U-Bahn", im: "in der U-Bahn" };
  if (/BUS|COACH/i.test(m) || /^(Bus|ALT|AST)\b/i.test(lb)) return { n: "Bus", fest: "Fester Bus", dein: "deinen Bus", im: "im Bus" };
  return { n: "Zug", fest: "Fester Zug", dein: "deinen Zug", im: "im Zug" }; };
const kindWord = l => (MODE[l.mode] ? (MODE[l.mode][1] === "U-Bahn" ? "Diese U-Bahn" : MODE[l.mode][1] === "Tram" ? "Diese Tram" : MODE[l.mode][1] === "Fähre" ? "Diese Fähre" : "Diesen Bus") : "Diesen Zug");

// Kompakter Verlauf: eine Zeile pro Zug, Umstiege als schmale Zeile, Details auf Antippen
// „Passt das so?“: gewählte Teilstrecken wie eine Fahrt darstellen (gleicher Fahrtverlauf, ohne Live-Teile)
function previewTrip(legs) {
  // Bekannte Verspätung schon hier zeigen (wie danach in der Fahrt): Ankunft mindestens Plan + Abfahrtsverspätung
  const pd = x => Date.parse(x.plan), rd = x => Date.parse(x.rt || x.plan);
  const L = legs.map((l, i) => { const dRt = rd(l.from), aRt = Math.max(rd(l.to), pd(l.to) + Math.max(0, dRt - pd(l.from)));
    const dd = Math.round((dRt - pd(l.from)) / MIN), ad = Math.round((aRt - pd(l.to)) / MIN);
    return { ...l, dir: l.dir || l.direction || "", live: !!(l.from.rt || l.to.rt),
    dep: { ...l.from, rt: new Date(dRt).toISOString(), delay: dd }, arr: { ...l.to, rt: new Date(aRt).toISOString(), delay: ad },
    ...(i === legs.length - 1 && l.walkTo ? { walkEnd: +l.walk || +l.walkTo.min || 0 } : {}) }; });
  const ms = x => Date.parse(x?.rt || x?.plan), arrLive = l => Math.max(ms(l.to), Date.parse(l.to.plan) + Math.max(0, ms(l.from) - Date.parse(l.from.plan)));   // wie in der Fahrt: bekannte Verspätung zählt
  const transfers = L.slice(1).map((nx, i) => { const gap = Math.round(Math.min(Date.parse(nx.dep.plan) - Date.parse(L[i].arr.plan), ms(legs[i + 1].from) - arrLive(legs[i])) / MIN), w = +legs[i].walk || 0;
    const lv = gapLevel(gap, MINT, w, localSame(legs[i], legs[i + 1]));   // wie in der Trefferliste
    return { at: L[i].arr.name, gap, walkMin: w, status: lv === "ok" ? "OK" : lv === "warn" ? "WATCH" : "RISK", fromLeg: L[i], toLeg: nx, arrPl: L[i].arr.platform, depPl: nx.dep.platform }; });
  return { id: "preview", preview: true, phase: "before", legs: L, transfers };
}
const PAST_OPEN = new Set();
function timeline(t) {
  // Fahrtverlauf als Kette: senkrechte Linie, Kreis je Halt, gepunktet beim Umsteigen; Planzeit + kleine Abweichung, Gleis rechts
  const rows = [], pastRows = new Set(), pl = (l, p) => (p ? esc(platWord(l, p)) : "");
  const tm = (x, c) => c ? `<span class="late">${x.endsAt ? "entfällt" : "fällt aus"}</span><s class="muted small">${hm(x.plan)}</s>` : `${hm(x.plan)}${x.delay ? `<small>${dTag(x.delay).trim()}</small>` : ""}`;
  const stop = (l, x, name, cls, c) => `<li class="ch-stop ${cls}"><span class="ch-t">${tm(x, c)}</span><span class="ch-r"><i></i></span><span class="ch-n">${esc(cleanStop(name)).replace(/\//g, "/<wbr>")}</span><span class="ch-p">${pl(l, x.platform)}</span></li>`;
  t.legs.forEach((l, i) => {
    const past = Date.parse(l.arr.rt) < Date.now(), open = openLeg === `${t.id}:${i}`, c = l.dep.cancelled || l.arr.cancelled;
    const gone = !past && Date.parse(l.dep.rt) < Date.now() - MIN / 2 && !t.preview;   // schon abgefahren: Abfahrt grau, betont bleibt „Nächster Halt“ und der Ausstieg
    if (past) pastRows.add(rows.length);
    rows.push(`<li class="ch-leg${past ? " past" : ""}"><ol class="ch">
      ${stop(l, l.dep, l.dep.name, `first${gone ? " gone" : ""}`, l.dep.cancelled)}
      <li class="ch-ride"><span></span><span class="ch-r line"></span><${t.preview ? `div class="ch-b"` : `button class="ch-b" data-leg="${t.id}:${i}" aria-expanded="${open}"`}>
        <span class="lbadge">${esc(nice(l))}</span>${l.dir ? ` <span class="ldir">${esc(richtung(l, l.dir))}</span>` : ""}${l.must ? ` <span class="must">${vehicleOf(l).fest.toLowerCase()}</span>` : ""}${c ? ` <span class="late">${!l.dep.cancelled && l.arr.endsAt ? `fährt nur bis ${esc(cleanStop(l.arr.endsAt.name))}` : !l.dep.cancelled ? "kommt hier nicht an" : "fällt aus"}</span>` : ""}${l.live || t.preview ? "" : ` <span class="muted small">noch ohne Live-Zeit</span>`}${t.preview ? "" : nextStopTag(t, i)}
        ${t.preview ? "</div>" : `<svg class="ic chev${open ? " up" : ""}" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>`}</li>
      ${open ? `<li class="ch-detail"><span></span><span class="ch-r line"></span><div class="detail small">${isStreet(l) && Date.parse(l.dep.rt) > Date.now() ? `${spLine(l.dep)}<div class="stop-pin">${stopBtn(spStop(l.dep), l)}</div>` : ""}
        ${!isStreet(l) && l.dep.platformPlan && l.dep.platform && l.dep.platform !== l.dep.platformPlan ? `<div><span class="dly">Gleiswechsel</span> (statt ${esc(l.dep.platformPlan)})</div>` : ""}
        ${legStopsHtml(t, i)}
        ${[...new Set([...(l.dep.messages || []), ...(l.arr.messages || []), ...(t.him || []).filter(x => x.i === i).map(x => `${x.head}: ${x.text}`)].map(m => String(m).trim()))].slice(0, 4).map(m => `<div class="muted">${esc(m)}</div>`).join("")}
        ${l.live ? "" : `<div class="muted">${l.jid ? (Date.parse(l.dep.rt) < Date.now() ? "Die Bahn liefert zu diesem Zug gerade keine Prognose – angezeigt wird der Fahrplan." : "Noch keine Prognose der Bahn – kommt meist kurz vor der Abfahrt.")
          : isTrain(l) ? "Zu diesem Zug habe ich (noch) keine Live-Daten der Bahn – angezeigt wird der Fahrplan. Ich versuche es weiter."
          : Date.parse(l.dep.rt) < Date.now() ? "Für diese Fahrt liefert der Verkehrsbetrieb keine Live-Zeiten – angezeigt wird der Fahrplan."
          : "Live-Zeiten kommen, sobald der Verkehrsbetrieb sie liefert (meist ab 2 Std. vorher)."}</div>`}
        ${l.abroad && l.jid ? `<div class="muted">${l.abroadLive ? "Ankunft im Ausland: live über Transitous (offene Daten der Nachbarländer)." : "Ankunft im Ausland: geschätzt aus der Verspätung bei der Abfahrt – Live-Daten von dort gibt es für diese Strecke (noch) nicht."}</div>` : ""}
        ${t.legs.length > 1 && Date.parse(l.dep.rt) > Date.now() ? `<button class="chip" style="margin-top:8px" data-must="${t.id}|${l.must ? "" : i}">${l.must ? "Nicht mehr fest einplanen" : `${kindWord(l)} fest einplanen`}</button>` : ""}
      </div></li>` : ""}
      ${stop(l, l.arr, l.arr.name, "last", l.arr.cancelled)}</ol></li>`);
    const tr = t.transfers[i];
    if (tr) { const nx = t.legs[i + 1], near = l.arr.lat != null && nx.dep.lat != null && Math.hypot((l.arr.lat - nx.dep.lat) * 111, (l.arr.lon - nx.dep.lon) * 68) < 0.12;
      // gleicher Bahnhof, nur anders geschrieben („Bornholmer Straße“ / „Bornholmer Str.“) oder aus zwei Datenquellen: kein Fußweg, kein „Weg zeigen“
      const moved = l.arr.eva && nx.dep.eva ? l.arr.eva !== nx.dep.eva : !(near || stKey(l.arr.name) === stKey(nx.dep.name));
      const same = tr.samePlace || plainStop(l.arr.name) === plainStop(nx.dep.name), walk = moved && !same;
      if (past && tr.status === "DONE") pastRows.add(rows.length);
      rows.push(`<li class="ch-xfer x-${tr.status === "DONE" ? "OK" : tr.status}"><span></span><span class="ch-r dots"></span>
      <span class="ch-x">${ic("walk", "i-in")} Umstieg${walk ? ` zu ${esc(cleanStop(nx.dep.name))}` : ""} · ${transferText(tr, t)}${moved && tr.walk && tr.status !== "DONE" ? `, davon ${tr.walk} zu Fuß` : ""}
      ${moved && tr.status !== "DONE" ? walkBtn(l.arr, nx.dep) : ""}${walk && tr.status !== "DONE" && !nx.walkAlt && !l.walkAlt && !t.preview ? rideSlot(l.arr, nx.dep) : ""}
      ${nx.walkAlt && tr.status !== "DONE" ? `<span class="ride-alt muted">${ic("walk", "i-in")}<span>Bis ${esc(cleanStop(nx.arr.name))} geht es auch zu Fuß: ca. ${nx.walkAlt} Min.</span></span>` : ""}</span></li>`); }
  });
  // Tür zu Tür: Fußweg von der Startadresse und zur Zieladresse
  const f0 = t.legs[0], z = t.legs[t.legs.length - 1];
  // Länge des Fußwegs: aus der Routensuche oder geschätzt aus der Luftlinie (+30 % für Umwege), gerundet
  const wd = (w, a) => { let m = w?.m;
    if (!m && w?.lat != null && a?.lat != null) { const r = x => x * Math.PI / 180, h = Math.sin(r(a.lat - w.lat) / 2) ** 2 + Math.cos(r(w.lat)) * Math.cos(r(a.lat)) * Math.sin(r(a.lon - w.lon) / 2) ** 2; m = 2 * 6371000 * Math.asin(Math.sqrt(h)) * 1.3; }
    return walkM(m); };
  const doorRow = (txt, a, b, show) => `<li class="ch-xfer x-OK ch-door"><span></span><span class="ch-r dots"></span><span class="ch-x">${ic("walk", "i-in")} ${txt}${show ? walkBtn(a, b) : ""}</span></li>`;
  if (f0.walkFrom) rows.unshift((Date.parse(f0.dep.rt) < Date.now() && !t.preview ? s => s.replace('ch-door"', 'ch-door gone"') : s => s)(doorRow(`${f0.walkFrom.min || ""} Min. zu Fuß${f0.walkFrom.min && t.phase === "before" ? ` · los um <b>${hm(new Date(leaveAt(f0.dep.rt, f0.walkFrom.min)).toISOString())}</b>` : ""}`, f0.walkFrom, f0.dep, t.phase === "before")));
  if (z.walkTo && !sameStation(z.walkTo.name, z.arr.name)) rows.push(doorRow(`${z.walkEnd || z.walkTo.min || ""} Min. zu Fuß zu <b>${esc(shortPlace(z.walkTo.name))}</b> · an <b>${hm(new Date(Date.parse(z.arr.rt) + (z.walkEnd || 0) * MIN).toISOString())}</b>`, z.arr, z.walkTo, t.phase !== "done"));
  // Erledigte Abschnitte (Thomas, 16.12.: „Was interessieren mich die letzten Stationen“): eine Zeile, aufklappbar
  const pastIdx = f0.walkFrom ? new Set([...[...pastRows].map(k => k + 1), ...(pastRows.has(0) ? [0] : [])]) : pastRows;   // Fußweg zum Start steht vorn
  let lead = 0; while (pastIdx.has(lead)) lead++;
  const doneAt = lead && t.legs.findIndex(l => !(Date.parse(l.arr.rt) < Date.now()));
  if (lead && !PAST_OPEN.has(t.id) && !t.preview) {
    const upto = t.legs[(doneAt < 0 ? t.legs.length : doneAt) - 1];
    rows.splice(0, lead, `<li class="ch-xfer ch-sum"><span></span><span class="ch-r dots"></span><span class="ch-x"><button class="link small" data-pastopen="${t.id}">✓ Bis ${esc(cleanStop(upto.arr.name))} geschafft · anzeigen</button></span></li>`);
  }
  return `<ol class="chain">${rows.join("")}</ol>`;
}

function transferText(tr, t = null) {
  const a = platWord(tr.fromLeg, tr.arrPl), d = platWord(tr.toLeg, tr.depPl);
  const pl = "";   // Gleise stehen schon rechts an den Halten (weniger Text, Thomas 16.12.)
  if (tr.status === "DONE") return `erledigt`;
  if (tr.status === "LOST") return t?.legs?.[tr.i]?.arr?.cancelled && !t.legs[tr.i].dep.cancelled ? `<b>hier nicht erreichbar</b>` : tr.reason === "cancel" ? `<b>Anschluss fällt aus</b>` : `<b>Anschluss klappt nicht</b>${pl}`;
  if (tr.toMust && (tr.status === "RISK" || tr.status === "LOST")) return `<b>${vehicleOf(tr.toLeg).fest} in Gefahr:</b> ${tr.gap >= 0 ? `${tr.gap} Min.` : `Ankunft ${-tr.gap} Min. nach Abfahrt`}${pl}`;
  if (tr.status === "RISK" && tr.own && tr.gap >= 0 && tr.gap < tr.own) return `<b>${tr.gap} Min., zu knapp für dich</b>${pl}`;
  if (tr.status === "WATCH" && tr.own && tr.gap >= 0 && tr.gap < tr.own) return `<b>${tr.gap} Min.</b> – etwas weniger als deine ${tr.own} Min.${pl}`;
  if (tr.status === "RISK") return tr.gap < 0 ? `<b>klappt wohl nicht</b> – Ankunft ${-tr.gap} Min. nach Abfahrt${pl}` : `<b>nur ${tr.gap} Min.</b>${pl}`;
  const ft = "";
  if (tr.status === "WATCH") return `<b>${tr.gap} Min.${ft}, knapp</b>${pl}`;
  return `${tr.gap} Min.${pl}`;
}

let TL_OPEN = false, TMENU = null;   // TMENU: „⋯“-Menü der Fahrt offen
// „Live · vor 2 Min.“ direkt am Status – zeigt, dass gerade wirklich geprüft wird
// „Jetzt prüfen“ (Thomas 17.12.): selbst neu abfragen, wenn die Anzeige am Bahnsteig etwas anderes sagt – höchstens alle 30 Sek.
let CHECK_BUSY = null;
function checkRow(t, fresh) {
  if (t.phase === "done" || t.follow === true || planOnly(t)) return "";
  const m = fresh ? Math.max(0, Math.round((Date.now() - fresh) / MIN)) : null;
  primePos(5 * MIN, () => { if (openId === t.id) render(); });   // nur mit bestehender Erlaubnis – für „aus der Ferne“
  const far = farAway(t) ? ` · <span title="Du bist weit weg von dieser Strecke. Neue Wege rechne ich ab dem Zug bzw. dem Umsteigebahnhof, nicht ab deinem Standort.">aus der Ferne</span>` : "";
  return `<div class="check-row small muted"><span>${OFFLINE ? offStamp() : m == null ? "Noch ohne Live-Daten" : `Live · ${m < 1 ? "gerade eben" : `vor ${m} Min.`}`}${far}</span>
    <button class="link small" data-check="${t.id}" ${CHECK_BUSY === t.id ? "disabled" : ""}>${ic("refresh", "i-in")} ${CHECK_BUSY === t.id ? "Prüfe …" : "Jetzt prüfen"}</button></div>`;
}
function liveStamp(fresh, noLive, t) {
  if (t.phase === "done") return "";
  if (OFFLINE) return `<span class="live-st old">${offStamp()}</span>`;
  if (noLive || !fresh) return `<span class="live-st plan">${t.phase === "before" ? "Fahrplan" : "noch ohne Live-Daten"}</span>`;
  const m = Math.max(0, Math.round((Date.now() - fresh) / MIN));
  return `<span class="live-st${m > 10 ? " old" : ""}"><span class="ldot"></span>Live · ${m < 1 ? "gerade eben" : `vor ${m} Min.`}</span>`;
}   // „Ganze Reise“ unterwegs aufgeklappt?
// Ticket sichtbar in der Fahrt: Sparpreis = Zugbindung; Deutschlandticket im Fernzug gilt nicht
function ticketNote(t) {
  const fv = t.legs.filter(l => isFVc({ label: l.label, mode: l.mode })).map(l => esc(l.label));
  const zb = t.legs.filter(l => isDBFV({ label: l.label, mode: l.mode })).map(l => esc(l.label));
  const fl = [...new Set(t.legs.filter(isFlixL).map(l => esc(l.label)))], flT = fl.length ? ` · ${fl.join(", ")}: Flixtrain-Ticket nötig` : "";
  if (t.ticket === "spar") return ` · Sparpreis${zb.length ? ` (Zugbindung: ${[...new Set(zb)].join(", ")})` : ""}${flT}`;
  if (t.ticket === "dticket") return fv.length ? ` · <span class="warn-t">Deutschlandticket gilt nicht im ${[...new Set(fv)].join(", ")}</span>` : " · Deutschlandticket";
  if (t.ticket === "bc100") return " · BahnCard 100";
  return "";
}
const WHERE_AT = {}, WHERE_OK = {};
async function maybeWhere(t) {
  // Nur wenn etwas nicht rund läuft (gelb/rot) – bei „Läuft“ kein Standort, keine Rückfrage (Peter, 16.12.)
  if (!t || t.phase !== "enroute" || t.status === "OK" || t.follow === true || !navigator.geolocation || !navigator.permissions?.query) return;
  if (farAway(t)) return;
  if (Date.now() - (WHERE_AT[t.id] || 0) < 3 * MIN || Date.now() - (WHERE_OK[t.id] || 0) < 10 * MIN) return;
  WHERE_AT[t.id] = Date.now();
  const st = await navigator.permissions.query({ name: "geolocation" }).then(r => r.state).catch(() => "");
  if (st !== "granted") return;   // nie fragen – nur nutzen, wenn schon erlaubt
  navigator.geolocation.getCurrentPosition(async pos => {
    const c = pos.coords;
    if (c.accuracy > 150 || Date.now() - pos.timestamp > 20e3) return;   // nur frisch und genau (alter Standort aus dem Tunnel löst nichts aus)
    try { const r = await api(`/api/trips/${t.id}/where`, { method: "POST", body: { lat: c.latitude, lon: c.longitude, acc: Math.round(c.accuracy) } });
      if (r?.off && r.id) { trips = trips.map(x => (x.id === r.id ? r : x)); if (openId === t.id) render(); }
      else if (r?.cleared) { trips = trips.map(x => (x.id === t.id ? { ...x, here: null } : x)); if (openId === t.id) render(); } } catch {}
  }, () => {}, { enableHighAccuracy: true, timeout: 10000, maximumAge: 10000 });
}
// Unterwegs: Kopf klein – nur Ziel und Ankunft (der Start interessiert dann nicht mehr), Knöpfe nur als Zeichen
function slimHead(t) {
  const z = t.legs[t.legs.length - 1], dest = shortPlace(z.walkTo?.name || z.arr.name), arr = new Date(Date.parse(z.arr.rt) + (z.walkTo ? (z.walkEnd || 0) * MIN : 0)).toISOString();
  return `<div class="trip-head slim"><div class="th-slim"><span class="th-dest">${t.rname ? `${ic("repeat", "i-in")} ` : ""}→ ${esc(dest)} · an ${hm(arr)}</span>
    ${t.liveOn && t.phase !== "done" && t.follow !== true ? `<button class="chip live-off" data-liveoff="${t.id}" aria-label="Live-Link beenden" title="Live-Link beenden">${ic("x", "i-in")} Live beenden</button>` : ""}
    <button class="th-ib" data-share="${t.id}" aria-label="Teilen" title="Teilen">${ic("share")}</button>
    <button class="th-ib fav-btn" data-favt="${t.id}" aria-pressed="${isFav(t)}" aria-label="${isFav(t) ? "Favorit entfernen" : "Als Favorit merken"}" title="Favorit">${ic("star")}</button>
    ${moreBtn(`t:${t.id}`, [(t.phase === "before" || t.phase === "enroute") && { attr: `data-edit="${t.id}"`, icon: "edit", label: "Ändern" }, { attr: `data-del="${t.id}" aria-label="Fahrt löschen"`, icon: "trash", label: "Löschen", danger: true }])}</div></div>`;
}
function renderTrip(t, many) {
  CUR_OWN = +t.minT || 0; CUR_ZB = t.ticket === "spar" && !t.zbLifted;
  const checked = t.legs.flatMap(l => [l.dep.checked, l.arr.checked]).filter(Boolean), fresh = checked.length ? Math.max(...checked) : null;
  const noLive = t.legs.every(l => !l.dep.live && !l.arr.live);
  const sheet = sheetId === t.id;
  if (BLK?.id === t.id) return renderBlocks(t);   // Fahrt ändern als Bausteine
  let fromMsg = false;
  if (SCREEN_SIG.split("|")[3] !== String(t.id)) { fromMsg = PB_WANT === t.id; OPT_OPEN = fromMsg ? t.id : null; PB_WANT = null; PB_FULL = null; }   // neu in die Fahrt gekommen: Plan B zu – außer aus einer Meldung
  const SK = stuckOf(t);     // „Heute nicht mehr“: ruhiger Bildschirm statt Alarm
  const hint = "";   // Hinweise zu App/Mitteilungen nur auf der Startseite – in der Fahrt stören sie
  const AN = SK || t.follow === true ? null : ansageCard(t);   // unterwegs: eine Ansage statt Status-Kasten + „Nächster Schritt“
  if (fromMsg && AN) OPT_OPEN = null;   // aus einer Mitteilung: die Ansage nennt schon den Ausweg – Plan B bleibt zu (Peter 17.12.: „viel zu viele Informationen“)
  // Unterwegs: ein Vorschlag (bester Weg ab hier) statt Plan-B-Liste – von selbst nur bei einer echten Entscheidung (anderer Weg nötig)
  const AN_REC = AN && PB_FULL !== t.id && (OPT_OPEN === t.id || hereBusy === t.id || !/data-lostan/.test(AN)) && (OPT_OPEN === t.id || hereBusy === t.id || (() => { const r = recNow(t); return r && !sameWayAlt(t, r.k) && REC_HIDE[t.id] !== recKey(t, r); })()) ? bestCard(t) : "";
  const pbBusy = t.missed != null || t.sos || sosBusy === t.id || PB_FULL === t.id;   // volle Liste nur auf Wunsch bzw. in den eigenen Abläufen
  $app.innerHTML = `${flashBox()}
    ${AN ? slimHead(t) : `<div class="trip-head"><h1 class="th-title">${t.rname ? `<span class="th-r">${ic("repeat", "i-in")} ${esc(t.rname)}</span>` : ""}${route(t)}</h1>
      <div class="th-act2">${t.liveOn && t.phase !== "done" && t.follow !== true ? `<button class="chip" data-liveoff="${t.id}">${ic("x", "i-in")} Live-Link beenden</button>` : ""}${t.follow === true ? `<button class="chip del-chip" data-del="${t.id}">Nicht mehr mitverfolgen</button></div>` : `${t.phase !== "done" ? `<button class="btn sec mini act2" data-share="${t.id}" title="Ankunft oder Verbindung an andere schicken">${ic("share")}Teilen</button>` : ""}<button class="btn sec mini act2 fav-btn" data-favt="${t.id}" aria-pressed="${isFav(t)}" title="${isFav(t) ? "Favorit entfernen" : "Als Favorit merken"}">${ic("star")}Favorit</button><span class="sp"></span>${moreBtn(`t:${t.id}`, [(t.phase === "before" || t.phase === "enroute") && { attr: `data-edit="${t.id}"`, icon: "edit", label: "Ändern" }, { attr: `data-del="${t.id}" aria-label="Fahrt löschen"`, icon: "trash", label: "Löschen", danger: true }])}</div>`}<p class="muted small">${day(t.legs[0].dep.plan)} · ${hm(new Date(t.legs[0].walkFrom?.min ? Date.parse(t.legs[0].dep.rt) - t.legs[0].walkFrom.min * MIN : Date.parse(t.legs[0].dep.rt)).toISOString())} – ${t.status === "LOST" ? `<span class="late">Ankunft ${hm(t.planArr || t.plan.arr)} nicht mehr erreichbar</span>` : `${hm(new Date(Date.parse(t.legs[t.legs.length - 1].arr.rt) + (t.legs[t.legs.length - 1].walkTo ? (t.legs[t.legs.length - 1].walkEnd || 0) * MIN : 0)).toISOString())}${sameDay(Date.parse(t.legs[t.legs.length - 1].arr.rt), Date.parse(t.legs[0].dep.plan)) ? "" : ` (${new Date(t.legs[t.legs.length - 1].arr.rt).toLocaleDateString("de-DE", { weekday: "short", timeZone: "Europe/Berlin" })})`}${t.legs[0].walkFrom || t.legs[t.legs.length - 1].walkTo ? " · Tür zu Tür" : ""}`}${t.legs.length > 1 ? ` · ${t.legs.length - 1} Umstieg${t.legs.length > 2 ? "e" : ""}` : ""}${ticketNote(t)}</p>
</div>`}
    ${t.follow === true ? `<p class="small explain">${ic("eye", "i-in")} <b>Mitverfolgt.</b> Diese Fahrt hat dir jemand geteilt. Nimmt die reisende Person unterwegs eine andere Verbindung, ziehe ich hier automatisch nach. Die Hinweise sind aus ihrer Sicht geschrieben.</p>`
      : t.follow === "gone" ? `<p class="small explain">${ic("eye", "i-in")} Die geteilte Fahrt wurde beim Absender gelöscht – ich überwache diese Verbindung hier einfach weiter.</p>` : ""}
    ${AN ? (showBahn(t) && t.follow !== true ? AN.replace(/(<section class="ansage[^>]*>)/, `$1${buyIcon(t)}`) : AN) + checkRow(t, fresh) : SK ? stuckView(t, SK) : t.follow === true ? followHero(t) : `<section class="hero s-${planOnly(t) ? `PLAN compact${planTight(t) ? " tight" : ""}` : t.status}"><div class="hk-row"><div class="k">${heroKicker(t)}</div><div class="hk-end">${liveStamp(fresh, noLive, t)}${showBahn(t) && t.follow !== true ? buyIcon(t).replace('class="an-tix"', 'class="an-tix in-row"') : ""}</div></div><h2>${planOnly(t) ? "Geplant – laut Fahrplan passt alles" : esc(t.title)}</h2>
      ${!planOnly(t) && t.status === "OK" && t.transfers?.some(x => x.status !== "DONE") && !(t.next?.then && !t.next.then.lost) ? `<p>${t.transfers.filter(x => x.status !== "DONE").length > 1 ? "Alle Umstiege klappen" : "Dein Umstieg klappt"}: ${t.transfers.filter(x => x.status !== "DONE").map(x => `${esc(cleanStop(x.at || ""))} ${Math.round(x.gap)} Min.`).join(" · ")}</p>` : ""}
      ${planOnly(t) ? (() => { const own = +t.minT || 0, tight = (t.transfers || []).filter(x => Math.round(x.gap) < Math.max(own, 5));
        return `<p>${Date.parse(t.legs[0].dep.plan) - Date.now() > 45 * MIN ? "Live-Daten gibt es meist erst kurz vor der Abfahrt. " : ""}Ich melde mich, wenn etwas nicht passt.</p>${tight.length ? `<p class="small warn-t">Umstieg in ${tight.map(x => `${esc(cleanStop(x.at || ""))} (${Math.round(x.gap)} Min.)`).join(", ")} ist schon laut Fahrplan knapp – über „⋯“ → „Ändern“ kannst du mehr Puffer wählen.</p>` : ""}`; })() : t.status === "OK" || t.status === "DONE" ? "" : `<p>${esc(t.sub.replace(/ (Plan B|Vorschlag):.*$/, "").replace(" Ich behalte das im Blick.", ""))}</p>`}${heroRec(t, SK)}</section>`}
    ${t.zbLifted && !SK ? `<div class="banner"><b>Dein Sparpreis gilt jetzt voraussichtlich auch in anderen Zügen.</b> Grund: ${esc(t.zbWhy || (t.legs.some(l => l.dep.cancelled || l.arr.cancelled) ? "Zugausfall" : "Verspätung bzw. absehbar verpasster Anschluss"))} (DB-Regeln zur Zugbindung). <a href="https://www.bahn.de/faq/zugbindung-aufgehoben-bedeutung" target="_blank" rel="noopener">Regeln</a></div>` : ""}
    ${t.win?.picked ? windowCard(t) : ""}
    ${!AN && (t.canUndo || t.canFirst) ? `<div class="banner info small row undo-box" style="align-items:center"><span style="flex:3">Du fährst jetzt mit ${esc(t.legs.map(l => nice(l)).join(" → "))}.${t.ticket === "spar" && !t.zbLifted && t.undoZb ? " Achtung: Dein Sparpreis gilt hier evtl. nicht, solange die Zugbindung nicht aufgehoben ist." : ""}</span><span style="flex:0 0 auto;display:flex;flex-direction:column;gap:6px">${t.canUndo ? `<button class="chip" data-undo="${t.id}">${t.canFirst ? "Einen Schritt zurück" : "Zurück zum alten Plan"}</button>` : ""}${t.canFirst ? `<button class="chip" data-undo="${t.id}" data-first="1">Zum ursprünglichen Plan</button>` : ""}</span></div>` : ""}
    ${t.rnote ? `<div class="banner info small">${ic("repeat", "i-in")} ${esc(t.rnote)}</div>` : ""}
    ${t.back && t.follow !== true ? `<section class="card rec-now s-OK"><div class="k">Strecke wieder frei</div>
      <div>Über <b>${esc(t.back.via)}</b> bist du ca. <b>${hm(t.back.arr)}</b> da statt ${hm(t.back.cur)}.</div>
      <div class="row cmp-act"><button class="btn" data-undo="${t.id}" data-first="1" data-back="1">Zurück zum alten Weg</button></div></section>` : ""}
    ${AN ? AN_REC : t.follow === true || SK ? "" : (() => { const r = recNow(t); return r ? recCard(t, r) : nextCard(t.next, t); })()}
    ${!AN && !SK && t.follow !== true && t.next?.kind === "lost" ? (b => (b ? `<section class="card">${b}</section>` : ""))(comingBox(t)) : ""}
    ${oneCard(t, !!AN, !!SK)}
    ${SK ? "" : himCard(t)}
    ${fbTripCard(t)}
    ${t.follow === true || SK || (AN && !pbBusy) ? "" : optionsBlock(t)}
    ${SK && STUCK_ORIG !== t.id ? "" : `<h3 class="sec-h">${SK ? "Ursprüngliche Fahrt" : "Fahrtverlauf"}</h3><div class="card flat chain-card">${timeline(t)}</div>`}
    <p class="foot">${fresh ? `Zuletzt geprüft ${hm(fresh)}` : "Noch nicht geprüft"}${noLive ? " · nur Fahrplan" : ""}</p>
    <button class="btn sec mini center" data-sheet="${t.id}">${sheet ? "Einstellungen schließen" : "Einstellungen dieser Fahrt"}</button>
    ${sheet ? `<section class="card" id="sheet">
      <p class="small muted">Zeit, die ich mindestens zum Umsteigen brauche</p>
      <div class="chips">${MINT_OPTS.map(([m, l]) => `<button class="chip" data-tmt="${m}" aria-pressed="${(t.minT || 0) === m}">${l}</button>`).join("")}</div>
      <p class="small muted">Ticket (damit ich weiß, ob du auch andere Züge nehmen darfst)</p>
      <div class="chips">${[["spar", "Sparpreis"], ["flex", "Flexpreis / weiß nicht"], ["dticket", "Deutschlandticket"], ["bc100", "BahnCard 100"]].filter(([k]) => k !== "spar" || t.ticket === "spar" || t.legs.some(isDBFV)).map(([k, l]) => `<button class="chip" data-tk="${k}" aria-pressed="${t.ticket === k}">${l}</button>`).join("")}</div>
      ${routineForm(t)}
      <div class="danger-zone"><button class="btn danger mini" data-del="${t.id}">Fahrt löschen</button><p class="small muted" style="margin:4px 0 0">Wird nicht mehr überwacht und verschwindet aus der Liste.</p></div></section>` : ""}
    ${hint}
    <button class="btn sec mini center" data-go="add">${ic("plus", "i-in")} Weitere Fahrt hinzufügen</button>`;
  $app.querySelector("[data-list]")?.addEventListener("click", () => { openId = null; sheetId = null; render(); scrollTo(0, 0); });
  $app.querySelectorAll("[data-cmp]").forEach(b => b.onclick = () => { openCmp = openCmp === b.dataset.cmp ? null : b.dataset.cmp; render(); });
  $app.querySelectorAll("[data-him]").forEach(b => b.onclick = () => { himOpen = himOpen === b.dataset.him ? null : b.dataset.him; render(); });
  $app.querySelectorAll("[data-selfopen]").forEach(b => b.onclick = () => { SELF_OPEN = b.dataset.selfopen; render(); });
  $app.querySelectorAll("[data-pball]").forEach(b => b.onclick = () => { PB_ALL = PB_ALL === b.dataset.pball ? null : b.dataset.pball; render(); });
  $app.querySelectorAll("[data-leg]").forEach(b => b.onclick = () => { openLeg = openLeg === b.dataset.leg ? null : b.dataset.leg; render(); });

  $app.querySelector("[data-sheet]").onclick = () => { sheetId = sheet ? null : t.id; render(); };
  $app.querySelector("[data-tlopen]")?.addEventListener("click", () => { TL_OPEN = !TL_OPEN; render(); });
  $app.querySelector("[data-skorig]")?.addEventListener("click", e => { STUCK_ORIG = STUCK_ORIG === t.id ? null : t.id; render(); });
  $app.querySelector("[data-gohome]")?.addEventListener("click", async e => {
    const b = e.currentTarget, h = t.stuck?.home?.[0], home = cleanStop(t.legs[0].dep.name); if (!h) return;
    if (!(await ask(`Fahrt abbrechen und zurück nach ${home}?\n\n${h.label}: ab ${hm(h.dep)}, an ${hm(h.arr)}\n\nEs wird nichts gebucht. Die Fahrt nach ${destOf(t)} wird beendet, ich überwache dann den Rückweg.`, { ok: "Zurückfahren" }))) return;
    b.disabled = true;
    try {
      const n = await api("/api/trips", { method: "POST", body: { legs: h.legs, ticket: t.ticket } });
      await api(`/api/trips/${t.id}`, { method: "DELETE" }).catch(() => {});
      openId = n.id; flash = `Alles klar – ich überwache jetzt deinen Rückweg nach ${home}.`;
    } catch (err) { alert(err.message); }
    await loadTrips().catch(() => {}); render(); scrollTo(0, 0);
  });
  // Regelmäßige Fahrt: gilt die Änderung nur heute oder für alle Fahrten?
  $app.querySelectorAll("[data-share]").forEach(b => b.onclick = () => shareTrip(t, b));
  // Geteilten Live-Link zurückziehen (Nielsen-Prüfung 27.12.)
  $app.querySelectorAll("[data-liveoff]").forEach(b => b.onclick = async () => {
    if (!(await ask("Live-Link beenden?\n\nWer den Link hat, sieht danach nichts mehr von dieser Fahrt. Du kannst jederzeit einen neuen teilen.", { ok: "Beenden" }))) return;
    try { await api(`/api/trips/${t.id}/live`, { method: "DELETE" }); flash = "Live-Link beendet – niemand sieht diese Fahrt mehr über den alten Link."; } catch (e) { return alert(e.message); }
    await loadTrips().catch(() => {}); render(); });
  $app.querySelectorAll("[data-bahn]").forEach(b => b.onclick = async () => {
    const fl = restLegs(t).filter(isFlixL);
    if (fl.length) {
      const dbNeed = bahnNeed(t);
      const a = await ask(`Flixtrain-Ticket nötig\n\n${fl.map(l => `${l.label} (${hm(l.dep.plan)} ${cleanStop(l.dep.name)} → ${cleanStop(l.arr.name)})`).join("\n")}\n\nDas ist Flixtrain – das Ticket dafür gibt es nur bei Flixtrain, nicht bei der Bahn.${dbNeed ? "\n\nFür die übrigen Züge brauchst du zusätzlich ein Bahn-Ticket." : ""}`, { ok: "Zu flixtrain.de", alt: dbNeed ? "Bahn-Ticket" : null });
      if (a === true) return window.open("https://www.flixtrain.de/", "_blank", "noopener");
      if (a !== "alt") return;
    }
    await resolveForeign(t.legs);   // Ziel im Ausland: Bahnhofsnummer holen, damit bis dorthin übergeben wird
    const url = bahnUrl(t), x = bahnUrl.last;
    const show = n => cleanStop(n.replace(/, Berlin$/, ""));
    const ok = await ask(`Weiter zu bahn.de?\n\nDas wird übergeben:\nStart: ${show(x.from)}\nZiel: ${show(x.to)}\nAbfahrt: ${day(x.at)}, ${hm(x.at)}\n1 Person, 2. Klasse${t.legs.filter(isTrainLeg).length > 1 ? `\n\nWähle dort diese Züge: ${t.legs.filter(isTrainLeg).map(l => `${l.label} (${hm(l.dep.plan)})`).join(" → ")}` : ""}${x.cut ? `\n\nIns Ausland kann ich die Fahrt nur bis zum letzten deutschen Bahnhof übergeben. Die Strecke ${show(x.to)} → ${x.cut} ergänzt du bitte bei bahn.de oder buchst sie beim Bahnunternehmen im Ausland.` : ""}\n\nPrüfe bei der Bahn Reisende, Ermäßigung und Verbindung. Gebucht und bezahlt wird nur dort.`, { ok: "Zu bahn.de", alt: "Hab ich schon", cancel: "Abbrechen" });
    if (ok === "alt") { await api(`/api/trips/${t.id}`, { method: "PATCH", body: { bought: true } }).catch(() => {}); t.bought = true; return render(); }
    if (ok) window.open(url, "_blank", "noopener");
  });
  $app.querySelectorAll("[data-edit]").forEach(b => b.onclick = async () => {
    if (t.phase === "enroute") return startEdit(t, "now");   // schon unterwegs: ab hier neu – nur diese Fahrt, auch bei regelmäßigen
    const r = t.routine && ROUTINES.find(x => x.id === t.routine);
    if (r) { const a = await ask(`Was möchtest du ändern?\n\n„${r.name}“ ist eine regelmäßige Fahrt.`, { ok: `Nur ${dateWord(new Date(t.legs[0].dep.plan).toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" }))}`, alt: "Alle Fahrten" });
      if (a === "alt") return changeRoutine(r); if (!a) return; }
    openBlocks(t); });
  $app.querySelectorAll("[data-favt]").forEach(b => b.onclick = () => { const was = isFav(t); toggleFav(t); flash = was ? "Aus den Favoriten entfernt." : "Als Favorit gemerkt – du findest ihn unter „Neue Fahrt“."; render(); });
  const patch = async body => { await api(`/api/trips/${t.id}`, { method: "PATCH", body }).catch(e => alert(e.message)); await loadTrips().catch(() => {}); render(); };
  $app.querySelectorAll("[data-tmt]").forEach(b => b.onclick = () => patch({ minT: +b.dataset.tmt }));   // nur diese Reise
  $app.querySelectorAll("[data-tk]").forEach(b => b.onclick = () => patch({ ticket: b.dataset.tk }));
  $app.querySelectorAll("[data-must]").forEach(b => b.onclick = e => { e.stopPropagation(); const v = b.dataset.must.split("|")[1]; patch({ mustLeg: v === "" ? null : +v }); });
  bindRoutineForm(t);
  bindAccess(t); bindRet(); bindRego(t);
  $app.querySelectorAll("[data-optopen]").forEach(b => b.addEventListener("click", async () => { const only = "optonly" in b.dataset; OPT_OPEN = only || OPT_OPEN !== t.id ? t.id : null; render();
    if (only) $app.querySelector(".planb-box")?.scrollIntoView({ behavior: "smooth", block: "start" });
    // Noch keine Möglichkeiten (z. B. Fahrt erst in vielen Stunden): gleich selbst ab dem Start suchen, statt „Ich suche …“ stehen zu lassen
    const noAlt = !t.transfers.some(x => x.status !== "DONE" && x.alt?.length), idle = t.missed == null && !t.sos && !t.here && hereBusy !== t.id;
    const enroute = t.phase === "enroute" && !t.here && t.next && /^ride/.test(t.next.kind || "");
    if (OPT_OPEN === t.id && idle && ((noAlt && t.phase === "before") || enroute)) {
      hereBusy = t.id; render();
      try { const v = await api(`/api/trips/${t.id}/here`, { method: "POST", body: { mode: enroute ? "next" : "start" } }); trips = trips.map(x => (x.id === t.id ? v : x)); } catch (e) { console.log(e.message); }
      hereBusy = null; render();
    } }));
  $app.querySelectorAll("[data-pbmore]").forEach(b => b.onclick = () => { PB_FULL = t.id; OPT_OPEN = t.id; render(); $app.querySelector(".planb-box")?.scrollIntoView({ behavior: "smooth", block: "start" }); });
  // „Schließen“ heißt: Vorschlag weg, die Fahrt bleibt wie sie ist (z. B. den Rest zu Fuß) – erst wenn sich die Lage ändert, kommt er wieder; „Andere Wege“ holt ihn jederzeit
  $app.querySelectorAll("[data-optclose]").forEach(b => b.onclick = () => {
    const t = trips.find(x => x.id === OPT_OPEN) || trips.find(x => x.id === openId), r = t && recNow(t);
    if (t && r) { REC_HIDE[t.id] = recKey(t, r); try { localStorage.setItem("rb_rechide", JSON.stringify(REC_HIDE)); } catch {} }
    OPT_OPEN = null; PB_FULL = null; render();
  });
  const setNb = async (id, iso) => {
    hereBusy = id; render();
    try { await api(`/api/trips/${id}`, { method: "PATCH", body: { notBefore: iso } }); await api(`/api/trips/${id}/here`, { method: "DELETE" }).catch(() => {});
      const v = await api(`/api/trips/${id}/here`, { method: "POST", body: { mode: "start" } }); trips = trips.map(x => (x.id === id ? v : x)); } catch (e) { await searchSlow(id, e); }
    hereBusy = null; render(); };
  $app.querySelectorAll("[data-nb]").forEach(inp => inp.onchange = () => { if (!inp.value) return setNb(inp.dataset.nb, null);
    const d = new Date(t.legs[0].dep.plan), [h, m] = inp.value.split(":").map(Number); d.setHours(h, m, 0, 0);
    if (d.getTime() > Date.parse(t.legs[0].dep.plan)) { alert("Das ist nach deiner geplanten Abfahrt – such dafür lieber eine neue Verbindung."); inp.value = t.notBefore ? hm(t.notBefore) : ""; return; }
    setNb(inp.dataset.nb, d.toISOString()); });
  $app.querySelectorAll("[data-nb0]").forEach(b => b.onclick = () => setNb(b.dataset.nb0, null));
  $app.querySelectorAll("[data-hereok]").forEach(b => b.onclick = async () => { WHERE_OK[t.id] = Date.now();
    await api(`/api/trips/${t.id}/here`, { method: "DELETE" }).catch(() => {}); trips = trips.map(x => (x.id === t.id ? { ...x, here: null } : x)); render(); });
  maybeWhere(t);
  bindHints();
  bindCommon();
}

// Einstellungen: App installieren und Mitteilungen – immer erreichbar, auch wenn ein Hinweis weggeklickt wurde
function appCard() {
  const ps = pushState(), row = (l, v, c = "") => `<div class="kv"><span>${l}</span><b class="${c}">${v}</b></div>`;
  const pushTxt = { on: "eingeschaltet", off: "noch aus", blocked: "blockiert", none: isIOS && !standalone ? "erst in der App möglich" : "in diesem Browser nicht möglich" }[ps];
  const bShown = BNAME() === "diesem Browser" ? "unbekannt (gibt sich als Chrome aus)" : BROWSER;
  return `<section class="card" id="appcard"><div class="k">App &amp; Mitteilungen</div>
    ${row("Browser", esc(bShown) + (isIOS ? " (iPhone/iPad)" : isAndroid ? " (Android)" : ""))}
    ${row("Als App", standalone ? "installiert" : "nicht installiert – läuft im Browser", standalone ? "ok-t" : "")}
    ${row("Mitteilungen", pushTxt, ps === "on" ? "ok-t" : ps === "off" ? "" : "late")}
    <div class="kv"><span>Abends Bescheid für morgen<br><small class="muted">20 Uhr: erste regelmäßige Fahrt und gemeldete Störungen${EVE && ps !== "on" ? "<br>Kommt erst, wenn Mitteilungen eingeschaltet sind." : ""}</small></span><button class="chip" id="eveTick" style="flex:0 0 auto;min-width:56px;height:auto;align-self:center" aria-pressed="${EVE}">${EVE ? (ps === "on" ? "an" : "noch aus") : "aus"}</button></div>
    ${standalone ? "" : weakBrowser() ? `<p class="small" style="margin:10px 0 6px">In ${esc(BNAME())} gehen keine Mitteilungen aufs Handy, und „Zum Startbildschirm“ legt nur eine Verknüpfung an. Die App selbst funktioniert – Warnungen siehst du beim Öffnen.
        Mitteilungen gehen z. B. in <b>Firefox</b>, <b>Samsung Internet</b>, <b>Edge</b> oder <b>Chrome</b>. Deine Fahrten nimmst du mit: bei „Deine Geräte“ einen Code anzeigen und im anderen Browser eingeben.</p>
        ${isAndroid ? `<div class="chips">${openerBtns("chip")}</div>` : ""}`
      : `<p class="small" style="margin:10px 0 6px"><b>Als App installieren:</b> ${INSTALL ? "Ein Tipp genügt." : installHow()}</p>${INSTALL ? `<button class="btn sec" id="installApp">Als App installieren</button>` : ""}
        ${isIOS ? `<p class="small muted">Die App auf dem iPhone startet leer. Deine Fahrten nimmst du mit: bei „Deine Geräte“ einen Code anzeigen und in der App eingeben.</p>` : ""}`}
    ${ps === "on" ? `<button class="btn sec" id="pushTest">Test-Mitteilung senden</button>`
      : ps === "off" ? `<button class="btn" id="pushOn">Mitteilungen einschalten</button>${standalone || isIOS ? "" : `<p class="small muted">Geht auch im Browser – als App ist es aber zuverlässiger.</p>`}`
      : ps === "blocked" ? `<p class="small"><b>So erlaubst du Mitteilungen:</b></p>${unblockHtml()}<button class="btn sec" data-reload>Erledigt – neu prüfen</button>` : ""}
    ${!pushHere() || ps === "on" || ps === "blocked" ? "" : `<p class="small muted" style="margin-top:8px">Kommt nach dem Einschalten keine Test-Mitteilung? Dann sind Mitteilungen für ${standalone ? "die App" : `${esc(BROWSER)}`} evtl. in den Android-/Handy-Einstellungen aus.</p>`}</section>`;
}
// Einstellungen: jeder Bereich eingeklappt, Überschrift antippen zum Ausklappen (mit kurzer Zusammenfassung rechts).
// Offen bleiben: was man aufgeklappt hat, Bereiche mit Warnung und „Gerät hinzufügen“ beim Verbinden.
const SET_OPEN = new Set();
function foldSettings(sum = {}) {
  $app.querySelectorAll(":scope > section.card").forEach(sec => {
    const k = sec.querySelector(":scope > .k"); if (!k) return;
    const title = k.textContent.trim(), key = sec.id || title;
    const open = SET_OPEN.has(key) || !!sec.querySelector(".warn-t") || (key === "devices" && DEV.join);
    sec.classList.add("fold"); sec.classList.toggle("open", open);
    const b = document.createElement("button"); b.className = "fold-head"; b.setAttribute("aria-expanded", String(open));
    const st = open ? "" : sum[key] ?? sum[title] ?? "", warn = key === "recovery" && /^noch nicht/.test(st);
    b.innerHTML = `<span class="k">${k.innerHTML}</span><span class="fold-sum${warn ? " warn" : ""}">${warn ? ic("warn", "i-in") + " " : ""}${esc(st)}</span><svg class="ic chev${open ? " up" : ""}" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>`;
    b.onclick = () => { if (open) SET_OPEN.delete(key); else SET_OPEN.add(key); render(); };
    k.replaceWith(b);
  });
}
const wipeLocal = () => { try { Object.keys(localStorage).filter(k => k.startsWith("rb_")).forEach(k => localStorage.removeItem(k)); } catch {} };
function renderSettings() {
  const perm = "Notification" in window ? Notification.permission : "nicht unterstützt";
  const on = perm === "granted" && localStorage.getItem("rb_push") === "1";
  const unsafe = (REC.has === false || REC.lost) && trips.length + ROUTINES.length > 0 && !SET_OPEN.has("recovery");
  $app.innerHTML = `<h1>Einstellungen</h1>
    ${unsafe ? `<div class="banner warnbox row" style="align-items:center;gap:10px">${ic("warn")}<span style="flex:1"><b>Fahrten noch nicht gesichert.</b> Bei Handywechsel oder gelöschten Browserdaten wären deine Fahrten weg.</span><button class="btn sec mini" data-recgo style="flex:0 0 auto">Jetzt sichern</button></div>` : ""}
    <section class="card"><div class="k">Darstellung</div>
      <div class="chips">${[["auto", "Automatisch"], ["light", "Hell"], ["dark", "Dunkel"]].map(([k, l]) => `<button class="chip" data-theme-set="${k}" aria-pressed="${THEME === k}">${l}</button>`).join("")}</div>
      <p class="small muted">Automatisch folgt der Einstellung deines Geräts.</p></section>
    <section class="card"><div class="k">Meine übliche Umstiegszeit</div>${minTChips()}
      <p class="small muted">„Wie geplant“: Ich übernehme die Umstiegszeit, mit der die Bahn bzw. der Verkehrsverbund die Verbindung plant. Gilt für neue Fahrten; bei einer Fahrt änderst du sie unter „Einstellungen dieser Fahrt“.</p></section>
    <section class="card" id="places"><div class="k">Meine Orte</div>
      ${PLACES.length ? `<ul class="list">${PLACES.map((pl, i) => `<li><button data-setpl="${i}"><b>${esc(pl.icon)} ${esc(pl.name)}</b><br><span class="small muted">${esc(pl.place?.name || "")}${pl.place?.area ? ` · ${esc(pl.place.area)}` : ""} · ändern oder löschen ›</span></button></li>`).join("")}</ul>`
        : `<p class="small muted">Noch keine. Mit Orten wie 🏠 Zuhause oder 💼 Arbeit geht das Anlegen von Fahrten und Paketen mit ein paar Tipps.</p>`}
      <button class="btn sec mini" data-setpladd style="margin-top:6px">${ic("plus", "i-in")} Ort anlegen</button></section>
    ${recoveryCard()}
    ${devicesCard()}
    ${appCard()}
    <section class="card" id="fb"><div class="k">Rückmeldung</div><p class="small muted" style="margin:0 0 10px">Was gefällt dir, was fehlt? Ich lese alles – ohne Namen, nur mit deinem Text.</p>${fbFreeCard()}</section>
    <section class="card" id="about"><div class="k">Über &amp; Rechtliches</div>
      <ul class="list links">${[["/info", "So funktioniert’s"], ["/hilfe", "Hilfe"], ["/ratgeber/", "Ratgeber"], ["/ueber", "Über Umstiegsheld"], ["/daten", "Daten &amp; Quellen"], ["/datenschutz#ki", "KI-Hinweis"], ["/datenschutz", "Datenschutz"], ["/impressum", "Impressum"]].map(([u, l]) => `<li><a href="${u}">${l}</a></li>`).join("")}</ul>
      <div class="danger-zone"><button class="btn danger mini" id="accDel">Alle meine Daten löschen</button><p class="small muted" style="margin:4px 0 0">${AUTH ? "Löscht deine Fahrten, regelmäßigen Fahrten, Orte, Favoriten und Hilfe-Fragen – auf allen verbundenen Geräten. Das lässt sich nicht rückgängig machen." : "Bisher liegt nichts auf dem Server. Gelöscht werden die Einstellungen auf diesem Gerät."}</p></div></section>
`;
  foldSettings({ "Darstellung": { auto: "Automatisch", light: "Hell", dark: "Dunkel" }[THEME] || "", "Meine übliche Umstiegszeit": MINT ? `${MINT} Min.` : "wie geplant",
    places: PLACES.length ? `${PLACES.length} ${PLACES.length === 1 ? "Ort" : "Orte"}` : "noch keine",
    recovery: REC.has === true && !REC.lost ? "gesichert" : REC.has === false || REC.lost ? "noch nicht gesichert" : "", appcard: on ? "Mitteilungen an" : !pushHere() ? "Mitteilungen hier nicht möglich" : pushState() === "blocked" ? "Mitteilungen blockiert" : "Mitteilungen aus" });
  $app.querySelectorAll("[data-theme-set]").forEach(b => b.onclick = () => { THEME = b.dataset.themeSet; try { localStorage.setItem("rb_theme", THEME); } catch {} applyTheme(); render(); });
  $app.querySelectorAll("[data-mt]").forEach(b => b.onclick = () => { setMinT(+b.dataset.mt); render(); });
  $app.querySelector("#eveTick")?.addEventListener("click", e => { EVE = !EVE; e.currentTarget.setAttribute("aria-pressed", EVE); e.currentTarget.textContent = EVE ? "an" : "aus"; try { localStorage.setItem("rb_eve", EVE ? "1" : "0"); } catch {} api("/api/prefs", { method: "PUT", body: { eve: EVE } }).catch(() => {}); });
  document.getElementById("pushTest")?.addEventListener("click", () => api("/api/push/test", { method: "POST" }).then(r => alert(r.ok ? "Gesendet – kommt gleich an." : "Konnte nicht gesendet werden.")).catch(e => alert(e.message)));
  // Meine Orte: Bearbeiten/Löschen im Ort-Schritt, danach zurück in die Einstellungen
  const plEdit = i => { startWizard(); W.step = "@settings"; view = "add"; startPlace(i); };
  $app.querySelectorAll("[data-setpl]").forEach(b => b.onclick = () => plEdit(+b.dataset.setpl));
  $app.querySelector("[data-setpladd]")?.addEventListener("click", () => plEdit(null));
  $app.querySelector("[data-recgo]")?.addEventListener("click", () => { SET_OPEN.add("recovery"); render(); document.getElementById("recovery")?.scrollIntoView({ block: "start" }); });
  document.getElementById("accDel")?.addEventListener("click", async () => {   // Testrunde 21.12. (Dennis): Recht auf Löschung mit einem Knopf
    if (!AUTH) {   // noch nichts angelegt: nur, was auf dem Gerät liegt – dafür kein Konto anlegen (Testrunde 23.12., Dennis)
      if (!(await ask("Einstellungen auf diesem Gerät löschen?\n\nAuf dem Server ist von dir nichts gespeichert.", { ok: "Löschen", danger: true }))) return;
      wipeLocal(); await alert("Erledigt – auf diesem Gerät ist nichts mehr gespeichert."); return location.replace("/");
    }
    if (!(await ask("Alle deine Daten löschen?\n\nFahrten, regelmäßige Fahrten, Orte, Favoriten, Hilfe-Fragen und alle Geräte-Verbindungen werden sofort gelöscht – auch auf deinen anderen Geräten. Ein Wiederherstellungscode gilt danach nicht mehr.", { ok: "Alles löschen", danger: true }))) return;
    try { await api("/api/account", { method: "DELETE", body: { sure: true } }); } catch (e) { return alert(e.message); }
    try { const sub = await (await navigator.serviceWorker?.ready)?.pushManager?.getSubscription(); await sub?.unsubscribe(); } catch {}
    wipeLocal();
    alert("Erledigt – deine Daten sind gelöscht."); location.replace("/");
  });
  bindDevices(); bindRecovery();
  bindHints();
  bindCommon();
}

// ---------- Fahrten sichern: Wiederherstellungscode (hilft, wenn Browserdaten gelöscht werden oder das Handy weg ist) ----------
const REC = { has: null, asked: false };
const loadRec = () => { if (!AUTH || REC.asked) return; REC.asked = true; api("/api/recovery").then(r => { REC.has = r.has; REC.at = r.at; REC.lost = r.lost; if (view === "settings" || view === "home") render(); }).catch(() => { REC.asked = false; }); };
function recoveryCard() {
  loadRec();
  return `<section class="card" id="recovery"><div class="k">Fahrten sichern</div>
    <p class="small" style="margin-top:0">Umstiegsheld kennt dich nur über dieses Gerät. Löschst du die Browserdaten oder ist das Handy weg, sind deine Fahrten sonst nicht mehr erreichbar. Mit einem Wiederherstellungscode holst du alles auf jedem Gerät zurück.</p>
    ${REC.lost ? `<p class="small warn-t" style="margin:6px 0"><b>Dein bisheriger Code gilt nicht mehr</b>, weil Geräte verbunden wurden. Bitte einen neuen erstellen.</p>` : ""}
    ${REC.has ? `<p class="small" style="margin:6px 0"><b class="ok-t">✓ Code erstellt</b>${REC.at ? ` am ${dayShort(REC.at).replace(/\.$/, "")}` : ""}. Hast du ihn nicht mehr, erstelle einen neuen – der alte gilt dann nicht mehr.</p>
      <button class="btn sec small-btn" id="recNew">Neuen Code erstellen</button>`
    : `<button class="btn sec small-btn" id="recNew">Wiederherstellungscode erstellen</button>`}
    <p class="small muted" style="margin:6px 0 0">Zurückholen: unten bei „Deine Geräte“ → „Code eingeben“.</p></section>`;
}
async function makeRecovery() {
  if (REC.has && !(await ask("Neuen Code erstellen?\n\nDer bisherige Code gilt danach nicht mehr.", { ok: "Neuen Code erstellen" }))) return;
  let code; try { code = (await api("/api/recovery", { method: "POST" })).code; } catch (e) { return alert(e.message); }
  REC.has = true; REC.lost = false; REC.at = new Date().toISOString();
  const pm = "PasswordCredential" in window;
  const w = document.createElement("div"); w.className = "dlg-wrap";
  w.innerHTML = `<div class="dlg" role="dialog" aria-modal="true" aria-label="Dein Wiederherstellungscode"><h2>Dein Wiederherstellungscode</h2>
    <div class="rec-code">${esc(code)}</div>
    <p class="small">Gut aufheben – z. B. im Passwort-Manager oder als Foto. Ich zeige ihn nur jetzt. Wer ihn hat, sieht deine Fahrten: nicht weitergeben.</p>
    <div class="dlg-btns"><button class="btn sec" data-copy>Kopieren</button><button class="btn sec" data-send>An mich senden</button></div>
    ${pm ? `<div class="dlg-btns" style="margin-top:8px"><button class="btn sec" data-pm>Im Passwort-Manager speichern</button></div>` : ""}
    <div class="dlg-btns" style="margin-top:10px"><button class="btn" data-no>Ich habe ihn gesichert</button></div></div>`;
  w.querySelector("[data-copy]").onclick = async e => { try { await navigator.clipboard.writeText(code); e.target.textContent = "Kopiert ✓"; } catch { e.target.textContent = "Bitte abschreiben"; } };
  // An eine Adresse deiner Wahl: Teilen-Menü (Mail, Notizen, Messenger an dich selbst) – sonst E-Mail ohne Empfänger
  w.querySelector("[data-send]").onclick = async () => {
    const text = `Mein Umstiegsheld-Wiederherstellungscode: ${code}\n\nZurückholen: umstiegsheld.de → Einstellungen → „Deine Geräte“ → „Code eingeben“. Nicht weitergeben.`;
    try { if (navigator.share) return await navigator.share({ title: "Umstiegsheld – Wiederherstellungscode", text }); } catch (e) { if (e?.name === "AbortError") return; }
    location.href = `mailto:?subject=${encodeURIComponent("Umstiegsheld – Wiederherstellungscode")}&body=${encodeURIComponent(text)}`;
  };
  w.querySelector("[data-pm]")?.addEventListener("click", async e => { try { await navigator.credentials.store(new PasswordCredential({ id: "Umstiegsheld", name: "Umstiegsheld – Wiederherstellungscode", password: code })); e.target.textContent = "Gespeichert ✓"; } catch { e.target.textContent = "Ging nicht – bitte kopieren"; } });
  w.querySelector("[data-no]").onclick = () => { w.remove(); render(); };
  document.body.appendChild(w);
}
function bindRecovery() { document.getElementById("recNew")?.addEventListener("click", makeRecovery); }
async function restoreAccount(raw) {
  if (raw.length !== 16) { DEV.err = "Der Wiederherstellungscode hat 16 Zeichen (z. B. ABCD-EFGH-JKMN-PQRS)."; return render(); }
  if (trips.length && !(await ask("Konto zurückholen?\n\nWas du hier schon angelegt hast, kommt dazu.", { ok: "Zurückholen" }))) return;
  DEV.busy = true; DEV.err = ""; render();
  try {
    await api("/api/recovery/restore", { method: "POST", body: { code: raw } });
    Object.assign(DEV, { join: false, input: "", busy: false, list: null }); REC.has = true; REC.asked = false;
    await syncFavs(true); await syncPrefs(); await loadTrips().catch(() => {}); ROUTINES = await api("/api/routines").catch(() => ROUTINES);
    flash = "Willkommen zurück – deine Fahrten, regelmäßigen Fahrten und Favoriten sind wieder da.";
    openId = null; go("home"); checkPush();
  } catch (e) { DEV.busy = false; DEV.err = e.message; render(); }
}

// ---------- Geräte verbinden: gleiche Reisen und Favoriten auf Handy, Tablet und Computer – ohne Anmeldung ----------
const DEV = { list: null, code: null, until: null, join: false, input: "", err: "", busy: false };
const fmtCode = c => `${c.slice(0, 3)} ${c.slice(3)}`;
const dayShort = iso => new Date(iso).toLocaleDateString("de-DE", { day: "numeric", month: "numeric", timeZone: "Europe/Berlin" });
function devicesCard() {
  if (!DEV.list) { api("/api/devices").then(l => { DEV.list = l; if (view === "settings") render(); }).catch(() => {}); }
  const list = DEV.list || [], others = list.filter(d => !d.me);
  const rows = list.map(d => `<li class="dev-row"><span><b>${esc(d.label)}</b>${d.me ? ` <span class="muted">(dieses Gerät)</span>` : ""}<br>
      <span class="small muted">${d.me ? "" : `zuletzt ${sameDay(Date.parse(d.seen), Date.now()) ? "heute" : `am ${dayShort(d.seen)}`} · `}${!d.push ? "Mitteilungen aus" : d.warn ? "bekommt Warnungen unterwegs" : "keine Warnungen unterwegs"}</span></span>
      <span class="dev-act">${d.push ? `<button class="chip" data-devwarn="${d.id}|${d.warn ? 0 : 1}">${d.warn ? "Warnungen aus" : "Warnungen an"}</button>` : ""}${d.me ? "" : `<button class="chip" data-devdel="${d.id}">Trennen</button>`}</span></li>`).join("");
  const codeBox = DEV.code && Date.parse(DEV.until) > Date.now() ? `<div class="link-code">
      <p class="small" style="margin:0">Auf dem anderen Gerät Umstiegsheld öffnen → Einstellungen → „Deine Geräte“ → „Code eingeben“:</p>
      <div class="code-big" aria-label="Code ${esc(DEV.code.split("").join(" "))}">${fmtCode(DEV.code)}</div>
      <p class="small muted" style="margin:0">Gilt bis ${hm(DEV.until)} Uhr. Nur an deine eigenen Geräte weitergeben. Nach dem Verbinden gilt ein vorhandener Wiederherstellungscode nicht mehr – dann bitte einen neuen erstellen.</p>
      <div class="row" style="margin-top:8px"><button class="btn sec small-btn" id="devShare">Als Link schicken</button><button class="btn quiet small-btn" id="devCodeX">Fertig</button></div></div>` : "";
  const joinBox = DEV.join ? `<div class="link-code">
      <label class="small" for="devIn">Code vom anderen Gerät (6 Ziffern) oder dein Wiederherstellungscode</label>
      <input id="devIn" class="code-in" autocapitalize="characters" autocomplete="off" spellcheck="false" maxlength="24" placeholder="123 456  oder  ABCD-…" value="${esc(DEV.input)}">
      ${DEV.err ? `<p class="small late" style="margin:4px 0 0">${esc(DEV.err)}</p>` : ""}
      <div class="row" style="margin-top:8px"><button class="btn small-btn" id="devJoin" ${DEV.busy ? "disabled" : ""}>${DEV.busy ? "Verbinde …" : "Verbinden"}</button><button class="btn quiet small-btn" id="devJoinX">Abbrechen</button></div></div>` : "";
  return `<section class="card" id="devices"><div class="k">Deine Geräte</div>
    <p class="small" style="margin-top:0">Verbundene Geräte zeigen dieselben Reisen und Favoriten – ohne Anmeldung, ohne E-Mail. Mitteilungen schaltest du auf jedem Gerät selbst ein.${list.filter(d => d.push).length > 1 ? " Warnungen unterwegs gehen nur ans Handy – unterwegs hast du meist das Handy dabei, nicht den Laptop. Hier kannst du das je Gerät ändern." : ""}</p>
    ${list.length ? `<ul class="dev-list">${rows}</ul>` : ""}
    ${codeBox || joinBox || `<div class="seg seg2"><button id="devCode"><b>Gerät hinzufügen</b><span>Code hier anzeigen</span></button><button id="devJoinOpen"><b>Code eingeben</b><span>von anderem Gerät</span></button></div>`}
    ${others.length ? `<button class="btn quiet small-btn" id="devLeave">Dieses Gerät trennen</button>` : ""}</section>`;
}
function bindDevices() {
  const $ = id => document.getElementById(id);
  $("devCode")?.addEventListener("click", async () => { try { const r = await api("/api/link/start", { method: "POST" }); DEV.code = r.code; DEV.until = r.until; render(); } catch (e) { alert(e.message); } });
  $("devCodeX")?.addEventListener("click", () => { DEV.code = null; DEV.list = null; render(); });
  $("devShare")?.addEventListener("click", async () => {
    const url = `${location.origin}/?link=${DEV.code}`, text = `Umstiegsheld verbinden – Code ${fmtCode(DEV.code)} (gilt bis ${hm(DEV.until)} Uhr)`;
    try { if (navigator.share) await navigator.share({ title: "Umstiegsheld", text, url }); else { await navigator.clipboard.writeText(`${text}\n${url}`); alert("Link kopiert."); } } catch {}
  });
  $("devJoinOpen")?.addEventListener("click", () => { DEV.join = true; DEV.err = ""; render(); setTimeout(() => $("devIn")?.focus(), 50); });
  $("devJoinX")?.addEventListener("click", () => { DEV.join = false; DEV.input = ""; DEV.err = ""; render(); });
  $("devIn")?.addEventListener("input", e => { DEV.input = e.target.value; });
  $("devIn")?.addEventListener("keydown", e => { if (e.key === "Enter") $("devJoin")?.click(); });
  $("devJoin")?.addEventListener("click", () => joinDevice(DEV.input));
  $app.querySelectorAll("[data-devwarn]").forEach(b => b.onclick = async () => {
    const [id, on] = b.dataset.devwarn.split("|");
    await api(`/api/devices/${id}/warn`, { method: "POST", body: { on: on === "1" } }).catch(e => alert(e.message));
    DEV.list = null; render();
  });
  $app.querySelectorAll("[data-devdel]").forEach(b => b.onclick = async () => {
    const d = (DEV.list || []).find(x => x.id === b.dataset.devdel);
    if (!(await ask(`${d?.label || "Gerät"} trennen?\n\nDas Gerät sieht deine Fahrten dann nicht mehr und bekommt keine Mitteilungen mehr.`, { ok: "Trennen", danger: true }))) return;
    await api(`/api/devices/${b.dataset.devdel}`, { method: "DELETE" }).catch(e => alert(e.message));
    DEV.list = null; render();
  });
  $("devLeave")?.addEventListener("click", async () => {
    if (!(await ask("Dieses Gerät trennen?\n\nDeine Fahrten bleiben auf den anderen Geräten. Hier fängst du danach leer an.", { ok: "Trennen", danger: true }))) return;
    const me = (DEV.list || []).find(d => d.me);
    await api(`/api/devices/${me.id}`, { method: "DELETE" }).catch(() => {});
    try { ["rb_auth", "rb_favs", "rb_favs_up", "rb_push"].forEach(k => localStorage.removeItem(k)); } catch {}
    location.replace("/");
  });
}
async function joinDevice(raw) {
  const rec = String(raw || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (/[A-Z]/.test(rec) || rec.length > 6) return restoreAccount(rec);
  const code = String(raw || "").replace(/\D/g, "");
  if (code.length !== 6) { DEV.err = "Der Code vom anderen Gerät hat 6 Ziffern, der Wiederherstellungscode 16 Zeichen."; return render(); }
  if (!(await ask(`Dieses Gerät verbinden?\n\n${trips.length ? "Deine Fahrten und Favoriten von hier kommen dazu – danach" : "Danach"} siehst du auf beiden Geräten dasselbe.${REC.has === false ? "" : "\n\nWichtig: Hast du einen Wiederherstellungscode erstellt (Einstellungen → „Fahrten sichern“), gilt er danach nicht mehr – dann bitte einen neuen erstellen."}`, { ok: "Verbinden" }))) return;
  DEV.busy = true; DEV.err = ""; render();
  try {
    const jr = await api("/api/link/join", { method: "POST", body: { code } });
    Object.assign(DEV, { join: false, input: "", busy: false, list: null });
    await syncFavs(true); await syncPrefs(); await loadTrips().catch(() => {}); ROUTINES = await api("/api/routines").catch(() => ROUTINES);   // Orte, Einstellungen, Pakete vom Konto
    REC.has = false; REC.lost = !!jr.recReset; REC.asked = true; try { localStorage.removeItem("rb_later_rec"); } catch {}
    flash = `Verbunden. Du siehst jetzt deine Fahrten und Favoriten von allen Geräten.${jr.recReset ? " Bisherige Wiederherstellungscodes gelten nicht mehr – bitte unter Einstellungen → „Fahrten sichern“ einen neuen erstellen." : ""}`;
    openId = null; go("home");
  } catch (e) { DEV.busy = false; DEV.err = e.message; render(); }
}
// Favoriten mit dem Konto abgleichen (beim Start; nach dem Verbinden gilt die Liste vom Server)
async function syncFavs(serverWins = false) {
  try {
    const srv = await api("/api/favs");
    // nur beim allerersten Abgleich dieses Geräts die alte, lokal gespeicherte Liste hochladen – danach gilt immer der Server
    let first = false; try { first = !localStorage.getItem("rb_favs_up"); localStorage.setItem("rb_favs_up", "1"); } catch {}
    if (first && !serverWins && !srv.length && FAVS.length) { await api("/api/favs", { method: "PUT", body: FAVS }); return false; }
    const ch = JSON.stringify(srv) !== JSON.stringify(FAVS);
    FAVS = srv; try { localStorage.setItem("rb_favs", JSON.stringify(FAVS)); } catch {}
    return ch;
  } catch {}
}

// Installieren als App (Android/Chrome/Edge): das Angebot des Browsers merken und später dezent anbieten
let INSTALL = null;
addEventListener("beforeinstallprompt", e => { e.preventDefault(); INSTALL = e; INSTALLED = false; if (view === "home" && !openId) render(); });
addEventListener("appinstalled", () => { INSTALL = null; INSTALLED = true; try { localStorage.setItem("rb_installed", "1"); } catch {} render(); });
// Hinweise (App installieren, Mitteilungen, iPhone): nach „Nicht jetzt“ nach 3 Tagen wieder zeigen
const LATER_MS = 3 * 864e5;
const later = k => { try { return Date.now() < +(localStorage.getItem(`rb_later_${k}`) || 0); } catch { return false; } };
// Auf der Startseite höchstens EIN Hinweis: erst Mitteilungen, danach „Als App installieren“ – jeweils mit „Später“
// Welcher Browser, was geht dort? (Installieren als App, Mitteilungen) – mit passender Anleitung
const UA = navigator.userAgent, isAndroid = /Android/i.test(UA);
const BRANDS = (navigator.userAgentData?.brands || []).map(b => b.brand).join(" ");
const BROWSER = /DuckDuckGo|Ddg\//i.test(UA + BRANDS) ? "DuckDuckGo" : /SamsungBrowser/i.test(UA) ? "Samsung Internet" : /EdgA?\/|EdgiOS\//.test(UA) ? "Edge" : /OPR\/|Opera/i.test(UA) ? "Opera"
  : /Firefox|FxiOS/i.test(UA) ? "Firefox" : navigator.brave ? "Brave" : /CriOS/.test(UA) ? "Chrome" : /Chrome\//.test(UA) ? "Chrome" : /Safari/.test(UA) ? "Safari" : "Browser";
const pushPossible = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
const BNAME = () => (BROWSER === "Chrome" && !pushPossible() ? "diesem Browser" : BROWSER);   // z. B. DuckDuckGo gibt sich als Chrome aus
// Andere Browser zum Öffnen (Android): Firefox, Samsung Internet, Edge, Chrome – wer kein Chrome will, hat Auswahl
const OPENERS = [["Firefox", "org.mozilla.firefox"], ["Samsung Internet", "com.sec.android.app.sbrowser"], ["Edge", "com.microsoft.emmx"], ["Chrome", "com.android.chrome"]];
const openIn = pkg => `intent://${location.host}/#Intent;scheme=https;package=${pkg};S.browser_fallback_url=${encodeURIComponent(`https://play.google.com/store/apps/details?id=${pkg}`)};end`;
const openerBtns = cls => (isAndroid ? OPENERS.filter(([n]) => n !== BNAME()).map(([n, pkg]) => `<a class="${cls}" href="${openIn(pkg)}" style="text-decoration:none">${n}</a>`).join("") : "");
// iPhone: Mitteilungen nur in der installierten App; sonst geht es, wenn der Browser Push kann
const pushHere = () => (isIOS ? standalone && pushPossible() : pushPossible() && !(BROWSER === "DuckDuckGo" && !standalone));
const pushState = () => (!pushHere() ? "none" : Notification.permission === "granted" && localStorage.getItem("rb_push") === "1" ? "on" : Notification.permission === "denied" ? "blocked" : "off");
// ohne Push und ohne echte App-Installation (z. B. DuckDuckGo auf Android): lieber in Chrome öffnen
const weakBrowser = () => !isIOS && !standalone && (!pushPossible() || BROWSER === "DuckDuckGo");
// ---------- Als App installieren: wo es geht mit einem Tipp, sonst drei kurze Schritte mit Bildchen (Peter 19.12.) ----------
const SHARE_IC = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 14V3M8 7l4-4 4 4"/><path d="M8 10H6v11h12V10h-2"/></svg>`;
const ADDHOME_IC = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.5v7M8.5 12h7"/></svg>`;
async function promptInstall() {
  const e = INSTALL; if (!e) return false; INSTALL = null; e.prompt();
  const r = await e.userChoice.catch(() => null); if (r?.outcome === "accepted") { try { localStorage.setItem("rb_installed", "1"); } catch {} }
  render(); return true;
}
// Schon installiert? (Chrome/Android meldet das über related_applications im Manifest) – dann kein „Installieren“ mehr anbieten
let INSTALLED = (() => { try { return localStorage.getItem("rb_installed") === "1"; } catch { return false; } })();
if (!standalone && navigator.getInstalledRelatedApps) navigator.getInstalledRelatedApps().then(a => { if (a.length && !INSTALLED && !INSTALL) { INSTALLED = true; try { localStorage.setItem("rb_installed", "1"); } catch {} if (view === "home" && !openId) render(); } }).catch(() => {});   // „nicht installiert“ zeigt nur beforeinstallprompt sicher an
async function doInstall() {
  funnel("inst_tap");
  const lb = $app.querySelector("[data-finstall] .inst-go"), txt = lb?.textContent;
  if (!INSTALL && !isIOS && !INAPP) { if (lb) lb.textContent = "Moment …";   // sofort sichtbar, dass der Tipp ankam (Testrunde 23.12.)
    for (let i = 0; i < 6 && !INSTALL; i++) await new Promise(r => setTimeout(r, 250)); if (lb) lb.textContent = txt; }   // Chrome meldet sich manchmal erst nach dem Laden
  if (await promptInstall()) return;   // Chrome, Edge, Samsung … : der Browser fragt direkt
  if (isIOS && !INAPP && hasSomething()) return iosGuide();   // Fahrten schon da: Anleitung mit Code zum Mitnehmen
  if (INAPP && (isAndroid || isIOS)) {   // Instagram & Co.: erst in den richtigen Browser springen, dort geht es weiter
    funnel("inst_handoff");
    location.href = isAndroid ? `intent://${location.host}/?app=1#Intent;scheme=https;package=com.android.chrome;end` : `x-safari-https://${location.host}/?app=1`;
    return setTimeout(() => { if (document.visibilityState === "visible") installSheet(); }, 1500);   // Sprung hat nicht geklappt → Schritte zeigen
  }
  installSheet();
}
function installSheet() {
  const step = (n, html) => `<li><span class="is-n">${n}</span><span>${html}</span></li>`;
  const steps = INAPP && isIOS ? [`Oben rechts auf <b>⋯</b> tippen`, `<b>„In externem Browser öffnen“</b>`, `In Safari: ${SHARE_IC} <b>Teilen</b> → <b>„Zum Home-Bildschirm“</b>`]
    : INAPP ? [`Oben rechts auf <b>⋮</b> tippen`, `<b>„In Chrome öffnen“</b> bzw. „Im Browser öffnen“`, `Dort unten auf <b>„Installieren“</b> tippen`]
    : isIOS ? [`${SHARE_IC} <b>Teilen</b> tippen – ${BROWSER === "Safari" ? "unten (oder erst auf <b>⋯</b>)" : "oben in der Adresszeile"}`, `${ADDHOME_IC} <b>„Zum Home-Bildschirm“</b> – evtl. etwas nach unten wischen`, `<b>„Hinzufügen“</b> – fertig`]
    : isAndroid && BROWSER === "Chrome" ? [`Oben rechts auf <b>⋮</b> tippen`, `<b>„App installieren“</b> bzw. „Zum Startbildschirm hinzufügen“`, `<b>„Installieren“</b> – fertig`]
    : null;
  return new Promise(res => {
    const w = document.createElement("div"); w.className = "dlg-wrap";
    w.innerHTML = `<div class="dlg inst-sheet" role="dialog" aria-modal="true" aria-label="Als App installieren">
      <div class="is-head"><img src="/icon-192.png" alt="" width="52" height="52"><div><h2>Umstiegsheld als App</h2><p class="small">Ein Tipp aufs Symbol, und du bist in deiner Fahrt. Warnt dich auch bei gesperrtem Handy. Ohne App-Store, kostenlos.</p></div></div>
      ${steps ? `<p class="is-k">So geht's – 20 Sekunden:</p><ol class="is-steps">${steps.map((h, i) => step(i + 1, h)).join("")}</ol>` : `<p>${installHow()}</p>`}
      ${isAndroid && !INAPP ? `<p class="small muted">Steht im Menü „App öffnen“ statt „Installieren“, ist Umstiegsheld schon installiert – dann einfach das Symbol auf dem Startbildschirm nehmen.</p>` : ""}
      ${INAPP ? `<p class="small muted">Klappt das nicht: <button class="link small" data-iscopy>Link kopieren</button> und in ${isIOS ? "Safari" : "Chrome"} einfügen.</p>` : ""}
      <div class="dlg-btns"><button class="btn" data-no>Alles klar</button></div></div>`;
    const done = () => { w.remove(); res(); };
    w.addEventListener("click", e => { if (e.target === w || e.target.closest("[data-no]")) done(); });
    w.querySelector("[data-iscopy]")?.addEventListener("click", async e => { try { await navigator.clipboard.writeText(`https://${location.host}/?app=1`); e.currentTarget.textContent = "Kopiert ✓"; } catch { alert("Adresse: umstiegsheld.de"); } });
    document.body.appendChild(w);
  });
}
// Aus Instagram & Co. hergesprungen (?app=1): gleich weitermachen – Knopf „Jetzt installieren“ (der Browser braucht einen Tipp)
function installArrival() {
  if (!new URLSearchParams(location.search).has("app")) return;
  try { history.replaceState(null, "", location.pathname); } catch {}
  if (standalone) return;
  const show = () => (INSTALL ? ask("Fast geschafft\n\nNoch ein Tipp, dann ist Umstiegsheld als App auf deinem Handy.", { ok: "Jetzt installieren", cancel: "Später" }).then(y => y && promptInstall()) : installSheet());
  if (INSTALL || isIOS) return show();
  let waited = 0; const t = setInterval(() => { waited += 250; if (INSTALL || waited >= 3000) { clearInterval(t); show(); } }, 250);
}
function installHow() {
  if (INAPP) return `Das geht im ${esc(INAPP)}-Browser nicht: oben rechts auf „${isIOS ? "⋯" : "⋮"}“ tippen → „Im Browser öffnen“, dann dort installieren.`;
  if (isIOS) return `${BROWSER === "Safari" ? "Unten" : "Im Browser"} auf „Teilen“ <span aria-hidden="true">⬆︎</span> tippen → „Zum Home-Bildschirm“ → „Hinzufügen“. Danach Umstiegsheld über das neue Symbol öffnen.`;
  if (BROWSER === "Samsung Internet") return "Unten auf das Menü ☰ tippen → „Seite hinzufügen zu“ → „Startbildschirm“ (oder das ⬇︎-Symbol in der Adresszeile). Danach über das neue Symbol öffnen.";
  if (BROWSER === "Firefox") return "Auf das Menü ⋮ tippen (je nach Einstellung oben oder unten rechts) → „Installieren“ bzw. „Zum Startbildschirm hinzufügen“. Danach über das neue Symbol öffnen.";
  if (BROWSER === "Edge" && isAndroid) return "Unten auf das Menü ☰ bzw. „…“ tippen → „Zum Telefon hinzufügen“ bzw. „App installieren“. Danach über das neue Symbol öffnen.";
  if (BROWSER === "Edge") return "Oben rechts auf „…“ klicken → „Apps“ → „Diese Website als App installieren“ – oder in der Adresszeile auf das Symbol „App verfügbar“.";
  if (isAndroid) return "Oben rechts auf ⋮ tippen → „App installieren“ bzw. „Zum Startbildschirm hinzufügen“. Danach über das neue Symbol öffnen.";
  return "In der Adresszeile rechts auf das Symbol „App installieren“ (Monitor mit Pfeil) klicken – oder im Menü ⋮ → „Umstiegsheld installieren“.";
}
// Blockierte Mitteilungen erlauben: immer genau drei Schritte, dazu ein kleines Bild, wo man zuerst tippt (Testrunde 23.12., Annelie)
function unblockSteps() {
  if (isIOS) return ["app", "Die iPhone-Einstellungen öffnen und auf „Mitteilungen“ tippen.", "In der Liste „Umstiegsheld“ antippen.", "„Mitteilungen erlauben“ einschalten."];
  if (standalone && isAndroid) return ["app", "Auf dem Startbildschirm lange auf das Umstiegsheld-Symbol drücken.", "„App-Info“ oder ⓘ antippen, dann „Benachrichtigungen“.", "Den Schalter einschalten."];
  if (BROWSER === "Samsung Internet") return ["menu", "Unten auf das Menü ☰ tippen, dann auf „Einstellungen“.", "„Benachrichtigungen“ antippen.", "Bei umstiegsheld.de den Schalter einschalten."];
  if (BROWSER === "Firefox") return ["bar", "Links neben der Adresse auf das Schloss tippen.", "„Benachrichtigung“ antippen.", "„Erlauben“ wählen und die Seite neu laden."];
  return ["bar", "Links neben der Adresse auf das kleine Symbol tippen (Schloss oder zwei Regler).", "„Berechtigungen“ antippen, dann „Benachrichtigungen“.", "„Zulassen“ wählen und die Seite neu laden."];
}
function unblockPic(k) {
  const ring = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="var(--risk)" stroke-width="3"/>`, svg = (label, body) => `<svg class="ub-pic" viewBox="0 0 280 76" role="img" aria-label="${label}">${body}</svg>`;
  if (k === "bar") return svg("Adresszeile des Browsers, das Symbol links neben der Adresse ist eingekreist", `<rect x="6" y="16" width="268" height="44" rx="22" fill="var(--bg)" stroke="var(--line)" stroke-width="1.5"/>
    <g stroke="var(--ink)" stroke-width="2" stroke-linecap="round" fill="var(--card)"><path d="M23 33h18M23 43h18"/><circle cx="36" cy="33" r="3"/><circle cx="28" cy="43" r="3"/></g>${ring(32, 38, 19)}<text x="62" y="44" font-size="16" fill="var(--ink)">umstiegsheld.de</text>`);
  if (k === "menu") return svg("Untere Leiste des Browsers, das Menü rechts ist eingekreist", `<rect x="6" y="16" width="268" height="44" rx="10" fill="var(--bg)" stroke="var(--line)" stroke-width="1.5"/>
    <g stroke="var(--muted)" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M42 31l-7 7 7 7M96 31l7 7-7 7M150 45V36l9-7 9 7v9z"/></g><path d="M236 31h18M236 38h18M236 45h18" stroke="var(--ink)" stroke-width="2.5" stroke-linecap="round"/>${ring(245, 38, 19)}`);
  return svg("Symbol von Umstiegsheld", `<image href="/icon.svg" x="116" y="14" width="48" height="48"/>${ring(140, 38, 34)}`);
}
const unblockHtml = () => { const [k, ...s] = unblockSteps(); return `${unblockPic(k)}<ol class="ub-steps">${s.map(x => `<li>${x}</li>`).join("")}</ol>`; };
// Hinweise zu Mitteilungen erst, wenn es etwas zu überwachen gibt (Fahrt, regelmäßige Fahrt, übernommener Link)
const hasSomething = () => trips.length > 0 || ROUTINES.length > 0;
const recHint = () => `<section class="card hint-card"><div class="k">${REC.lost ? "Neuen Code erstellen" : "Fahrten absichern"}</div>
  <p>${REC.lost ? "Weil Geräte verbunden wurden, gilt dein bisheriger Wiederherstellungscode nicht mehr. Erstelle bitte einen neuen." : "Löschst du die Browserdaten oder geht das Handy verloren, wären deine Fahrten weg. Ein Wiederherstellungscode holt alles zurück."}</p>
  <button class="btn small-btn" id="recHint" style="width:auto;margin:10px 0 0">Code erstellen</button><div class="hint-foot"><button class="link small" data-later-hint="rec">Nicht jetzt</button></div></section>`;
// Andere Browser als ordentliches Raster (Android: öffnet Umstiegsheld direkt dort)
const browserGrid = () => (isAndroid ? `<div class="br-grid">${openerBtns("btn sec small-btn")}</div>` : `<p class="small" style="margin:6px 0 0">Zum Beispiel in Firefox, Edge oder Chrome.</p>`);
function hintCard() {
  if (!hasSomething()) return "";
  const recOr = () => { loadRec(); return REC.has === false && (REC.lost || !later("rec")) ? recHint() : ""; };   // danach: Fahrten sichern
  if (INAPP && !standalone) return "";   // Instagram-Browser & Co.: die Karte oben sagt schon, was zu tun ist
  if (isIOS && !standalone) return later("ios") ? recOr() : "";   // iPhone-Karte steht schon oben – nur ein Hinweis auf einmal
  if (pushState() === "on") return recOr();
  const foot = k => `<div class="hint-foot"><button class="link small" data-later-hint="${k}">Nicht jetzt</button></div>`;
  // Browser ohne Mitteilungen (z. B. DuckDuckGo): klar sagen, was geht, und andere Browser anbieten
  if (weakBrowser()) return later("weak") ? recOr() : `<section class="card hint-card"><div class="k">Mitteilungen</div>
    <p><b>${esc(BNAME() === "diesem Browser" ? "Dieser Browser" : BNAME())} kann keine Mitteilungen anzeigen.</b> Warnungen siehst du hier, sobald du Umstiegsheld öffnest.</p>
    <p class="small muted" style="margin:8px 0 6px">Für Mitteilungen aufs Handy Umstiegsheld in einem dieser Browser öffnen:</p>${browserGrid()}
    <p class="small muted" style="margin:10px 0 4px">Dort startet Umstiegsheld leer – deine Fahrten nimmst du mit einem Code mit:</p>
    <button class="btn sec small-btn" data-showcode>Code zum Mitnehmen anzeigen</button>${foot("weak")}</section>`;
  // Android & Co.: Mitteilungen gehen auch ohne Installation – also zuerst die, das ist der eigentliche Nutzen (Gerd 19.12.)
  if (!isIOS && pushState() === "off" && !later("push")) { const push = pushCard(); if (push) return push.replace(/<\/div>$/, `${foot("push")}</div>`); }
  // im Browser: danach als App installieren – mit einem Grund statt nur „liegt dann auf dem Startbildschirm“
  const installed = (() => { try { return localStorage.getItem("rb_installed") === "1"; } catch { return false; } })();
  if (!standalone && !installed && !later("install") && (INSTALL || isIOS || isAndroid)) return `<section class="card hint-card"><div class="k">Schneller wieder da</div>
    <p>${isIOS ? "Auf dem iPhone kann ich dich nur warnen, wenn Umstiegsheld auf dem Home-Bildschirm liegt – auch bei gesperrtem Handy. Danach dort die Mitteilungen erlauben." : "Leg Umstiegsheld auf deinen Startbildschirm: ein Tipp, und du bist direkt in deiner Fahrt. Kein App-Store, ohne Anmeldung, belegt fast keinen Speicher."}</p>
    ${INSTALL ? `<button class="btn small-btn" id="installApp">Hinzufügen</button>` : `<p class="small muted" style="margin:6px 0 0">${installHow()}</p>`}${foot("install")}</section>`;
  const push = pushCard();
  return push && !later("push") ? push.replace(/<\/div>$/, `${foot("push")}</div>`) : recOr();
}
// iPhone im Browser mit etwas zu überwachen: deutlich zeigen, wie die App auf den Home-Bildschirm kommt – sonst keine Warnungen.
// Schritte passend zum Browser; der Code zum Mitnehmen der Fahrten steht gleich dabei (die App startet leer).
// Im Instagram-Browser & Co. (Leserin aus dem Rheinland, 17.12.): gleich zu Beginn sagen, wie es in den richtigen Browser geht –
// dort gehen Mitteilungen und „Zum Home-Bildschirm“; was hier angelegt wird, kommt per Code mit
function inAppCard() {
  if (!INAPP || standalone || later("inapp")) return "";
  const br = isIOS ? "Safari" : "Chrome", dots = isIOS ? "⋯" : "⋮";
  return `<section class="card hint-card" data-inapp><div class="k">Du bist im ${esc(INAPP)}-Browser</div>
    <p style="margin:0 0 6px">Hier kann Umstiegsheld dich nicht warnen. Öffne es lieber in ${br}: oben rechts auf <b>${dots}</b> tippen → <b>„Im Browser öffnen“</b> (je nach Version „Im externen Browser öffnen“). Fehlt das, die Adresse umstiegsheld.de in ${br} eintippen.</p>
    ${hasSomething() ? `<p class="small muted" style="margin:0 0 6px">Deine Fahrten nimmst du mit einem Code mit: <button class="link" data-showcode>Code anzeigen</button></p>` : ""}
    <div class="hint-foot"><button class="link small" data-later-hint="inapp">Nicht jetzt</button></div></section>`;
}
function iosCard() {
  if (!isIOS || standalone || !hasSomething() || later("ios") || INAPP) return "";
  const codeOk = DEV.code && Date.parse(DEV.until) > Date.now();
  // offen: ohne Home-Bildschirm gibt es auf iPhone/iPad keine Warnungen – das soll man nicht übersehen
  return `<details class="card ios-card" open><summary><b>📱 Warnungen sind aus:</b> Umstiegsheld auf den Home-Bildschirm legen</summary>
    <p class="small" style="margin-top:8px">Auf iPhone und iPad kommen Warnungen nur, wenn Umstiegsheld als App auf dem Home-Bildschirm liegt. Das dauert eine Minute:</p>
    ${iosSteps(codeOk ? DEV.code : "", DEV.until)}
    ${codeOk ? "" : `<p class="small" style="margin:6px 0 0"><button class="link" data-ioscode>Code zum Mitnehmen anzeigen</button></p>`}
    <div class="hint-foot"><button class="link small" data-later-ios>In 3 Tagen erinnern</button></div></details>`;
}
// Schritte zum Home-Bildschirm (für Karte und Fenster); code: Code zum Mitnehmen der Fahrten in die App (die App startet leer)
function iosSteps(code, until) {
  const saf = BROWSER === "Safari", cr = /^(Chrome|Edge)$/.test(BROWSER), sh = `<span class="ios-share" aria-hidden="true">⬆︎</span>`;
  const s1 = saf ? `Unten auf „Teilen“ ${sh} tippen – bei neuerem iOS zuerst auf „⋯“.` : cr ? `Oben in der Adresszeile auf „Teilen“ ${sh} tippen.` : `Auf „Teilen“ ${sh} tippen.`;
  return `<ol class="ios-steps"><li>${s1}</li>
      <li>„Zum Home-Bildschirm“ wählen (evtl. etwas nach unten scrollen), dann „Hinzufügen“.</li>
      <li>Umstiegsheld über das neue Symbol öffnen und „Mitteilungen einschalten“.</li>
      <li>Deine Fahrten mitnehmen: in der App „Code eingeben“${code ? ` – dein Code: <b class="code-inline">${fmtCode(code)}</b> <span class="small muted">(gilt bis ${hm(until)} Uhr)</span>` : ""}.</li></ol>
    ${INAPP ? `<p class="small" style="margin:8px 0 0"><b>Du bist im ${esc(INAPP)}-Browser:</b> zuerst oben rechts auf „⋯“ → „Im Browser öffnen“ bzw. „Im externen Browser öffnen“, dann diese Schritte in Safari.</p>` : saf ? "" : `<p class="small muted" style="margin:8px 0 0">Fehlt „Zum Home-Bildschirm“ im Teilen-Menü? Dann kann ${BROWSER === "Browser" ? "dieser Browser" : esc(BROWSER)} das nicht – öffne umstiegsheld.de in Safari.</p>`}`;
}
// Gleich nach dem Anlegen auf iPhone/iPad im Browser: ein Fenster, das die Lage ehrlich sagt – mit fertigem Code zum Mitnehmen
async function iosGuide() {
  funnel("ios_guide");
  if (!(DEV.code && Date.parse(DEV.until) > Date.now() + 5 * MIN)) { try { const r = await api("/api/link/start", { method: "POST" }); DEV.code = r.code; DEV.until = r.until; } catch {} }
  return infoDlg("Noch ein Schritt, damit ich dich warnen kann", `<p>Deine Fahrt ist gespeichert. <b>Warnungen aufs ${/iPad/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1) ? "iPad" : "iPhone"} kann ich aber nur schicken, wenn Umstiegsheld auf dem Home-Bildschirm liegt.</b> Im Browser geht das bei Apple nicht. Das dauert eine Minute:</p>
    ${iosSteps(DEV.code, DEV.until)}`);
}
// iPhone in Safari, noch nichts angelegt: zuerst installieren – sonst landen die Fahrten in Safari statt in der App
const iosFirst = () => (isIOS && !standalone && !later("iosfirst") ? `<div class="banner info hint row" style="align-items:center"><span><b>Tipp fürs iPhone:</b> Erst auf den Home-Bildschirm legen – Safari „Teilen“ <span aria-hidden="true">⬆︎</span> → „Zum Home-Bildschirm“ – und Umstiegsheld von dort öffnen.
  Nur dann bekommst du Mitteilungen, und deine Fahrten liegen gleich in der App.</span><button class="link small hint-later" data-later-hint="iosfirst">Nicht jetzt</button></div>` : "");
function bindHints() {
  $app.querySelector("[data-ioscode]")?.addEventListener("click", async () => { try { const r = await api("/api/link/start", { method: "POST" }); DEV.code = r.code; DEV.until = r.until; render(); } catch (e) { alert(e.message); } });
  $app.querySelector("[data-ioscopy]")?.addEventListener("click", async e => { try { await navigator.clipboard.writeText("https://umstiegsheld.de/"); e.currentTarget.textContent = "Kopiert – in Safari einfügen"; } catch { prompt("Diesen Link in Safari öffnen:", "https://umstiegsheld.de/"); } });
  $app.querySelector("[data-later-ios]")?.addEventListener("click", () => { try { localStorage.setItem("rb_later_ios", String(Date.now() + LATER_MS)); } catch {} render(); });
  document.getElementById("recHint")?.addEventListener("click", makeRecovery);
  $app.querySelectorAll("[data-showcode]").forEach(b => b.addEventListener("click", () => { SET_OPEN.add("devices"); go("settings"); setTimeout(() => document.getElementById("devices")?.scrollIntoView({ block: "start" }), 50); }));
  $app.querySelectorAll("[data-later-hint]").forEach(b => b.onclick = () => { try { localStorage.setItem(`rb_later_${b.dataset.laterHint}`, String(Date.now() + LATER_MS)); } catch {} render(); });
  document.getElementById("installApp")?.addEventListener("click", async () => { const e = INSTALL; if (!e) return; INSTALL = null;
    e.prompt(); const r = await e.userChoice.catch(() => null); if (r?.outcome !== "accepted") { try { localStorage.setItem("rb_later_install", String(Date.now() + LATER_MS)); } catch {} } render(); });
}

function pushCard() {
  const ps = pushState();
  if (ps === "on" || (ps === "none" && !isIOS)) return "";
  const perm = "Notification" in window ? Notification.permission : "default";
  if (isIOS && !standalone) return `<div class="banner info hint small row" style="align-items:center"><span><b>Für Mitteilungen unterwegs:</b> In Safari „Teilen“ → „Zum Home-Bildschirm“, dann Umstiegsheld von dort öffnen.
    Die App startet leer – deine Fahrten nimmst du so mit: hier unter Einstellungen „Gerät hinzufügen“, in der App „Code eingeben“.</span><button class="btn sec small-btn" data-go="settings" style="flex:0 0 auto;width:auto;margin:0">Code anzeigen</button></div>`;
  if (perm === "denied") return `<div class="banner info small"><b>Mitteilungen sind blockiert.</b> So erlaubst du sie:${unblockHtml()}</div>`;
  return `<div class="banner info push-ask row" style="align-items:center"><span style="flex:3"><b>Bescheid bekommen,</b> wenn dein Bus oder Zug ausfällt oder sich verspätet?</span><button class="btn small-btn" id="pushOn" style="flex:0 0 auto;width:auto;margin:0">Einschalten</button></div>`;
}

let R_SCROLL = null;
function bindCommon() {
  $app.querySelector("[data-reload]")?.addEventListener("click", () => location.reload());
  // angekündigte regelmäßige Fahrt antippen: Serie aufgeklappt mit Erklärung
  $app.querySelectorAll("[data-ropenr]").forEach(b => b.onclick = () => { R_OPEN = R_SCROLL = b.dataset.ropenr; go("routines"); });
  $app.querySelectorAll("[data-regstart]").forEach(b => b.onclick = () => { startWizard(); W.regIntent = true; W.step = "regsetup";
    W.reg = { name: "", days: [1, 2, 3, 4, 5], kind: "fix", at: "07:30", from: "07:00", to: "08:00", hol: true }; go("add"); });
  $app.querySelectorAll("[data-pick]").forEach(b => b.onclick = async () => { b.disabled = true;
    await api(`/api/trips/${b.dataset.pick}/pick`, { method: "POST" }).catch(e => alert(e.message));
    flash = "Alles klar – ich überwache diese Fahrt und melde mich, wenn etwas nicht klappt."; await loadTrips().catch(() => {}); render(); scrollTo(0, 0); });
  $app.querySelectorAll("[data-unpick]").forEach(b => b.onclick = async () => { b.disabled = true;
    await api(`/api/trips/${b.dataset.unpick}/pick`, { method: "DELETE" }).catch(e => alert(e.message)); await loadTrips().catch(() => {}); render(); });
  $app.querySelectorAll("[data-winprev]").forEach(b => b.onclick = async () => { b.disabled = true;
    await api(`/api/trips/${b.dataset.winprev}/pick`, { method: "POST", body: { prev: true } }).catch(e => alert(e.message)); flash = "Alles klar – ich überwache wieder die Fahrt, in der du sitzt."; await loadTrips().catch(() => {}); render(); });
  $app.querySelectorAll("[data-linkjoin]").forEach(b => b.onclick = () => { DEV.join = true; DEV.err = ""; go("settings"); setTimeout(() => { document.getElementById("devices")?.scrollIntoView({ block: "center" }); document.getElementById("devIn")?.focus(); }, 80); });
  $app.querySelectorAll("[data-del]").forEach(b => b.onclick = async () => {
    const tt = trips.find(x => x.id === b.dataset.del), r = tt?.routine && ROUTINES.find(x => x.id === tt.routine);
    if (r) {   // regelmäßige Fahrt: nur diese oder die ganze Serie?
      const a = await ask(`Was möchtest du löschen?\n\n„${r.name}“ ist eine regelmäßige Fahrt. „Nur diese Fahrt“ setzt diesen Tag aus, danach geht es normal weiter.`, { ok: "Nur diese Fahrt", alt: "Alle Fahrten", danger: false });
      if (!a) return;
      if (a === "alt") { if (!(await ask(`„${r.name}“ ganz löschen?\n\nEs werden keine neuen Fahrten mehr angelegt.`, { ok: "Alle löschen", danger: true }))) return;
        await api(`/api/routines/${r.id}`, { method: "DELETE", body: { endTrips: true } }).catch(e => alert(e.message)); ROUTINES = await api("/api/routines").catch(() => ROUTINES);
        flash = `„${r.name}“ gelöscht.`; openId = null; sheetId = null; await loadTrips().catch(() => {}); render(); scrollTo(0, 0); return; }
    } else if (tt?.follow === true) { if (!(await ask("Nicht mehr mitverfolgen?\n\nDu bekommst zu dieser Fahrt keine Mitteilungen mehr. Die reisende Person merkt davon nichts.", { ok: "Nicht mehr mitverfolgen", danger: true }))) return; }
    else if ("end" in b.dataset) { if (!(await ask("Fahrt beenden?\n\nIch überwache sie dann nicht mehr. Wie du weiterkommst, klärst du selbst.", { ok: "Beenden" }))) return; }
    else if (!(await ask("Fahrt löschen?\n\nSie wird nicht mehr überwacht und verschwindet aus der Liste.", { ok: "Löschen", danger: true }))) return;
    let okDel = true; await api(`/api/trips/${b.dataset.del}`, { method: "DELETE" }).catch(e => { okDel = false; alert(e.message); });
    if (okDel) flash = tt?.follow === true ? "Du verfolgst die Fahrt nicht mehr mit." : "end" in b.dataset ? "Fahrt beendet." : "Fahrt gelöscht.";
    openId = null; sheetId = null; await loadTrips().catch(() => {}); render(); scrollTo(0, 0);
  });
  $app.querySelectorAll("[data-adopt]").forEach(b => b.onclick = async () => {
    const [id, k, idx, src] = b.dataset.adopt.split("|"), t = trips.find(x => x.id === id);
    if (src === "win") {   // Zeitfenster: einfach wählen, ohne Rückfrage
      b.disabled = true; b.textContent = "Wird übernommen …";
      await api(`/api/trips/${id}/adopt`, { method: "POST", body: { win: true, idx: +idx } }).catch(e => alert(e.message));
      flash = "Alles klar – ich überwache diese Fahrt und melde mich, wenn etwas nicht klappt."; await loadTrips().catch(() => {}); render(); scrollTo(0, 0); return;
    }
    const zbWarn = t && t.ticket === "spar" && !t.zbLifted && b.dataset.zb ? "\n\nAchtung Sparpreis: Das ist ein anderer Fernzug. Er gilt erst, wenn die Zugbindung aufgehoben ist – sonst kann ein neues Ticket fällig werden." : "";
    // Der Knopf selbst ist die Entscheidung (Mara-Test: doppelte Rückfrage verunsichert) – nachfragen nur noch beim Sparpreis; zurück geht immer
    if (zbWarn && !(await ask(`Diese Verbindung nehmen?\n\n${b.dataset.adoptText}${zbWarn}\n\nEs wird nichts gebucht. Du kannst jederzeit zurück zum alten Plan.`, { ok: "Nehmen" }))) return;
    b.disabled = true; b.textContent = "Wird umgestellt …";
    const ok = await api(`/api/trips/${id}/adopt`, { method: "POST", body: { k: +k, idx: +idx, here: src === "here", sos: src === "sos" } }).then(() => true).catch(e => { alert(e.message); return false; });
    // gewählt: aufgeklappte Möglichkeiten schließen und oben die neue Verbindung zeigen
    if (ok) { openCmp = null; flash = "Alles klar – ich überwache jetzt diese Verbindung."; if (src === "here") trips = trips.map(x => (x.id === id ? { ...x, here: null } : x)); }
    await loadTrips().catch(() => {}); render(); if (ok) scrollTo(0, 0);
  });
  $app.querySelectorAll("[data-missed]").forEach(b => b.onclick = async () => {
    const [id, i] = b.dataset.missed.split("|");
    if (!b.closest(".seg-info") && !(await ask("Nicht eingestiegen?\n\nIch suche dir sofort die nächsten Verbindungen ab deiner Einstiegs-Haltestelle.", { ok: "Neu suchen" }))) return;
    hereBusy = id; render();
    try { const v = await api(`/api/trips/${id}/missed`, { method: "POST", body: { i: +i } }); trips = trips.map(x => (x.id === id ? v : x)); } catch (e) { await searchSlow(id, e); }
    hereBusy = null; render(); scrollTo(0, 0);
  });
  $app.querySelectorAll("[data-caughtok]").forEach(b => b.onclick = () => {
    const t = trips.find(x => x.id === b.dataset.caughtok); if (!t) return;
    CAUGHT.add(caughtKey(t)); try { localStorage.setItem("rb_caught", JSON.stringify([...CAUGHT].slice(-30))); } catch {}
    render();
  });
  $app.querySelectorAll("[data-pastopen]").forEach(b => b.onclick = () => { PAST_OPEN.add(b.dataset.pastopen); render(); });
  $app.querySelectorAll("[data-check]").forEach(b => b.onclick = async () => {
    const id = b.dataset.check; CHECK_BUSY = id; render();
    try { const v = await api(`/api/trips/${id}/check`, { method: "POST", body: {} }); trips = trips.map(x => (x.id === id ? v : x)); }
    catch (e) { flash = e.message; }
    CHECK_BUSY = null; render();
  });
  $app.querySelectorAll("[data-othertrain]").forEach(b => b.onclick = () => { const t = trips.find(x => x.id === b.dataset.othertrain); if (!t) return;
    uiev(b.classList.contains("btn") ? "ot_away" : b.closest("[data-lostan]") ? "ot_link" : "ot_off"); otherTrain(t); });
  $app.querySelectorAll("[data-stay]").forEach(b => b.onclick = async () => {
    const [id, i] = b.dataset.stay.split("|"); b.disabled = true;
    try { const v = await api(`/api/trips/${id}/stay`, { method: "POST", body: { i: +i } }); trips = trips.map(x => (x.id === id ? v : x));
      flash = "Alles klar – du bleibst drin. Ich rechne wie geplant weiter."; } catch (e) { flash = e.message; }
    render();
  });
  $app.querySelectorAll("[data-overshot]").forEach(b => b.onclick = async () => {
    const [id, i] = b.dataset.overshot.split("|");
    b.disabled = true; b.textContent = "Suche ab dem nächsten Halt …";
    try { const v = await api(`/api/trips/${id}/overshot`, { method: "POST", body: { i: +i } }); trips = trips.map(x => (x.id === id ? v : x));
      if (v.picked) flash = `Alles klar – weiter ab ${dot(cleanStop(v.picked.at))} Die Anschlüsse danach habe ich angepasst.`; }
    catch (e) {   // ab dem nächsten Halt nichts gefunden: gleich ab dem Standort suchen (fragt einmal nach dem Standort)
      if (await ask(`${e.message.replace(/ Tipp auf.*$/, "")}\n\nAb deinem Standort suchen?`, { ok: "Ab Standort suchen" })) { const x = document.createElement("button"); x.dataset.here = id; x.dataset.mode = "now"; x.dataset.woanders = "1"; return hereClick(x); } }
    render(); scrollTo(0, 0);
  });
  $app.querySelectorAll("[data-missnext]").forEach(b => b.onclick = async () => {
    const [id, i] = b.dataset.missnext.split("|"), t = trips.find(x => x.id === id);
    if (t) { CAUGHT.add(caughtKey(t)); try { localStorage.setItem("rb_caught", JSON.stringify([...CAUGHT].slice(-30))); } catch {} }
    b.disabled = true; b.textContent = "Wird umgestellt …";
    try { const v = await api(`/api/trips/${id}/missed`, { method: "POST", body: { i: +i, pick: true } }); trips = trips.map(x => (x.id === id ? v : x));
      if (v.picked) flash = `Alles klar – jetzt ${v.picked.label} um ${hm(v.picked.dep)}. Die Anschlüsse danach habe ich angepasst.`; }
    catch (e) { await searchSlow(id, e); }
    render(); scrollTo(0, 0);
  });
  $app.querySelectorAll("[data-caught]").forEach(b => b.onclick = async () => {
    const id = b.dataset.caught; b.disabled = true;
    try { const v = await api(`/api/trips/${id}/missed`, { method: "DELETE" }); trips = trips.map(x => (x.id === id ? v : x)); } catch (e) { alert(e.message); }
    render();
  });
  // SOS: Standort versuchen (höchstens 8 Sek.), sonst ohne – Suche läuft so oder so
  $app.querySelectorAll("[data-lsretry]").forEach(b => b.onclick = e => { e.preventDefault(); LEGSTOPS.delete(b.dataset.lsretry); render(); });
  $app.querySelectorAll("[data-exitat]").forEach(b => b.onclick = async () => {
    const [id, ...rest] = b.dataset.exitat.split("|"), at = rest.join("|");
    if (!(await ask(`In ${cleanStop(at)} aussteigen?\n\nIch suche dir den Weg ab dort.`, { ok: "Ja, suchen" }))) return;
    sosBusy = id; OPT_OPEN = id; render(); scrollTo(0, 0);
    try { const v = await api(`/api/trips/${id}/sos`, { method: "POST", body: { at } }); trips = trips.map(x => (x.id === id ? v : x)); } catch (e) { alert(e.message); }
    sosBusy = null; render();
  });
  $app.querySelectorAll("[data-sos]").forEach(b => b.onclick = () => {
    const id = b.dataset.sos; sosBusy = id; render(); scrollTo(0, 0);
    const go = async pos => {
      try { const v = await api(`/api/trips/${id}/sos`, { method: "POST", body: pos ? { lat: pos.coords.latitude, lon: pos.coords.longitude } : {} }); trips = trips.map(x => (x.id === id ? v : x)); }
      catch (e) { alert(e.message); }
      sosBusy = null; render();
    };
    if (!navigator.geolocation) return go(null);
    navigator.geolocation.getCurrentPosition(go, () => go(null), { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 });
  });
  $app.querySelectorAll("[data-optx]").forEach(b => b.onclick = () => { OPT_OPEN = null; render(); });
  $app.querySelectorAll("[data-pbclose]").forEach(b => b.onclick = async () => {   // ein ✕ schließt alles: Plan B, Suche ab Zug, eigene Suche
    const id = b.dataset.pbclose, x = trips.find(y => y.id === id); OPT_OPEN = null;
    trips = trips.map(y => (y.id === id ? { ...y, sos: null, here: null } : y)); render();
    if (x?.sos) api(`/api/trips/${id}/sos`, { method: "DELETE" }).catch(() => {});
    if (x?.here) api(`/api/trips/${id}/here`, { method: "DELETE" }).catch(() => {});
  });
  $app.querySelectorAll("[data-sosx]").forEach(b => b.onclick = async () => {
    const id = b.dataset.sosx; OPT_OPEN = null;
    trips = trips.map(x => (x.id === id ? { ...x, sos: null } : x)); render();
    await api(`/api/trips/${id}/sos`, { method: "DELETE" }).catch(() => {});
  });
  $app.querySelectorAll("[data-hide]").forEach(b => b.onclick = async () => {
    const id = b.dataset.hide; OPT_OPEN = null;
    trips = trips.map(x => (x.id === id ? { ...x, here: null } : x)); render();
    await api(`/api/trips/${id}/here`, { method: "DELETE" }).catch(() => {});
  });
  $app.querySelectorAll("[data-here]").forEach(b => b.onclick = () => hereClick(b));
  async function hereClick(b) {
    const id = b.dataset.here;
    if (b.dataset.woanders) { OPT_OPEN = id; PB_FULL = null; }   // Ergebnis als ein Vorschlag („So geht es weiter“), nicht als Liste
    if (b.dataset.mode === "start" || b.dataset.mode === "next") {     // ab dem Start der Reise – ohne Standort
      hereBusy = id; render();
      try { const v = await api(`/api/trips/${id}/here`, { method: "POST", body: { mode: b.dataset.mode } }); trips = trips.map(x => (x.id === id ? v : x)); } catch (e) { await searchSlow(id, e); }
      hereBusy = null; return render();
    }
    if (!navigator.geolocation) { if (b.dataset.woanders) OPT_OPEN = null; render(); return alert("Dein Gerät gibt keinen Standort heraus."); }
    if (b.dataset.woanders) {   // Morgentest 29.12.: vor der Browser-Frage kurz sagen, wofür der Standort gebraucht wird
      let st = ""; try { st = (await navigator.permissions?.query({ name: "geolocation" }))?.state || ""; } catch {}
      if (st === "prompt" && !(await ask("Dein Standort für die Suche\n\nUm den besten Weg ab dort zu finden, wo du gerade bist, fragt dein Browser gleich nach deinem Standort. Ich nutze ihn nur für diese Suche.", { ok: "Weiter" }))) { OPT_OPEN = null; return render(); }
    }
    hereBusy = id; render();
    navigator.geolocation.getCurrentPosition(async pos => {
      try { const v = await api(`/api/trips/${id}/here`, { method: "POST", body: { lat: pos.coords.latitude, lon: pos.coords.longitude, mode: b.dataset.mode || "trip" } }); trips = trips.map(x => (x.id === id ? v : x)); }
      catch (e) { await searchSlow(id, e); }
      hereBusy = null; render();
    }, err => { hereBusy = null; if (b.dataset.woanders) OPT_OPEN = null; render(); alert(err.code === 1 ? "Ohne Erlaubnis für den Standort kann ich nicht ab hier suchen. Du kannst sie in den Browser-Einstellungen erteilen – oder unter „Plan B“ ab einem Halt suchen." : "Standort gerade nicht verfügbar. Bitte gleich noch einmal versuchen."); },
    { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
  }
  { const st = trips.find(x => x.id === openId && hereStale(x) && hereBusy !== x.id);   // veralteter „nächster Halt“: einmal automatisch neu suchen
    if (st && HERE_AUTO !== `${st.id}|${st.here.at}`) { HERE_AUTO = `${st.id}|${st.here.at}`; setTimeout(() => hereClick({ dataset: { here: st.id, mode: "next" } }), 0); } }
  $app.querySelectorAll("[data-undo]").forEach(b => b.onclick = async () => {
    const first = b.dataset.first === "1";
    if (!confirm(b.dataset.back ? "Zurück zum alten Weg?" : first ? "Zurück zur ursprünglichen Verbindung? Alle Wechsel dazwischen werden verworfen." : "Den letzten Wechsel zurücknehmen?")) return;
    b.disabled = true;
    const ok = await api(`/api/trips/${b.dataset.undo}/undo`, { method: "POST", body: first ? { first: true } : {} }).then(() => true).catch(e => (alert(e.message), false));
    if (ok) flash = first ? "Dein ursprünglicher Plan gilt wieder." : "Der vorherige Plan gilt wieder.";
    await loadTrips().catch(() => {}); render();
  });
  const p = document.getElementById("pushOn");
  if (p) p.onclick = () => enablePush().then(render).catch(pushFail);
  $app.querySelector("[data-pushlater]")?.addEventListener("click", e => { PUSH_LATER.add(e.currentTarget.dataset.pushlater); render(); });
  $app.querySelectorAll("[data-pushfix]").forEach(b => b.onclick = () => b.dataset.pushfix === "blocked"
    ? infoDlg("Mitteilungen einschalten", unblockHtml())
    : enablePush().then(() => { flash = "Warnungen sind an – ich melde mich, wenn etwas nicht klappt."; render(); }).catch(pushFail));
}

// ---------- Reise anlegen (Assistent) ----------
// W = { step, legs: [], station, from (Zeit), list, train, error }
// Bestehende Reise ändern: Assistent mit Start, Ziel und Zeit der Reise vorbelegt
// ---------- Fahrt ändern als Bausteine: jede Teilstrecke einzeln früher oder später, auch andere Linien ----------
// Geladen wird erst beim ersten Tippen auf ‹ oder › (Abfahrts- und Ankunftstafel), danach wird nur noch geblättert.
let BLK = null;
let REGIONAL = false; try { REGIONAL = localStorage.getItem("rb_regional") === "1"; } catch {}   // „Nur Nahverkehr“ (gemerkt)
// Feiertage je Bundesland (Morgentest 25.12.: Pendler Mainz–Wiesbaden sah „Feiertage (Berlin)“). Gemerkt: das zuletzt gewählte Land.
const LAENDER = { BW: "Baden-Württemberg", BY: "Bayern", BE: "Berlin", BB: "Brandenburg", HB: "Bremen", HH: "Hamburg", HE: "Hessen",
  MV: "Mecklenburg-Vorpommern", NI: "Niedersachsen", NW: "Nordrhein-Westfalen", RP: "Rheinland-Pfalz", SL: "Saarland", SN: "Sachsen",
  ST: "Sachsen-Anhalt", SH: "Schleswig-Holstein", TH: "Thüringen" };
let LAND = (() => { try { const v = localStorage.getItem("rb_land"); return LAENDER[v] ? v : "BE"; } catch { return "BE"; } })();
const landSel = (attr, cur = LAND) => `<label class="small land-row">Feiertage von <select ${attr} aria-label="Bundesland für die Feiertage">${Object.entries(LAENDER).map(([k, v]) => `<option value="${k}"${k === cur ? " selected" : ""}>${v}</option>`).join("")}</select></label>`;
document.addEventListener("change", e => { const t = e.target; if (t?.matches?.("[data-landpick]") && LAENDER[t.value]) { LAND = t.value; try { localStorage.setItem("rb_land", LAND); } catch {} } });
// Verlassen: gewählte Änderungen nicht stillschweigend verwerfen
async function blkLeave() {
  if (!BLK) return true;
  if (Object.values(BLK.sel).some(v => v != null) && !(await ask("Änderungen verwerfen?\n\nDeine Auswahl wird nicht übernommen.", { ok: "Verwerfen", cancel: "Weiter ändern" }))) return false;
  BLK = null; return true;
}
function openBlocks(t) { BLK = { id: t.id, sel: {}, lists: {}, err: {}, note: {}, loading: null }; scrollTo(0, 0); render(); }
const lk = s => String(s || "").replace(/^(Bus|Tram|STR|Fähre)\s+/i, "").replace(/\s/g, "").toUpperCase();
function bCur(t, i) {
  const L = BLK.lists[i], k = BLK.sel[i], l = t.legs[i];
  if (L && k != null && L[k]) { const o = L[k]; return { label: o.label, mode: o.mode, dep: o.from.plan, arr: o.to.plan, from: o.from.name, to: o.to.name, walk: o.walk || 0, opt: o, changed: true }; }
  return { label: nice(l), mode: l.mode, dep: l.dep.plan, arr: l.arr.plan, from: l.dep.name, to: l.arr.name, walk: t.transfers?.[i]?.walk ?? l.walk ?? 0, changed: false };   // Fußweg wie in der Fahrtansicht
}
const isOrig = (t, i, o) => lk(o.label) === lk(t.legs[i].label) && Math.abs(Date.parse(o.from.plan) - Date.parse(t.legs[i].dep.plan)) < 90e3;
async function bStep(t, i, dir) {
  if (!BLK.lists[i]) {
    BLK.loading = i; BLK.err[i] = ""; render();
    try { BLK.lists[i] = ((await api(`/api/trips/${t.id}/segment`, { method: "POST", body: { i } })).list || []).sort((a, b) => Date.parse(a.from.plan) - Date.parse(b.from.plan)); }
    catch (e) { BLK.err[i] = e.message; }
    if (!BLK) return; BLK.loading = null;
    if (!BLK.lists[i]) return render();
  }
  const L = BLK.lists[i], d = Date.parse(bCur(t, i).dep);
  let p = BLK.sel[i] != null ? BLK.sel[i] : L.findIndex(o => isOrig(t, i, o)), j;
  if (p >= 0) j = p + dir;
  else j = dir > 0 ? L.findIndex(o => Date.parse(o.from.plan) >= d) : L.map(o => Date.parse(o.from.plan) <= d).lastIndexOf(true);
  BLK.note[i] = "";
  if ((j < 0 || j >= L.length) && !BLK.more?.[`${i}${dir}`]) {   // am Rand: eine weitere Seite holen (einmal je Richtung und Stück)
    BLK.more = { ...(BLK.more || {}), [`${i}${dir}`]: true };
    const edge = dir > 0 ? Math.max(...L.map(o => Date.parse(o.from.plan)), d) + MIN : Math.min(...L.map(o => Date.parse(o.from.plan)), d) - 45 * MIN;
    const keep = BLK.sel[i] != null ? L[BLK.sel[i]] : null;
    BLK.loading = i; render();
    try { const add = (await api(`/api/trips/${t.id}/segment`, { method: "POST", body: { i, at: edge } })).list || [];
      const k = o => `${o.label}@${o.from.plan}`, seen = new Set(L.map(k));
      const fresh = add.filter(o => !seen.has(k(o)) && (dir > 0 ? Date.parse(o.from.plan) > d : Date.parse(o.from.plan) < d));
      BLK.lists[i] = [...L, ...fresh].sort((a, b) => Date.parse(a.from.plan) - Date.parse(b.from.plan));
      if (keep) BLK.sel[i] = BLK.lists[i].findIndex(o => k(o) === k(keep));
      BLK.more[`${i}${dir}`] = fresh.length === 0;   // nichts Neues in dieser Richtung: nicht noch einmal fragen
    } catch (e) { BLK.err[i] = e.message; }
    if (!BLK) return; BLK.loading = null;
    return bStep(t, i, dir);
  }
  if (j < 0 || j >= L.length) BLK.note[i] = dir > 0 ? "Später finde ich hier gerade keine Fahrt." : "Früher finde ich hier keine Fahrt mehr.";
  else BLK.sel[i] = isOrig(t, i, L[j]) ? null : j;
  render();
}
function bGap(t, i) {
  // Gleiche Maßstäbe wie die Überwachung: Umstiegszeit gesamt gegen deine eigene Umstiegszeit bzw. die übliche Zeit an diesem Bahnhof (+2 Min.)
  const a = bCur(t, i), b = bCur(t, i + 1), tot = Math.round((Date.parse(b.dep) - Date.parse(a.arr)) / MIN), walk = a.walk || 0, g = tot - walk;
  const own = +t.minT || 0, need = t.transfers?.[i]?.need ?? walk + 3;
  const tight = own ? tot < own : tot < need + 2;
  return { g, tot, walk, own, need, cls: g < 0 ? "bad" : tight ? "warn" : "ok", a, b };
}
function renderBlocks(t) {
  const n = t.legs.length, now = Date.now();
  const rows = t.legs.map((l, i) => {
    const c = bCur(t, i), past = Date.parse(l.dep.plan) < now - MIN && !c.changed, busy = BLK.loading === i;
    const dm = Math.round((Date.parse(c.dep) - Date.parse(l.dep.plan)) / MIN);
    const delta = !c.changed ? "wie bisher" : dm === 0 ? "andere Fahrt, gleiche Zeit" : `${Math.abs(dm)} Min. ${dm < 0 ? "früher" : "später"} als bisher`;
    const other = c.changed && cleanStop(c.to) !== cleanStop(l.arr.name) ? ` · aussteigen: ${esc(cleanStop(c.to))}` : "";
    const fv = c.changed && t.ticket === "spar" && isFVc({ label: c.label, mode: c.mode }) ? `<span class="blk-w">Sparpreis gilt nur im gebuchten Zug</span>` : "";
    const msg = BLK.err[i] ? `<span class="blk-w">${esc(BLK.err[i])}</span>` : BLK.note[i] ? `<span class="blk-n">${esc(BLK.note[i])}</span>` : "";
    const arrow = (dir, sym, lab) => past ? `<span class="blk-a"></span>` : `<button class="blk-a" data-bstep="${i}" data-dir="${dir}" aria-label="${lab}"${busy ? " disabled" : ""}>${busy ? `<span class="spinner sm"></span>` : sym}</button>`;
    const block = `<div class="blk-b${c.changed ? " ch" : ""}${past ? " past" : ""}">${arrow(-1, "‹", "früher")}<div class="blk-m"><b>${esc(c.label)} · ${hm(c.dep)}</b><span>${esc(cleanStop(c.from))} → ${esc(cleanStop(c.to))} · an ${hm(c.arr)}</span><span class="blk-d">${past ? "schon gefahren" : delta}${other}</span>${fv}${msg}</div>${arrow(1, "›", "später")}</div>`;
    if (i === n - 1) return block;
    const G = bGap(t, i);
    // gleiche Form wie in der Fahrtansicht: Umstiegszeit gesamt, davon Fußweg, übrig bleibt der Puffer
    const head = `Umstieg ${G.tot} Min.${G.walk ? `, davon ${G.walk} zu Fuß` : ""}`;
    const txt = G.g < 0 ? `${head} – verpasst ${esc(G.b.label)} (${-G.g} Min. zu spät)`
      : G.cls === "warn" ? `${head} – ${G.own ? `weniger als deine Umstiegszeit (${G.own} Min.)` : "knapp"}`
      : head;
    return `${block}<div class="blk-g ${G.cls}"><i aria-hidden="true"></i>${txt}</div>`;
  }).join("");
  const changed = Object.keys(BLK.sel).filter(i => BLK.sel[i] != null);
  const first = bCur(t, 0), last = bCur(t, n - 1), da = Math.round((Date.parse(last.arr) - Date.parse(t.legs[n - 1].arr.plan)) / MIN);
  const miss = t.legs.slice(0, -1).map((_, i) => bGap(t, i)).find(G => G.g < 0);
  const sum = !changed.length ? "" : miss ? `<div class="blk-s bad"><b>So geht es nicht</b><span>Du verpasst den ${esc(miss.b.label)}. Nimm für das rot markierte Stück eine frühere Fahrt – oder verschiebe auch den ${esc(miss.b.label)} mit ›.</span></div>`
    : `<div class="blk-s"><b>Neu: ab ${hm(first.dep)} → an ${hm(last.arr)}</b><span>${da === 0 ? "Ankunft unverändert" : `Ankunft ${Math.abs(da)} Min. ${da < 0 ? "früher" : "später"}`}</span></div>`;
  $app.innerHTML = `${flashBox()}<section class="blk">
    <div class="blk-h"><div><div class="k">Fahrt ändern</div><h2>${esc(cleanStop(t.legs[0].dep.name))} → ${esc(cleanStop(t.legs[n - 1].arr.name))}</h2></div><button class="card-x" data-blkx aria-label="Ändern schließen">✕</button></div>
    <p class="small muted">Tippe bei einem Stück auf ‹ oder ›, um es früher oder später zu nehmen – auch mit einer anderen Linie. Der Rest bleibt, wie er ist.</p>
    <div class="blk-l">${rows}</div>
    ${sum}
    <button class="btn" data-bsave${changed.length && !miss ? "" : ` aria-disabled="true"`}>${!changed.length ? "Noch nichts geändert" : miss ? "Anschluss verpasst – so nicht möglich" : "So übernehmen"}</button>
    <div class="mini-row center"><button class="btn sec mini" data-bstart>${ic("pin", "i-in")} Ich starte woanders</button><button class="btn sec mini" data-bfull>Ganz neu suchen</button></div>
  </section>`;
  $app.querySelector("[data-blkx]").onclick = async () => { if (await blkLeave()) render(); };
  $app.querySelector("[data-bstart]").onclick = async e => { e.currentTarget.disabled = true; BLK = null; await startEdit(t, "start"); };
  $app.querySelectorAll("[data-bstep]").forEach(b => b.onclick = () => bStep(t, +b.dataset.bstep, +b.dataset.dir));
  $app.querySelector("[data-bfull]").onclick = async e => { e.currentTarget.disabled = true; BLK = null; await startEdit(t); };
  $app.querySelector("[data-bsave]").onclick = async e => {
    const btn = e.currentTarget;   // vor dem ersten await merken (danach ist currentTarget leer)
    const ch = Object.keys(BLK.sel).filter(i => BLK.sel[i] != null).map(Number);
    if (!ch.length) return;
    if (t.legs.slice(0, -1).some((_, i) => bGap(t, i).g < 0)) return alert("Mit dieser Wahl erreichst du einen Anschluss nicht.\n\nWähl bitte für das rot markierte Stück eine andere Fahrt.");
    const tight = t.legs.slice(0, -1).map((_, i) => bGap(t, i)).filter(G => G.cls === "warn");
    if (tight.length && !(await ask(`Knapper Umstieg\n\n${tight.map(G => `Zum ${G.b.label} hast du nur ${G.tot} Min.${G.walk ? `, davon ${G.walk} zu Fuß` : ""}${G.own ? ` – deine Umstiegszeit ist ${G.own} Min.` : ""}`).join("\n")}\n\nTrotzdem so übernehmen?`, { ok: "Trotzdem übernehmen", cancel: "Andere Fahrt wählen" }))) return;
    const fv = ch.map(i => bCur(t, i)).filter(c => t.ticket === "spar" && isFVc({ label: c.label, mode: c.mode }));
    if (fv.length && !(await ask(`Achtung Sparpreis\n\nDein Ticket gilt nur für die gebuchten Züge. ${fv.map(c => c.label).join(", ")} geht nur, wenn die Zugbindung aufgehoben ist – sonst brauchst du dafür ein anderes Ticket.`, { ok: "Trotzdem ändern" }))) return;
    const b = btn; b.disabled = true; b.textContent = "Wird geändert …";
    try {
      await api(`/api/trips/${t.id}`, { method: "PUT", body: { replace: Object.fromEntries(ch.map(i => [i, BLK.lists[i][BLK.sel[i]]])), ticket: t.ticket } });
      SHARE_AFTER = t.id;
      flash = t.routine ? "Nur heute geändert – deine regelmäßige Fahrt bleibt, wie sie ist. Ich überwache jetzt die neue Verbindung." : "Fahrt geändert. Ich überwache jetzt die neue Verbindung.";
      BLK = null; await loadTrips().catch(() => {}); render(); scrollTo(0, 0);
    } catch (err) { alert(err.message); b.disabled = false; b.textContent = "So übernehmen"; }
  };
}
async function startEdit(t, mode) {
  const first = t.legs[0].dep, last = t.legs[t.legs.length - 1].arr;
  const st = async s => s.eva ? { eva: s.eva, name: s.name } : s.lat != null ? { eva: "", name: s.name, lat: s.lat, lon: s.lon, stop: true } : (await api(`/api/stations?q=${encodeURIComponent(cleanStop(s.name))}`).catch(() => []))[0] || null;
  const [rFrom, rTo] = await Promise.all([st(first), st(last)]);
  // Meist will man nur ein, zwei Busse früher fahren: gleich die Verbindungen ab ca. 40 Min. vor der bisherigen Abfahrt zeigen
  const ok = rFrom && rTo;
  W = { step: ok ? "conns" : "route", mode: "route", legs: [], station: null, from: Date.now(), list: null, rFrom, rTo, when: Math.max(Date.now(), Date.parse(first.plan) - 40 * MIN), conns: null,
    editId: t.id, editTicket: t.ticket, minT: t.minT || 0, ref: { dep: first.plan, arr: last.plan, trains: t.legs.map(lineKey).join(">"), legs: t.legs.map(l => ({ label: nice(l), lk: lineKey(l), dep: l.dep.plan, arr: l.arr.plan, to: l.arr.name, pl: l.dep.platform || "", apl: l.arr.platform || "", mode: l.mode, at: { eva: l.dep.eva || "", name: l.dep.name, lat: l.dep.lat, lon: l.dep.lon }, arrAt: { eva: l.arr.eva || "", name: l.arr.name, lat: l.arr.lat, lon: l.arr.lon } })) },
    keepSet: (() => { const k = t.legs.findIndex(l => l.must); return k >= 0 && Date.parse(t.legs[k].dep.plan) > Date.now() ? [k] : []; })() };
  // „Ich starte woanders“: gleich zur Eingabe von Start/Ziel, Ziel bleibt; kurzfristig (in den nächsten 3 Std.) ab jetzt
  // Schon unterwegs: Start ist da, wo du jetzt bist (ein Tipp auf „Mein Standort“), das Ziel bleibt vorbelegt und ist änderbar
  if (mode === "now") { W.step = "route"; W.rFrom = null; W.keepSet = []; W.nowNew = true; W.when = Date.now(); W.whenOpen = false; }
  if (mode === "start") { W.step = "route"; W.rFrom = null; W.keepSet = []; W.startNew = true;
    W.when = Date.parse(first.plan) - Date.now() < 3 * 3600e3 ? Date.now() : Date.parse(first.plan); }
  go("add");
}
// „Ich sitze in einer Bahn“ (Thomas 18.12.): Standort → Bahnen, die gerade hier fahren → antippen → ab deren nächstem Halt weiterplanen
// Ohne Standort (oder ohne Treffer) nicht in der Sackgasse enden: weiter über die Abfahrtstafel (Morgentest 24.12.)
async function trainByBoard(why) {
  if (!W || W.regIntent || W.editId) { alert(why); return null; }   // dort gibt es keine Abfahrtstafel
  if (await ask(`${why}\n\nDu kannst deine Bahn auch aus der Abfahrtstafel wählen: Gib den nächsten Halt ein und tipp dort auf deine Bahn.`, { ok: "Zur Abfahrtstafel" }) && W) { W.quick = false; W.mode = "train"; W.step = "station"; W.nearAuto = false; W.error = ""; render(); }
  return null;
}
async function pickTrain() {
  if (!navigator.geolocation) return trainByBoard("Dein Gerät gibt keinen Standort heraus.");
  const pos = await new Promise(res => navigator.geolocation.getCurrentPosition(res, e => res({ err: e }), { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 }));
  if (pos.err) return trainByBoard(pos.err.code === 1 ? "Ohne Standort sehe ich nicht, in welcher Bahn du sitzt." : "Dein Standort ist gerade nicht verfügbar.");
  let list;
  try { list = await api(`/api/trainsnear?lat=${pos.coords.latitude.toFixed(5)}&lon=${pos.coords.longitude.toFixed(5)}`); } catch (e) { alert(e.message); return null; }
  if (!list?.length) uiev("tr_none");
  if (!list?.length) return trainByBoard("Ich finde gerade keine Bahn bei dir.");
  return new Promise(done => {
    const ov = document.createElement("div"); ov.className = "picker"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true"); ov.setAttribute("aria-label", "In welcher Bahn sitzt du?");
    ov.innerHTML = `<div class="pkr-top"><button class="pk-close" data-tclose aria-label="Schließen">${ic("x")}</button><b>In welcher Bahn sitzt du?</b></div>
      <div class="pk-body"><p class="small muted" style="margin:4px 4px 10px">Gerade bei dir unterwegs:</p><ul class="pl-list">${list.map((x, i) => `<li><button class="pk-row" data-tpick="${i}"><span class="pk-ic">${ic(/BUS/i.test(x.mode) ? "bus" : "board")}</span><span class="pk-tx"><b>${esc(x.label)}${x.dir ? ` ${esc(cleanStop(x.dir))}` : ""}</b><small>nächster Halt ${esc(cleanStop(x.next.name))} · ${hm(x.next.rt)}</small></span></button></li>`).join("")}</ul>
      <p class="small muted" style="margin:10px 4px">Deine nicht dabei? Dann such ab der nächsten Haltestelle.</p></div>`;
    const prev = document.body.style.overflow; document.body.style.overflow = "hidden"; document.body.appendChild(ov);
    const close = v => { ov.remove(); document.body.style.overflow = prev; done(v); };
    ov.querySelector("[data-tclose]").onclick = () => close(null);
    ov.querySelectorAll("[data-tpick]").forEach(b => b.onclick = () => { uiev("tr_pick"); close(list[+b.dataset.tpick]); });
  });
}
async function useTrain() {
  const tr = await pickTrain(); if (!tr || !W) return;
  W.inTrain = tr; W.retNote = "";
  W.rFrom = { eva: tr.next.eva || "", name: tr.next.name, area: `in der ${tr.label}`, lat: tr.next.lat, lon: tr.next.lon, stop: true };
  W.when = Math.max(Date.now(), Date.parse(tr.next.rt) - MIN);
  if (W.rTo) { W.conns = null; W.step = "conns"; }
  render();
}
// Aus einer Fahrt heraus: „Ich bin in einer anderen Bahn“ – neue Fahrt zum selben Ziel ab dieser Bahn (die alte endet beim Anlegen von selbst)
async function otherTrain(t) {
  const z = t.legs[t.legs.length - 1], dest = z.walkTo?.lat != null ? { eva: "", name: z.walkTo.name, lat: z.walkTo.lat, lon: z.walkTo.lon } : { eva: z.arr.eva || "", name: z.arr.name, lat: z.arr.lat, lon: z.arr.lon, stop: true };
  startWizard(); W.rTo = dest; go("add");
  await useTrain();
}
// Suche ohne Start/Ziel (Testrunde 19.12., 5 von 6): genau sagen, was fehlt – getippt, aber keinen Vorschlag angetippt ist der häufigste Fall
const SAME_ENDS = "Start und Ziel sind gleich. Bitte eins davon ändern.";
const sameEnds = () => !!W.rFrom && !!W.rTo && pkPlaceKey(W.rFrom) === pkPlaceKey(W.rTo);
function missingEndsMsg() {
  const t = k => (W.typed?.[k] || "").trim();
  const typed = [["rf", "rFrom"], ["rt", "rTo"]].filter(([k, key]) => !W[key] && t(k)).map(([k]) => `„${t(k)}“`);
  if (typed.length) return `${typed.join(" und ")} bitte noch aus der Vorschlagsliste antippen.`;
  return !W.rFrom && !W.rTo ? "Bitte oben Start und Ziel antippen und auswählen." : !W.rFrom ? "Bitte noch den Start („Von“) auswählen." : "Bitte noch das Ziel („Nach“) auswählen.";
}
function startWizard() { primePos(); W = { step: "route", mode: "route", legs: [], station: null, from: Date.now(), list: null, rFrom: null, rTo: null, when: Date.now(), conns: null }; }
const dur = m => (m >= 60 ? `${Math.floor(m / 60)} Std.${m % 60 ? ` ${m % 60} Min.` : ""}` : `${m} Min.`);
// ---------- Datum & Uhrzeit: Schnellwahl + Monatskalender + Uhrzeit ----------
// key: Feld in W ("when" für Von–Nach, "from" für die Abfahrtstafel). W.cal = offener Kalender, W.calM = angezeigter Monat.
const PIN = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true" style="vertical-align:-2px;margin-right:4px"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>`;
const CAL_ICON = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true" style="vertical-align:-3px;margin-right:8px"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>`;
const startOfDay = ms => { const d = new Date(ms); d.setHours(0, 0, 0, 0); return d.getTime(); };
const sameDay = (a, b) => startOfDay(a) === startOfDay(b);
const hhmm = ms => { const d = new Date(ms); return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
function whenPicker(key) {
  const v = W[key], now = Date.now();
  const tn = W.timeNote ? `<div class="banner warnbox small" role="status">${esc(W.timeNote)} <button class="link small" data-q="0">Doch ab jetzt</button></div>` : "";
  const label = sameDay(v, now) ? "Heute" : sameDay(v, now + 864e5) ? "Morgen" : new Date(v).toLocaleDateString("de-DE", { weekday: "short", day: "numeric", month: "short" });
  const quick = [[0, "Jetzt"], [30, "+30 Min."], [60, "+1 Std."], [120, "+2 Std."]];   // kurze Schnellwahl
  let cal = "";
  if (W.cal === key) {
    const m0 = new Date(W.calM || startOfDay(v)); m0.setDate(1); m0.setHours(0, 0, 0, 0);
    const first = (m0.getDay() + 6) % 7, days = new Date(m0.getFullYear(), m0.getMonth() + 1, 0).getDate(), today = startOfDay(now);
    const canPrev = m0.getTime() > today - 31 * 864e5 && new Date(m0.getFullYear(), m0.getMonth(), 0).getTime() >= today;
    const cells = [];
    for (let i = 0; i < first; i++) cells.push(`<span></span>`);
    for (let d = 1; d <= days; d++) {
      const ms = new Date(m0.getFullYear(), m0.getMonth(), d).getTime();
      cells.push(`<button class="cal-d${ms === today ? " today" : ""}${sameDay(ms, v) ? " sel" : ""}" data-day="${ms}" ${ms < today ? "disabled" : ""} aria-label="${new Date(ms).toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long" })}">${d}</button>`);
    }
    cal = `<div class="cal" role="group" aria-label="Kalender">
      <div class="cal-h"><button class="cal-nav" data-calm="-1" ${canPrev ? "" : "disabled"} aria-label="Voriger Monat">‹</button>
        <b>${m0.toLocaleDateString("de-DE", { month: "long", year: "numeric" })}</b>
        <button class="cal-nav" data-calm="1" aria-label="Nächster Monat">›</button></div>
      <div class="cal-g">${["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"].map(x => `<span class="cal-w">${x}</span>`).join("")}${cells.join("")}</div></div>`;
  }
  // nur Tag und Uhrzeit – keine Schnellwahl-Knöpfe (Peter 19.12.)
  return `
    <div class="when-row"><button class="when-day" data-cal aria-expanded="${W.cal === key}">${CAL_ICON}${esc(label)}</button>
      <span class="when-time"><select id="whenH" aria-label="Stunde">${Array.from({ length: 24 }, (_, h) => `<option value="${h}" ${new Date(v).getHours() === h ? "selected" : ""}>${String(h).padStart(2, "0")}</option>`).join("")}</select>
      <b>:</b><select id="whenM" aria-label="Minute">${Array.from({ length: 12 }, (_, i) => i * 5).map(m => `<option value="${m}" ${Math.floor(new Date(v).getMinutes() / 5) * 5 === m ? "selected" : ""}>${String(m).padStart(2, "0")}</option>`).join("")}</select>
</span></div>${tn}${cal}`;
}
function bindWhen(key, changed) {
  const set = ms => { W[key] = ms; changed(); render(); };
  $app.querySelectorAll("[data-q]").forEach(b => b.onclick = () => { W.cal = null; W.timeNote = ""; set(Date.now() + +b.dataset.q * MIN); });
  $app.querySelectorAll("[data-tmode]").forEach(b => b.onclick = () => { W.byArr = b.dataset.tmode === "arr"; W.conns = null; render(); });
  $app.querySelector("[data-regoff]")?.addEventListener("click", () => { REGIONAL = false; try { localStorage.setItem("rb_regional", "0"); } catch {} if (W) W.conns = null; render(); });
  const reg = document.getElementById("onlyReg"); if (reg) reg.onchange = () => { REGIONAL = reg.checked; try { localStorage.setItem("rb_regional", REGIONAL ? "1" : "0"); } catch {} W.conns = null; };
  $app.querySelector("[data-cal]")?.addEventListener("click", () => { W.cal = W.cal === key ? null : key; W.calM = startOfDay(W[key]); render(); });
  const own = sel => [...$app.querySelectorAll(sel)].filter(b => !b.closest(".fav-days"));   // Kalender der Favoriten hat eigene Knöpfe
  own("[data-calm]").forEach(b => b.onclick = () => { const d = new Date(W.calM); d.setDate(1); d.setMonth(d.getMonth() + +b.dataset.calm); W.calM = d.getTime(); render(); });
  own("[data-day]").forEach(b => b.onclick = () => {
    const d = new Date(+b.dataset.day), t = new Date(W[key]); d.setHours(t.getHours(), t.getMinutes());
    W.cal = null; W.timeNote = ""; set(Math.max(d.getTime(), Date.now()));
  });
  const hs = document.getElementById("whenH"), ms = document.getElementById("whenM");
  // Uhrzeit heute schon vorbei (z. B. 07:15 um 22:30)? Dann ist morgen gemeint – und das sage ich dazu
  const onT = () => { const d = new Date(W[key]); d.setHours(+hs.value, +ms.value, 0, 0);
    if (W.timeNote && sameDay(d.getTime(), Date.now() + 864e5)) d.setDate(d.getDate() - 1);   // „morgen“ kam nur von mir: neue Uhrzeit wieder zuerst für heute prüfen
    if (d.getTime() < Date.now() - 5 * MIN && sameDay(d.getTime(), Date.now())) { d.setDate(d.getDate() + 1); W.timeNote = `${hhmm(d.getTime())} Uhr ist heute schon vorbei. Ich suche für morgen, ${new Date(d).toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long" })}.`; } else W.timeNote = "";
    set(d.getTime()); };
  if (hs) { hs.onchange = onT; ms.onchange = onT; }
}
const localInput = ms => { const d = new Date(ms - new Date(ms).getTimezoneOffset() * 60e3); return d.toISOString().slice(0, 16); };

const placeParam = s => (s.eva ? s.eva : `@${(+s.lat).toFixed(5)},${(+s.lon).toFixed(5)}`);

// ---------- Meine Orte: Zuhause, Arbeit, Arzt … (am Konto gespeichert, wie Favoriten) ----------
let PLACES = []; try { PLACES = JSON.parse(localStorage.getItem("rb_places") || "[]"); } catch {}
// Adresssuche ausrichten (wer in München ist, will München – Peter, 16.12.): gewählter Start → Standort, falls schon erlaubt (ohne Rückfrage) →
// gespeicherter Ort bzw. letzte Fahrt → sonst ermittelt der Server grob den Ort des Internetanschlusses (nichts davon wird gespeichert)
let HERE_POS = null;
let POS_BUSY = false;
function primePos(maxAge = 10 * MIN, done) {
  if ((HERE_POS && Date.now() - HERE_POS.at < maxAge) || POS_BUSY) return;
  POS_BUSY = true;
  const end = () => { POS_BUSY = false; };
  navigator.permissions?.query?.({ name: "geolocation" }).then(r => { if (r.state !== "granted") return end();
    navigator.geolocation.getCurrentPosition(p => { HERE_POS = { lat: p.coords.latitude, lon: p.coords.longitude, at: Date.now() }; end(); done?.(); }, end, { enableHighAccuracy: false, timeout: 8000, maximumAge: maxAge }); }).catch(end);
  if (!navigator.permissions?.query) end();
}
// Begleiter aus der Ferne (Peter verfolgt Inas Fahrt Magdeburg → Wien von Berlin aus): Standort über 50 km von der ganzen Strecke –
// dann zählt dein Standort für diese Fahrt nicht: kein „woanders“, keine Wege ab deinem Standort. Mitfahrer sind nie so weit weg.
function farAway(t) {
  const p = HERE_POS && Date.now() - HERE_POS.at < 30 * MIN ? HERE_POS : null; if (!p || !t?.legs?.length) return false;
  const xy = s => ({ x: (s.lon - p.lon) * 111 * Math.cos(p.lat * Math.PI / 180), y: (s.lat - p.lat) * 111 });
  const seg = (a, b) => { const A = xy(a), B = xy(b), dx = B.x - A.x, dy = B.y - A.y, L = dx * dx + dy * dy, u = L ? Math.max(0, Math.min(1, -(A.x * dx + A.y * dy) / L)) : 0; return Math.hypot(A.x + u * dx, A.y + u * dy); };
  let d = Infinity, any = false;
  for (const l of t.legs) { const a = l.dep?.lat != null ? l.dep : null, b = l.arr?.lat != null ? l.arr : null; if (a || b) { any = true; d = Math.min(d, seg(a || b, b || a)); }
    if (l.walkTo?.lat != null) d = Math.min(d, seg(l.walkTo, l.walkTo)); }
  return any && d > 50;
}
const nearQ = () => { const pos = HERE_POS && Date.now() - HERE_POS.at < 30 * MIN ? HERE_POS : null;
  const p = (W?.rFrom?.lat != null && !W.rFrom.here && W.rFrom) || pos || (W?.rFrom?.lat != null && W.rFrom) || PLACES.find(x => x.place?.lat != null)?.place || trips.find(t => t.legs?.[0]?.dep?.lat != null)?.legs[0].dep;
  return `?${p && p.lat != null ? `near=${(+p.lat).toFixed(3)},${(+p.lon).toFixed(3)}` : "near="}`; };
const PL_PRESETS = [["🏠", "Zuhause"], ["💼", "Arbeit"], ["🩺", "Arzt"], ["🏃", "Sport"], ["🛒", "Einkaufen"], ["👪", "Familie"], ["🎓", "Schule/Uni"]];
async function savePlaces(list) {
  PLACES = list; try { localStorage.setItem("rb_places", JSON.stringify(PLACES)); } catch {}
  try { PLACES = await api("/api/places", { method: "PUT", body: list }); localStorage.setItem("rb_places", JSON.stringify(PLACES)); } catch (e) { alert(`Konnte nicht gespeichert werden: ${e.message}`); }
}
// als Start/Ziel: Anzeige mit Symbol, darunter die Adresse
// Morgentest 29.12.: Fahrt von „Oma“ zu „Sport“ behält die eigenen Ortsnamen, auch wenn der Ort direkt an der Haltestelle liegt (dann ohne Fußweg)
function withOwnNames(legs) {
  if (!Array.isArray(legs) || !legs.length || !W || W.mode === "import" || W.mode === "train") return legs;
  const door = p => ({ name: p.name, ...(p.lat != null && p.lon != null ? { lat: p.lat, lon: p.lon } : {}) }), out = legs.map(l => ({ ...l })), z = out.length - 1;
  if (W.rFrom?.myPlace && !out[0].walkFrom?.name) out[0].walkFrom = door(W.rFrom);
  if (W.rTo?.myPlace && !out[z].walkTo?.name) out[z].walkTo = door(W.rTo);
  return out;
}
const placeObj = pl => ({ ...pl.place, name: `${pl.icon} ${pl.name}`, area: pl.place.name + (pl.place.area ? `, ${pl.place.area}` : ""), myPlace: true });
// ---------- Einheitliche Ortsauswahl: Feld (eine Zeile) + Schnellreihe + Auswahlseite ----------
const recentStops = () => { try { return JSON.parse(localStorage.getItem("rb_recent") || "[]"); } catch { return []; } };
function rememberStop(st) {
  if (!st || st.myPlace || st.here || !st.name) return;
  const l = [st, ...recentStops().filter(x => plainStop(x.name) !== plainStop(st.name))].slice(0, 8).map(({ eva, name, lat, lon, stop, area, addr }) => ({ eva, name, lat, lon, stop, area, ...(addr ? { addr: true } : {}) }));
  try { localStorage.setItem("rb_recent", JSON.stringify(l)); } catch {}
}
const plUse = () => { try { return JSON.parse(localStorage.getItem("rb_pluse") || "{}"); } catch { return {}; } };
function countPlace(pl) { const u = plUse(); u[pl.id] = (u[pl.id] || 0) + 1; try { localStorage.setItem("rb_pluse", JSON.stringify(u)); } catch {} }
// meistgenutzte Orte zuerst (bei Gleichstand in der angelegten Reihenfolge)
const topPlaces = (n, skipKey = "") => { const u = plUse(); return PLACES.map((pl, i) => ({ pl, i })).filter(x => x.pl.place && pkPlaceKey(placeObj(x.pl)) !== skipKey).sort((a, b) => (u[b.pl.id] || 0) - (u[a.pl.id] || 0) || a.i - b.i).slice(0, n); };
const valSub = v => (v.myPlace ? v.area : v.here ? "genau hier" : v.addr ? `Adresse${v.area ? ` · ${v.area}` : ""}` : v.stop ? `Haltestelle${v.area ? ` · ${v.area}` : ""}` : "");
// Feld: zeigt die Wahl oder einen Platzhalter; Antippen öffnet die Auswahlseite
function pickField(key, label, val, ph = "Bahnhof, Haltestelle oder Ort", other = "", extra = "", quick = "") {
  return `<div class="pf-wrap">${extra}<button type="button" class="pf${val ? "" : " empty"}" data-pick="${key}"${other ? ` data-other="${esc(other)}"` : ""}><span class="pf-l">${label}</span>
    <span class="pf-v">${val ? `<b>${esc(val.name)}</b>${valSub(val) ? `<small>${esc(valSub(val))}</small>` : ""}` : `<span class="pf-ph">${esc(ph)}</span>`}</span>${val ? "" : `<span class="pf-s">${ic("search")}</span>`}</button>${val ? `<button type="button" class="pf-x" data-pickclear="${key}" aria-label="${label} leeren">${ic("x")}</button>` : ""}</div>${quick ? `<div class="qrow in">${quick}</div>` : ""}`;
}
// Schnellreihe: wenige Abkürzungen in einer Zeile (seitlich wischbar), überall gleich aussehend
const qChip = (attr, inner) => `<button type="button" class="qchip" ${attr}>${inner}</button>`;
const quickPlaces = (key, n, skipKey, attr = `data-qpl="${key}`) => topPlaces(n, skipKey).map(({ pl, i }) => qChip(`${attr}|${i}"`, `<span class="qi">${esc(pl.icon)}</span>${esc(pl.name)}`)).join("")
  + (PLACES.length ? `<button type="button" class="qchip qedit" data-qpledit aria-label="Meine Orte bearbeiten" title="Meine Orte bearbeiten">${ic("edit")}</button>` : "");
// Stift neben den Orten: Meine Orte direkt hier ändern, anlegen oder löschen
function bindPlEdit() {
  $app.querySelectorAll("[data-qpledit]").forEach(b => b.onclick = async e => { e.preventDefault(); e.stopPropagation();
    await openPicker({ title: "Meine Orte", placesOnly: true, allowNew: true }); render(); });
}
// Auswahlseite (Vollbild): Suche, Mein Standort, Meine Orte, Zuletzt genutzt
function openPicker({ title, here = false, placesOnly = false, skipKey = "", allowNew = true, startNear = false }) {
  return new Promise(done => {
    const ov = document.createElement("div"); ov.className = "picker"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true"); ov.setAttribute("aria-label", title);
    ov.innerHTML = `<div class="pkr-top"><button class="pk-close" data-pclose aria-label="Schließen">${ic("x")}</button><b>${esc(title)}</b></div>
      ${placesOnly ? "" : `<div class="pk-search">${ic("search")}<input type="search" id="pkQ" placeholder="Haltestelle oder Adresse" autocomplete="off" enterkeyhint="search"></div>`}
      <div class="pk-body" id="pkBody"></div>`;
    const prevOv = document.body.style.overflow; document.body.style.overflow = "hidden"; document.body.appendChild(ov);
    const body = ov.querySelector("#pkBody"), q = ov.querySelector("#pkQ");
    const close = v => { ov.remove(); document.body.style.overflow = prevOv; document.removeEventListener("keydown", esck); if (changed && !v) render(); done(v); };
    const esck = e => { if (e.key === "Escape") close(null); }; document.addEventListener("keydown", esck);
    ov.querySelector("[data-pclose]").onclick = () => close(null);
    const skipEva = skipKey ? skipKey.split(",").pop() : "", isSkip = st => !!skipKey && (pkPlaceKey(st) === skipKey || (!!skipEva && !!st?.eva && String(st.eva) === skipEva));
    const row = (attr, icon, t, sub, dis = false) => `<li><button class="pk-row" ${attr} ${dis ? "disabled" : ""}><span class="pk-ic">${icon}</span><span class="pk-tx"><b>${esc(t)}</b>${sub ? `<small>${esc(sub)}</small>` : ""}</span></button></li>`;
    const home = () => {
      const rec = placesOnly ? [] : recentStops().slice(0, 5);
      body.innerHTML = `${here ? `<ul class="pl-list">${row("data-phere", ic("locate"), "Mein Standort", "Haltestellen in deiner Nähe")}</ul>` : ""}
        <p class="pk-h">Meine Orte</p><ul class="pl-list">${PLACES.map((pl, i) => pl.place ? row(`data-ppl="${i}"`, `<span class="emo">${esc(pl.icon)}</span>`, pl.name, pl.place.name + (pl.place.area ? `, ${pl.place.area}` : ""), pkPlaceKey(placeObj(pl)) === skipKey)
            .replace("</li>", `<button class="pk-ed" data-pedit="${i}" aria-label="${esc(pl.name)} bearbeiten">${ic("edit")}</button></li>`) : "").join("")}
          ${allowNew ? row("data-pnew", ic("plus"), PLACES.length ? "Ort anlegen" : "Zuhause, Arbeit … anlegen", "Adresse oder Haltestelle unter einem Namen speichern") : ""}</ul>
        ${!PLACES.length && placesOnly ? `<p class="small muted" style="margin:6px 4px">Ein Paket verbindet deine Orte – leg zuerst einen an.</p>` : ""}
        ${rec.length ? `<p class="pk-h">Zuletzt genutzt</p><ul class="pl-list">${rec.map((st, i) => row(`data-prec="${i}"`, ic("clock"), st.name, st.addr ? `Adresse${st.area ? ` · ${st.area}` : ""}` : st.stop ? `Haltestelle${st.area ? ` · ${st.area}` : ""}` : "")).join("")}</ul>` : ""}`;
      body.querySelector("[data-phere]")?.addEventListener("click", near);
      body.querySelectorAll("[data-ppl]").forEach(b => b.onclick = () => { const pl = PLACES[+b.dataset.ppl]; countPlace(pl); close({ kind: "place", i: +b.dataset.ppl, st: placeObj(pl) }); });
      body.querySelector("[data-pnew]")?.addEventListener("click", () => edit(null));
      body.querySelectorAll("[data-pedit]").forEach(b => b.onclick = () => edit(+b.dataset.pedit));
      body.querySelectorAll("[data-prec]").forEach(b => b.onclick = () => { const st = rec[+b.dataset.prec]; rememberStop(st); close({ kind: "stop", st }); });
    };
    // Ort direkt hier anlegen oder ändern – ohne Umweg über die Einstellungen
    let changed = false;
    const edit = i => {
      const P = i != null ? { ...PLACES[i], place: PLACES[i].place ? { ...PLACES[i].place } : null }
        : { id: `p${Date.now().toString(36)}`, icon: "📍", name: "", place: null };   // nichts vorbelegen – sonst wird z. B. die Arztpraxis aus Versehen „Zuhause“
      let res = [], msg = "";
      const draw = () => {
        body.innerHTML = `<p class="pk-h">${i != null ? "Ort ändern" : "Neuer Ort"}</p>
          <div class="rchips">${PL_PRESETS.map(([c, nm]) => `<button class="rchip" data-eplp="${c}|${nm}" aria-pressed="${P.name === nm}">${c} ${nm}</button>`).join("")}</div>
          <div class="row" style="margin-top:8px;align-items:center"><input class="txt" id="eIcon" maxlength="4" value="${esc(P.icon)}" style="flex:0 0 3.2em;text-align:center" aria-label="Symbol"><input class="txt" id="eName" maxlength="30" placeholder="Name, z. B. Oma" value="${esc(P.name)}"></div>
          <p class="pk-h">Wo?</p>
          ${P.place ? `<div class="pe-where"><span><b>${esc(P.place.name)}</b>${P.place.area ? `<small>${esc(P.place.area)}</small>` : ""}</span><button class="chip" data-eclr>Ändern</button></div>`
            : `<div class="pk-search">${ic("search")}<input type="search" id="eQ" placeholder="Adresse oder Ort" autocomplete="off"></div>
              <ul class="pl-list" id="eRes">${res.map((x, k) => row(`data-eres="${k}"`, ic(x.stop ? "pin" : "pin"), x.name, `${x.stop ? "Haltestelle" : "Adresse/Ort"}${x.area ? ` · ${x.area}` : ""}`)).join("")}</ul>
              <ul class="pl-list">${row("data-ehere", ic("locate"), "Hier, wo ich gerade bin", "aktuellen Standort speichern")}</ul>`}
          ${msg ? `<p class="err">${esc(msg)}</p>` : ""}
          <div class="pe-acts"><button class="btn" data-esave>Speichern</button>${i != null ? `<button class="btn danger" data-edel>Löschen</button>` : ""}<button class="link" data-eback>Abbrechen</button></div>`;
        const keep = () => { P.icon = body.querySelector("#eIcon").value.trim() || "📍"; P.name = body.querySelector("#eName").value.trim(); };
        body.querySelectorAll("[data-eplp]").forEach(b => b.onclick = () => { keep(); [P.icon, P.name] = b.dataset.eplp.split("|"); draw(); });
        body.querySelector("[data-eclr]")?.addEventListener("click", () => { keep(); P.place = null; res = []; draw(); setTimeout(() => body.querySelector("#eQ")?.focus(), 30); });
        body.querySelectorAll("[data-eres]").forEach(b => b.onclick = async () => { keep(); const h = await withHouseNo(res[+b.dataset.eres]); if (!h) return; P.place = h; msg = ""; draw(); });
        body.querySelector("[data-ehere]")?.addEventListener("click", () => { keep();
          if (!navigator.geolocation) return alert("Dein Gerät gibt keinen Standort heraus.");
          navigator.geolocation.getCurrentPosition(pos => { P.place = { eva: "", name: "Gespeicherter Standort", area: `vom ${day(new Date().toISOString())}`, lat: +pos.coords.latitude.toFixed(5), lon: +pos.coords.longitude.toFixed(5) }; draw(); },
            err => alert(err.code === 1 ? "Ohne Erlaubnis für den Standort geht das nicht." : "Standort gerade nicht verfügbar."), { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }); });
        const eq = body.querySelector("#eQ"); let tm2;
        if (eq) eq.oninput = () => { clearTimeout(tm2); tm2 = setTimeout(async () => { const v = eq.value.trim(); const ul = body.querySelector("#eRes"); if (!ul) return;
          if (v.length < 3) { ul.innerHTML = ""; return; }
          try { res = await api(`/api/places/search${nearQ()}&q=${encodeURIComponent(v)}`);
            ul.innerHTML = res.length ? res.map((x, k) => row(`data-eres="${k}"`, ic("pin"), x.name, `${x.stop ? "Haltestelle" : x.poi ? "Ort" : x.needNum ? "Straße – Hausnummer folgt" : "Adresse/Ort"}${x.area ? ` · ${x.area}` : ""}`)).join("") : `<li class="muted small" style="padding:8px 4px">Nichts gefunden.</li>`;
            ul.querySelectorAll("[data-eres]").forEach(b => b.onclick = async () => { keep(); const h = await withHouseNo(res[+b.dataset.eres]); if (!h) return; P.place = h; msg = ""; draw(); });
          } catch (e) { ul.innerHTML = `<li class="err">${esc(e.message)}</li>`; } }, 300); };
        body.querySelector("[data-eback]").onclick = () => home();
        body.querySelector("[data-edel]")?.addEventListener("click", async () => {
          if (!(await ask(`„${PLACES[i].name}“ löschen?`, { ok: "Löschen" }))) return;
          await savePlaces(PLACES.filter((_, k) => k !== i)); changed = true; home(); });
        body.querySelector("[data-esave]").onclick = async () => { keep();
          if (!P.name) { msg = "Bitte einen Namen wählen."; return draw(); }
          if (!P.place) { msg = "Bitte noch wählen, wo der Ort ist."; return draw(); }
          if (PLACES.some((x, k) => k !== i && x.name.toLowerCase() === P.name.toLowerCase())) { msg = `„${P.name}“ gibt es schon.`; return draw(); }
          const listN = i != null ? PLACES.map((x, k) => (k === i ? P : x)) : [...PLACES, P];
          await savePlaces(listN); changed = true;
          if (i == null) { const k = PLACES.findIndex(x => x.id === P.id); if (k >= 0) { countPlace(PLACES[k]); return close({ kind: "place", i: k, st: placeObj(PLACES[k]) }); } }
          home(); };
        if (!P.place && P.name) setTimeout(() => body.querySelector("#eQ")?.focus(), 30); else if (!P.name) setTimeout(() => body.querySelector("#eName")?.focus(), 30);
      };
      draw();
    };
    const list = (arr, sub, grouped = false) => {
      const rows = idx => `<ul class="pl-list">${idx.map(i => row(`data-pres="${i}"`, ic(arr[i].here ? "locate" : stopIcon(arr[i])), arr[i].name, isSkip(arr[i]) ? "schon am anderen Ende gewählt" : sub(arr[i]), isSkip(arr[i]))).join("")}</ul>`;
      const all = arr.map((_, i) => i), stn = all.filter(i => !arr[i].stop), stp = all.filter(i => arr[i].stop);
      // Bahnhöfe und Haltestellen getrennt zeigen – sonst weiß man bei vielen gleichen Namen („Buch …“) nicht, welcher der Bahnhof ist
      body.innerHTML = grouped && stn.length && stp.length ? `<p class="pk-h">Bahnhöfe (S-Bahn und Züge)</p>${rows(stn)}<p class="pk-h">Haltestellen (Bus, Tram, U-Bahn)</p>${rows(stp)}` : rows(all);
      body.querySelectorAll("[data-pres]").forEach(b => b.onclick = () => { const st = arr[+b.dataset.pres]; rememberStop(st); close({ kind: "stop", st }); }); };
    // Treffer in drei Gruppen (Bahnhöfe, Haltestellen, Adressen/Orte): oben eine feste Übersicht mit Anzahl zum Filtern,
    // je Gruppe nur die 3 besten mit „+ weitere“ – so sieht man auf einen Blick, dass es weiter unten noch etwas gibt
    function found(res, ad, filter = "all", open = {}) {
      const G = [
        { k: "stn", t: "Bahnhöfe (S-Bahn und Züge)", c: "Bahnhöfe", w: n => (n === 1 ? "weiterer Bahnhof" : "weitere Bahnhöfe"), icon: "train", ix: res.map((_, i) => i).filter(i => !res[i].stop) },
        { k: "stp", t: "Haltestellen (Bus, Tram, U-Bahn)", c: "Haltestellen", w: n => (n === 1 ? "weitere Haltestelle" : "weitere Haltestellen"), icon: "bus", ix: res.map((_, i) => i).filter(i => res[i].stop) },
        { k: "adr", t: "Adressen und Orte", c: "Orte", w: n => (n === 1 ? "weiterer Ort" : "weitere Orte"), icon: "pin", ix: ad.map((_, i) => i) }].filter(g => g.ix.length);
      // Eingabe mit Hausnummer („Schudomastraße 49“): das ist eine Adresse – Adressen zuerst
      if (/[a-zäöüß]{3,}.*\s\d+[a-z]?\b/i.test(q?.value || "")) G.sort((a, b) => (b.k === "adr") - (a.k === "adr"));
      const where = x => (x.area && x.foreign ? ` · ${x.area} (${x.foreign})` : x.area ? ` · ${x.area}` : x.foreign ? ` · ${x.foreign}` : "");   // Ausland mit Land
      const subS = st => (st.stop ? `${modeWord(st.modes) || "Haltestelle"}${where(st)}` : "Bahnhof");
      const subA = x => `${x.poi ? "Ort" : x.needNum ? "Straße – Hausnummer folgt" : "Adresse"}${where(x)}`;
      const rowOf = (g, i) => g.k === "adr" ? row(`data-padr="${i}"`, ic("pin"), ad[i].name, subA(ad[i])) : row(`data-pres="${i}"`, ic(stopIcon(res[i])), res[i].name, isSkip(res[i]) ? "schon am anderen Ende gewählt" : subS(res[i]), isSkip(res[i]));
      const many = G.length > 1, shown = filter === "all" ? G : G.filter(g => g.k === filter);
      const tabs = many ? `<div class="pk-tabs" role="group" aria-label="Treffer filtern"><button data-pkf="all" aria-pressed="${filter === "all"}">Alle</button>${G.map(g => `<button data-pkf="${g.k}" aria-pressed="${filter === g.k}">${ic(g.icon, "i-in")}${g.c} <b>${g.ix.length}</b></button>`).join("")}</div>` : "";
      body.innerHTML = tabs + shown.map(g => { const all = filter !== "all" || open[g.k] || g.ix.length <= 3, ix = all ? g.ix : g.ix.slice(0, 3);
        return `${many || G.length ? `<p class="pk-h">${g.t}</p>` : ""}<ul class="pl-list">${ix.map(i => rowOf(g, i)).join("")}</ul>${all ? "" : `<button class="link pk-more" data-pkmore="${g.k}">+ ${g.ix.length - 3} ${g.w(g.ix.length - 3)}</button>`}`; }).join("");
      body.querySelectorAll("[data-pkf]").forEach(b => b.onclick = () => { found(res, ad, b.dataset.pkf, open); body.scrollTop = 0; });
      body.querySelectorAll("[data-pkmore]").forEach(b => b.onclick = () => found(res, ad, filter, { ...open, [b.dataset.pkmore]: true }));
      body.querySelectorAll("[data-pres]").forEach(b => b.onclick = () => { const st = res[+b.dataset.pres]; rememberStop(st); close({ kind: "stop", st }); });
      // Orte: Fußweg von der nächsten Haltestelle nachladen (ein Abruf je Ort, gemerkt) – die Liste steht sofort, die Meter kommen dazu
      body.querySelectorAll("[data-padr]").forEach(b => { const x = ad[+b.dataset.padr]; if (x?.lat == null) return;
        const put = n => { if (!n || !b.isConnected || b.querySelector(".pk-walk")) return;
          b.querySelector(".pk-tx").insertAdjacentHTML("beforeend", `<small class="pk-walk">${ic("walk", "i-in")}ca. ${walkM(n.dist * 1.3).slice(6, -1)} zu Fuß ab ${esc(cleanStop(n.name))}</small>`); };
        const k = `${(+x.lat).toFixed(4)},${(+x.lon).toFixed(4)}`;
        if (NEAR.has(k)) return put(NEAR.get(k));
        api(`/api/stations/near?lat=${x.lat}&lon=${x.lon}&stops=1`).then(a => { const n = (a || []).find(y => y.dist != null && y.dist < 1500) || null; NEAR.set(k, n); put(n); }).catch(() => {}); });
      body.querySelectorAll("[data-padr]").forEach(b => b.onclick = async () => { const h = await withHouseNo(ad[+b.dataset.padr]); if (!h) return; const st = { eva: "", name: h.name, area: h.area || "", lat: h.lat, lon: h.lon, addr: true }; rememberStop(st); close({ kind: "stop", st }); });
    }
    function near() {
      if (!navigator.geolocation) return alert("Dein Gerät gibt keinen Standort heraus.");
      body.innerHTML = `<div class="spinner"></div>`;
      near.pos = async pos => {
        try {
          const arr = [{ eva: "", name: "Mein Standort", area: "genau hier", lat: pos.coords.latitude, lon: pos.coords.longitude, stop: true, dist: 0, here: true },
            ...await api(`/api/stations/near?lat=${pos.coords.latitude}&lon=${pos.coords.longitude}`)];
          list(arr, st => (st.here ? "genau hier – mit Fußweg zur nächsten Haltestelle" : `ca. ${st.dist < 1000 ? `${Math.round(st.dist / 10) * 10} m` : `${(st.dist / 1000).toFixed(1).replace(".", ",")} km`} entfernt`));
        } catch (e) { body.innerHTML = `<p class="err">${esc(e.message)}</p>`; }
      };
      navigator.geolocation.getCurrentPosition(near.pos, err => {
        // Im fahrenden Zug klappt die genaue Ortung oft nicht rechtzeitig (Thomas 17.12.: „Mein Standort als Start geht noch nicht“) – dann grob noch einmal
        if (err.code !== 1 && !near.retry) { near.retry = true; return navigator.geolocation.getCurrentPosition(p => { near.retry = false; near.pos(p); }, e2 => { near.retry = false; home(); alert("Standort gerade nicht verfügbar. Such die Haltestelle bitte über das Suchfeld."); }, { enableHighAccuracy: false, timeout: 15000, maximumAge: 5 * 60000 }); }
        home(); alert(err.code === 1 ? "Ohne Erlaubnis für den Standort geht das nicht. Erlaube ihn für umstiegsheld.de in den Einstellungen deines Browsers (bei Brave: Schild-Symbol bzw. Website-Einstellungen)." : "Standort gerade nicht verfügbar. Such die Haltestelle bitte über das Suchfeld."); },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
    }
    let tm = null, seq = 0;
    if (q) q.oninput = () => { clearTimeout(tm); const v = q.value.trim(); if (v.length < 2) return home();
      tm = setTimeout(async () => { const my = ++seq; body.innerHTML = `<div class="spinner"></div>`;
        try { // Haltestellen und – ab 3 Zeichen – Adressen (für Tür zu Tür) gleichzeitig suchen
          const [res, adr] = await Promise.all([api(`/api/stations${nearQ()}&q=${encodeURIComponent(v)}&stops=1`), v.length >= 3 ? api(`/api/places/search${nearQ()}&q=${encodeURIComponent(v)}`).catch(() => []) : []]);
          if (my !== seq) return;
          const ad = (adr || []).filter(x => x.addr && !x.stop).slice(0, 4);
          if (!res.length && !ad.length) { body.innerHTML = `<p class="muted small" style="margin:12px 4px">Nichts gefunden.</p>`; return; }
          found(res, ad);
        } catch (e) { body.innerHTML = `<p class="err">${esc(e.message)}</p>`; } }, 250); };
    if (startNear) near(); else { home(); setTimeout(() => q?.focus(), 50); }
  });
}
// Verkehrsmittel einer Haltestelle in Worten (wenn die Fahrplandaten sie nennen)
function modeWord(m) {
  const w = { SUBURBAN: "S-Bahn", SUBWAY: "U-Bahn", TRAM: "Tram", BUS: "Bus", FERRY: "Fähre", REGIONAL_RAIL: "Regionalzug", REGIONAL_FAST_RAIL: "Regionalzug" };
  const out = [...new Set((Array.isArray(m) ? m : []).map(x => w[x]).filter(Boolean))];
  return out.length ? out.slice(0, 3).join(", ") : "";
}
// Zeichen für die Art der Haltestelle: Zug (Bahnhof, S-Bahn, U-Bahn, Regionalzug), Tram, Bus – sonst Stecknadel
function stopIcon(st) {
  if (!st.stop) return "train";
  const m = Array.isArray(st.modes) ? st.modes : [];
  if (m.some(x => /RAIL|SUBURBAN|SUBWAY|METRO/.test(x))) return "train";
  if (m.includes("TRAM")) return "tram";
  if (m.includes("BUS") || m.includes("COACH")) return "bus";
  return "pin";
}
// Gewählte Zeit behalten (auch bei „Schnell weg“, Peter 19.12.) – sonst ab jetzt
const keepWhen = () => (W.byArr || (W.when && W.when > Date.now() + 2 * MIN) ? W.when : Date.now());
function startPlace(i = null) {
  const pl = i != null ? PLACES[i] : null;
  W.plIconSet = false; W.error = ""; W.plBack = W.step; W.pl = pl ? { ...pl, place: { ...pl.place } } : { id: `p${Date.now().toString(36)}`, icon: "📍", name: "", place: null };   // nichts vorbelegen – sonst wird z. B. die Arztpraxis aus Versehen „Zuhause“
  W.plIdx = i; W.step = "place"; render(); scrollTo(0, 0);
}
// ---------- Favoriten: häufige Verbindungen (auf diesem Gerät gespeichert, ohne Anmeldung) ----------
let FAVS = []; try { FAVS = JSON.parse(localStorage.getItem("rb_favs") || "[]"); } catch {}
let FAV_OPEN = false; try { FAV_OPEN = localStorage.getItem("rb_favs_open") === "1"; } catch {}   // eingeklappt, bis man sie öffnet (wird gemerkt)
// Änderung immer auf den aktuellen Stand vom Server anwenden – sonst schreibt ein Gerät mit alter Liste gelöschte Favoriten zurück
let favQ = Promise.resolve();
const changeFavs = fn => { FAVS = fn(FAVS); try { localStorage.setItem("rb_favs", JSON.stringify(FAVS)); } catch {}
  favQ = favQ.then(async () => {
    let srv = null; try { srv = await api("/api/favs"); } catch { return; }
    FAVS = fn(srv); try { localStorage.setItem("rb_favs", JSON.stringify(FAVS)); } catch {}
    await api("/api/favs", { method: "PUT", body: FAVS }).catch(() => {});
  }); return favQ; };
const berlinHM = iso => new Date(iso).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" });
const placeOfStop = s => (s.eva ? { eva: s.eva, name: s.name, lat: s.lat, lon: s.lon } : { eva: "", name: s.name, lat: s.lat, lon: s.lon, stop: true });
const favKey = (from, to, time) => `${from.eva || `${(+from.lat).toFixed(3)},${(+from.lon).toFixed(3)}`}>${to.eva || `${(+to.lat).toFixed(3)},${(+to.lon).toFixed(3)}`}@${time}`;
function favOfTrip(t) {
  const a = t.legs[0].dep, b = t.legs[t.legs.length - 1].arr, time = berlinHM(a.plan);
  return { id: favKey(a, b, time), from: placeOfStop(a), to: placeOfStop(b), time, trains: t.legs.map(l => nice(l)) };
}
const isFav = t => { const f = favOfTrip(t); return FAVS.some(x => x.id === f.id); };
function toggleFav(t) { const f = favOfTrip(t), on = isFav(t); changeFavs(L => (on ? L.filter(x => x.id !== f.id) : [f, ...L.filter(x => x.id !== f.id)].slice(0, 12))); }
// nächster Termin zur Lieblingsuhrzeit: heute, falls noch nicht vorbei, sonst morgen
// Tagauswahl für einen Favoriten: die nächsten 7 Tage als Knöpfe, sonst Kalender
function favDays(f) {
  const [h, m] = f.time.split(":").map(Number), days = [];
  for (let k = 0; k < 8 && days.length < 7; k++) { const d = new Date(); d.setDate(d.getDate() + k); d.setHours(h, m, 0, 0); if (d.getTime() > Date.now() - 2 * MIN) days.push(d.getTime()); }
  const lbl = ms => sameDay(ms, Date.now()) ? "Heute" : sameDay(ms, Date.now() + 864e5) ? "Morgen" : new Date(ms).toLocaleDateString("de-DE", { weekday: "short", day: "numeric" }).replace(",", "");
  return `<div class="fav-days"><p class="small muted" style="margin:6px 0">An welchem Tag? Ich suche die Fahrt um ${esc(f.time)}.</p><div class="day-grid">${days.map(ms => `<button class="chip" data-favday="${ms}">${lbl(ms)}</button>`).join("")}
      <button class="chip" data-favcal aria-pressed="${W.cal === "favwhen"}">${CAL_ICON.replace("margin-right:8px", "margin-right:3px")}Mehr</button></div>
    ${W.cal === "favwhen" ? whenPicker("favwhen").replace(/^[\s\S]*?<\/div>\s*<div class="when-row">[\s\S]*?<\/div>/, "") : ""}</div>`;
}
function nextAt(time) { const [h, m] = time.split(":").map(Number), d = new Date(); d.setHours(h, m, 0, 0); if (d.getTime() < Date.now() - 2 * MIN) d.setDate(d.getDate() + 1); return d.getTime(); }
const sameTrains = (c, fav) => fav && c.legs.map(l => l.label.replace(/\s/g, "")).join(">") === fav.trains.map(x => x.replace(/\s/g, "")).join(">")
  && Math.abs((Date.parse(c.legs[0].from.plan) - new Date(c.legs[0].from.plan).setHours(...fav.time.split(":").map(Number), 0, 0)) / MIN) <= 5;

// Reise ändern mit festen Zügen: ein zusammenhängender Block bleibt, davor und/oder danach wird neu gesucht
const keepInfo = () => {
  if (!W?.editId || !W.keepSet?.length) return null;
  const L = W.ref.legs, a = W.keepSet[0], b = W.keepSet[W.keepSet.length - 1], m = Math.max(2, +W.minT || 0) * MIN;
  if (!L[a] || !L[b]) return null;
  return { a, b, pre: a > 0, post: b < L.length - 1, first: L[a], last: L[b], latest: Date.parse(L[a].dep) - m, earliest: Date.parse(L[b].arr) + m,
    k: a, label: L[a].label, dep: L[a].dep, at: L[a].at };   // k/label/dep/at: der erste feste Zug
};
// Welcher Teil wird gerade gesucht? „pre“ = bis zum ersten festen Zug, „post“ = ab dem letzten festen Zug
const keepPhase = () => { const K = keepInfo(); if (!K) return null; return K.pre && !W.preDone ? "pre" : K.post ? "post" : "none"; };
// feste Züge als Teilstrecken zum Anzeigen (werden beim Speichern vom Server aus der bisherigen Reise genommen)
const keptLegs = K => W.ref.legs.slice(K.a, K.b + 1).map(x => ({ kept: true, jid: "", label: x.label, mode: x.mode, from: { name: x.at.name, plan: x.dep, platform: x.pl }, to: { name: x.to, plan: x.arr, platform: x.apl || "" } }));
function keepTail() { return ""; }
function toggleKeep(i) {
  const n = W.ref.legs.length, cur = W.keepSet || [];
  let a = cur.length ? cur[0] : i, b = cur.length ? cur[cur.length - 1] : i;
  if (!cur.length) { a = b = i; }
  else if (i < a) a = i; else if (i > b) b = i;              // erweitern: alles dazwischen bleibt mit
  else if (i === a && i === b) { W.keepSet = []; return; }    // einziger fester Zug: wieder frei
  else if (i === a) a++; else if (i === b) b--;              // am Rand abwählen
  else b = i - 1;                                            // in der Mitte abwählen: ab hier wieder frei
  W.keepSet = []; for (let k = a; k <= b && k < n; k++) W.keepSet.push(k);
}
function keepPicker() {
  if (!W.editId || !(W.ref.legs?.length > 1)) return W.editId ? `<p class="small muted" style="margin:0 2px 8px">Tippe eine frühere oder spätere Verbindung an. Ticket bleibt.</p>` : "";
  const K = keepInfo(), set = W.keepSet || [];
  // Start geändert: nur Teile ab dem neuen Start anbieten (liegt er nicht auf der Strecke, gibt es nichts zu behalten)
  const s0 = W.rFrom && !sameStation(W.rFrom.name || "", W.ref.legs[0].at.name) ? W.ref.legs.findIndex(x => sameStation(x.at.name, W.rFrom.name || "")) : 0;
  if (s0 < 0) return `<p class="small muted" style="margin:0 2px 8px">Neuer Start – ich suche die ganze Fahrt ab dort neu.</p>`;
  const opts = W.ref.legs.map((x, i) => (i >= s0 && Date.parse(x.dep) > Date.now() ? `<button class="kp-c" data-keep="${i}" aria-pressed="${set.includes(i)}">${esc(x.label)} ${hm(x.dep)}</button>` : "")).join("");
  const where = x => esc(cleanStop(x.at.name)), whereTo = x => esc(cleanStop(x.to || ""));
  const txt = !K ? "Ich suche die ganze Fahrt neu. Tippe Züge an, die bleiben sollen."
    : !K.pre && !K.post ? "Alle Züge bleiben – nichts neu zu suchen."
    : K.pre && K.post ? `Neu: bis ${where(K.first)} und ab ${whereTo(K.last)}.`
    : K.pre ? `Neu: bis zum ${esc(K.first.label)} in ${where(K.first)}, danach wie bisher.`
    : `Bis ${whereTo(K.last)} wie bisher, danach neu.`;
  const mt = `<div class="kp-row"><span class="kp-l">Umstiegszeit</span><div class="kp-sc">${MINT_OPTS.map(([m, l]) => `<button class="kp-c" data-emt="${m}" aria-pressed="${(+W.minT || 0) === m}">${m ? `${m} Min.` : "wie geplant"}</button>`).join("")}</div></div>`;
  return `<div class="keep-card kp"><div class="kp-row"><span class="kp-l">Welche Teile willst du behalten?</span><div class="kp-sc"><button class="kp-c" data-keep="" aria-pressed="${!K}">Alles neu</button>${opts}</div></div>
    ${mt}<p class="kp-t">${txt}</p></div>`;
}
// gleiche Fahrt wie die bisherige Reise? (gleiche Linien, gleiche Abfahrt)
const lineKey = l => String(l.label || "").replace(/^(Bus|Tram|STR|Fähre)\s+/i, "").replace(/\s/g, "").toUpperCase();
const isRef = (c, R) => { const K = keepInfo(), ph = keepPhase();
  const part = !K ? R.legs : ph === "post" ? R.legs.slice(K.b + 1) : R.legs.slice(0, K.a);
  if (!part.length) return false;
  return c.legs.map(lineKey).join(">") === part.map(x => x.lk).join(">") && Math.abs(Date.parse(c.legs[0].from.plan) - Date.parse(part[0].dep)) <= MIN; };
// Ampel für den Umstieg: nur hier gibt es Farbe (rot = geht nicht/zu knapp, orange = knapp, grün = entspannt)
// w = Fußweg zu einer anderen Haltestelle (Min.): zählt nicht als Puffer – gleiche Regel wie in der Fahrt
// Stadtverkehr an derselben Haltestelle: Bus/Tram ↔ Bus/Tram 3 Min., mit U-Bahn 4 Min. – gleiche Regel wie die Überwachung
const LOCALM = /^(BUS|TRAM|SUBWAY|FERRY|TROLLEYBUS|CABLE_CAR)$/i;
const localSame = (a, b) => !!a && !!b && LOCALM.test(a.mode || "") && LOCALM.test(b.mode || "") && !(a.walk > 0) && cleanStop(a.to?.name).toLowerCase() === cleanStop(b.from?.name).toLowerCase() ? (isStreet(a) && isStreet(b) ? 3 : 4) : 0;
// Einstufung eines Umstiegs – gleich für Trefferliste und „Passt das so?“: "no" | "late" | "warn" | "ok"
const gapLevel = (g, own, w = 0, loc = 0) => { const ownM = Math.max(+own || 0, 2), e = g - (w || 0);
  if (g < 0) return "no";
  // „Wie geplant“: Die Verbindungssuche hat die Umstiegszeit schon geprüft – knapp nur unter dem Üblichen an derselben Haltestelle,
  // unter 3 Min. oder wenn der Fußweg länger geschätzt ist als der Umstieg (gleiche Regeln wie die Überwachung, src/engine.js)
  if (!(+own > 0)) return (loc ? g < loc : w ? e < 0 : g < 3) ? "warn" : "ok";
  if (g < ownM || (w && e < 0)) return "late";
  const need = loc ? Math.max(loc, ownM) : w ? Math.max(ownM, w + 2) : ownM;
  return (loc ? g < need : g - need < 2) ? "warn" : "ok"; };
const gapTag = (g, own, at, sit, w = 0, loc = 0) => { const where = at ? ` in ${esc(cleanStop(at))}` : "", lv = gapLevel(g, own, w, loc);
  const ft = w ? `, davon ca. ${w} zu Fuß` : "";
  if (sit) return `<span class="ok-t">${where ? `In ${esc(cleanStop(at))}` : "Hier"} im selben Zug sitzen bleiben</span>`;
  if (lv === "no") return `<span class="late">Umstieg${where} geht nicht</span>`;
  if (lv === "late") return `<span class="late">Umstieg${where} ${g} Min.${ft} – zu knapp${own > g ? ` (du brauchst ${own})` : ""}</span>`;
  if (lv === "warn") return `<span class="warn-t">Umstieg${where} ${g} Min.${ft} – knapp</span>`;
  return `<span class="ok-t">Umstieg${where} ${dur(g)}${ft} – entspannt</span>`; };
// „Einmal oder öfter?“ als kleine Auswahl unter der Verbindung (Standard: nur diesmal)
function repInfo() {
  const dep = Date.parse(W.legs[0].from.plan), dow = ((new Date(new Date(dep).toLocaleDateString("en-CA", { timeZone: "Europe/Berlin" }) + "T12:00:00Z").getUTCDay() + 6) % 7) + 1, wk = dow <= 5;
  return { dep, depHm: hm(dep), dow, days: wk ? [1, 2, 3, 4, 5] : [dow], quick: wk ? "Mo–Fr" : DOW[dow - 1] };
}
function repeatBlock() {
  if (!canRegular() || W.regPreset || W.regIntent || W.multi) return "";
  const r = repInfo(), q = W.reg && W.reg.kind === "fix" && !W.reg.custom;
  return `<p class="small" style="margin:12px 2px 4px"><b>Öfter so fahren?</b></p><div class="chips">
    <button class="chip" data-rep="once" aria-pressed="${!W.reg}">Nur diesmal</button>
    <button class="chip" data-rep="quick" aria-pressed="${!!q}">Jeden ${r.quick} um ${r.depHm}</button>
    <button class="chip" data-rep="more" aria-pressed="${!!(W.reg && !q)}">${W.reg && !q ? `${esc(daysText(W.reg.days))}${W.reg.kind === "win" ? ` ${W.reg.from}–${W.reg.to}` : ""} ${ic("edit", "i-in")}` : "Andere Tage …"}</button></div>
    ${W.reg ? `<p class="small muted" style="margin:4px 2px 0">Ich lege die Fahrt dann an jedem dieser Tage automatisch an und überwache sie. Jederzeit unter „Regelmäßige Fahrten“ abschaltbar.</p>` : ""}`;
}
// Mitteilungen gleich beim Anlegen mit erlauben (nur wo das ohne Umweg geht)
function pushTick() {
  if (W.editId || !pushHere() || !("Notification" in window)) return "";   // z. B. DuckDuckGo, iPhone im Browser: geht hier nicht
  if (Notification.permission !== "default") return "";
  return `<label class="small chk" style="margin:12px 2px 0"><input type="checkbox" id="pushTick" ${W.pushNo ? "" : "checked"}> <span>Mir aufs Handy Bescheid geben, wenn etwas nicht klappt</span></label>`;
}
// Verspäteter Zug, der laut Fahrplan schon weg wäre, laut Live-Daten aber noch kommt (Peter 18.12., ICE 941 18:01 → 18:43):
// nur als Hinweis über der Liste – erst auf Tipp erscheint die Verbindung (oben), mit klarer Kennzeichnung
function lateHint(list) {
  const L = list.filter(c => c.lateTrain); if (!L.length) return "";
  const x = L[0].lateTrain, more = L.length > 1 ? ` (+${L.length - 1})` : "";
  return `<button class="late-hint small" data-showlate aria-expanded="${!!W?.showLate}">${ic("clock", "i-in")} <span><b>Verspäteter Zug noch erreichbar:</b> ${esc(x.label)} fährt erst ${hm(x.rt)} statt ${hm(x.plan)}${more}${W?.showLate ? "" : " ›"}</span></button>
    ${W?.showLate ? `<p class="small muted late-note">Der Zug ist schon ${x.delay} Min. zu spät. Holt er Zeit auf, fährt er früher – also lieber rechtzeitig am Gleis sein. ${x.reason ? `Grund laut Bahn: ${esc(x.reason)}. ` : ""}Nach dem Anlegen überwache ich ihn wie jeden anderen Zug.</p>` : ""}`;
}
// Verbindungen, die laut Live-Daten nicht klappen (Umstieg geplatzt), ans Ende – nicht mitten zwischen die guten (Peter 18.12.)
// Gleiche Rechnung wie die Umstiegs-Ampel in der Liste: Ankunft mindestens Plan + Abfahrtsverspätung (sonst stand „geht nicht“ weiter oben – Peter 18.12., Schnell weg)
// Grund einer Störung aus den DB-Meldungen (z. B. „Unfall mit einem Kfz“) – nur bei Bahn-Teilstrecken, die ausfallen oder sich verspäten (Peter 19.12.)
const connWhy = c => { const L = c?.legs || []; const hit = L.find(l => l.msgs?.length && (l.cancelled || Math.round((Date.parse(l.from?.rt || l.from?.plan) - Date.parse(l.from?.plan)) / MIN) >= 3)) || L.find(l => l.msgs?.length);
  return hit ? `${nice(hit)}: ${hit.msgs[0]}` : ""; };
const connBad = c => { if (!c) return false; if (c.liveBad || c.unfixable) return true; const L = c.legs || [], ms = x => Date.parse(x.rt || x.plan);
  const arrLive = l => Math.max(ms(l.to), Date.parse(l.to.plan) + Math.max(0, ms(l.from) - Date.parse(l.from.plan)));
  const same = (a, b) => String(a || "").replace(/\s/g, "").toUpperCase() === String(b || "").replace(/\s/g, "").toUpperCase();
  return L.slice(1).some((l, k) => !same(l.label, L[k].label) && Math.round(Math.min(Date.parse(l.from.plan) - Date.parse(L[k].to.plan), ms(l.from) - arrLive(L[k])) / MIN) < 0); };
function connList(list) {
  if (!list.length) return `<p class="muted">Keine Verbindung gefunden.</p><button class="btn sec" id="otherTime">Andere Zeit wählen</button>`;
  const own = W?.editId ? W.minT : MINT, R = W?.editId && W.ref, K = keepInfo(), ph = keepPhase();
  const same = (a, b) => String(a || "").replace(/\s/g, "").toUpperCase() === String(b || "").replace(/\s/g, "").toUpperCase();
  // Ausgefallene nur auf Wunsch zeigen – durchgestrichen, nicht wählbar (Peter 17.12.: prüfen können, ob da wirklich etwas ausfällt)
  const cutWhy = W?.connsCut ? W.connsCutList.map(connWhy).find(Boolean) : "";
  const cutList = W?.connsCut ? `<p class="small muted" style="margin:4px 2px 8px">${W.connsCut === 1 ? "1 Verbindung fällt" : `${W.connsCut} Verbindungen fallen`} laut Live-Daten aus${cutWhy ? ` <b class="why-cut">(${esc(cutWhy)})</b>` : ""} – ${W.showCut ? `<button class="link small" data-showcut>ausblenden</button>` : `nicht angezeigt. <button class="link small" data-showcut>Trotzdem zeigen</button>`}</p>
    ${W.showCut ? `<ul class="list cut-list">${W.connsCutList.map(x => { const l0 = x.legs[0], z = x.legs[x.legs.length - 1], bad = x.legs.find(l => l.cancelled) || l0;
      return `<li class="small muted"><s>${hm(l0.from.plan)} → ${hm(z.to.plan)} · ${x.legs.map(l => esc(nice(l))).join(" › ")}</s> – ${esc(nice(bad))} ab ${esc(cleanStop(bad.from?.name || ""))} fällt aus</li>`; }).join("")}</ul>` : ""}` : "";
  // Umweg erkennen (Peter 19.12.): deutlich mehr Umstiege oder viel länger als die beste – und auf dem normalen Weg ist eine Störung bekannt
  const durOf = c => (Date.parse(c.legs[c.legs.length - 1].to.plan) - Date.parse(c.legs[0].from.plan)) / MIN;
  const minTr = list.length ? Math.min(...list.map(c => c.legs.length - 1)) : 0, minDur = list.length ? Math.min(...list.map(durOf)) : 0;
  const isDetour = c => c.legs.length - 1 >= minTr + 2 || durOf(c) >= minDur + 30;
  const normalWhy = cutWhy || list.filter(c => !isDetour(c)).map(connWhy).find(Boolean) || "";
  return `${cutList}${lateHint(list)}<ul class="list">${list.map((c, i) => {
    // Überall Fahrplanzeiten (wie bei „Passt das so?“ und in der Fahrt) – Verspätungen stehen extra darunter
    const L = c.legs, first = L[0], lastL = L[L.length - 1], dep = first.from.plan;
    const late = Math.round((Date.parse(first.from.rt || c.dep || first.from.plan) - Date.parse(first.from.plan)) / MIN), arrLate = Math.round((Date.parse(lastL.to.rt || lastL.to.plan) - Date.parse(lastL.to.plan)) / MIN);
    const mine = sameTrains(c, W?.fav), cur = R && isRef(c, R);
    // „Ich sitze in einer Bahn“: die Verbindung, die mit genau dieser Bahn weiterfährt = sitzen bleiben
    const stay = W?.inTrain && same(first.label, W.inTrain.label) && Math.abs(Date.parse(first.from.plan) - Date.parse(W.inTrain.next.plan)) <= 3 * MIN;
    if (stay) uiev("tr_stay", `s|${W.inTrain.tid}`);
    // Umstiegszeit wie in der Fahrt selbst: mit bekannter Verspätung (Abfahrtsverspätung zählt auch für die Ankunft) – sonst grün in der Liste, gelb nach dem Wählen
    const ms = x => Date.parse(x.rt || x.plan), arrLive = l => Math.max(ms(l.to), Date.parse(l.to.plan) + Math.max(0, ms(l.from) - Date.parse(l.from.plan)));
    const gaps = L.slice(1).map((l, k) => ({ at: L[k].to.name, g: Math.round(Math.min(Date.parse(l.from.plan) - Date.parse(L[k].to.plan), ms(l.from) - arrLive(L[k])) / MIN), w: L[k].walk || 0, sit: same(l.label, L[k].label), loc: localSame(L[k], l) }));
    if (K && ph === "pre") gaps.push({ at: K.first.at.name, g: Math.round((Date.parse(K.first.dep) - Date.parse(lastL.to.plan)) / MIN), sit: same(lastL.label, K.first.label) });
    if (K && ph === "post") gaps.push({ at: K.last.to, g: Math.round((Date.parse(first.from.plan) - Date.parse(K.last.arr)) / MIN), sit: same(first.label, K.last.label) });
    const real = gaps.filter(x => !x.sit), tight = real.sort((a, b) => (a.g - (a.w || 0) * 0.8) - (b.g - (b.w || 0) * 0.8))[0], sitG = gaps.find(x => x.sit);
    // ganze Fahrt zeigen – mit den festen Zügen (wie bisher) und dem schon gewählten Teil
    const keptL = K ? R.legs.slice(K.a, K.b + 1).map(x => esc(x.label)) : [];
    const before = ph === "post" ? (W.preLegs ? W.preLegs.map(l => esc(nice(l))) : R.legs.slice(0, K.a).map(x => esc(nice(x)))) : [];
    let labels = ph === "pre" ? [...L.map(l => esc(nice(l))), ...keptL, ...(K.post ? ["…"] : [])] : ph === "post" ? [...before, ...keptL, ...L.map(l => esc(nice(l)))] : L.map(l => esc(nice(l)));
    labels = labels.filter((x, k) => k === 0 || !same(x, labels[k - 1]));   // im selben Zug sitzen bleiben: nur einmal nennen
    const nT = labels.filter(x => x !== "…").length - 1;
    const tripDep = ph === "post" ? (W.preLegs ? W.preLegs[0].from.plan : R.legs[0].dep) : dep;
    const arr = ph === "pre" ? (K.post ? K.last.arr : R.arr) : lastL.to.plan;
    const mins = Math.round((Date.parse(arr) - Date.parse(tripDep)) / MIN);
    const vs = R && !cur ? (() => { const dd = Math.round((Date.parse(tripDep) - Date.parse(R.dep)) / MIN), da = Math.round((Date.parse(arr) - Date.parse(ph === "pre" && K.post ? K.last.arr : R.arr)) / MIN);
      const moved = W.rFrom && R.legs?.[0] && !sameStation(W.rFrom.name || "", R.legs[0].at.name);   // anderer Start: Abfahrt nicht vergleichbar
      return [moved ? "" : Math.abs(dd) < 1 ? "gleiche Abfahrt" : dd < 0 ? `${fmtSpan(-dd)} früher los` : `${fmtSpan(dd)} später los`, Math.abs(da) < 2 ? "gleich am Ziel" : da < 0 ? `${fmtSpan(-da)} früher am Ziel` : `${fmtSpan(da)} später am Ziel`].filter(Boolean).join(" · "); })() : "";
    // Tür zu Tür: große Zahlen ab/bis Adresse, Haltestellenzeiten darunter
    // Morgentest 1.1.: am Bahnhof gestartet → große Zeit = Zugabfahrt (gleiche Regel wie withDoors, damit Liste und Fahrt übereinstimmen)
    const inSt = c.walkStart >= 1 && atDoor(W?.rFrom, first.from, c.walkStart), inStE = c.walkEnd >= 1 && atDoor(W?.rTo, lastL.to, c.walkEnd);
    const wS = (!ph || ph === "none") && c.walkStart >= 1 && !inSt ? Math.round(c.walkStart) : 0, wE = (!ph || ph === "none") && c.walkEnd >= 1 && !inStE ? Math.round(c.walkEnd) : 0;
    const shw = (iso, m) => new Date(Date.parse(iso) + m * MIN).toISOString(), bigDep = wS ? new Date(leaveAt(tripDep, wS)).toISOString() : tripDep, bigArr = wE ? shw(arr, wE) : arr, bigMins = mins + (wS ? wS + accBuf() : 0) + wE;   // dieselbe Los-Zeit wie in der Fahrt (Morgentest 23.12.)
    const nextDay = !sameDay(Date.parse(bigArr), Date.parse(bigDep)) ? ` <span class="small muted">(${new Date(bigArr).toLocaleDateString("de-DE", { weekday: "short", timeZone: "Europe/Berlin" })})</span>` : "";
    // Reiseband: jede Teilstrecke als Balken in ihrer Länge – Umstiege und Wartezeiten auf einen Blick. Nur mit Umstieg: bei Direktfahrten wäre es ein
    // Balken ohne Aussage (Testrunde 23.12.)
    const band = (!ph || ph === "none") && L.length > 1 && mins > 0 ? (() => { const t0 = Date.parse(L[0].from.plan), span = Date.parse(lastL.to.plan) - t0 || 1;
      return `<span class="band" style="grid-column:1/3" aria-hidden="true">${L.map(l => { const a = (Date.parse(l.from.plan) - t0) / span * 100, w = Math.max(2, (Date.parse(l.to.plan) - Date.parse(l.from.plan)) / span * 100);
        return `<i class="${/WALK/i.test(l.mode || "") ? "walk" : isStreet(l) ? "street" : ""}" style="left:${a.toFixed(1)}%;width:${w.toFixed(1)}%"></i>`; }).join("")}</span>`; })() : "";
    // Weniger Text (Thomas, 16.12.: „Für mich ist das zu viel Text“, SBB als Vorbild): Zeiten, Band, Linien als Zeichen, ab wo – Umstieg nur, wenn er knapp ist
    const plain = !ph || ph === "none";
    const lines = `<span class="cl-lines">${labels.map(x => (x === "…" ? `<span class="cl-sep">…</span>` : `<span class="cl-l">${x}</span>`)).join(`<span class="cl-sep">›</span>`)}${L.some(l => l.cancelled) ? ` <span class="late">fällt aus</span>` : ""}</span>`;
    const fromRow = plain ? `<span class="small muted" style="grid-column:1/3">ab ${esc(cleanStop(first.from.name))} ${hm(dep)}${wS ? ` · ${wS} Min. zu Fuß${mTag(c.walkStartM)}` : ""}</span>` : "";
    const gapLv = tight ? gapLevel(tight.g, own, tight.w, tight.loc) : "ok";
    return `<li><button data-c="${i}" class="${mine || cur || stay ? "fav-hit" : ""}">${stay ? `<span class="small fav-tag">${ic("check", "i-in")} Sitzen bleiben in der ${esc(W.inTrain.label)}</span>` : cur ? `<span class="small fav-tag">● Deine bisherige Fahrt</span>` : mine ? `<span class="small fav-tag">${ic("star", "i-in")} Deine übliche Verbindung</span>` : ""}<div class="train" style="grid-template-columns:1fr auto">
      <span class="t" style="grid-column:1/3">${hm(bigDep)}${!ph || ph === "none" ? dTagMin(late) : ""} → ${hm(bigArr)}${!ph || ph === "none" ? dTagMin(arrLate) : ""}${nextDay}${ph === "pre" && K.post ? ` <span class="small muted">in ${esc(cleanStop(K.last.to || ""))}</span>` : ""}</span>
      ${band}
      ${lines}<span class="pl cl-dur">${dur(bigMins)}</span>
      ${plain ? fromRow : wS || wE ? `<span class="small muted" style="grid-column:1/3">${ic("walk", "i-in")} Tür zu Tür${wS ? ` · ${wS} Min. zu Fuß` : ""}${wE ? ` · danach ${wE} Min. zu Fuß` : ""}</span>` : ""}
      ${c.liveBad ? `<span class="small late" style="grid-column:1/3">${esc(c.liveBad)}</span>` : ""}
      ${(() => { const m = connWhy(c); return m ? `<span class="small why-line" style="grid-column:1/3">⚠ ${esc(m)}</span>` : ""; })()}
      ${c.fixNote ? `<span class="small fix-line" style="grid-column:1/3"><span class="fix-i" data-fixinfo="${i}" role="button" tabindex="0" aria-label="Was ich angepasst habe">ⓘ angepasst</span>${W.fixOpen === i ? ` <span class="muted">${esc(c.fixNote)}</span>` : ""}</span>` : ""}
      ${normalWhy && isDetour(c) ? `<span class="small detour-line" style="grid-column:1/3">↪ <b>Umweg</b> wegen Störung auf dem direkten Weg (${esc(normalWhy)})</span>` : ""}
      ${c.liveBad || (brokenAt(c.legs) >= 1 && !c.unfixable) ? "" : c.unfixable ? `<span class="small late" style="grid-column:1/3">Umstieg in ${esc(cleanStop(c.legs[brokenAt(c.legs) - 1].to.name))} geht nicht</span>` : sitG && !tight ? `<span class="small" style="grid-column:1/3">${gapTag(0, own, sitG.at, true)}</span>` : tight && gapLv !== "ok" ? `<span class="small" style="grid-column:1/3">${gapTag(tight.g, own, tight.at, false, tight.w, tight.loc)}</span>` : ""}
      ${vs ? `<span class="small muted" style="grid-column:1/3">${vs}</span>` : ""}
    </div></button></li>`; }).map((h, i) => ({ h, bad: connBad(list[i]), late: !!list[i].lateTrain })).filter(x => !x.late || W?.showLate).sort((a, b) => (b.late - a.late) || (a.bad - b.bad)).map(x => x.late ? x.h.replace('<li', '<li data-late="1"') : x.h).join("")}</ul>`;
}

function renderWizard() {
  if (!W) startWizard();
  if (W.step === "conns" && !keepInfo() && sameEnds()) { W.step = "route"; W.error = SAME_ENDS; }   // auch bei „Schnell weg“ und Zielvorschlägen gar nicht erst suchen
  const n = W.legs.length, head = `<p class="steps">${W.editId ? "Fahrt ändern" : W.regIntent ? (W.replaceR ? "Regelmäßige Fahrt ändern" : "Neue regelmäßige Fahrt") : n ? `Teilstrecke ${n + 1}` : W.nearTile ? "Abfahrten hier" : "Neue Fahrt"}</p>`;
  const back = `<button id="wBack" hidden aria-hidden="true"></button>`;   // Zurück steht oben in der Kopfleiste
  if (W.busy) { $app.innerHTML = `<p class="steps">${W.editId ? "Fahrt ändern" : W.regIntent ? (W.replaceR ? "Regelmäßige Fahrt ändern" : "Neue regelmäßige Fahrt") : "Neue Fahrt"}</p><h1>${esc(W.busy)}</h1><div class="spinner"></div>`; return; }
  const err = W.error ? `<p class="err">${esc(W.error)}</p>` : "";

  if (W.step && W.step.startsWith("pk")) {
    const K = W.pk, hd = n => `<p class="steps">${K.id ? "Paket ändern" : `Neues Paket · Schritt ${n} von 5`}</p>`;
    const nx = st => (K.id ? "pksum" : st);   // beim Ändern nach jedem Schritt zurück zur Übersicht
    const keepT = (w, pre) => { const a = document.getElementById(pre + "A"), b = document.getElementById(pre + "B"); if (a) w.a = a.value; if (b) w.b = b.value; };
    const bindT = (w, pre) => $app.querySelectorAll(`[data-pkk^="${pre}|"]`).forEach(b => b.onclick = () => { keepT(w, pre); w.kind = b.dataset.pkk.split("|")[1]; render(); });
    const bindPl = (attr, set) => { $app.querySelectorAll(`[data-${attr}]`).forEach(b => b.onclick = () => { const pl = PLACES[+b.dataset[attr.replace(/-(\w)/g, (_, c) => c.toUpperCase())]]; countPlace(pl); set(placeObj(pl)); W.error = ""; render(); });
      $app.querySelector(`[data-pick="pk:${attr}"]`)?.addEventListener("click", async e => { const other = e.currentTarget.dataset.other || "";
        const r = await openPicker({ title: "Ort wählen", placesOnly: true, skipKey: other });
        if (r === "new") { W.pkPlFor = attr; return startPlace(null); } if (r) { set(r.st); W.error = ""; render(); } });
      $app.querySelector(`[data-pickclear="pk:${attr}"]`)?.addEventListener("click", () => { set(null); render(); }); };
    const newPl = () => $app.querySelectorAll("[data-pknewpl]").forEach(b => b.onclick = () => { W.pkPlFor = b.dataset.pknewpl; startPlace(null); });
    // gerade angelegter Ort: gleich dort eintragen, wo „＋ Ort anlegen“ getippt wurde
    if (W.plSaved && W.pkPlFor) { const pl = PLACES.find(x => x.id === W.plSaved);
      if (pl) { const o = placeObj(pl); if (W.pkPlFor === "pkf") K.w1.from = o; else if (W.pkPlFor === "pkt") K.w1.to = o; else if (W.pkPlFor === "pkt2" && K.w2) K.w2.to = o; }
      W.plSaved = null; W.pkPlFor = null; }
    const next = (step, check) => () => { const e = check ? check() : ""; if (e) { W.error = e; return render(); } W.error = ""; W.step = step; render(); };
    if (W.step === "pksum") {
      if (!K.w2) K.w2 = { from: K.w1.to, to: K.w1.from, kind: K.w1.kind === "arr" ? "dep" : K.w1.kind, a: "", b: "" };   // für „Rückweg: Ja“ beim Ändern
      K.w2.from = K.w1.to; if (K.ret) K.w2.next = (K.w2.a || "") < (K.w1.a || "");   // Rückweg passt sich dem Hinweg an
      const t = w => (w.kind === "win" ? `${w.a}–${w.b}` : `${w.kind === "arr" ? "Ankunft bis" : "Abfahrt ab"} ${w.a}`);
      const row = (st, label, val) => `<li><button data-pkgo="${st}"><span class="small muted">${label}</span><br><b>${val}</b><span class="chev" style="float:right">›</span></button></li>`;
      $app.innerHTML = `${hd()}<h1>${esc(K.name)}</h1><p class="small muted" style="margin:0 0 8px">Tippe an, was du ändern möchtest.</p>
        <ul class="list">${row("pkname", "Name", esc(K.name))}
          ${row("pkway", "Hinweg", `${esc(cleanStop(K.w1.from?.name || "?"))} → ${esc(cleanStop(K.w1.to?.name || "?"))}`)}
          ${row("pkwhen", "Wann hin?", esc(t(K.w1)))}
          ${row("pkret", "Rückweg", K.ret ? `${esc(cleanStop(K.w2.to?.name || "?"))} · ${esc(t(K.w2))}${K.w2.next ? " · am nächsten Tag" : ""}` : "keiner")}
          ${row("pkdays", "Tage", `${K.days.length ? esc(daysText(K.days)) : "keinem Tag zugeordnet"}${K.hol ? ` · nicht an Feiertagen (${esc(LAENDER[LAND])})` : ""}${K.nv ? " · nur Nahverkehr" : ""}`)}</ul>
        ${err}<button class="btn big-btn" id="pkSave">Änderungen speichern</button>${back}`;
      $app.querySelectorAll("[data-pkgo]").forEach(b => b.onclick = () => { W.error = ""; W.step = b.dataset.pkgo; render(); });
      document.getElementById("pkSave").onclick = async () => {
        if (!K.days.length && !(await ask(`„${K.name}“ ohne Tage speichern?\n\nDann wird es noch nicht überwacht.`, { ok: "Ohne Tage speichern" }))) return;
        pkSave(); };
    } else if (W.step === "pkname") {
      $app.innerHTML = `${hd(1)}<h1>Wie heißt das Paket?</h1>
        <div class="rchips">${PK_NAMES.map(n => `<button class="rchip" data-pkn="${n}" aria-pressed="${K.name === n}">${n}</button>`).join("")}</div>
        <input class="txt" id="pkName" maxlength="30" placeholder="oder eigener Name" value="${esc(K.name)}" style="margin-top:8px">
        ${err}<button class="btn big-btn" id="pkNext">${K.id ? "Übernehmen" : "Weiter"}</button>${back}`;
      $app.querySelectorAll("[data-pkn]").forEach(b => b.onclick = () => { K.name = b.dataset.pkn; if (!K.id && /^(Früh|Spät|Nacht)$/.test(K.name)) K.hol = false; /* Schichtdienst: auch an Feiertagen */ W.error = ""; W.step = nx("pkway"); render(); });   // Vorschlag: ein Tipp, weiter
      document.getElementById("pkNext").onclick = () => { K.name = document.getElementById("pkName").value.trim(); next(nx("pkway"), () => (K.name ? "" : "Bitte einen Namen wählen oder eintragen."))(); };
    } else if (W.step === "pkway") {
      const w = K.w1;
      $app.innerHTML = `${hd(2)}<h1>Hinweg: von wo nach wo?</h1>
        ${PLACES.length ? "" : `<div class="hint-box small">Tipp: Leg deine Orte einmal an – z. B. Zuhause, Schule, Arbeit, Sport. Dann geht jedes Paket mit ein paar Tipps.</div>`}
        ${W.pkPlEdit ? `<ul class="pl-list boxed">${PLACES.map((pl, i) => `<li><button class="pk-row" data-pkplmod="${i}"><span class="pk-ic"><span class="emo">${esc(pl.icon)}</span></span><span class="pk-tx"><b>${esc(pl.name)}</b><small>${esc(pl.place?.name || "")}</small></span>${ic("edit")}</button></li>`).join("")}</ul>
          <p class="small muted" style="margin:4px 2px 0">Ort antippen zum Ändern oder Löschen.</p>` : pkPair(w, "pkf", "pkt")}
        ${PLACES.length ? `<button class="link small pl-edit" data-pkpledit>${W.pkPlEdit ? "Fertig" : "Orte bearbeiten"}</button>` : ""}
        ${err}<button class="btn big-btn" id="pkNext">${K.id ? "Übernehmen" : "Weiter"}</button>${back}`;
      bindPl("pkf", o => { w.from = o; }); bindPl("pkt", o => { w.to = o; }); newPl();
      $app.querySelector("[data-pkpledit]")?.addEventListener("click", () => { W.pkPlEdit = !W.pkPlEdit; render(); });
      $app.querySelectorAll("[data-pkplmod]").forEach(b => b.onclick = () => { W.pkPlFor = null; startPlace(+b.dataset.pkplmod); });
      document.getElementById("pkNext").onclick = next(nx("pkwhen"), () => (!w.from || !w.to ? "Bitte Von und Nach wählen." : pkPlaceKey(w.from) === pkPlaceKey(w.to) ? "Von und Nach sind gleich." : ""));
    } else if (W.step === "pkwhen") {
      $app.innerHTML = `${hd(3)}<h1>Wann hin?</h1><p class="small muted" style="margin:0 0 8px">${esc(cleanStop(K.w1.from.name))} → ${esc(cleanStop(K.w1.to.name))}</p>
        ${pkTimeEd(K.w1, "pk1")}${err}<button class="btn big-btn" id="pkNext">${K.id ? "Übernehmen" : "Weiter"}</button>${back}`;
      bindT(K.w1, "pk1");
      document.getElementById("pkNext").onclick = () => { keepT(K.w1, "pk1");
        if (!K.w2) K.w2 = { from: K.w1.to, to: K.w1.from, kind: K.w1.kind === "arr" ? "dep" : K.w1.kind, a: "", b: "" };   // Rückweg: Strecke umgedreht vorschlagen
        K.w2.from = K.w1.to;   // Rückweg startet immer am Ziel des Hinwegs (auch wenn das Ziel nachträglich geändert wurde)
        next(nx("pkret"), () => pkCheckTime(K.w1))(); };
    } else if (W.step === "pkret") {
      const w = K.w2;
      $app.innerHTML = `${hd(4)}<h1>Rückweg auch überwachen?</h1>
        <div class="seg seg2"><button data-pkr="1" aria-pressed="${K.ret}"><b>Ja</b><span>mit Rückweg</span></button><button data-pkr="0" aria-pressed="${!K.ret}"><b>Nein</b><span>nur Hinweg</span></button></div>
        ${K.ret ? `<div style="margin-top:14px">${pkPlaces(w.to, "pkt2", pkPlaceKey(w.from), "Zurück nach")}</div>
          <p class="small muted" style="margin:4px 0 0">Ab ${esc(dot(cleanStop(w.from.name)))} Geht es nur an manchen Tagen woanders hin (z. B. dienstags zum Training)? Dann leg dafür ein zweites Paket an.</p>
          <p class="k" style="margin:14px 0 4px">Wann zurück?</p>${pkTimeEd(w, "pk2")}` : ""}
        ${err}<button class="btn big-btn" id="pkNext">${K.id ? "Übernehmen" : "Weiter"}</button>${back}`;
      $app.querySelectorAll("[data-pkr]").forEach(b => b.onclick = () => { if (K.ret) keepT(w, "pk2"); K.ret = b.dataset.pkr === "1"; W.error = ""; render(); });
      bindPl("pkt2", o => { keepT(w, "pk2"); w.to = o; }); newPl(); if (K.ret) bindT(w, "pk2");
      document.getElementById("pkNext").onclick = () => { if (K.ret) keepT(w, "pk2");
        // Rückweg früher als der Hinweg (z. B. Nachtdienst 21:45 → 06:20): fährt am nächsten Tag
        if (K.ret) w.next = (w.a || "") < (K.w1.a || "");
        const free = 24 - ROUTINES.filter(r => r.pkg !== K.id).length;
        next(nx("pkdays"), () => (!K.ret ? (free < 1 ? "Keine regelmäßige Fahrt mehr frei (höchstens 24). Lösch erst eine." : "")
          : free < 2 ? `Nur noch ${free} Fahrt frei (höchstens 24) – wähle „Nein, nur Hinweg“ oder lösch erst eine Fahrt.`
          : !w.to ? "Bitte wählen, wohin es zurückgeht." : pkPlaceKey(w.to) === pkPlaceKey(w.from) ? "Zurück nach: bitte einen anderen Ort als den Start wählen." : pkCheckTime(w)))(); };
    } else if (W.step === "pkdays") {
      const sh = (ds, n) => (n ? ds.map(d => (d % 7) + 1) : ds);
      const me = { id: "neu", name: K.name, ways: [K.w1, ...(K.ret ? [K.w2] : [])].map(w => ({ days: sh(K.days, w.next), win: w.kind === "win" ? [w.a, w.b] : null, dep: w.a, week: w.kind === "win" ? null : { mode: w.kind, base: w.a } })) };
      const P = [...packages().filter(k => k.id !== K.id), me], clash = DOW.map((nm, i) => [nm, pkClash(P, i + 1, "neu")]).filter(x => x[1]);
      $app.innerHTML = `${hd(5)}<h1>An welchen Tagen gilt „${esc(K.name)}“?</h1>
        ${dayChips(K.days, "data-pkd")}
        <label class="small chk"><input type="checkbox" id="pkHol" ${K.hol ? "checked" : ""}> An Feiertagen nicht fahren</label>${landSel("data-landpick")}
        <label class="small chk"><input type="checkbox" id="pkNv" ${K.nv ? "checked" : ""}> Nur Nahverkehr (z. B. mit Deutschlandticket – ohne ICE/IC)</label>
        <p class="small muted" style="margin:6px 0 0">${K.days.length ? "" : "Du kannst die Tage auch später in der Wochenübersicht zuordnen."}</p>
        ${clash.length ? `<p class="small warn-t">${ic("warn", "i-in")} ${clash.map(([nm, c]) => `${nm}: ${esc(c)}`).join(" ")}</p>` : ""}
        <div class="reg-sum" style="margin-top:12px"><span><b>${esc(K.name)}</b><br>${K.ret ? "hin" : "Weg"}: ${esc(cleanStop(K.w1.from.name))} → ${esc(cleanStop(K.w1.to.name))} · ${esc(K.w1.kind === "win" ? `${K.w1.a}–${K.w1.b}` : `${K.w1.kind === "arr" ? "an" : "ab"} ${K.w1.a}`)}
          ${K.ret ? `<br>zurück: ${esc(cleanStop(K.w2.from.name))} → ${esc(cleanStop(K.w2.to.name))} · ${esc(K.w2.kind === "win" ? `${K.w2.a}–${K.w2.b}` : `${K.w2.kind === "arr" ? "an" : "ab"} ${K.w2.a}`)}${K.w2.next ? " · <b>am nächsten Tag</b>" : ""}` : ""}</span></div>
        ${K.ret && K.w2.next ? `<p class="small muted" style="margin:0 0 6px">Der Rückweg ist früher als der Hinweg – ich überwache ihn deshalb jeweils am nächsten Morgen (z. B. Nachtdienst Mo → Rückweg Di).</p>` : ""}
        ${err}<button class="btn big-btn" id="pkSave">${K.id ? "Übernehmen" : "Paket speichern"}</button>${back}`;
      const keepD = () => { K.hol = document.getElementById("pkHol").checked; K.nv = document.getElementById("pkNv").checked; };
      $app.querySelectorAll("[data-pkd]").forEach(b => b.onclick = () => { keepD(); const d = +b.dataset.pkd; K.days = K.days.includes(d) ? K.days.filter(x => x !== d) : [...K.days, d].sort(); render(); });
      document.getElementById("pkSave").onclick = async () => { keepD();
        if (K.id) { W.error = ""; W.step = "pksum"; return render(); }
        if (!K.days.length && !(await ask(`„${K.name}“ ohne Tage speichern?\n\nDann wird es noch nicht überwacht. Die Tage kannst du später unter „Deine Woche“ zuordnen.`, { ok: "Ohne Tage speichern" }))) return;
        pkSave(); };
    }
  }

  else if (W.step === "regsetup" || W.step === "regtime" || W.step === "regdiff") {
    // Neue regelmäßige Fahrt, Schritt für Schritt: 1. Abfahrt/Ankunft/Zeitfenster  2. Zeit und Tage  3. abweichende Tage  – dann die Haltestellen
    const R = regNorm(W.reg), arr = R.mode === "arr", word = arr ? "ankommen" : "losfahren";
    const head = n => `<p class="steps">${W.replaceR ? "Regelmäßige Fahrt ändern" : "Neue regelmäßige Fahrt"} · Schritt ${n}</p>`;
    const on = k => R.picked && R.mode === k;
    const opt = (k, t, sub) => `<li><button data-rmode="${k}" aria-pressed="${on(k)}"><b>${on(k) ? "● " : "○ "}${t}</b><br><span class="small muted">${sub}</span></button></li>`;
    if (W.step === "regsetup") {
      $app.innerHTML = `${head(1)}
        ${W.replaceR ? `<p class="small muted" style="margin:0 0 8px">Beim Speichern ersetzt das die bisherige Fassung (gilt für alle künftigen Fahrten).</p>` : ""}
        <label class="k" for="rsName">Titel</label>
        <input class="txt" id="rsName" maxlength="40" placeholder="z. B. Schule oder Arbeit" value="${esc(R.name)}">
        <h1 style="margin-top:18px">Worauf kommt es dir an?</h1>
        <ul class="list">${opt("dep", "Abfahrtszeit", "Ich will um eine bestimmte Uhrzeit losfahren")}${opt("arr", "Ankunftszeit", "Ich muss um eine bestimmte Uhrzeit da sein")}${opt("win", "Zeitfenster", "Mir passt jede Fahrt zwischen … und …")}</ul>
        ${R.picked ? `<button class="btn big-btn" data-rmode="${R.mode}">Weiter</button>` : `<p class="small muted" style="margin:6px 0 0">Tippe an, was passt – dann geht es weiter.</p>`}${err}${back}`;
      $app.querySelectorAll("[data-rmode]").forEach(b => b.onclick = () => { R.name = document.getElementById("rsName").value; R.mode = b.dataset.rmode; R.picked = true; W.error = ""; W.step = "regtime"; render(); });
    } else if (W.step === "regtime") {
      $app.innerHTML = `${head(2)}
        <h1>${R.mode === "win" ? "In welchem Zeitfenster?" : `Um wie viel Uhr willst du ${word}?`}</h1>
        ${R.mode === "win" ? `<div class="win-row"><input type="time" id="rsFrom" value="${esc(R.from)}"><span>bis</span><input type="time" id="rsTo" value="${esc(R.to)}"></div>`
          : `<div class="win-row"><span>${arr ? "Ankunft bis" : "Abfahrt ab"}</span><input type="time" id="rsAt" value="${esc(R.at)}"></div>`}
        <p class="k" style="margin:16px 0 4px">An welchen Tagen?</p>${dayChips(R.days, "data-rsd")}
        <label class="small chk"><input type="checkbox" id="rsHol" ${R.hol ? "checked" : ""}> An Feiertagen nicht fahren</label>${landSel("data-landpick")}
        ${err}${R.mode === "win" ? `<button class="btn big-btn" data-rsame="1">Weiter: Haltestellen wählen</button>`
          : `<p class="k" style="margin:16px 0 6px">Dieselbe Uhrzeit an allen gewählten Tagen</p>
        <button class="btn big-btn" data-rsame="1">Weiter zu den Haltestellen</button>
        <p class="small muted" style="margin:8px 2px 0">An manchen Tagen andere Zeiten, z. B. Früh- und Spätdienst? <button class="link small" data-topk>Dafür ein Paket anlegen ›</button></p>`}${back}`;
      const keep = () => { const at = document.getElementById("rsAt"); if (at) R.at = at.value; R.from = document.getElementById("rsFrom")?.value || R.from;
        R.to = document.getElementById("rsTo")?.value || R.to; const hol = document.getElementById("rsHol"); if (hol) R.hol = hol.checked; };
      ["rsAt", "rsFrom", "rsTo", "rsHol"].forEach(id => { const el = document.getElementById(id); if (el) { el.addEventListener("input", keep); el.addEventListener("change", keep); } });   // auch bei „Zurück“ nichts verlieren (Nielsen-Prüfung 27.12.)
      $app.querySelectorAll("[data-rsd]").forEach(b => b.onclick = () => { keep(); const d = +b.dataset.rsd; R.days = R.days.includes(d) ? R.days.filter(x => x !== d) : [...R.days, d].sort(); render(); });
      $app.querySelector("[data-topk]")?.addEventListener("click", () => { W = null; pkWizard(); });
      $app.querySelectorAll("[data-rsame]").forEach(b => b.onclick = () => { keep();
        if (!R.days.length) { W.error = "Bitte mindestens einen Tag wählen."; return render(); }
        if (R.mode === "win" && !(R.to > R.from)) { W.error = "Das Ende des Zeitfensters muss nach dem Beginn liegen."; return render(); }
        if (R.mode !== "win" && !R.at) { W.error = "Bitte eine Uhrzeit eintragen."; return render(); }
        if (R.mode !== "win" && R.days.length < 2 && b.dataset.rsame === "0") { W.error = "Bei nur einem Tag gibt es nichts Abweichendes – wähle weitere Tage oder „Ja, immer gleich“."; return render(); }
        R.diff = b.dataset.rsame === "0"; R.ddays = R.ddays.filter(d => R.days.includes(d)); W.error = "";
        if (R.diff) { W.step = "regdiff"; return render(); }
        regToRoute(); });
    } else {
      const sel = R.ddays, rest = R.days.filter(d => !sel.includes(d)), lab = arr ? "Ankunft bis" : "Abfahrt ab", one = R.dsame || sel.length === 1;
      const tOf = d => (one ? R.dall : R.dt[d]) || "";
      $app.innerHTML = `${head(3)}
        <h1>An welchen Tagen ist es anders?</h1>
        <p class="small muted" style="margin:0 0 6px">Sonst gilt ${lab} ${esc(R.at)}. Tippe die Tage an, an denen eine andere Uhrzeit gilt.</p>
        <div class="chips days">${R.days.map(d => `<button class="chip" data-rdd="${d}" aria-pressed="${sel.includes(d)}">${DOW[d - 1]}</button>`).join("")}</div>
        ${sel.length ? `<p class="k" style="margin:16px 0 4px">Neue Uhrzeit (${lab})</p>
        ${sel.length > 1 ? `<div class="seg seg2"><button data-rds="1" aria-pressed="${R.dsame}"><b>Für alle gleich</b><span>eine Uhrzeit</span></button>
          <button data-rds="0" aria-pressed="${!R.dsame}"><b>Für jeden Tag</b><span>einzeln</span></button></div>` : ""}
        ${one ? `<div class="win-row"><span>${sel.map(d => DOW[d - 1]).join(", ")}</span><input type="time" id="rdT" value="${esc(R.dall)}"></div>`
          : `<ul class="week-ed">${sel.map(d => `<li><b>${DOW[d - 1]}</b><input type="time" data-rdt="${d}" value="${esc(R.dt[d] || "")}" aria-label="${DOW[d - 1]}"></li>`).join("")}</ul>`}
        <div class="reg-sum" style="margin-top:12px"><span><b>${lab}</b><br>${[...R.days].map(d => `${DOW[d - 1]} ${esc(sel.includes(d) ? tOf(d) || "–" : R.at)}`).join(" · ")}</span></div>` : ""}
        ${err}<button class="btn big-btn" id="rdNext" ${sel.length ? "" : "disabled"}>Weiter: Haltestellen wählen</button>${back}`;
      const keep = () => { const o = document.getElementById("rdT"); if (o) R.dall = o.value;
        $app.querySelectorAll("[data-rdt]").forEach(i => R.dt[i.dataset.rdt] = i.value); };
      $app.querySelectorAll("[data-rdd]").forEach(b => b.onclick = () => { keep(); const d = +b.dataset.rdd; R.ddays = sel.includes(d) ? sel.filter(x => x !== d) : [...sel, d].sort(); W.error = ""; render(); });
      // Umschalten: einzelne Zeiten und die gemeinsame Zeit getrennt merken – nichts geht verloren
      $app.querySelectorAll("[data-rds]").forEach(b => b.onclick = () => { keep(); R.dsame = b.dataset.rds === "1"; W.error = ""; render(); });
      $app.querySelectorAll("#rdT, [data-rdt]").forEach(i => i.addEventListener("change", () => { keep(); W.error = ""; render(); }));
      document.getElementById("rdNext").onclick = () => { keep();
        const miss = sel.filter(d => !tOf(d));
        if (miss.length) { W.error = `Bitte die neue Uhrzeit für ${miss.map(d => DOW[d - 1]).join(", ")} eintragen.`; return render(); }
        if (sel.every(d => tOf(d) === R.at)) { W.error = `Die neue Uhrzeit ist dieselbe wie sonst (${R.at}). Bitte eine andere Uhrzeit wählen.`; return render(); }
        W.error = ""; regToRoute(); };
    }
  }

  else if (W.step === "place") {
    const P = W.pl, edit = W.plIdx != null;
    $app.innerHTML = `<p class="steps">Meine Orte</p><h1>${edit ? "Ort bearbeiten" : "Ort speichern"}</h1>
      <p class="small muted" style="margin:0 0 4px">Name</p>
      <div class="rchips">${PL_PRESETS.map(([ic, nm]) => `<button class="rchip" data-plp="${ic}|${nm}" aria-pressed="${P.name === nm}">${ic} ${nm}</button>`).join("")}</div>
      <div class="row" style="margin-top:8px;align-items:center"><input class="txt" id="plIcon" maxlength="4" value="${esc(P.icon)}" style="flex:0 0 3.2em;text-align:center" aria-label="Symbol"><input class="txt" id="plName" maxlength="30" placeholder="eigener Name, z. B. Oma" value="${esc(P.name)}" style="flex:1"></div>
      <p class="small muted" style="margin:16px 0 4px">Wo?</p>
      ${P.place ? `<div class="row" style="align-items:center"><b style="flex:4">${esc(P.place.name)}${P.place.area ? ` <span class="small muted" style="font-weight:400">${esc(P.place.area)}</span>` : ""}</b><button class="chip" data-plclear style="flex:0 0 auto">ändern</button></div>`
        : `<input type="search" id="plq" placeholder="Adresse oder Ort" autocomplete="off" value="${esc(W.plq || "")}">
      <div class="qrow">${qChip("data-plhere", `${ic("locate", "i-in")}Hier, wo ich gerade bin`)}</div><ul class="list" id="plRes"></ul>`}
      <p class="small muted" style="margin:14px 0 0">Deine Orte werden wie die Favoriten mit deinem Konto gespeichert, damit sie auf all deinen verbundenen Geräten da sind. Löschen kannst du sie jederzeit.</p>
      ${err}<button class="btn big-btn sticky-done" id="plSave">${edit ? "Speichern" : "Ort speichern"}</button>
      ${edit ? `<button class="btn danger" id="plDel">Ort löschen</button>` : ""}${back}`;
    const keep = () => { P.icon = document.getElementById("plIcon").value.trim() || "📍"; P.name = document.getElementById("plName").value.trim();
      // eigener Name, Symbol nie angefasst: nicht das 🏠 von „Zuhause“ behalten
      if (!W.plIconSet && P.name && !PL_PRESETS.some(([ic, nm]) => nm === P.name) && PL_PRESETS.some(([ic]) => ic === P.icon)) P.icon = "📍"; };
    document.getElementById("plIcon").oninput = () => { W.plIconSet = true; };
    $app.querySelectorAll("[data-plp]").forEach(b => b.onclick = () => { keep(); [P.icon, P.name] = b.dataset.plp.split("|"); W.plIconSet = true; render(); });   // Vorschlag gewählt: Symbol behalten, auch wenn der Name danach geändert wird
    $app.querySelector("[data-plclear]")?.addEventListener("click", () => { keep(); P.place = null; render(); });
    const q = document.getElementById("plq");
    if (q) { let tm; const find = async () => { const ul = document.getElementById("plRes"); if (!ul) return; if (q.value.trim().length < 3) { ul.innerHTML = ""; return; }
        try { const res = await api(`/api/places/search${nearQ()}&q=${encodeURIComponent(q.value)}`);
          ul.innerHTML = res.length ? res.map((x, i) => `<li><button data-plr="${i}"><b>${esc(x.name)}</b><br><span class="small muted">${x.stop ? "Haltestelle" : x.poi ? "Ort" : x.needNum ? "Straße – Hausnummer folgt" : "Adresse/Ort"}${x.area ? ` · ${esc(x.area)}` : ""}</span></button></li>`).join("") : `<li class="muted small">Nichts gefunden – mit Hausnummer und Ort versuchen.</li>`;
          ul.querySelectorAll("[data-plr]").forEach(b => b.onclick = async () => { keep(); const h = await withHouseNo(res[+b.dataset.plr]); if (!h) return; P.place = h; W.plq = ""; render(); });
        } catch (e) { ul.innerHTML = `<li class="err">${esc(e.message)}</li>`; } };
      q.oninput = () => { W.plq = q.value; clearTimeout(tm); tm = setTimeout(find, 300); }; if (q.value.trim().length >= 3) find(); }
    $app.querySelector("[data-plhere]")?.addEventListener("click", () => { keep();
      if (!navigator.geolocation) return alert("Dein Gerät gibt keinen Standort heraus.");
      navigator.geolocation.getCurrentPosition(pos => { P.place = { eva: "", name: "Gespeicherter Standort", area: `vom ${day(new Date().toISOString())}`, lat: +pos.coords.latitude.toFixed(5), lon: +pos.coords.longitude.toFixed(5) }; render(); },
        err => alert(err.code === 1 ? "Ohne Erlaubnis für den Standort geht das nicht." : "Standort gerade nicht verfügbar."), { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }); });
    document.getElementById("plSave").onclick = async () => { keep();
      if (!P.name) { W.error = "Bitte einen Namen wählen."; return render(); }
      if (!P.place) { W.error = "Bitte eine Adresse, Haltestelle oder „Hier“ wählen."; return render(); }
      if (PLACES.some((x, i) => i !== W.plIdx && x.name.toLowerCase() === P.name.toLowerCase())) { W.error = `„${P.name}“ gibt es schon.`; return render(); }
      const list = edit ? PLACES.map((x, i) => (i === W.plIdx ? P : x)) : [...PLACES, P];
      W.error = ""; await savePlaces(list); W.plSaved = P.id;
      if (W.plBack === "@settings") { W = null; return go("settings"); }
      if (W.plBack === "@board") { W = null; go("home"); return placesBoard(); }
      W.step = W.plBack || "route"; W.pl = null; W.plEdit = false; render(); };
    document.getElementById("plDel")?.addEventListener("click", async () => {
      if (!(await ask(`„${P.name}“ löschen?`, { ok: "Löschen", danger: true }))) return;
      await savePlaces(PLACES.filter((_, i) => i !== W.plIdx)); if (W.plBack === "@settings") { W = null; return go("settings"); }
      if (W.plBack === "@board") { W = null; go("home"); return placesBoard(); }
      W.step = W.plBack || "route"; W.pl = null; render(); });
  }

  else if (W.step === "route") {
    if (W.plSaved && W.plFor) { const pl = PLACES.find(x => x.id === W.plSaved); if (pl?.place) { countPlace(pl); W[W.plFor === "rf" ? "rFrom" : "rTo"] = placeObj(pl); } W.plSaved = null; W.plFor = null; }
    // Schnell weg: Ziele, die du schon kennst, zum Antippen
    const dests = []; if (W.quick) for (const d of [...trips.filter(t => t.active !== false).map(t => t.legs[t.legs.length - 1].arr), ...FAVS.map(f => f.to)])
      if (d && (d.eva || d.lat != null) && !dests.some(x => plainStop(x.name) === plainStop(d.name)) && dests.length < 6) dests.push({ eva: d.eva || "", name: d.name, lat: d.lat, lon: d.lon });
    $app.innerHTML = `<p class="steps">${W.editId ? "Fahrt ändern" : W.quick ? "Schnell weg von hier" : W.regIntent ? (W.replaceR ? "Regelmäßige Fahrt ändern" : "Neue regelmäßige Fahrt") : "Neue Fahrt"}</p>
      ${W.quick ? `<h1>Wohin?</h1>${W.geoNote && !W.rFrom ? `<div class="banner warnbox small" role="status">${esc(W.geoNote)}</div>` : ""}` : ""}
      ${!W.editId && !W.quick && FAVS.length ? `<section class="card favs"><button class="fav-head" data-favtoggle aria-expanded="${FAV_OPEN}"><span class="k" style="margin:0">${ic("star", "i-in")} Favoriten · ${FAVS.length}</span>${chevI(FAV_OPEN)}</button>${!FAV_OPEN ? "" : `<ul class="fav-list">${FAVS.map((f, i) => (i >= 3 && !W.favAll && W.favOpen !== i) ? "" : `<li class="fav-row ${W.favOpen === i ? "open" : ""}"><button data-fav="${i}" aria-expanded="${W.favOpen === i}">
        <span class="fav-time">${esc(f.time)}</span><span class="fav-main"><b>${esc(cleanStop(f.from.name))} → ${esc(cleanStop(f.to.name))}</b><span class="fav-sub">${esc(f.trains.join(" → "))}</span></span></button><button class="fav-del" data-favdel="${i}" aria-label="Favorit entfernen">✕</button></li>${W.favOpen === i ? `<li class="fav-days-li">${favDays(f)}</li>` : ""}`).join("")}</ul>
        ${FAVS.length > 3 && !W.favAll ? `<button class="link small" data-favall>Alle ${FAVS.length} Favoriten zeigen</button>` : ""}`}

</section>` : ""}
      ${W.quick ? "" : W.editId ? (W.nowNew ? `<h1>Neue Verbindung ab hier</h1><p class="small muted">Tippe bei „Von“ auf <b>Mein Standort</b>. Das Ziel kannst du ändern, wenn du woanders hin willst. Ticket und Umstiegszeit bleiben.</p>` : W.startNew ? `<h1>Von wo startest du?</h1><p class="small muted">Ziel bleibt ${esc(cleanStop(W.rTo?.name || ""))}. Ticket und Umstiegszeit bleiben.</p>` : `<h1>Neue Verbindung für deine Fahrt</h1><p class="small muted">Ändere Uhrzeit, Datum, Start oder Ziel und wähle dann die passende Verbindung. Ticket und Umstiegszeit bleiben.</p>`) : !W.impOpen ? `<h1>${W.regIntent ? "Von wo nach wo?" : "Wohin geht es?"}</h1>` : `<section class="card import">
        <h1 style="margin-top:0">Gebuchte Fahrt überwachen</h1>
        <p class="small muted" style="margin-top:0">Gib mir dein Ticket (PDF), einen Screenshot aus dem DB Navigator oder den geteilten Link/Text. Ich lese die Verbindung heraus und überwache sie für dich.</p>
        <p class="small muted" style="margin-top:-4px">Das Auslesen macht eine KI (Claude). Bitte prüf das Ergebnis kurz. <a href="/datenschutz#ki">Mehr dazu</a></p>
        <div class="row"><label class="btn" style="margin:4px 0">Foto, Screenshot oder PDF<input type="file" id="impFile" accept="image/*,application/pdf" multiple hidden></label>
          <button class="btn sec" id="impTextBtn" style="margin:4px 0">Link oder Text einfügen</button></div>
        ${W.showText ? `<textarea id="impText" rows="5" placeholder="Hier den geteilten Text oder die Buchungsbestätigung einfügen">${esc(W.impText || "")}</textarea>
          <div class="row"><button class="btn sec" id="impPaste" style="margin:4px 0">Aus Zwischenablage</button><button class="btn" id="impGo" style="margin:4px 0">Einlesen</button></div>${W.impErr ? `<p class="err small" id="impErr" role="alert">${esc(W.impErr)}</p>` : ""}` : ""}
      </section>
      <h3 class="sec-h" style="margin-top:22px">Oder selbst suchen: von wo nach wo?</h3>`}

      ${W.regIntent && W.reg ? `<div class="reg-sum"><span>${ic("repeat", "i-in")} <b>${esc(W.reg.name || "Neue regelmäßige Fahrt")}</b> · ${W.reg.kind === "week" ? "" : `${esc(daysText(W.reg.days))} · `}${W.reg.kind === "win" ? `${esc(W.reg.from)}–${esc(W.reg.to)}` : W.reg.kind === "week" ? `${weekWord({ mode: W.reg.wmode })} ${esc(weekText({ t: W.reg.wt }))}` : `${W.reg.mode === "arr" ? "Ankunft bis" : "ab"} ${esc(W.reg.at)}`}</span><button class="link" id="regEdit">ändern</button></div>` : ""}
      ${W.retNote ? `<p class="small warn-t" style="margin:6px 2px 0">${esc(W.retNote)}</p>` : ""}
      ${(() => { const qF = !W.rFrom ? `${qChip("data-qhere", `${ic("locate", "i-in")}Mein Standort`)}${qChip("data-qtrain", `${ic("bus", "i-in")}Ich sitze in einer Bahn`)}${quickPlaces("rf", 2, W.rTo ? pkPlaceKey(W.rTo) : "")}` : "";
        const qT = W.rFrom && !W.rTo ? `${quickPlaces("rt", 3, pkPlaceKey(W.rFrom))}${dests.slice(0, W.quick ? 3 : 0).map((d, i) => qChip(`data-qd="${i}"`, `${ic("clock", "i-in")}${esc(cleanStop(d.name))}`)).join("")}` : "";
        const swap = W.rFrom || W.rTo ? `<button class="swap-btn" data-swap aria-label="Start und Ziel tauschen" title="Start und Ziel tauschen (Rückfahrt)">${ic("swap")}</button>` : "";
        return `<div class="route-card">${pickField("rf", "Von", W.rFrom, undefined, "", "", qF)}${pickField("rt", "Nach", W.rTo, undefined, "", swap, qT)}</div>`; })()}
      ${W.regIntent && W.reg ? "" : (() => { if (!W.byArr && W.when && W.when < Date.now() - 2 * MIN) { W.when = Date.now(); W.timeNote = ""; }   // stehengebliebene Zeit (z. B. über Mitternacht, Morgentest 27.12.) → wieder „jetzt“
        const open = (W.whenOpen ?? (!!W.editId || !!W.timeNote)) || !!W.cal, v = W.when || Date.now();
        const txt = Math.abs(v - Date.now()) < 2 * MIN && !W.byArr ? "jetzt" : `${sameDay(v, Date.now()) ? "heute" : sameDay(v, Date.now() + 864e5) ? "morgen" : new Date(v).toLocaleDateString("de-DE", { weekday: "short", day: "numeric", month: "short" })}, ${hm(new Date(v).toISOString())}`;
        return `<div class="opts${open ? " open" : ""}"><button class="opts-head" data-whenopen aria-expanded="${open}">${ic("clock")}<span>${W.byArr ? "Ankunft bis" : "Abfahrt"}</span><span class="muted small">${txt}</span><svg class="ic chev${open ? " up" : ""}" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>
          ${open ? `<div class="seg tmode" role="group" aria-label="Zeit gilt für" style="margin:2px 0 6px;grid-template-columns:1fr 1fr"><button data-tmode="dep" aria-pressed="${!W.byArr}"><b>Abfahrt ab</b></button><button data-tmode="arr" aria-pressed="${!!W.byArr}"><b>Ankunft bis</b></button></div>${whenPicker("when")}` : ""}</div>`; })()}
      ${W.quick ? "" : `<div class="opts${W.optsOpen ? " open" : ""}"><button class="opts-head" data-optsopen aria-expanded="${!!W.optsOpen}">${ic("sliders")}<span>Optionen</span><span class="muted small">${REGIONAL ? "nur Nahverkehr" : "alle Verkehrsmittel"}${W.editId ? "" : ` · Umstieg ${MINT ? `${MINT} Min.` : "wie geplant"}`}</span><svg class="ic chev${W.optsOpen ? " up" : ""}" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>
        ${W.optsOpen ? `<label class="small chk" style="margin-top:4px"><input type="checkbox" id="onlyReg" ${REGIONAL ? "checked" : ""}> Nur Nahverkehr (z. B. mit Deutschlandticket – ohne ICE/IC)</label>
        ${W.editId ? "" : `<p class="small muted" style="margin:12px 0 4px">Zeit, die ich mindestens zum Umsteigen brauche</p>${minTChips()}`}` : ""}</div>`}
      ${err}<button class="btn" id="go">${W.regIntent && (W.reg?.kind === "win" || W.reg?.kind === "week") ? "Speichern" : W.regIntent ? "Verbindung wählen" : "Verbindungen suchen"}</button>
      ${W.regIntent || W.quick ? "" : `<p class="pk-h" style="margin:22px 4px 6px">Oder</p><ul class="pl-list">
        <li><button class="pk-row" id="byTrain"><span class="pk-ic">${ic("board")}</span><span class="pk-tx"><b>Aus der Abfahrtstafel wählen</b><small>Zug oder Bus direkt an der Haltestelle</small></span>${ic("chevr")}</button></li>
        ${W.editId || W.impOpen ? "" : `<li><button class="pk-row" id="impOpen"><span class="pk-ic">${ic("ticket")}</span><span class="pk-tx"><b>Gebuchtes Ticket einlesen</b><small>Foto, PDF oder geteilter Text</small></span>${ic("chevr")}</button></li>`}</ul>`}${back}`;
    document.getElementById("impOpen")?.addEventListener("click", () => { W.impOpen = true; render(); scrollTo(0, 0); });
    $app.querySelectorAll("[data-qd]").forEach(b => b.onclick = () => { W.rTo = dests[+b.dataset.qd]; W.error = ""; W.when = keepWhen(); if (W.rFrom) { W.conns = null; W.step = "conns"; } render(); });
    $app.querySelectorAll("[data-pl]").forEach(b => b.onclick = () => { W.rTo = placeObj(PLACES[+b.dataset.pl]); W.error = ""; W.when = keepWhen(); if (W.rFrom) { W.conns = null; W.step = "conns"; } render(); });
    const setEnd = (key, st) => { if (!W) return; W[key === "rf" ? "rFrom" : "rTo"] = st; if (key === "rf") W.inTrain = null; if (W.typed) delete W.typed[key]; W.retNote = ""; W.error = ""; if (key === "rf" && W.autoNext) W.autoEnds = true; W.autoNext = false;
      if (W.quick && key === "rt" && W.rFrom) { W.when = keepWhen(); W.conns = null; W.step = "conns"; } render(); };
    $app.querySelectorAll("[data-pick]").forEach(b => b.onclick = async () => { const key = b.dataset.pick, other = key === "rf" ? W.rTo : W.rFrom;
      const r = await openPicker({ title: key === "rf" ? "Von" : W.quick ? "Wohin?" : "Nach", here: key === "rf", skipKey: other ? pkPlaceKey(other) : "" });
      if (r === "new") { W.plFor = key; return startPlace(null); } if (r) setEnd(key, r.st); });
    $app.querySelectorAll("[data-pickclear]").forEach(b => b.onclick = () => { W[b.dataset.pickclear === "rf" ? "rFrom" : "rTo"] = null; if (b.dataset.pickclear === "rf") W.inTrain = null; render(); });
    $app.querySelectorAll("[data-qpl]").forEach(b => b.onclick = () => { const [key, i] = b.dataset.qpl.split("|"); countPlace(PLACES[+i]); setEnd(key, placeObj(PLACES[+i])); });
    $app.querySelector("[data-qhere]")?.addEventListener("click", async () => { const r = await openPicker({ title: "Von", here: true, startNear: true }); if (r && r !== "new") setEnd("rf", r.st); });
    $app.querySelector("[data-qtrain]")?.addEventListener("click", () => { uiev("ot_new"); useTrain(); });
    $app.querySelectorAll("[data-plf]").forEach(b => b.onclick = () => { const [f, i] = b.dataset.plf.split("|"); W[f === "rf" ? "rFrom" : "rTo"] = placeObj(PLACES[+i]); if (W.typed) delete W.typed[f]; W.error = ""; render(); });
    $app.querySelector("[data-pladd]")?.addEventListener("click", () => startPlace());
    $app.querySelector("[data-pledit]")?.addEventListener("click", () => { W.plEdit = !W.plEdit; render(); });
    $app.querySelectorAll("[data-plmod]").forEach(b => b.onclick = () => startPlace(+b.dataset.plmod));
    for (const [id, k] of [["rf", "rFrom"], ["rt", "rTo"]]) {
      const inp = document.getElementById(id); if (!inp) continue; let t;
      const find = () => searchInto(inp.value, `${id}Res`, st => { W[k] = st; if (W.typed) delete W.typed[id]; W.error = ""; render(); }, true);
      inp.oninput = () => { (W.typed ||= {})[id] = inp.value; saveW(); clearTimeout(t); t = setTimeout(find, 250); };
      if (inp.value.trim().length >= 2) find();          // nach dem Neuzeichnen die Treffer wieder zeigen
    }
    // Von: Bahnhöfe in der Nähe des Standorts zur Auswahl
    $app.querySelectorAll("[data-near]").forEach(b => b.onclick = () => {
      if (!navigator.geolocation) return alert("Dein Gerät gibt keinen Standort heraus.");
      const ul = document.getElementById(`${b.dataset.near}Res`); ul.innerHTML = `<li><div class="spinner"></div></li>`;
      navigator.geolocation.getCurrentPosition(async pos => {
        try {
          const list = [{ eva: "", name: "Mein Standort", area: "genau hier", lat: pos.coords.latitude, lon: pos.coords.longitude, stop: true, dist: 0, here: true },
            ...await api(`/api/stations/near?lat=${pos.coords.latitude}&lon=${pos.coords.longitude}`)];
          ul.innerHTML = list.length ? list.map((st, i) => `<li><button data-ns="${i}"><b>${esc(st.name)}</b><br><span class="small muted">${st.here ? "genau hier – mit Fußweg zur nächsten Haltestelle" : `ca. ${st.dist < 1000 ? `${Math.round(st.dist / 10) * 10} m` : `${(st.dist / 1000).toFixed(1).replace(".", ",")} km`} entfernt`}</span></button></li>`).join("")
            : `<li class="muted small">Kein Bahnhof in der Nähe gefunden – bitte Namen eingeben.</li>`;
          ul.querySelectorAll("[data-ns]").forEach(x => x.onclick = () => { W.rFrom = list[+x.dataset.ns]; if (W.typed) delete W.typed.rf; W.error = ""; render(); });
        } catch (e) { ul.innerHTML = `<li class="err">${esc(e.message)}</li>`; }
      }, err => { ul.innerHTML = ""; alert(err.code === 1 ? "Ohne Erlaubnis für den Standort geht das nicht. Du kannst sie in den Browser-Einstellungen erteilen." : "Standort gerade nicht verfügbar."); },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
    });
    $app.querySelectorAll("[data-clear]").forEach(b => b.onclick = () => { W[b.dataset.clear === "rf" ? "rFrom" : "rTo"] = null; render(); });
    // Nach der Demo: erst „Von“, danach „Nach“ gleich offen (Testrunde 23.12.) – schließt man die Auswahl, geht nichts von selbst wieder auf
    if (W.autoEnds) { const k = !W.rFrom ? "rf" : !W.rTo ? "rt" : ""; W.autoEnds = false; W.autoNext = k === "rf"; if (k) setTimeout(() => $app.querySelector(`[data-pick="${k}"]`)?.click(), 60); }
    $app.querySelector("[data-swap]")?.addEventListener("click", () => { [W.rFrom, W.rTo] = [W.rTo, W.rFrom]; W.retNote = ""; W.error = ""; render(); });
    bindWhen("when", () => {});
    $app.querySelectorAll("[data-mt]").forEach(b => b.onclick = () => { setMinT(+b.dataset.mt); render(); });
    document.getElementById("regEdit")?.addEventListener("click", () => { W.step = "regsetup"; render(); });
    $app.querySelector("[data-whenopen]")?.addEventListener("click", e => { const open = e.currentTarget.getAttribute("aria-expanded") === "true"; W.whenOpen = !open; if (open) W.cal = null; render(); });
    $app.querySelector("[data-optsopen]")?.addEventListener("click", () => { W.optsOpen = !W.optsOpen; render(); });
    document.getElementById("go").onclick = () => {
      if (!W.rFrom || !W.rTo) { W.error = missingEndsMsg(); uiev(W.typed?.rf?.trim() || W.typed?.rt?.trim() ? "s_nopick" : "s_missing"); render(); document.querySelector(".err, .error")?.scrollIntoView({ block: "center" }); return; }
      if (sameEnds()) { W.error = SAME_ENDS; render(); document.querySelector(".err, .error")?.scrollIntoView({ block: "center" }); return; }
      if (W.regIntent && W.reg?.kind === "win") return saveWindowRoutine();
      if (W.regIntent && W.reg?.kind === "week") return saveWeekRoutine();     // Wochenplan: Verbindung wird je Tag gesucht   // Zeitfenster: keine einzelne Verbindung nötig
      if (W.quick) W.when = keepWhen();
      else if (!W.byArr && !W.regIntent && W.when && W.when < Date.now()) W.when = Date.now();   // Seite stand länger offen: ab jetzt suchen, nicht ab der alten Uhrzeit
      if (W.regIntent && W.reg?.kind === "fix") regWhen();   // nach „Früher/Später“ und Zurück wieder von der eigentlichen Uhrzeit aus suchen
      W.arrAfter = null; W.conns = null; W.error = ""; W.fav = null; W.step = "conns"; render(); };
    // Favorit antippen → Tag wählen → suchen (etwas vor der üblichen Uhrzeit, damit sie sicher dabei ist)
    const favSearch = (f, ms) => { W.when = Math.max(Date.now(), ms - 15 * MIN); W.rFrom = f.from; W.rTo = f.to; W.fav = f; W.favOpen = null; W.cal = null; W.conns = null; W.error = ""; W.step = "conns"; render(); };
    $app.querySelectorAll("[data-fav]").forEach(b => b.onclick = () => { const i = +b.dataset.fav; W.favOpen = W.favOpen === i ? null : i; W.cal = null; render(); });
    $app.querySelectorAll("[data-favday]").forEach(b => b.onclick = () => favSearch(FAVS[W.favOpen], +b.dataset.favday));
    $app.querySelector("[data-favcal]")?.addEventListener("click", () => { const f = FAVS[W.favOpen]; W.favwhen = nextAt(f.time); W.calM = W.favwhen; W.cal = W.cal === "favwhen" ? null : "favwhen"; render(); });
    // Tag im Kalender → gleich suchen
    $app.querySelectorAll(".fav-days [data-day]").forEach(b => b.onclick = () => {
      const f = FAVS[W.favOpen], [h, m] = f.time.split(":").map(Number), d = new Date(+b.dataset.day); d.setHours(h, m, 0, 0); favSearch(f, d.getTime()); });
    $app.querySelectorAll(".fav-days [data-calm]").forEach(b => b.onclick = () => { const d = new Date(W.calM); d.setDate(1); d.setMonth(d.getMonth() + +b.dataset.calm); W.calM = d.getTime(); render(); });
    $app.querySelector("[data-favtoggle]")?.addEventListener("click", () => { FAV_OPEN = !FAV_OPEN; W.favOpen = null; try { localStorage.setItem("rb_favs_open", FAV_OPEN ? "1" : "0"); } catch {} render(); });
    $app.querySelector("[data-favall]")?.addEventListener("click", () => { W.favAll = true; render(); });
    $app.querySelectorAll("[data-favdel]").forEach(b => b.onclick = async () => { if (!(await ask("Favorit entfernen?", { ok: "Entfernen", danger: true }))) return; const id = FAVS[+b.dataset.favdel]?.id; changeFavs(L => L.filter(x => x.id !== id)); render(); });
    document.getElementById("byTrain") && (document.getElementById("byTrain").onclick = () => { W.mode = "train"; W.step = "station"; W.error = ""; render(); });
    document.getElementById("impFile")?.addEventListener("change", e => importFiles([...e.target.files]));
    document.getElementById("impTextBtn")?.addEventListener("click", () => { W.showText = !W.showText; render(); });
    const it = document.getElementById("impText"); if (it) it.oninput = () => { W.impText = it.value; if (W.impErr && it.value.trim().length >= 10) { W.impErr = ""; document.getElementById("impErr")?.remove(); } };
    const ip = document.getElementById("impPaste");
    if (ip) ip.onclick = async () => { try { W.impText = await navigator.clipboard.readText(); render(); } catch { alert("Einfügen bitte per langem Tippen ins Textfeld."); } };
    // Leeres Feld gar nicht erst abschicken (Morgentest 27.12.)
    const ig = document.getElementById("impGo"); if (ig) ig.onclick = () => { if ((W.impText || "").trim().length < 10) { W.impErr = "Bitte zuerst den Text mit deiner Verbindung einfügen – zum Beispiel aus der DB-App über „Teilen“ → „Text kopieren“."; render(); document.getElementById("impText")?.focus(); return; } W.impErr = ""; runImport({ text: W.impText || "" }); };
  }

  else if (W.step === "conns") {
    const K = keepInfo(), ph = keepPhase();
    const fullDate = ms => new Date(ms).toLocaleString("de-DE", { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" });
    // Was wird gesucht? ganze Fahrt · bis zum ersten festen Zug · ab dem letzten festen Zug
    const sFrom = ph === "post" ? K.last.arrAt : W.rFrom, sTo = ph === "pre" ? K.first.at : W.rTo;
    const sub = !K ? `${W.byArr ? "Ankunft bis" : "Abfahrt ab"} ${fullDate(W.when)}${REGIONAL ? " · nur Nahverkehr" : ""}` : ph === "pre" ? `zum ${esc(K.first.label)} um ${hm(K.first.dep)}` : ph === "post" ? `ab ${fullDate(W.postWhen || K.earliest)}` : "";
    const stepNote = K && K.pre && K.post ? `<p class="small" style="margin:0 2px 6px"><b>${ph === "pre" ? "Teil 1 von 2" : "Teil 2 von 2"}:</b> ${ph === "pre" ? `bis ${esc(cleanStop(K.first.at.name))}` : `ab ${esc(cleanStop(K.last.to || ""))}`}</p>` : "";
    const title = ph === "none" ? `${esc(W.rFrom.name)} → ${esc(W.rTo.name)}` : `${esc(sFrom.name)} → ${esc(sTo.name)}`;
    $app.innerHTML = `${head}<h1>${title}</h1><div class="chg-row">${W.mode === "route" && !W.editId && !W.regIntent ? `<button class="chip sm-chip" id="chgRoute">${ic("edit", "i-in")}Start oder Ziel ändern</button>` : ""}${!K && !W.editId && !W.regIntent ? `<button class="chip sm-chip" id="chgTime">${ic("clock", "i-in")}Andere Zeit</button>` : ""}</div><p class="muted small">${(W.editId ? W.minT : MINT) ? `Umstiege mind. ${W.editId ? W.minT : MINT} Min. · ` : ""}${sub}</p>
      ${W.timeNote && !K && sameDay(W.when, Date.now() + 864e5) ? `<div class="banner warnbox small" role="status">${esc(W.timeNote)}</div>` : ""}${ph === "post" && K.pre ? "" : keepPicker()}${stepNote}
      ${ph === "none" ? "" : `${err}${W.conns && (ph === "pre" ? true : !K && W.when > Date.now() + 5 * MIN) ? `<button class="btn sec mini" id="earlierC">↑ Frühere Verbindungen</button>` : ""}
      ${W.conns && !W.editId ? `<button class="chip buf-chip sm-chip" id="bufC" aria-pressed="${!!W.buf}">${W.buf ? `${ic("check", "i-in")} Mehr Puffer (mind. ${searchMin()} Min.)` : `${ic("clock", "i-in")} Mehr Puffer beim Umsteigen`}</button>
        ${W.buf ? `<p class="small muted" style="margin:4px 2px 10px">Oft dieselbe Ankunft, nur früher los. Deine eingestellte Umstiegszeit für die Überwachung bleibt.</p>` : ""}` : ""}
      ${ph === "none" ? "" : flixNote()}<div>${!W.conns ? `<div class="spinner"></div>` : ph === "pre" && !W.conns.length ? `<p class="muted">${W.depMin ? `Später erreichst du den ${esc(K.first.label)} um ${hm(K.first.dep)} nicht mehr.` : "Keine passende Verbindung gefunden."}</p>` : !W.conns.length && W.connErr ? `<button class="btn sec" data-retry>Erneut suchen</button>` : !W.conns.length ? `<p class="muted">Keine passende Verbindung gefunden.${REGIONAL ? " „Nur Nahverkehr“ ist an – vielleicht fährt hier nur ein Fernzug.</p><button class='btn sec mini' data-regoff>Auch Fernzüge zeigen</button><p class='muted' hidden>" : W.byArr ? " Probier eine spätere Ankunftszeit." : ""}</p>` : connList(W.conns)}</div>
      ${W.conns && (W.conns.length || K || (!W.connErr && !W.byArr)) ? `${ph === "pre" && (!W.conns.length || W.conns.length < 4) && W.depMin ? "" : ph === "pre" && !W.conns.length ? "" : `<button class="btn sec mini" id="laterC">${W.conns.length ? "↓ Spätere Verbindungen" : "Eine Stunde später suchen"}</button>`}` : ""}`}
      ${ph === "post" && K.pre ? `<button class="btn quiet" id="backPre">Zurück zu Teil 1</button>` : ""}
      ${W.conns || ph === "none" ? (W.editId ? `<button class="btn quiet" id="otherRoute">Anderer Tag, Start oder Ziel …</button>` : SPECIAL) : ""}${back}`;
    $app.querySelector("[data-retry]")?.addEventListener("click", () => { W.conns = null; W.connErr = false; W.error = ""; render(); });
    if (!W.conns && ph !== "none") funnel("search");
    if (!W.conns && ph !== "none") retryOnce(ph === "pre" && W.depMin ? `/api/connections?from=${placeParam(sFrom)}&to=${placeParam(sTo)}&min=${searchMin()}&time=${encodeURIComponent(new Date(W.depMin).toISOString())}`
      : ph === "pre" ? `/api/connections?from=${placeParam(sFrom)}&to=${placeParam(sTo)}&min=${searchMin()}&arrive=1&time=${encodeURIComponent(new Date(W.arrBy || K.latest).toISOString())}`
      : `/api/connections?from=${placeParam(sFrom)}&to=${placeParam(sTo)}&min=${searchMin()}${!K && W.byArr ? "&arrive=1" : ""}${REGIONAL ? "&regional=1" : ""}&time=${encodeURIComponent(new Date(ph === "post" ? (W.postWhen || Date.parse(K.last.arr) - MIN) : W.when).toISOString())}`)
      .then(c => { { const fx = c.filter(isFlixC), db = c.filter(x => !isFlixC(x)); W.flixHint = W.flix || REGIONAL ? null : flixBetter(fx, db, !K && W.byArr); if (!W.flix) c = db; }
        if (ph === "pre" && W.depMin) c = c.filter(x => Date.parse(x.legs[x.legs.length - 1].to.plan) <= K.latest + MIN && Date.parse(x.legs[0].from.plan) >= W.depMin).slice(0, 4);   // spätere, die den festen Zug noch erreichen
        else if (!K && W.byArr) c = arrPick(c, W.when, W.arrAfter);
        if (REGIONAL) c = c.filter(x => !x.legs.some(l => isFVc(l)));
        if (ph === "pre" && !W.depMin) {   // alle, die den festen Zug noch erreichen – früher UND später als bisher, die nächstgelegenen zur bisherigen Abfahrt
          const ref = Date.parse(W.ref.dep), max = W.depMax || Infinity;
          c = c.filter(x => Date.parse(x.legs[x.legs.length - 1].to.plan) <= K.latest + MIN && Date.parse(x.legs[0].from.plan) <= max && Date.parse(x.legs[0].from.plan) > Date.now())
            .sort((a, b) => Math.abs(Date.parse(a.legs[0].from.plan) - ref) - Math.abs(Date.parse(b.legs[0].from.plan) - ref)).slice(0, 6)
            .sort((a, b) => Date.parse(a.legs[0].from.plan) - Date.parse(b.legs[0].from.plan)); }
        else if (ph === "post") { const k = s => String(s || "").replace(/\s/g, "").toUpperCase(), sit = x => k(x.legs[0].label) === k(K.last.label);
          c = c.filter(x => sit(x) || Date.parse(x.legs[0].from.plan) >= K.earliest - MIN).sort((a, b) => (sit(b) - sit(a)) || (Date.parse(a.legs[0].from.plan) - Date.parse(b.legs[0].from.plan))); }   // im festen Zug sitzen bleiben zuerst, sonst erst nach Ankunft + Umstiegszeit
        // laut Live-Daten ausgefallen (Server hat geprüft): gar nicht erst anbieten – nur kurz sagen, dass es sie gab
        W.connsCutList = c.filter(x => x.cancelled); W.connsCut = W.connsCutList.length; W.showCut = false; c = c.filter(x => !x.cancelled);
        W.conns = W.fav ? [...c.filter(x => sameTrains(x, W.fav)), ...c.filter(x => !sameTrains(x, W.fav))] : c; W.error = ""; W.connErr = false; }).catch(e => { W.conns = []; W.connErr = true; W.error = e.message; }).then(render).then(() => { if (ph === "none" && !W.editId) repairList(); });
    const ec = document.getElementById("earlierC");
    if (ec && ph === "pre") ec.onclick = () => { const a = Math.min(...W.conns.map(c => Date.parse(c.legs[c.legs.length - 1].to.plan))), d = Math.min(...W.conns.map(c => Date.parse(c.legs[0].from.plan)));
      if (Number.isFinite(d)) { W.arrBy = a - MIN; W.depMax = d - MIN; } else { W.arrBy = null; W.depMax = W.depMin ? W.depMin - MIN : null; }
      W.depMin = null; W.conns = null; render(); };
    else if (ec && W.byArr && !K) ec.onclick = () => { const a = Math.min(...W.conns.map(c => Date.parse(c.legs[c.legs.length - 1].to.plan)));
      W.when = Number.isFinite(a) ? a - MIN : W.when - 60 * MIN; W.arrAfter = null; W.conns = null; render(); };   // Ankunft bis: vor der frühesten gezeigten Ankunft
    else if (ec) ec.onclick = () => { const first = W.conns[0] ? Date.parse(W.conns[0].legs[0].from.plan) : W.when; W.when = Math.max(Date.now(), Math.min(W.when, first) - 60 * MIN); W.conns = null; render(); };
    document.getElementById("bufC")?.addEventListener("click", () => { W.buf = !W.buf; W.conns = null; render(); });
    document.getElementById("flixOn")?.addEventListener("click", () => { W.flix = true; W.flixHint = null; W.conns = null; render(); });
    document.getElementById("flixOff")?.addEventListener("click", () => { W.flix = false; W.conns = null; render(); });
    const lc = document.getElementById("laterC");
    if (lc && ph === "pre") lc.onclick = () => { const d = Math.max(...W.conns.map(c => Date.parse(c.legs[0].from.plan))); W.depMin = (Number.isFinite(d) ? d : Date.parse(W.ref.dep)) + MIN; W.arrBy = null; W.depMax = null; W.conns = null; render(); };
    else if (lc && ph === "post") lc.onclick = () => { W.postWhen = Date.parse(W.conns[W.conns.length - 1].legs[0].from.plan) + MIN; W.conns = null; render(); };
    else if (lc && W.byArr && !K) lc.onclick = () => { const a = Math.max(...W.conns.map(c => Date.parse(c.legs[c.legs.length - 1].to.plan)));
      W.arrAfter = a; W.when = a + 60 * MIN; W.conns = null; render(); };   // Ankunft bis: die nächsten, die später ankommen
    else if (lc) lc.onclick = () => { const z = W.conns[W.conns.length - 1]; W.when = z ? Date.parse(z.legs[0].from.plan) + MIN : (W.when || Date.now()) + 60 * MIN; W.conns = null; render(); };   // leer: eine Stunde später weitersuchen
    $app.querySelectorAll("[data-c]").forEach(b => b.onclick = () => pickConnection(W.conns[+b.dataset.c]));
    $app.querySelector("[data-showcut]")?.addEventListener("click", () => { W.showCut = !W.showCut; render(); });
    $app.querySelectorAll("[data-fixinfo]").forEach(b => b.addEventListener("click", e => { e.stopPropagation(); e.preventDefault(); const k = +b.dataset.fixinfo; W.fixOpen = W.fixOpen === k ? null : k; render(); }, true));
    $app.querySelector("[data-showlate]")?.addEventListener("click", () => { W.showLate = !W.showLate; render(); });
    document.getElementById("otherTime")?.addEventListener("click", () => { W.step = "route"; W.conns = null; render(); });
    document.getElementById("chgTime")?.addEventListener("click", () => { W.quick = false; W.whenOpen = true; W.step = "route"; W.conns = null; render(); scrollTo(0, 0); });   // Zeit wählen auch nach „Schnell weg“ / „Meine Orte“ (Rückmeldung 19.12.)
    document.getElementById("chgRoute")?.addEventListener("click", () => { W.step = "route"; W.conns = null; W.legs = W.legs || []; render(); scrollTo(0, 0); });
    const reset = () => { W.arrBy = null; W.depMax = null; W.depMin = null; W.postWhen = null; W.preDone = false; W.preLegs = null; W.postLegs = null; W.conns = null; };
    $app.querySelectorAll("[data-keep]").forEach(b => b.onclick = () => { const v = b.dataset.keep; if (v === "") W.keepSet = []; else toggleKeep(+v); reset(); render(); });
    $app.querySelectorAll("[data-emt]").forEach(b => b.onclick = () => { W.minT = +b.dataset.emt; W.conns = null; W.arrBy = null; W.depMax = null; W.depMin = null; W.postWhen = null; render(); });
    document.getElementById("backPre")?.addEventListener("click", () => { reset(); render(); });
    document.getElementById("otherRoute")?.addEventListener("click", () => { W.step = "route"; W.keepSet = []; reset(); W.when = Math.max(Date.now(), Date.parse(W.ref.dep)); render(); });
  }

  else if (W.step === "pickTrip") {
    const past = t => Date.parse(t.legs[t.legs.length - 1].to.plan) < Date.now();
    const future = W.imported.filter(t => !past(t));
    $app.innerHTML = `<p class="steps">Eingelesen</p><h1>${W.savedOne ? `${esc(W.savedOne)} ist angelegt. Auch die ${W.imported.length === 1 ? "andere Fahrt" : "anderen Fahrten"}?` : "Welche Fahrt?"}</h1>${W.savedOne ? "" : askedNote(W.imported.flatMap(t => t.legs))}${W.note && !W.savedOne ? `<p class="small muted">${esc(W.note)}</p>` : ""}
      <ul class="list">${W.imported.map((t, i) => `<li><button data-it="${i}" ${past(t) ? "disabled" : ""}><b>${esc(t.label || `Fahrt ${i + 1}`)}</b>${past(t) ? ` <span class="late">schon vorbei</span>` : ""}<br>
        <span class="small muted">${esc(t.legs[0].from.name)} → ${esc(t.legs[t.legs.length - 1].to.name)} · ${new Date(t.legs[0].from.plan).toLocaleString("de-DE", { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" })}</span></button></li>`).join("")}</ul>
      ${future.length > 1 || (W.savedOne && future.length) ? `<button class="btn" id="allTrips">${future.length === 1 ? "Auch anlegen" : `Alle ${future.length} anlegen`}</button>` : ""}
      ${W.savedOne ? `<button class="btn quiet" id="doneImp">Nein, fertig</button>` : back}`;
    document.getElementById("doneImp")?.addEventListener("click", () => { W = null; go("home"); });
    $app.querySelectorAll("[data-it]").forEach(b => b.onclick = () => { W.multi = null; W.pickedIdx = +b.dataset.it; W.legs = W.imported[W.pickedIdx].legs; W.step = "leg"; render(); });
    const at = document.getElementById("allTrips");
    if (at) at.onclick = () => { W.multi = future.map(t => t.legs); W.legs = W.multi[0]; toTicket(); };
  }

  else if (W.step === "station") {
    $app.innerHTML = `${head}<h1>Wo steigst du ein?</h1><p class="small muted">Bahnhof oder Haltestelle (Bus, Tram, U-Bahn). Du wählst danach das Verkehrsmittel aus der Abfahrtstafel und deinen Ausstieg. Weitere Umstiege kannst du anhängen.</p>
      <div class="pk-search boxed">${ic("search")}<input type="search" id="q" placeholder="Bahnhof oder Haltestelle suchen" autocomplete="off" enterkeyhint="search" value="${esc(W.q || "")}"></div>
      <div class="qrow">${qChip("data-nearst", `${ic("locate", "i-in")}Mein Standort`)}</div>
      ${err}<ul class="list" id="res"></ul>${back}`;
    const q = document.getElementById("q");
    const choose = s => { W.station = s; W.from = Date.now(); W.step = "trains"; W.list = null; render(); };
    let t; q.oninput = () => { clearTimeout(t); W.q = q.value; t = setTimeout(() => searchInto(q.value, "res", choose, true), 250); };
    // Haltestellen und Bahnhöfe in der Nähe
    const nearBtn = $app.querySelector("[data-nearst]");
    // quiet: beim Öffnen von selbst (Standort schon erlaubt) – Liste zeigen, Fehler still
    const near = quiet => {
      if (!navigator.geolocation) return quiet ? undefined : alert("Dein Gerät gibt keinen Standort heraus.");
      const auto = W.nearAuto; W.nearAuto = false;
      const ul = document.getElementById("res"); ul.innerHTML = `<li><div class="spinner"></div></li>`;
      navigator.geolocation.getCurrentPosition(async pos => {
        try {
          const list = await api(`/api/stations/near?stops=1&wide=1&lat=${pos.coords.latitude}&lon=${pos.coords.longitude}`);
          ul.innerHTML = list.length ? (quiet ? `<li class="pk-h">In deiner Nähe</li>` : "") + list.map((x, i) => `<li><button data-ns="${i}" class="pk-row"><span class="pk-ic">${ic(stopIcon(x))}</span><span class="pk-tx"><b>${esc(cleanStop(x.name))}</b><small>${x.stop ? `${modeWord(x.modes) || "Haltestelle"} · ` : "Bahnhof · "}ca. ${x.dist < 1000 ? `${Math.round(x.dist / 10) * 10} m` : `${(x.dist / 1000).toFixed(1).replace(".", ",")} km`}</small></span></button></li>`).join("") : `<li class="muted small">Nichts in der Nähe gefunden.</li>`;
          ul.querySelectorAll("[data-ns]").forEach(b => b.onclick = () => { W.nearList = list.slice(0, 6); choose(list[+b.dataset.ns]); });
          // Kachel „Abfahrten hier“: gleich die Tafel der nächsten Haltestelle, die anderen zum Umschalten
          if (auto && list.length && W?.step === "station") { W.nearList = list.slice(0, 6); choose(list[0]); }
        } catch (e) { ul.innerHTML = `<li class="err">${esc(e.message)}</li>`; }
      }, err => { // keine Sackgasse (Ina 19.12.): Hinweis in der Liste und gleich ins Suchfeld
        ul.innerHTML = `<li class="muted small">${err.code === 1 ? "Ohne Standort geht's auch: oben einfach die Haltestelle eintippen." : "Standort gerade nicht verfügbar – oben die Haltestelle eintippen."}</li>`;
        $app.querySelector('input[type="search"], input[type="text"]')?.focus(); }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
    };
    nearBtn.onclick = () => near(false);
    // Standort schon erlaubt: die nächsten Haltestellen gleich zum Antippen zeigen (ohne erst „Mein Standort“)
    if (W.nearAuto) near(false); else if (W.q) q.oninput();
    else navigator.permissions?.query({ name: "geolocation" }).then(p => { if (p.state === "granted" && W?.step === "station" && !q.value) near(true); }).catch(() => {});
  }

  else if (W.step === "trains") {
    const base = W.legs.length ? Date.parse(W.legs[n - 1].to.plan) : Date.now();
    const arrMs = W.legs.length ? legArrMs(W.legs[n - 1]) : 0;   // Morgentest 30.12.: mit bekannter Verspätung
    $app.innerHTML = `${head}<h1>${W.station.eva && !W.station.ids?.length ? "Welcher Zug" : "Was fährst du"} ab ${esc(W.station.name)}?</h1>
      ${!W.legs.length && W.nearList?.length ? `<div class="qrow">${qChip(`data-nsother`, `${ic("search", "i-in")} Andere`)}${W.nearList.map((x, i) => qChip(`data-nsw="${i}" aria-pressed="${x === W.station}"`, `${esc(cleanStop(x.name))} <small class="muted">${x.dist < 1000 ? `${Math.round(x.dist / 10) * 10} m` : `${(x.dist / 1000).toFixed(1).replace(".", ",")} km`}</small>`)).join("")}</div>` : ""}
      ${W.legs.length ? `<p class="muted small">Ankunft dort laut Plan ${hm(W.legs[n - 1].to.plan)}${arrMs - base >= MIN ? `, heute voraussichtlich ${hm(new Date(arrMs).toISOString())}` : ""}. Züge, die vorher abfahren, sind grau.</p>` : whenPicker("from")}
      ${err}${W.list && W.from > Date.now() + 5 * MIN && !W.legs.length ? `<button class="btn sec" id="earlier">↑ Frühere Fahrten</button>` : ""}
      ${W.list ? kindChips(W.list) : ""}
      <div id="trains">${W.list ? trainList(kindShown(W.list), arrMs) : `<div class="spinner"></div>`}</div>
      ${W.list ? `<button class="btn sec" id="later">↓ Spätere Fahrten</button>` : ""}${back}`;
    if (!W.legs.length) bindWhen("from", () => { W.list = null; });
    $app.querySelectorAll("[data-nsw]").forEach(b => b.onclick = () => { W.station = W.nearList[+b.dataset.nsw]; W.list = null; render(); });
    $app.querySelector("[data-nsother]")?.addEventListener("click", () => { W.step = "station"; W.nearAuto = false; W.q = ""; W.list = null; render(); setTimeout(() => $app.querySelector("input")?.focus(), 50); });
    const earlier = document.getElementById("earlier");
    if (earlier) earlier.onclick = () => { W.from = Math.max(Date.now(), W.from - 60 * MIN); W.list = null; render(); };
    const later = document.getElementById("later");
    if (later) later.onclick = () => { const l = W.list[W.list.length - 1]; W.from = l ? Date.parse(l.rt) + MIN : W.from + 60 * MIN; W.list = null; render(); };
    if (!W.list) {
      const from = W.legs.length ? Math.max(W.from, base) : W.from;
      const time = encodeURIComponent(new Date(from).toISOString());
      (async () => {
        const st = W.station;
        // zusammengefasste Haltestelle (Bus, Tram, S-Bahn …): alle Kennungen abfragen; leer → DB-Tafel
        if (st.ids?.length) {
          const all = (await Promise.all(st.ids.map(id => api(`/api/stopdepartures?id=${encodeURIComponent(id)}&time=${time}`).catch(() => [])))).flat();
          const seen = new Set(), l = all.filter(x => { const k = x.tripId || `${x.label}@${x.plan}`; if (seen.has(k)) return false; seen.add(k); return true; }).sort((a, b) => Date.parse(a.rt) - Date.parse(b.rt));
          if (l.length || !st.eva) return l;
        }
        if (st.eva) return api(`/api/departures?eva=${st.eva}&time=${time}`);
        // Haltestelle ohne Kennung (z. B. Ausstieg der vorigen Fahrt): nächste Haltestelle am Ort nachschlagen
        if (!st.id && st.lat != null) { const n = (await api(`/api/stations/near?stops=1&lat=${st.lat}&lon=${st.lon}`)).find(x => x.stop || x.eva); if (n?.eva) { W.station = { ...st, eva: n.eva }; return api(`/api/departures?eva=${n.eva}&time=${time}`); } if (n) st.id = n.id; }
        if (!st.id) throw new Error("Für diese Haltestelle finde ich keine Abfahrten.");
        return api(`/api/stopdepartures?id=${encodeURIComponent(st.id)}&time=${time}`);
      })().then(l => { W.list = l; W.error = ""; }).catch(e => { W.list = []; W.error = e.message; }).then(render);
    }
    $app.querySelectorAll("[data-kind]").forEach(b => b.onclick = () => { const k = b.dataset.kind, s0 = new Set(W.kinds || []); if (k === "*") s0.clear(); else s0.has(k) ? s0.delete(k) : s0.add(k); W.kinds = [...s0]; render(); });
    $app.querySelectorAll("[data-j]").forEach(b => b.onclick = () => { W.train = kindShown(W.list)[+b.dataset.j]; W.tripStops = null; W.step = "exit"; render(); });
  }

  else if (W.step === "exit" && W.train.tripId) {
    const tr = W.train;
    $app.innerHTML = `${head}<h1>Wo steigst du aus?</h1><p class="muted picked-train">${pickedTrain(tr)}${tr.stop ? ` · ${esc(cleanStop(tr.stop.name))}` : ""}${tr.platform ? ` · ${esc(platWord(tr, tr.platform))}` : ""}</p>
      ${err}<div>${W.tripStops ? `<ul class="list">${W.tripStops.map((s, i) => `<li><button data-ts="${i}"><b>${esc(s.name)}</b> <span class="small muted">an ${hm(s.plan)}</span></button></li>`).join("") || `<li><p class="muted">Keine Halte bekannt.</p></li>`}</ul>` : `<div class="spinner"></div>`}</div>${back}`;
    if (!W.tripStops) api(`/api/tripstops?trip=${encodeURIComponent(tr.tripId)}&after=${encodeURIComponent(tr.plan)}`)
      .then(l => { W.tripStops = l; }).catch(e => { W.tripStops = []; W.error = e.message; }).then(render);
    $app.querySelectorAll("[data-ts]").forEach(b => b.onclick = () => {
      const s = W.tripStops[+b.dataset.ts], st = W.station;
      W.legs.push({ jid: "", tid: tr.tripId, label: tr.label, mode: tr.mode || "",
        from: tr.stop ? { eva: "", name: tr.stop.name, plan: tr.plan, platform: tr.platform || "", lat: tr.stop.lat, lon: tr.stop.lon, stopId: tr.stopId || tr.stop.id }
          : { eva: st.eva || "", name: st.name, plan: tr.plan, platform: tr.platform || "", lat: st.lat, lon: st.lon, stopId: tr.stopId || st.id || "" },
        to: { eva: s.eva || "", name: s.name, plan: s.plan, platform: s.track || "", lat: s.lat, lon: s.lon, stopId: s.stopId || "" } });
      W.tripStops = null; W.step = "leg"; W.error = ""; render();
    });
  }

  else if (W.step === "exit") {
    const tr = W.train, stops = [...tr.via.filter(v => v.name), ...tr.direction.filter(d => d.name && !tr.via.some(v => v.eva === d.eva))];
    $app.innerHTML = `${head}<h1>Wo steigst du aus?</h1><p class="muted picked-train">${pickedTrain(tr)}${tr.platform ? `, ${esc(platWord(tr, tr.platform))}` : ""}</p>
      ${err}<ul class="list">${stops.map((s, i) => `<li><button data-s="${i}">${esc(s.name)}</button></li>`).join("") || `<li><p class="muted">Keine Halte bekannt.</p></li>`}</ul>
      <p class="small muted">Dein Bahnhof fehlt? Suche ihn:</p>
      <input type="search" id="q2" placeholder="Ausstiegsbahnhof" autocomplete="off"><ul class="list" id="res2"></ul>${back}`;
    const pick = s => resolveLeg(s, stops.some(x => x.eva === s.eva));
    $app.querySelectorAll("[data-s]").forEach(b => b.onclick = () => pick(stops[+b.dataset.s]));
    const q2 = document.getElementById("q2"); let t;
    q2.oninput = () => { clearTimeout(t); t = setTimeout(() => searchInto(q2.value, "res2", pick), 250); };
  }

  else if (W.step === "leg") {
    // Morgentest 30.12.: oben dieselbe Rechnung wie unten in der Fahrt (mit bekannter Verspätung) – nie „0 Min., ich behalte ihn im Blick“, wenn er nicht klappt
    const gaps = previewTrip(W.legs).transfers.map(x => ({ at: x.at, gap: x.gap }));
    const broken = gaps.filter(x => x.gap < 0).sort((a, b) => a.gap - b.gap)[0];
    const tight = broken ? null : gaps
      // „wie geplant“ aus der Suche: Umstiegszeit ist geprüft
      .filter(x => (MINT > 0 ? x.gap < MINT : W.mode !== "route" && x.gap < 5)).sort((a, b) => a.gap - b.gap)[0];
    funnel("pick");
    $app.innerHTML = `${head.replace(/Teilstrecke \d+|Neue Reise/, "Deine Fahrt")}<h1>Passt das so?</h1>
      <p class="muted small">${new Date(W.legs[0].from.plan).toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Berlin" })}</p>${askedNote(W.legs)}${W.note ? `<p class="small muted">${esc(W.note)}</p>` : ""}
      ${W.fixNote ? `<p class="small fix-line"><span class="fix-i" data-fixnote role="button" tabindex="0">ⓘ angepasst</span>${W.fixShow ? ` <span class="muted">${esc(W.fixNote)}</span>` : ""}</p>` : W.liveBad ? `<div class="banner warnbox small"><b>${esc(W.liveBad)}.</b> Besser eine andere Verbindung wählen.</div>` : ""}
      ${broken ? `<div class="banner warnbox small"><b>Umstieg in ${esc(cleanStop(broken.at))} klappt nicht:</b> Der Anschluss fährt ${-broken.gap} Min. vor deiner Ankunft ab. Besser eine andere Fahrt wählen.</div>`
        : tight ? `<div class="banner info small"><b>Knapper Umstieg in ${esc(cleanStop(tight.at))}: ${tight.gap} Min.</b> Ich behalte ihn im Blick.</div>` : ""}
      <div class="card flat chain-card">${timeline(previewTrip(W.legs))}</div>
      ${W.legs.some(l => l.walkAlt) ? `<p class="small muted">${ic("walk", "i-in")} ${W.legs.filter(l => l.walkAlt).map(l => `${esc(nice(l))} bis ${esc(cleanStop(l.to.name))}: geht auch zu Fuß, ca. ${l.walkAlt} Min.`).join(" · ")}</p>` : ""}
      ${W.legs.some(l => l.kept) ? `<p class="small muted">${W.legs.filter(l => l.kept).map(l => esc(nice(l))).join(", ")}: wie bisher</p>` : ""}
      ${repeatBlock()}${pushTick()}
      <button class="btn sticky-done" id="done">${W.editId ? "Fahrt so ändern" : W.multi || (W.legs.some(isFVc) && !W.quick) ? "Weiter" : W.reg ? "Regelmäßig anlegen" : "Fahrt anlegen"}</button>
      ${W.mode !== "train" ? "" : `<button class="btn sec" id="more">Umstieg in ${esc(W.legs[n - 1].to.name)} hinzufügen</button>`}
      ${W.mode === "import" ? `<button class="btn quiet" id="undo">Nicht anlegen</button>` : W.mode === "route" ? `<button class="btn quiet" id="undo">Andere Verbindung wählen</button>` : `<button class="btn quiet" id="undo">Letzte Teilstrecke entfernen</button>`}${back}`;
    // Pendler: „einmal oder regelmäßig“ und Mitteilungen direkt hier – kein eigener Schritt mehr
    $app.querySelectorAll("[data-rep]").forEach(b => b.onclick = () => { const v = b.dataset.rep, r = repInfo();
      if (v === "once") W.reg = null;
      else if (v === "quick") W.reg = { name: "", days: r.days, kind: "fix", from: "", to: "", hol: true };
      else { W.reg = null; W.step = "regular"; W.regMore = true; }
      render(); });
    document.getElementById("pushTick")?.addEventListener("change", e => { W.pushNo = !e.target.checked; });
    $app.querySelector("[data-fixnote]")?.addEventListener("click", () => { W.fixShow = !W.fixShow; render(); });
    document.getElementById("done").onclick = () => {
      if (!W.editId && document.getElementById("pushTick")) { if (W.pushNo) funnel("push_skip"); else W.pushAsk = askPerm(); }   // im selben Tipp fragen (sonst blockt der Browser)
      if (W.editId) return saveTrip(W.editTicket);
      if (W.regIntent && !W.regPreset && !W.reg) { W.step = "regular"; render(); } else toTicket(); };
    if (document.getElementById("more")) document.getElementById("more").onclick = () => { const l = W.legs[n - 1]; W.station = { eva: l.to.eva, name: l.to.name, lat: l.to.lat, lon: l.to.lon }; W.from = Date.parse(l.to.plan); W.list = null; W.step = "trains"; render(); };
    document.getElementById("undo").onclick = () => { if (W.mode === "import") { W.legs = []; W.step = W.imported?.length > 1 ? "pickTrip" : "route"; } else if (W.mode === "route") { W.legs = []; W.step = "conns"; W.preDone = false; W.preLegs = null; W.postLegs = null; W.conns = null; } else { W.legs.pop(); W.step = W.legs.length ? "leg" : "station"; } render(); };
  }

  else if (W.step === "regular") {
    // Vor dem Ticket: regelmäßig überwachen? (z. B. Arbeitsweg) – mit Tagen und genauer Abfahrt oder Zeitfenster
    const l0 = W.legs[0], dep = Date.parse(l0.from.plan), depHm = hm(dep), dow = ((new Date(new Date(dep).toLocaleDateString("en-CA", { timeZone: "Europe/Berlin" }) + "T12:00:00Z").getUTCDay() + 6) % 7) + 1;
    if (!W.reg && W.regMore) {   // aus „Andere Tage …“ unter der Verbindung: gleich das Formular
      const p = x => String(x).padStart(2, "0"), mins = +depHm.slice(0, 2) * 60 + +depHm.slice(3), a = Math.max(0, Math.floor((mins - 15) / 15) * 15), b = Math.min(23 * 60 + 59, a + 60);
      W.reg = { name: "", days: dow <= 5 ? [1, 2, 3, 4, 5] : [dow], kind: "fix", from: `${p(Math.floor(a / 60))}:${p(a % 60)}`, to: `${p(Math.floor(b / 60))}:${p(b % 60)}`, hol: true, custom: true };
    }
    if (!W.reg) {
      const wk = dow <= 5, quick = wk ? "Mo–Fr" : DOW[dow - 1];
      // Über „Mein Weg“ gekommen: es ist schon klar, dass es regelmäßig ist – nur noch die Tage
      $app.innerHTML = `<p class="steps">${W.regIntent ? "Neue regelmäßige Fahrt" : "Deine Fahrt"}</p><h1>${W.regIntent ? "An welchen Tagen?" : "Einmal oder öfter?"}</h1>
        <p class="muted small">${esc(cleanStop(l0.from.name))} → ${esc(cleanStop(W.legs[W.legs.length - 1].to.name))}, ab ${depHm}</p>${err}
        ${W.regIntent ? `<button class="btn big-btn" id="regQuick">Jeden ${quick} um ${depHm}</button>`
          : `<button class="btn big-btn" id="regNo">Nur diese Fahrt</button><button class="btn sec" id="regQuick">Regelmäßig: jeden ${quick} um ${depHm}</button>`}
        <button class="btn quiet" id="regYes">Andere Tage oder Zeitfenster …</button>${back}`;
      document.getElementById("regNo")?.addEventListener("click", () => { W.reg = null; toTicket(); });
      document.getElementById("regQuick").onclick = () => { W.reg = { name: "", days: wk ? [1, 2, 3, 4, 5] : [dow], kind: "fix", from: "", to: "", hol: true }; toTicket(); };
      document.getElementById("regYes").onclick = () => {
        const p = x => String(x).padStart(2, "0"), d = new Date(dep), mins = +depHm.slice(0, 2) * 60 + +depHm.slice(3), a = Math.max(0, Math.floor((mins - 15) / 15) * 15), b = Math.min(23 * 60 + 59, a + 60);
        W.reg = { name: "", days: dow <= 5 ? [1, 2, 3, 4, 5] : [dow], kind: "fix", from: `${p(Math.floor(a / 60))}:${p(a % 60)}`, to: `${p(Math.floor(b / 60))}:${p(b % 60)}`, hol: true };
        render(); };
    } else {
      const R = W.reg;
      $app.innerHTML = `<p class="steps">Deine Reise</p><h1>Regelmäßig überwachen</h1>
        <p class="muted small">${esc(cleanStop(l0.from.name))} → ${esc(cleanStop(W.legs[W.legs.length - 1].to.name))}</p>${err}
        <label class="small" for="wrName">Name</label>
        <input class="txt" id="wrName" maxlength="40" placeholder="z. B. Schule oder Arbeit" value="${esc(R.name)}">
        <p class="small" style="margin:6px 0 0">An welchen Tagen?</p>${dayChips(R.days, "data-wrd")}
        <p class="small" style="margin:8px 0 4px">Welche Abfahrt?</p>
        <ul class="list"><li><button data-wrk="fix" aria-pressed="${R.kind === "fix"}"><b>${R.kind === "fix" ? "● " : "○ "}Genau diese: ${depHm}</b><br><span class="small muted">Immer dieselbe Verbindung</span></button></li>
          <li><button data-wrk="win" aria-pressed="${R.kind === "win"}"><b>${R.kind === "win" ? "● " : "○ "}In einem Zeitfenster</b><br><span class="small muted">Ich zeige dir alle Fahrten darin – du tippst an, welche du nimmst</span></button></li></ul>
        ${R.kind === "win" ? `<div class="win-row"><input type="time" id="wrFrom" value="${esc(R.from)}"><span>bis</span><input type="time" id="wrTo" value="${esc(R.to)}"></div>` : ""}
        <label class="small chk"><input type="checkbox" id="wrHol" ${R.hol ? "checked" : ""}> An Feiertagen nicht fahren</label>${landSel("data-landpick")}
        <button class="btn" id="wrNext">${W.regMore ? "Übernehmen" : "Weiter"}</button>
        <button class="btn quiet" id="wrCancel">${W.regMore ? "Doch nur diesmal" : "Doch nicht regelmäßig"}</button>${back}`;
      const keep = () => { R.name = document.getElementById("wrName").value; R.from = document.getElementById("wrFrom")?.value || R.from; R.to = document.getElementById("wrTo")?.value || R.to; R.hol = document.getElementById("wrHol").checked; };
      $app.querySelectorAll("[data-wrd]").forEach(b => b.onclick = () => { keep(); const d = +b.dataset.wrd; R.days = R.days.includes(d) ? R.days.filter(x => x !== d) : [...R.days, d].sort(); render(); });
      $app.querySelectorAll("[data-wrk]").forEach(b => b.onclick = () => { keep(); R.kind = b.dataset.wrk; render(); });
      document.getElementById("wrCancel").onclick = () => { W.reg = null; if (W.regMore) { W.regMore = false; W.step = "leg"; return render(); } toTicket(); };
      document.getElementById("wrNext").onclick = () => { keep();
        if (!R.days.length) { W.error = "Bitte mindestens einen Tag wählen."; return render(); }
        if (R.kind === "win" && !(R.to > R.from)) { W.error = "Das Ende des Zeitfensters muss nach dem Beginn liegen."; return render(); }
        W.error = ""; if (W.regMore) { R.custom = true; W.regMore = false; W.step = "leg"; return render(); } toTicket(); };
    }
  }

  else if (W.step === "ticket") {
    $app.innerHTML = `<p class="steps">Fast fertig</p><h1>Welches Ticket hast du – oder willst du kaufen?</h1><p class="muted small">Mit Sparpreis darfst du nur in den gebuchten Zug – ich sage dir, wann du ausnahmsweise einen anderen nehmen darfst. Hier wird nichts gekauft; den Knopf „Ticket kaufen“ zur Bahn findest du danach in der Fahrt.</p>
      ${err}<ul class="list">${TICKETS.map(([k, t, d]) => `<li><button data-t="${k}"><b>${t}</b>${W.ticketGuess === k && t !== "Weiß ich nicht" ? ` <span class="chip-t">erkannt</span>` : ""}<br><span class="small muted">${d}</span></button></li>`).join("")}</ul>${back}`;
    $app.querySelectorAll("[data-t]").forEach(b => b.onclick = async () => { if (await dticketOk(b.dataset.t, W.legs)) saveTrip(b.dataset.t); });
  }

  const bk = document.getElementById("wBack");
  if (bk) bk.onclick = () => {
    W.error = "";
    if (W.step === "regsetup" || W.step === "pksum" || (W.step === "pkname" && !W.pk?.id)) { W = null; return go("routines"); }
    { const pk = ["pkname", "pkway", "pkwhen", "pkret", "pkdays"], i = pk.indexOf(W.step);
      if (i > 0) { const v = id => document.getElementById(id)?.value;   // eingetippte Zeiten mitnehmen
        if (W.step === "pkwhen") { if (v("pk1A") != null) W.pk.w1.a = v("pk1A"); if (v("pk1B") != null) W.pk.w1.b = v("pk1B"); }
        if (W.step === "pkret" && W.pk.w2) { if (v("pk2A") != null) W.pk.w2.a = v("pk2A"); if (v("pk2B") != null) W.pk.w2.b = v("pk2B"); }
        W.error = ""; W.step = W.pk?.id ? "pksum" : pk[i - 1]; return render(); }
      if (i === 0 && W.pk?.id) { W.error = ""; W.step = "pksum"; return render(); } }
    if (W.step === "regtime") { W.step = "regsetup"; return render(); }
    if (W.step === "regdiff") { W.step = "regtime"; return render(); }
    if (W.step === "place") { if (W.plBack === "@settings") { W = null; return go("settings"); } if (W.plBack === "@board") { W = null; go("home"); return placesBoard(); } W.step = W.plBack || "route"; W.pl = null; return render(); }
    if (W.step === "route") { if (W.regIntent && W.reg) { W.step = W.reg.kind === "week" ? "regdiff" : "regtime"; return render(); } W = null; return go("home"); }
    if (W.nearTile && !W.legs.length && W.step === "station" && W.nearList?.length && W.station) { W.step = "trains"; return render(); }   // „Andere“ → zurück zur Tafel
    if (W.nearTile && !W.legs.length && (W.step === "station" || W.step === "trains")) { W = null; return go("home"); }   // „Abfahrten hier“: zurück = Startseite
    if (W.step === "station") { if (W.mode === "train" && !W.legs.length) W.step = "route"; else { W = null; return go("home"); } }
    else if (W.step === "conns") W.step = "route";
    else if (W.step === "trains") W.step = W.legs.length ? "leg" : "station";
    else if (W.step === "exit") W.step = "trains";
    else if (W.step === "ticket") W.step = W.multi ? "pickTrip" : W.regIntent && !W.regPreset ? "regular" : "leg";
    else if (W.step === "regular" && W.regMore) { W.reg = null; W.regMore = false; W.step = "leg"; }   // „Andere Tage …“ abgebrochen
    else if (W.step === "regular") { if (W.reg) W.reg = null; else W.step = "leg"; }   // Formular → Frage → Verbindung
    else if (W.step === "leg" && W.mode === "route") { W.legs = []; W.step = "conns"; }
    else if (W.step === "leg" && W.mode === "import") { W.legs = []; W.step = W.imported?.length > 1 ? "pickTrip" : "route"; }
    else if (W.step === "leg") { const l = W.legs.pop(); W.list = null; W.step = l?.tripId || W.train ? "exit" : "trains"; if (W.step === "exit" && !W.train) W.step = "trains"; }   // Zug aus der Abfahrtstafel: Ausstieg neu wählen
    else if (W.step === "pickTrip") W.step = "route";
    render();
  };
}

// Richtung einer Abfahrt; die Ringbahn hat kein Ziel
function dirText(e) {
  const d = (e.direction || []).map(x => x.name).filter(Boolean).join(" / "), lb = String(e.label || "").replace(/\s+/g, "");
  if (/^S41$/i.test(lb) && (!d || /ring/i.test(d) || cleanStop(d) === cleanStop(W.station?.name || ""))) return "Ring im Uhrzeigersinn";
  if (/^S42$/i.test(lb) && (!d || /ring/i.test(d) || cleanStop(d) === cleanStop(W.station?.name || ""))) return "Ring gegen den Uhrzeigersinn";
  return d ? `nach ${esc(d)}` : "";
}
// Abfahrtstafel filtern (große Bahnhöfe: sonst zu viel) – nur angezeigt, wenn mehrere Arten da sind; Mehrfachauswahl, nichts gewählt = alle
const KINDS = ["Fernverkehr", "Regional", "S-Bahn", "U-Bahn", "Tram", "Bus"];
function kindOf(e) {
  const m = String(e.mode || "").toUpperCase(), lb = String(e.label || "").trim();
  if (/^(ICE|IC|EC|ECE|RJX?|NJ|EN|TGV|FLX|FlixTrain)\b/i.test(lb) || /HIGHSPEED|LONG_DISTANCE/.test(m)) return "Fernverkehr";
  if (/^S\s?\d/i.test(lb) || m === "SUBURBAN") return "S-Bahn";
  if (/^U\s?\d/i.test(lb) || m === "SUBWAY" || m === "METRO") return "U-Bahn";
  if (/^(Tram|STR|M\d+\b.*TRAM)/i.test(lb) || m === "TRAM") return "Tram";
  if (/^Bus\b/i.test(lb) || m === "BUS" || m === "COACH") return "Bus";
  return "Regional";
}
const kindShown = list => (W?.kinds?.length ? list.filter(e => W.kinds.includes(kindOf(e))) : list);
function kindChips(list) {
  const have = KINDS.filter(k => list.some(e => kindOf(e) === k));
  if (have.length < 2) return "";
  const sel = new Set(W.kinds || []);
  return `<div class="qrow kinds">${qChip(`data-kind="*" aria-pressed="${!sel.size}"`, "Alle")}${have.map(k => qChip(`data-kind="${k}" aria-pressed="${sel.has(k)}"`, k)).join("")}</div>`;
}
// Ankunft einer Teilstrecke mit bekannter Verspätung (wie in der Fahrt: mindestens Plan + Abfahrtsverspätung)
function legArrMs(l) { const ms = x => Date.parse(x?.rt || x?.plan); return Math.max(ms(l.to), Date.parse(l.to.plan) + Math.max(0, ms(l.from) - Date.parse(l.from.plan))); }
// Morgentest 2.1.: In der Tafel stand die S 6 „06:38“, nach dem Antippen „ab 07:08“ – derselbe Zug, 30 Min. zu spät, aber das fiel nicht auf.
// Deshalb: Verspätung ab 5 Min. in der Liste gut sichtbar („heute 07:08“) und nach dem Antippen Sollzeit + heutige Zeit klar bestätigen.
const lateMin = e => (e?.rt && e?.plan ? Math.round((Date.parse(e.rt) - Date.parse(e.plan)) / MIN) : 0);
const pickedTrain = tr => { const d = lateMin(tr); return d >= 1 ? `${esc(tr.label)} · planmäßig ${hm(tr.plan)} – <span class="late">heute ${d} Min. später, ab ${hm(tr.rt)}</span>` : `${esc(tr.label)} ab ${hm(tr.rt || tr.plan)}`; };
function trainList(list, arrMs = 0) {
  if (!list.length) return `<p class="muted">Keine Abfahrten in diesem Zeitraum gefunden.</p>`;
  const early = e => arrMs > 0 && Date.parse(e.rt || e.plan) < arrMs;   // Morgentest 30.12.: fährt vor der Ankunft ab → klappt nicht
  return `<ul class="list">${list.map((e, i) => `<li${early(e) ? ` class="too-early"` : ""}><button data-j="${i}" ${e.cancelled ? "disabled" : ""}${early(e) ? ` aria-label="${esc(e.label)} ${hm(e.rt || e.plan)} – fährt vor deiner Ankunft ab"` : ""}><div class="train">
    <span class="t">${hm(e.plan || e.rt)}${lateMin(e) >= 5 && !e.cancelled ? `<br><small class="late">heute ${hm(e.rt)}</small>` : ""}</span><span class="l">${esc(e.label)}${e.cancelled ? ` <span class="late">fällt aus</span>` : ""}</span>
    <span class="pl">${esc(platWord(e, e.platform))}</span>
    <span class="d">${e.rt !== e.plan && Date.parse(e.rt) - Date.parse(e.plan) >= MIN ? `${dTag(Math.round((Date.parse(e.rt) - Date.parse(e.plan)) / MIN)).trim()} · ` : ""}${dirText(e)}${e.stop && cleanStop(e.stop.name) !== cleanStop(W.station?.name || "") ? `<br><span class="small muted">ab ${esc(cleanStop(e.stop.name))}</span>` : ""}${early(e) ? `<br><span class="small late">fährt vor deiner Ankunft (${hm(new Date(arrMs).toISOString())}) – klappt nicht</span>` : ""}</span>
  </div></button></li>`).join("")}</ul>`;
}

// stops: auch Bus-/Tram-/U-Bahn-Haltestellen anbieten (nur bei „Von – Nach“; die Abfahrtstafel braucht einen DB-Bahnhof)
async function searchInto(q, id, onPick, stops = false) {
  const el = document.getElementById(id); if (!el) return;
  if (q.trim().length < 2) { el.innerHTML = ""; return; }
  try {
    const res = await api(`/api/stations?q=${encodeURIComponent(q)}${stops ? "&stops=1" : ""}`);
    el.innerHTML = res.length ? res.map((s, i) => `<li><button data-i="${i}">${esc(s.name)}${s.stop ? `<br><span class="small muted">Haltestelle${s.area ? ` · ${esc(s.area)}` : ""}</span>` : ""}</button></li>`).join("")
      : `<li><p class="muted small">${stops ? "Nichts gefunden." : "Kein Bahnhof gefunden."}</p></li>`;
    el.querySelectorAll("[data-i]").forEach(b => b.onclick = () => onPick(res[+b.dataset.i]));
  } catch (e) { el.innerHTML = `<li><p class="err">${esc(e.message)}</p></li>`; }
}

// Verbindungssuche hakt kurz (Morgentest 27.12.: „antwortet gerade nicht“, eine Minute später ging es)? Einmal selbst nachfassen,
// mit sichtbarem Hinweis – statt neue Nutzer gleich mit einer Fehlermeldung allein zu lassen
function retryOnce(path, wait = 15000) {
  const w0 = W;
  return api(path).catch(e => {
    if (!(e?.status >= 500) || W !== w0) throw e;
    const sp = $app.querySelector(".spinner");
    if (sp && !document.getElementById("retryN")) sp.insertAdjacentHTML("afterend", `<p class="small muted" id="retryN" role="status" style="text-align:center">Die Fahrplan-Auskunft hakt gerade. Ich versuche es in ${Math.round(wait / 1000)} Sekunden noch einmal …</p>`);
    return new Promise(ok => setTimeout(ok, wait)).then(() => { if (W !== w0) throw e; return api(path); });
  });
}
// Bild verkleinern (spart Zeit und KI-Kosten), PDF unverändert
function fileToPayload(f) {
  return new Promise((ok, no) => {
    if (f.type === "application/pdf") {
      if (f.size > 5e6) return no(new Error("PDF ist zu groß (max. 5 MB)."));
      const r = new FileReader(); r.onload = () => ok({ type: f.type, data: String(r.result).split(",")[1] }); r.onerror = () => no(new Error("PDF nicht lesbar")); r.readAsDataURL(f); return;
    }
    const img = new Image(), url = URL.createObjectURL(f);
    img.onload = () => { const k = Math.min(1, 1800 / Math.max(img.width, img.height)), c = document.createElement("canvas");
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url); ok({ type: "image/jpeg", data: c.toDataURL("image/jpeg", 0.85).split(",")[1] }); };
    img.onerror = () => no(new Error("Bild nicht lesbar")); img.src = url;
  });
}
async function importFiles(files) {
  try { runImport({ files: await Promise.all(files.slice(0, 3).map(fileToPayload)), text: W.impText || "" }); }
  catch (e) { W.error = e.message; render(); }
}
// Beim Einlesen einen anderen Zug gefunden als auf dem Ticket steht (Morgentest 27.12.): deutlich fragen statt still übernehmen
const askedNote = legs => { const a = (legs || []).filter(l => l && l.asked); return a.length ? `<div class="banner warnbox small asked-note" role="alert">${a.map(l => `<b>${esc(l.asked)} habe ich nicht gefunden – meintest du ${esc(l.label)} um ${hm(l.from.plan)}?</b>`).join("<br>")}<br>Bitte mit deinem Ticket vergleichen: Mit Sparpreis gilt nur der gebuchte Zug. Stimmt es nicht, geh zurück und such die Verbindung über „Von / Nach“.</div>` : ""; };
async function runImport(body) {
  W.busy = "Ich lese deine Fahrt …"; W.error = ""; render();
  try {
    const r = await api("/api/import", { method: "POST", body });
    W.ticketGuess = r.ticket; W.note = r.note; W.mode = "import"; W.imported = r.trips;
    if (!r.trips.length) W.error = `Ich konnte darin keine Verbindung erkennen.${r.note ? " " + r.note : ""} Versuch einen Screenshot der Reiseübersicht.`;
    else if (r.trips.length === 1) { W.legs = r.trips[0].legs; W.step = "leg"; }
    else W.step = "pickTrip";
  } catch (e) { if (W) W.error = e.message; }
  if (!W) return; W.busy = null; render();
}

// Adresse ohne Hausnummer gewählt? Kurz nachfragen und die genaue Stelle suchen
async function withHouseNo(x) {
  if (!x?.needNum) return x;
  // Bahnhof, Flughafen, Platz … braucht keine Hausnummer (Ina 19.12.: „Hausnummer in Potsdam Hbf?“) – und nachgefragt wird im App-Fenster, nicht im grauen Systemdialog
  if (/\b(hbf|hauptbahnhof|bahnhof|bhf|flughafen|airport)\b/i.test(`${x.street || ""} ${x.name || ""}`)) return { ...x, needNum: false };
  const raw = await ask(`Welche Hausnummer in ${x.street || x.name}?\n\nDann finde ich den genauen Weg. Leer lassen, wenn es egal ist.`, { ok: "Weiter", cancel: "Abbrechen", input: "" });
  if (raw == null) return null;   // abgebrochen: nichts übernehmen
  const n = raw.trim();
  if (!n) return x;
  try { const r = await api(`/api/places/search${nearQ()}&q=${encodeURIComponent(`${x.street || x.name} ${n}${x.area ? `, ${x.area}` : ""}`)}`);
    const hit = (r || []).find(y => y.addr && !y.needNum && new RegExp(`\\b${n.replace(/[^0-9a-z]/gi, "")}\\b`, "i").test(y.name)) || (r || []).find(y => y.addr && !y.needNum);
    if (hit) return hit;
  } catch {}
  return { ...x, name: `${x.street || x.name} ${n}`, needNum: false };
}
const mTag = m => { const t = walkM(m); return t ? ` <span class="m-tag">${t.slice(2, -1)}</span>` : ""; };   // „ca. 400 m“ als dezentes Etikett
const NEAR = new Map();   // Suche: nächste Haltestelle je Ort (Koordinate → {name, dist})
// Fußweg-Entfernung als Zusatz: „ (ca. 400 m)“ – unter 1 km auf 50 m gerundet
const walkM = m => !m || m < 30 ? "" : ` (ca. ${m < 1000 ? `${Math.max(50, Math.round(m / 50) * 50)} m` : `${(m / 1000).toFixed(1).replace(".", ",")} km`})`;
// Tür zu Tür: Fußweg von der Startadresse zur ersten Haltestelle und von der letzten Haltestelle zur Zieladresse mitnehmen (wie withDoors im Server)
// Start/Ziel ist der Bahnhof selbst (Morgentest 27.12.: „2 Min. zu Fuß zu Düsseldorf Hbf“, obwohl man dort ankommt)
const isDoorStop = (p, st) => { if (!p || !st) return false; if (sameStation(p.name, st.name)) return true;
  if (p.lat == null || st.lat == null) return false; const dy = (p.lat - st.lat) * 111e3, dx = (p.lon - st.lon) * 68e3; return Math.hypot(dx, dy) < 150; };
// Morgentest 1.1. (Peter: Ja): Ist der Start selbst ein Bahnhof oder eine Haltestelle, zählt die Abfahrt des Zuges – ein kurzer Weg im/am Bahnhof
// (bis 5 Min.) wird nicht als „Los um“ vorgezogen. Gleiches fürs Ziel. Liste und geöffnete Fahrt zeigen so dieselben Zeiten.
const isStationPlace = p => !!p && !p.here && !p.addr && !p.myPlace && !p.poi && !!(p.eva || p.stop);
const atDoor = (p, st, w) => isDoorStop(p, st) || (isStationPlace(p) && (+w || 0) <= 5);
function withDoors(legs, c, from, to) {
  if (!legs?.length || !c) return legs;
  const out = legs.slice(), z = out.length - 1, d = p => (p && p.lat != null && p.lon != null ? { name: p.name, lat: +p.lat, lon: +p.lon } : null), a = d(from), b = d(to);
  const mOf = v => (+v > 0 ? { m: Math.round(+v) } : {});
  if (a && (c.walkStart || 0) >= 1 && !atDoor(from, out[0].from, c.walkStart)) out[0] = { ...out[0], walkFrom: { ...a, min: Math.round(c.walkStart), ...mOf(c.walkStartM) } };
  if (b && (c.walkEnd || 0) >= 1 && !atDoor(to, out[z].to, c.walkEnd)) out[z] = { ...out[z], walk: Math.round(c.walkEnd), walkTo: { ...b, min: Math.round(c.walkEnd), ...mOf(c.walkEndM) } };
  return out;
}
async function pickConnection(c) {
  const lastArr = Date.parse(c.legs[c.legs.length - 1].to.rt || c.legs[c.legs.length - 1].to.plan);
  if (lastArr < Date.now()) return alert("Diese Verbindung ist schon vorbei\n\nBitte eine spätere wählen – oder oben einen anderen Tag.");
  // Schon zu spät zum Losgehen? Offen sagen statt stillschweigend etwas anderes zu überwachen (Thomas-Test 19.12.: U 7 gewählt, M41 überwacht)
  { const f = c.legs[0], go = Date.parse(f.from.rt || f.from.plan) - (c.walkStart || 0) * MIN;
    if (go < Date.now() - 30e3 && !keepInfo()) return alert(`${nice(f)} um ${hm(f.from.rt || f.from.plan)} schaffst du nicht mehr${c.walkStart ? ` – los wäre um ${hm(new Date(go).toISOString())} gewesen` : ""}.\n\nBitte eine spätere Verbindung wählen.`); }
  W.busy = "Verbindung wird vorbereitet …"; W.liveBad = c.liveBad || ""; W.fixNote = c.fixNote || ""; W.fixShow = false; render();
  let legs = null, err = "";
  try { legs = await api("/api/resolve", { method: "POST", body: { legs: c.legs } }); } catch (e) { err = e.message; }
  if (!W) return;
  const K = keepInfo(), ph = keepPhase();
  if (legs && K && ph === "pre" && K.post) { W.preLegs = legs; W.preDone = true; W.conns = null; W.error = err; W.busy = null; return render(); }   // weiter mit Teil 2
  if (legs && K) { if (ph === "pre") W.preLegs = legs; else W.postLegs = legs;
    const all = [...(W.preLegs || []), ...keptLegs(K), ...(W.postLegs || [])], key = x => String(x || "").replace(/\s/g, "").toUpperCase();
    W.legs = all.reduce((o, l) => { const p = o[o.length - 1]; if (p && key(p.label) === key(l.label)) o[o.length - 1] = { ...p, to: l.to, kept: p.kept && l.kept }; else o.push(l); return o; }, []);
    W.step = "leg"; }
  else if (legs) { const pre = await earlierFeeder(legs, c); if (!W) return; if (pre) { legs = pre.legs; c = pre.c; } else legs = await fixBrokenTransfer(legs, c);
    if (!W) return; W.legs = withDoors(legs, c, W.rFrom, W.rTo); W.step = "leg"; } W.error = err;
  W.busy = null; render();
}
// Ein Anschluss fährt (laut Plan oder Live) vor deiner Ankunft ab, der erste Zug ist aber gut (Thomas 17.12.: S 2 kommt in 4 Min., die S 41 in
// Gesundbrunnen ist dann schon weg – „Das hat nicht geklappt“). Statt abzulehnen: ab dem Umstieg die nächste Verbindung nehmen und es sagen.
// Schon beim Anlegen nicht zu schaffen? Erst einen FRÜHEREN Weg zum Zug suchen und den Hauptzug behalten (Peter 19.12.:
// „Bringt ja nichts, wenn schon bei der Planung etwas nicht geschafft wird“). Nur wenn es keinen gibt, den nächsten Zug nehmen.
const brokenAt = legs => { const at = l => Date.parse(l.from?.rt || l.from?.plan), arr = l => Math.max(Date.parse(l.to?.rt || l.to?.plan), Date.parse(l.to?.plan) + Math.max(0, at(l) - Date.parse(l.from?.plan)));
  return legs.findIndex((l, k) => { if (k < 1) return false; const p = legs[k - 1], gap = at(l) - arr(p), planGap = Date.parse(l.from?.plan) - Date.parse(p.to?.plan);
    return gap < 0 || (gap < (p.walk || 0) * MIN && gap < planGap); }); };
// Wichtige Teilstrecke: Fern- und Regionalzüge (fahren selten, lange Strecken) – wie lineKind „FV“/„RV“ im Server
const isMainLeg = l => /HIGHSPEED|LONG_DISTANCE|NIGHT_RAIL|REGIONAL/i.test(String(l?.mode || "")) || /^(ICE|IC|EC|ECE|EN|NJ|RJX?|FLX|IRE|RE|RB|MEX|FEX|ODEG|HBX|NWB|ERB|ME|BRB|STB|TGV|D)\s?\d/i.test(String(l?.label || "").trim());
// Liste still reparieren (Peter 19.12.: „Was du automatisch machst und reibungslos wird, braucht keine Zusatz-Infos – einfach machen“):
// Umstieg schon jetzt nicht zu schaffen → vor wichtigen Zügen früherer Zubringer, sonst ab dem Umstieg die nächste passende Fahrt.
async function repairConn(c) {
  const legs = c.legs, i = brokenAt(legs); if (i < 1) return null;
  const at = l => Date.parse(l.from?.rt || l.from?.plan), arr = l => Math.max(Date.parse(l.to?.rt || l.to?.plan), Date.parse(l.to?.plan) + Math.max(0, at(l) - Date.parse(l.from?.plan)));
  const isoT = ms => encodeURIComponent(new Date(ms).toISOString()), key = x => String(x || "").replace(/\s/g, "").toUpperCase();
  try {
    if (legs.slice(i).some(isMainLeg)) {
      const main = legs[i], st = main.from, dep = at(main), A = W.rFrom?.lat != null || W.rFrom?.eva ? W.rFrom : legs[0].from;
      if (st?.lat == null) return null;
      const cs = await api(`/api/connections?from=${placeParam(A)}&to=@${st.lat},${st.lon}&arrive=1&time=${isoT(dep - 2 * MIN)}`);
      const n = (cs || []).filter(x => { const L = x.legs || [], z = L[L.length - 1]; if (!L.length || x.cancelled || brokenAt(L) >= 1) return false;
        return Date.parse(z.to.rt || z.to.plan) + (x.walkEnd || 0) * MIN + 2 * MIN <= dep && at(L[0]) - (x.walkStart || 0) * MIN >= Date.now() + MIN; })
        .sort((a, b) => at(b.legs[0]) - at(a.legs[0]))[0];
      if (!n) return null;
      const head = n.legs.map((l, k, a) => (k === a.length - 1 ? { ...l, walk: Math.max(+l.walk || 0, +n.walkEnd || 0) } : l));
      const nl = [...head, ...legs.slice(i)];
      return { ...c, legs: nl, walkStart: n.walkStart || 0, walkStartM: n.walkStartM, dep: n.legs[0].from.rt || n.legs[0].from.plan, transfers: nl.length - 1, fixed: true,
        fixNote: `Früher los: mit ${nice(legs[0])} um ${hm(legs[0].from.rt || legs[0].from.plan)} kämst du zu spät zum ${nice(main)} – deshalb ${nice(n.legs[0])} um ${hm(n.legs[0].from.rt || n.legs[0].from.plan)}.` };
    }
    const p = legs[i - 1], P = p.to, T = W.rTo?.lat != null || W.rTo?.eva ? W.rTo : legs[legs.length - 1].to, ready = arr(p);
    if (P?.lat == null) return null;
    const cs = await api(`/api/connections?from=@${P.lat},${P.lon}&to=${placeParam(T)}&time=${isoT(ready + MIN)}`);
    const n = (cs || []).filter(x => x.legs?.length && !x.cancelled && brokenAt(x.legs) < 1 && at(x.legs[0]) - (x.walkStart || 0) * MIN >= ready + 2 * MIN
      && !(key(x.legs[0].label) === key(legs[i].label) && x.legs[0].from.plan === legs[i].from.plan))
      .sort((a, b) => Date.parse(a.arr || a.legs[a.legs.length - 1].to.plan) - Date.parse(b.arr || b.legs[b.legs.length - 1].to.plan))[0];
    if (!n) return null;
    const nl = [...legs.slice(0, i - 1), { ...p, walk: n.walkStart || 0 }, ...n.legs];
    return { ...c, legs: nl, walkEnd: n.walkEnd, walkEndM: n.walkEndM, arr: n.arr, transfers: nl.length - 1, fixed: true,
      fixNote: `${nice(legs[i])} um ${hm(legs[i].from.rt || legs[i].from.plan)} ist nach der aktuellen Verspätung nicht zu schaffen – deshalb ${nice(n.legs[0])} um ${hm(n.legs[0].from.rt || n.legs[0].from.plan)}.` };
  } catch { return null; }
}
let REPAIRING = false;
async function repairList() {
  if (REPAIRING || !W?.conns?.length) return; REPAIRING = true;
  try {
    const sig = c => c.legs.map(l => `${String(l.label).replace(/\s/g, "")}@${l.from.plan}`).join("|");
    for (const c of W.conns.filter(x => !x.fixTried && brokenAt(x.legs) >= 1).slice(0, 3)) {
      c.fixTried = true; const list = W?.conns; if (!list) break;
      const r = await repairConn(c); if (!W || W.conns !== list) break;
      if (!r) c.unfixable = true;
      else if (list.some(x => x !== c && sig(x) === sig(r))) list.splice(list.indexOf(c), 1);   // gibt es schon in der Liste
      else list[list.indexOf(c)] = r;
      if (view === "add" && W.step === "conns") render();
    }
    for (const c of W?.conns || []) if (!c.fixTried && brokenAt(c.legs) >= 1) c.unfixable = true;   // mehr als 3: ehrlich als „geht nicht“
    if (view === "add" && W?.step === "conns") render();
  } finally { REPAIRING = false; }
}
async function earlierFeeder(legs, c) {
  const i = brokenAt(legs); if (i < 1) return null;
  if (!legs.slice(i).some(isMainLeg)) return null;   // danach nur Stadtverkehr: der nächste Bus/die nächste Bahn kommt gleich – dann einfach den nächsten nehmen
  const main = legs[i], st = main.from, dep = Date.parse(main.from?.rt || main.from?.plan);
  const A = W.rFrom?.lat != null ? W.rFrom : legs[0].from;
  if (st?.lat == null || A?.lat == null) return null;
  try {
    W.busy = `Anschluss an ${nice(main)} ist zu knapp – suche einen früheren Weg nach ${cleanStop(st.name)} …`; render();
    const cs = await api(`/api/connections?from=${placeParam(A)}&to=@${st.lat},${st.lon}&arrive=1&time=${encodeURIComponent(new Date(dep - 2 * MIN).toISOString())}`);
    const ok = (cs || []).filter(x => { const L = x.legs || [], z = L[L.length - 1]; if (!L.length || x.cancelled) return false;
      const arrive = Date.parse(z.to.rt || z.to.plan) + (x.walkEnd || 0) * MIN, go = Date.parse(L[0].from.rt || L[0].from.plan) - (x.walkStart || 0) * MIN;
      return arrive + 2 * MIN <= dep && go >= Date.now() + MIN; })
      .sort((a, b) => Date.parse(b.legs[0].from.plan) - Date.parse(a.legs[0].from.plan));   // spätestmöglich losfahren
    const n = ok[0]; if (!n) return null;
    const head = await api("/api/resolve", { method: "POST", body: { legs: n.legs } });
    const old = legs[0], nw = head[0];
    W.liveBad = "";
    W.fixNote = `Mit ${nice(old)} um ${hm(old.from.rt || old.from.plan)} kämst du zu spät zum ${nice(main)} (ab ${hm(main.from.rt || main.from.plan)}). Ich habe einen früheren Weg genommen: ${nice(nw)} um ${hm(nw.from.rt || nw.from.plan)}${n.walkStart ? ` – los um ${hm(new Date(leaveAt(nw.from.rt || nw.from.plan, n.walkStart)).toISOString())}` : ""}.`;
    if (head.length) head[head.length - 1] = { ...head[head.length - 1], walk: Math.max(head[head.length - 1].walk || 0, n.walkEnd || 0) };
    return { legs: [...head, ...legs.slice(i)], c: { ...c, walkStart: n.walkStart || 0, walkStartM: n.walkStartM } };
  } catch { return null; }
}
async function fixBrokenTransfer(legs, c) {
  // Ankunft wie in der Liste: mindestens Plan + Abfahrtsverspätung (18.12.: S 42 +9 kommt 18:50 an – „nächste“ war dieselbe RE 2 um 18:43)
  const at = l => Date.parse(l.from?.rt || l.from?.plan), arr = l => Math.max(Date.parse(l.to?.rt || l.to?.plan), Date.parse(l.to?.plan) + Math.max(0, at(l) - Date.parse(l.from?.plan)));
  // Fußweg gehört zur Teilstrecke DAVOR (walk = Weg nach dem Aussteigen). Früher stand hier l.walk – der Weg NACH dem nächsten Zug;
  // so wurde Tram 6 → RE 1 in Magdeburg (4 Min.) wegen des Fußwegs in Berlin als „verpasst“ ersetzt (Peter 19.12.).
  // Der Planer hat den Umstieg geprüft: ersetzen nur, wenn er unmöglich ist (Lücke < 0) oder eine Verspätung ihn unter die Gehzeit drückt.
  const i = legs.findIndex((l, k) => { if (k < 1) return false; const p = legs[k - 1], gap = at(l) - arr(p), planGap = Date.parse(l.from?.plan) - Date.parse(p.to?.plan);
    return gap < 0 || (gap < (p.walk || 0) * MIN && gap < planGap); });
  if (i < 1) return legs;
  const p = legs[i - 1].to, z = legs[legs.length - 1].to;
  if (p?.lat == null || z?.lat == null) return legs;
  try {
    W.busy = `Anschluss in ${cleanStop(p.name)} ist zu knapp – suche den nächsten …`; render();
    const cs = await api(`/api/connections?from=@${p.lat},${p.lon}&to=@${z.lat},${z.lon}&time=${encodeURIComponent(new Date(arr(legs[i - 1]) + MIN).toISOString())}`);
    const old0 = legs[i], key = x => String(x || "").replace(/\s/g, "").toUpperCase();
    const n = (cs || []).find(x => x.legs?.length && Date.parse(x.legs[0].from.rt || x.legs[0].from.plan) - (x.walkStart || 0) * MIN >= arr(legs[i - 1]) + 2 * MIN
      && !(key(x.legs[0].label) === key(old0.label) && x.legs[0].from.plan === old0.from.plan));   // nie derselbe Zug, den man gerade verpasst
    if (!n) return legs;
    const more = await api("/api/resolve", { method: "POST", body: { legs: n.legs } });
    const old = legs[i], nw = more[0];
    W.liveBad = "";
    W.fixNote = `${nice(old)} um ${hm(old.from.rt || old.from.plan)} fährt vor deiner Ankunft in ${cleanStop(p.name)} ab. Ich habe dort die nächste genommen: ${nice(nw)} um ${hm(nw.from.rt || nw.from.plan)}.`;
    return [...legs.slice(0, i), ...more];
  } catch { return legs; }
}

async function resolveLeg(stop, onRoute = true) {
  const tr = W.train;
  W.busy = `Suche die Ankunft in ${stop.name} …`; render();
  try {
    const leg = await api("/api/leg", { method: "POST", body: { jid: tr.jid, label: tr.label, toEva: stop.eva, toName: stop.name, onRoute,
      from: { eva: tr.eva || W.station.eva, name: W.station.name, plan: tr.plan, platform: tr.platformPlan || tr.platform } } });
    if (!leg.to.name) leg.to.name = stop.name;
    if (!W) return;
    // derselbe Zug wie eben (an der nächsten Station „wieder eingestiegen“): sitzen bleiben, kein Umstieg
    const prev = W.legs[W.legs.length - 1], key = x => String(x || "").replace(/\s/g, "").toUpperCase();
    if (prev && ((prev.jid && prev.jid === leg.jid) || (key(prev.label) === key(leg.label) && /\d/.test(prev.label) && Math.abs(Date.parse(leg.from.plan) - Date.parse(prev.to.plan)) <= 20 * MIN))) {
      prev.to = leg.to; W.note = `Du bleibst im ${prev.label} sitzen – das ist kein Umstieg.`;
    } else W.legs.push(leg);
    W.step = "leg"; W.error = "";
  } catch (e) { if (W) W.error = e.message; }
  if (!W) return; W.busy = null; render();
}

async function saveTrip(ticket) {
  if (W.editId) {
    const id = W.editId, minT = W.minT;
    const key = x => String(x || "").replace(/\s/g, "").toUpperCase();
    // gebunden ist der Sparpreis an den Zug zu seiner Zeit: gleiche Nummer zu anderer Zeit ist ein anderer Zug
    const tk = (lab, ms) => `${key(lab)}@${Math.round(Date.parse(ms) / 60e3)}`;
    const oldFV = [...new Set(W.ref.legs.filter(isFVc).map(x => tk(x.label, x.dep)))], newFV = [...new Set(W.legs.filter(isFVc).map(x => tk(x.label, x.from?.plan || x.dep)))];
    if ((ticket || W.editTicket) === "spar" && newFV.some(x => !oldFV.includes(x))) {
      const nw = W.legs.filter(isFVc).filter(l => !oldFV.includes(key(l.label))).map(l => l.label);
      if (!(await ask(`Achtung Sparpreis\n\nDein Ticket gilt nur für die gebuchten Züge${oldFV.length ? ` (${W.ref.legs.filter(isFVc).map(x => x.label).join(", ")})` : ""}. Mit der neuen Verbindung fährst du ${[...new Set(nw)].join(", ")} – das geht nur, wenn die Zugbindung aufgehoben ist. Sonst brauchst du ein neues Ticket.`, { ok: "Trotzdem ändern", cancel: "Abbrechen" }))) return;
    }
    W.busy = "Fahrt wird geändert …"; render();
    try {
      const K = keepInfo();
      const RES = await api(`/api/trips/${id}`, { method: "PUT", body: K ? { keep: { a: K.a, b: K.b }, pre: (W.preLegs || []).map(l => ({ ...l, minT })), post: (W.postLegs || []).map(l => ({ ...l, minT })), minT, ticket }
        : { legs: W.legs.map(l => ({ ...l, minT })), minT, ticket } });
      flash = `Fahrt geändert. Ich überwache jetzt die neue Verbindung.${RES?.merged ? " Die gleiche Fahrt gab es schon einmal – die doppelte habe ich entfernt." : ""}`; SHARE_AFTER = id;
      W = null; await loadTrips(); openId = id; sheetId = null; return go("home");
    } catch (e) { if (!W) return; W.busy = null; W.error = e.message; return render(); }
  }
  if (W.saving) return; W.saving = true;   // doppeltes Tippen: nur einmal anlegen
  W.busy = "Fahrt wird angelegt …"; render();
  try {
    let newId = null;
    let twin = false;
    let replacedN = 0;
    for (const legs0 of W.multi || [W.legs]) { const legs = withOwnNames(legs0); const r = await api("/api/trips", { method: "POST", body: { legs: legs.map(l => ({ ...l, minT: MINT })), ticket, src: W.mode === "import" ? "import" : W.mode === "train" ? "board" : W.quick ? "quick" : W.fav ? "fav" : "search", ...(W.mode !== "import" && !W.byArr && Number.isFinite(W.when) && W.when > Date.now() + 5 * MIN ? { notBefore: new Date(W.when).toISOString() } : {}) } }); newId = r.id || newId; if (r.existed) twin = true; replacedN += r.replaced || 0; }
    funnel("trip");
    if (W.inTrain) uiev("tr_trip");
    if (W.reg && newId && !W.multi) {
      // gleich regelmäßig: genaue Abfahrt (aus dieser Reise) oder Zeitfenster (Start/Ziel dieser Reise)
      const R = W.reg, f = W.legs[0].from, t = W.legs[W.legs.length - 1].to;
      const r = await api("/api/routines", { method: "POST", body: R.kind === "win"
        ? { tripId: newId, from: f, to: t, name: R.name.trim(), days: R.days, winFrom: R.from, winTo: R.to, ticket, holidays: R.hol, land: LAND, minT: MINT, replace: W.replaceR || undefined, fresh: !!W.regIntent }
        : { tripId: newId, name: R.name.trim(), days: R.days, holidays: R.hol, land: LAND, replace: W.replaceR || undefined, fresh: !!W.regIntent, arrBy: R.mode === "arr" ? R.at : undefined } }).catch(async e => { if (/schon überwacht/.test(e.message) && W.regIntent) { await api(`/api/trips/${newId}`, { method: "DELETE" }).catch(() => {}); W.dupMsg = e.message; } else alert(`Die einzelne Fahrt ist angelegt. Regelmäßig anlegen ging aber nicht: ${e.message}`); return null; });
      if (!r && W?.dupMsg) { flash = `${W.dupMsg} Ich habe nichts doppelt angelegt.`; W = null; await loadTrips().catch(() => {}); openId = null; go("routines"); return; }
      if (r) {
        ROUTINES = await api("/api/routines").catch(() => ROUTINES);
        flash = `Gespeichert: „${r.name}“, ${daysText(r.days)} ${r.win ? `${r.win[0]}–${r.win[1]}` : r.dep}. Die Fahrt erscheint jeweils ein paar Stunden vorher hier.`;
        if (W.pushAsk) W.pushAsk.then(x => (x === "granted" ? enablePush() : null)).catch(() => {});
        const fromReg = W.regIntent, optOut = W.pushNo, lg = W.legs;
        if (!W.retNo) offerReturn({ routine: r.id, from: W.rFrom || placeOfStop(lg[0].from), to: W.rTo || placeOfStop(lg[lg.length - 1].to), reg: { name: r.name, days: r.days, hol: r.holidays, kind: "fix", at: "" } });
        W = null; await loadTrips(); openId = null; go("routines"); if (!optOut) askPushSoon(); return;
      }
    }
    if (W.mode === "import" && !W.multi && W.imported?.length > 1 && W.pickedIdx != null) {
      const done = W.imported[W.pickedIdx];
      W.savedOne = done.label || "Die Fahrt";
      W.imported = W.imported.filter((_, i) => i !== W.pickedIdx);
      W.pickedIdx = null; W.ticketGuess = ticket; W.busy = null; W.saving = false; W.step = "pickTrip";
      await loadTrips().catch(() => {}); return render();
    }
    if (W.pushAsk) { const ask0 = W.pushAsk; ask0.then(r => (r === "granted" ? enablePush().then(() => render()) : (flash = "Ohne Mitteilungen kann ich dich unterwegs nicht warnen. Öffne Umstiegsheld ab und zu – oder schalte Mitteilungen später unter Einstellungen ein.", render())))
      .catch(e => { flash = `Mitteilungen ließen sich nicht einschalten: ${e.message} – versuch es später unter Einstellungen → „App & Mitteilungen“.`; render(); }); }
    const n = (W.multi || [W.legs]).length;
    const denied = typeof Notification !== "undefined" && Notification.permission === "denied";
    const tell = pushState() === "on" || (W.pushAsk && !denied) ? "Ich melde mich, wenn du etwas tun solltest." : denied ? "Mitteilungen sind aus – öffne Umstiegsheld unterwegs ab und zu, hier siehst du jede Änderung." : !pushHere() ? "Öffne Umstiegsheld unterwegs ab und zu – hier siehst du jede Änderung." : "Hier in der App siehst du jede Änderung – mit Mitteilungen auch unterwegs.";
    flash = (twin && n <= 1 ? "Diese Fahrt überwachst du schon – ich habe sie nicht doppelt angelegt." : n > 1 ? `${n} Fahrten angelegt. ${tell}` : `Fahrt angelegt. ${tell}`) + (replacedN ? " Deine frühere Fahrt zum selben Ziel habe ich beendet – ein geteilter Live-Link zeigt jetzt diese Fahrt." : "");
    const optOut = W.pushNo, lg = W.legs || [], askedRep = !!repeatBlock();   // „Öfter so fahren?“ stand schon bei „Passt das so?“ – nicht noch einmal fragen
    if (n === 1 && !askedRep && newId && !twin && lg.length && !W.isReturn && !(ROUTINES || []).length && !later("rego")) REGO = newId;
    if (n === 1 && lg.length && !W.retNo && !W.quick) offerReturn({ tripId: newId, from: W.rFrom || placeOfStop(lg[0].from), to: W.rTo || placeOfStop(lg[lg.length - 1].to), after: Date.parse(lg[lg.length - 1].to.plan) });
    W = null; await loadTrips().catch(() => {}); openId = n > 1 ? null : newId; go("home"); if (!optOut && !denied) askPushSoon();
  } catch (e) { if (!W) return; W.busy = null; W.saving = false; W.error = e.message; render(); if (!$app.querySelector(".err")) alert(`Das hat nicht geklappt\n\n${e.message}`); }
}

// ---------- Mitteilungen ----------
// Beim Öffnen und Zurückkehren prüfen, ob Mitteilungen wirklich an sind (z. B. Abo verloren, in den Einstellungen erlaubt) – ohne Rückfrage
async function checkPush() {
  if (!AUTH || !pushHere()) return;
  const was = localStorage.getItem("rb_push") === "1";
  try {
    if (Notification.permission === "granted") { const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription(); if (!sub || !was) await enablePush(true); }
    else if (was) localStorage.removeItem("rb_push");
  } catch {}
  if (was !== (localStorage.getItem("rb_push") === "1") && !W) render();
}
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") checkPush(); });
// Nach dem Anlegen (Fahrt, regelmäßige Fahrt, übernommener Link): sind Mitteilungen aus, einmal höflich fragen – „Jetzt nicht“ gilt einen Tag
async function askPush() {
  const ps = pushState();
  if (ps === "on" || later("pushask") || (ps === "off" && Notification.permission === "granted")) return;
  const notNow = () => { try { localStorage.setItem("rb_later_pushask", String(Date.now() + LATER_MS)); } catch {} };
  if (ps === "off") {
    const ok = await ask("Soll ich dir Bescheid geben?\n\nFällt etwas aus, verspätet sich oder wird ein Umstieg knapp, schicke ich dir eine Mitteilung aufs Handy. Du kannst das jederzeit wieder ausschalten.", { ok: "Ja, gern", cancel: "Jetzt nicht" });
    if (!ok) { funnel("push_skip"); notNow(); try { const n = +(localStorage.getItem("rb_pushask_no") || 0) + 1; localStorage.setItem("rb_pushask_no", String(n)); if (n >= 2) localStorage.setItem("rb_later_pushask", String(Date.now() + 3650 * 864e5)); } catch {} if (view === "home") render(); return; }   // zweimal nein → nicht mehr fragen (Schalter bleibt in der Fahrt und in den Einstellungen)
    try { await enablePush(); flash = "Mitteilungen sind an – ich melde mich, wenn etwas nicht klappt."; } catch (e) { notNow(); if (pushState() === "blocked") return pushFail(e); alert(`Mitteilungen gehen gerade nicht\n\n${e.message}`); }
    return render();
  }
  notNow();
  if (ps === "blocked") return;   // kein Fenster direkt nach dem Anlegen – der kleine Hinweis in der Fahrt sagt, wie man sie erlaubt (Testrunde 21.12.)
  if (isIOS) return standalone ? undefined : iosGuide();   // iPhone/iPad im Browser: gleich nach dem Anlegen klar sagen, dass es ohne Home-Bildschirm keine Warnungen gibt
  return infoDlg("Mitteilungen in diesem Browser nicht möglich", `<p>${esc(BNAME() === "diesem Browser" ? "Dieser Browser" : BNAME())} kann keine Mitteilungen anzeigen. Warnungen siehst du, sobald du Umstiegsheld öffnest.</p>
    <p class="small muted" style="margin:8px 0 6px">Für Mitteilungen aufs Handy hier öffnen – deine Fahrten nimmst du über „Gerät hinzufügen“ mit:</p>${browserGrid()}`);
}
// Schlichtes Fenster mit eigenem Inhalt (z. B. Browser-Knöpfe)
// Beispiel für Neue: zeigt in 5 Sekunden, was eine Fahrplan-App nicht kann – „Ausprobieren“ spielt es Schritt für Schritt vor (nur Anzeige, nichts wird angelegt)
const DEMO = { plan: "Bus 115 15:20 → U 7 → Bus 248", arr: "15:56", at: "Mehringdamm", late: "U 7 kommt 6 Min. später an", nb: "Bus 248 um 16:00", nArr: "16:06" };
const demoGone = () => { try { return localStorage.getItem("rb_demo") === "1"; } catch { return false; } };
// Weg zur ersten Fahrt: jeder Schritt je Gerät nur einmal gemeldet, ohne Konto oder Kennung (nur der Schrittname)
// Zähler ohne Personenbezug (Betriebsseite). once: je Schlüssel nur einmal pro Sitzung (z. B. Karte gezeigt)
const UI_SEEN = new Set();
function uiev(k, once) { try { if (once) { if (UI_SEEN.has(once)) return; UI_SEEN.add(once); } navigator.sendBeacon("/api/hit", "#u:" + k); } catch {} }
function funnel(step) { try { const k = "rb_f_" + step; if (localStorage.getItem(k)) return; localStorage.setItem(k, "1"); navigator.sendBeacon("/api/hit", "#f:" + step); } catch {} }
const demoHide = () => { try { localStorage.setItem("rb_demo", "1"); } catch {} };
// Ruhende regelmäßige Fahrten (Peter, 17.12.): einmal fragen, ob sie noch gebraucht werden – oder zeigen, dass sie pausiert sind
function idleCard() {
  const L = ROUTINES || [], uniq = a => [...new Set(a)], nm = r => `„${esc(r.pkgName || r.name)}“`;
  const ask = L.filter(r => r.idleAsk);
  if (ask.length) return `<section class="card"><p class="k" style="margin:0 0 4px">Kurze Frage</p>
    <p style="margin:0 0 10px">Fährst du ${uniq(ask.map(nm)).join(", ")} noch? Ich prüfe ${ask.length === 1 ? "die Strecke" : "die Strecken"} jeden Tag für dich.</p>
    <div class="row"><button class="btn small-btn" data-idle="ok">Ja, weiter</button><button class="btn sec small-btn" data-idle="pause">Pausieren</button></div></section>`;
  let keep = ""; try { keep = localStorage.getItem("rb_idlekeep") || ""; } catch {}
  const au = L.filter(r => r.auto && !keep.split(",").includes(r.id));
  if (!au.length) return "";
  return `<section class="card"><p class="k" style="margin:0 0 4px">Pausiert</p>
    <p style="margin:0 0 10px">${uniq(au.map(nm)).join(", ")} habe ich pausiert, weil du länger nicht da warst. So spare ich Abfragen, die gerade niemand braucht.</p>
    <div class="row"><button class="btn small-btn" data-idle="on">Wieder an</button><button class="btn sec small-btn" data-idle="keep">So lassen</button></div></section>`;
}
function demoCard() {
  if (demoGone()) return "";
  return `<section class="card demo-card" aria-label="Beispiel">
    <div class="row" style="justify-content:space-between;align-items:center"><p class="k" style="margin:0">So sieht das aus</p><button class="link small" data-demohide aria-label="Beispiel ausblenden">Ausblenden ✕</button></div>
    <div class="demo-alert"><span class="demo-tag">Anschluss klappt nicht</span>
      <p><b>${DEMO.late}</b> – dein Bus 248 in ${DEMO.at} ist dann weg.</p>
      <p class="demo-pb">${ic("swap", "i-in")} <span><b>Plan B:</b> ${DEMO.nb} · an ${DEMO.nArr}</span></p>
      <p class="demo-tap">Ein Tipp auf „Die nehme ich“ – und alle Anschlüsse danach passen wieder.</p></div>
    <p class="small muted" style="margin:8px 0 10px">Das schickt dir Umstiegsheld von selbst aufs Handy – du musst nicht nachschauen.</p>
    <button class="btn sec" data-demo>Beispiel ansehen (4 Bilder)</button></section>`;
}
function demoPlay() {
  funnel("demo"); demoHide();   // einmal angesehen (auch abgebrochen) → Beispiel-Karte und Link danach nicht mehr zeigen (Peter 19.12.)
  const steps = [
    ["Du legst deine Fahrt an", `<div class="demo-alert ok"><span class="demo-tag">Alles läuft</span><p><b>${DEMO.plan}</b></p><p>Ankunft ${DEMO.arr}. Ich passe auf – du musst nichts tun.</p></div>`],
    ["Unterwegs passiert etwas", `<div class="demo-push">🔔 <b>Umstiegsheld</b><br>Anschluss in ${DEMO.at} klappt nicht – ${DEMO.late}. Plan B: ${DEMO.nb}.</div><p class="small muted" style="margin-top:8px">Diese Mitteilung kommt von allein, sobald die Verspätung bekannt ist – oft lange bevor du umsteigst.</p>`],
    ["Ein Tipp, und weiter geht's", `<div class="demo-alert new"><span class="demo-tag">Plan B</span><p><b>${DEMO.nb}</b> ab ${DEMO.at}</p><p>Ankunft ${DEMO.nArr} statt ${DEMO.arr}. Ich habe geprüft, dass es klappt.</p><span class="demo-btn" aria-hidden="true">Die nehme ich</span></div><p class="small muted" style="margin-top:8px">Danach passe ich auf die neue Verbindung auf. Den alten Plan holst du mit einem Tipp zurück.</p>`],
    ["Das macht keine Fahrplan-App von allein", `<p>Fahrplan-Apps zeigen dir Verbindungen, wenn du nachschaust. Umstiegsheld <b>schaut für dich</b>: vor der Abfahrt, beim Umsteigen, bis zur Haustür – und sagt dir sofort, was jetzt zu tun ist.</p>`]];
  let i = 0;
  const w = document.createElement("div"); w.className = "dlg-wrap";
  const draw = () => { const [h, b] = steps[i], last = i === steps.length - 1;
    w.innerHTML = `<div class="dlg demo-dlg" role="dialog" aria-modal="true" aria-label="Beispiel"><p class="small muted">Beispiel · Schritt ${i + 1} von ${steps.length}</p><h2>${h}</h2>${b}
      <div class="dlg-btns" style="margin-top:14px"><button class="btn sec" data-no>${last ? "Schließen" : "Abbrechen"}</button><button class="btn" data-next>${last ? "Jetzt deine Fahrt →" : "Weiter"}</button></div></div>`; };
  const done = () => { w.remove(); if (demoGone() && view === "home") render(); };   // einmal durchlaufen → Karte weg
  w.addEventListener("click", e => {
    if (e.target === w || e.target.closest("[data-no]")) return done();
    if (e.target.closest("[data-next]")) { if (i < steps.length - 1) { i++; draw(); if (i === steps.length - 1) { demoHide(); funnel("demo_end"); } } else { done(); uiev("demo_go"); startWizard(); W.autoEnds = true; go("add"); } }
  });
  draw(); document.body.appendChild(w); w.querySelector("[data-next]").focus();
}
function infoDlg(title, html) {
  return new Promise(res => {
    const w = document.createElement("div"); w.className = "dlg-wrap";
    w.innerHTML = `<div class="dlg" role="dialog" aria-modal="true" aria-label="${esc(title)}"><h2>${esc(title)}</h2>${html}<div class="dlg-btns" style="margin-top:12px"><button class="btn sec" data-no>Schließen</button></div></div>`;
    const done = () => { w.remove(); res(); };
    w.addEventListener("click", e => { if (e.target === w || e.target.closest("[data-no]")) done(); });
    document.body.appendChild(w); w.querySelector("[data-no]").focus();
  });
}
const askPushSoon = () => setTimeout(() => askPush().catch(() => {}), 700);
// Auf einer laufenden oder bald startenden Fahrt: deutlich sagen, wenn Warnungen aufs Handy aus sind – mit einem Knopf zum Einschalten
// Nach dem Anlegen nur eine Karte auf einmal (Testrunde 23.12., Charlotte): erst Mitteilungen, dann „Fährst du das öfter?“ bzw. Rückfahrt.
// Sind die Fragen beantwortet, bleibt nur der Hinweis stehen, dass Warnungen aus sind.
const PUSH_LATER = new Set();
function oneCard(t, an, sk) {
  const rego = !an && !sk && REGO === t.id && !t.routine && !t.follow && t.phase === "before";
  const ret = !an && t.phase === "before" && !["RISK", "LOST"].includes(t.status) && RET?.tripId === t.id;
  const seen = PUSH_LATER.has(t.id) || (pushState() === "off" && later("pushask"));   // im Fenster schon „Jetzt nicht“ getippt
  const push = (rego || ret) && seen ? "" : pushOffBox(t, rego || ret);
  return push || (rego ? regoCard(t) : ret ? retCard(true) : "");
}
function pushOffBox(t, more = false) {
  if (!t || t.phase === "done" || t.follow === true || !pushHere() || !("Notification" in window)) return "";
  const ps = pushState(); if (ps === "on") return "";
  return `<div class="banner warnbox small row push-off" style="align-items:center;gap:10px"><span style="flex:1 1 12em">🔕 <b>Warnungen aufs Handy sind aus.</b> Klappt etwas nicht, erfährst du es nur, wenn du die App öffnest.</span>
    <button class="btn mini" data-pushfix="${ps}">${ps === "blocked" ? "So einschalten" : "Einschalten"}</button>${more ? `<button class="link small push-later" data-pushlater="${t.id}">Später</button>` : ""}</div>`;
}
// Browser nach der Erlaubnis fragen – und anonym zählen, was dabei herauskommt (abgelehnt / ohne Antwort, z. B. nur „leise“ Glocke in Chrome)
function askPerm() {
  funnel("push_ask");
  return Promise.resolve(Notification.requestPermission()).then(r => { if (r === "denied") funnel("push_no"); else if (r !== "granted") funnel("push_quiet"); return r; })
    .catch(() => { funnel("push_quiet"); return "default"; });
}
const unb64u = s => { s = s.replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "="; return Uint8Array.from(atob(s), c => c.charCodeAt(0)); };
// Einschalten hat nicht geklappt: Anzeige sofort erneuern (sonst bleibt „noch aus“ stehen) und bei „blockiert“ gleich zeigen, wie man es erlaubt (Morgentest 23.12.)
function pushFail(e) { render(); return pushState() === "blocked" ? infoDlg("Mitteilungen sind blockiert", unblockHtml()) : alert(e.message); }
async function enablePush(quiet = false) {
  const cfg = await api("/api/config");
  if (!cfg.vapid) throw new Error("Mitteilungen sind auf dem Server noch nicht eingerichtet.");
  if ((Notification.permission === "granted" ? "granted" : await askPerm()) !== "granted") throw new Error("Ohne Erlaubnis kann ich dich unterwegs nicht benachrichtigen.");
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  // Morgentest 23.12.: rohe englische Browsermeldung („Registration failed - permission denied“) nicht zeigen
  if (!sub) try { sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: unb64u(cfg.vapid) }); }
    catch { throw new Error("Dein Browser lässt gerade keine Mitteilungen zu. Prüf in den Einstellungen des Browsers, ob Mitteilungen für umstiegsheld.de erlaubt sind, und versuch es dann noch einmal."); }
  await api("/api/push", { method: "POST", body: sub.toJSON() });
  localStorage.setItem("rb_push", "1"); funnel("push");
  if (!quiet) await api("/api/push/test", { method: "POST" }).catch(() => {});
}

// ---------- Start ----------
// Neue Version automatisch laden: beim Zurückkehren in die App nach Updates schauen; übernimmt der neue Service Worker, Seite neu laden
if ("serviceWorker" in navigator) {
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register("/sw.js").then(reg => {
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") reg.update().catch(() => {}); });
    setInterval(() => reg.update().catch(() => {}), 30 * MIN);
  }).catch(() => {});
  let reloading = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (!had || reloading || W?.busy) return; reloading = true; location.reload(); });
}
document.addEventListener("click", e => { if (e.target.closest('[data-go="add"]')) { startWizard(); } }, true);
$app.innerHTML = `<div class="spinner"></div>`;
// ---------- Rückfahrt: nach dem Anlegen anbieten (Start und Ziel getauscht) ----------
let RET = null;   // { tripId?, routine?, from, to, after, reg? }
// Admin-Auswertung 22.12.: Neue kommen kaum wieder (3 % nach 3 Tagen). Nach der ersten einzelnen Fahrt deshalb gleich fragen,
// ob es ein fester Weg ist – dann prüft Umstiegsheld die Strecke an jedem Fahrtag von selbst, und es gibt einen Grund wiederzukommen.
let REGO = null;   // Fahrt-ID, zu der die Karte „Fährst du das öfter?“ gezeigt wird
const REGO_D = { for: null, days: [1, 2, 3, 4, 5] };
function regoCard(t) {
  if (REGO !== t.id || t.routine || t.follow || t.phase !== "before") return "";
  if (REGO_D.for !== t.id) { const dow = ((new Date(new Date(t.legs[0].dep.plan).toLocaleDateString("en-CA", { timeZone: "Europe/Berlin" }) + "T12:00:00Z").getUTCDay() + 6) % 7) + 1;
    REGO_D.for = t.id; REGO_D.days = dow <= 5 ? [1, 2, 3, 4, 5] : [dow]; }
  uiev("rego_show", "rego:" + t.id);
  return `<section class="card rego-card"><div class="k">Fährst du das öfter?</div>
  <p style="margin:0 0 8px">Dann prüfe ich die Strecke an jedem Fahrtag von selbst und melde mich, bevor etwas schiefgeht – du musst sie nicht jedes Mal neu anlegen.</p>
  ${dayChips(REGO_D.days, "data-regod")}
  <div class="row" style="margin-top:8px;flex-wrap:wrap"><button class="btn small-btn" data-regogo>${esc(daysText(REGO_D.days))} um ${hm(t.legs[0].dep.plan)} überwachen</button><button class="btn quiet small-btn" data-regono>Nein, nur diesmal</button></div></section>`;
}
function bindRego(t) {
  if (!t || REGO !== t.id) return;
  $app.querySelectorAll("[data-regod]").forEach(b => b.onclick = () => { const d = +b.dataset.regod; REGO_D.days = REGO_D.days.includes(d) ? REGO_D.days.filter(x => x !== d) : [...REGO_D.days, d].sort(); render(); });
  $app.querySelector("[data-regono]")?.addEventListener("click", () => { REGO = null; uiev("rego_no"); try { localStorage.setItem("rb_later_rego", String(Date.now() + LATER_MS)); } catch {} render(); });
  $app.querySelector("[data-regogo]")?.addEventListener("click", async e => {
    if (!REGO_D.days.length) return alert("Bitte mindestens einen Tag wählen.");
    const btn = e.currentTarget; btn.disabled = true;   // vor dem await merken – danach ist currentTarget leer
    const r = await rCall("/api/routines", { method: "POST", body: { tripId: t.id, name: "", days: REGO_D.days, holidays: true, land: LAND } });
    if (!r) { btn.disabled = false; return; }
    REGO = null; uiev("rego_ok");
    await loadTrips().catch(() => {}); ROUTINES = await api("/api/routines").catch(() => ROUTINES);
    flash = `„${r.name}“ wird jetzt ${daysText(r.days)} um ${r.dep} überwacht. Die Fahrt erscheint jeweils vorher hier.`; render();
    if (pushState() !== "on") askPushSoon();   // ohne Mitteilungen hilft der feste Weg unterwegs nur halb
  });
}
const distKm = (a, b) => Math.hypot((a.lat - b.lat) * 111.32, (a.lon - b.lon) * 111.32 * Math.cos(a.lat * Math.PI / 180));
function offerReturn(o) {
  if (!o.from || !o.to || plainStop(o.from.name) === plainStop(o.to.name)) return;
  // regelmäßig: nur einmal anbieten – nicht nach einer Änderung und nicht, wenn es den Rückweg schon gibt
  // gleicher Ort auch bei anderem Namen („Trebbin, Schule“ = Haltestelle „Trebbin, Markt“): Name oder weniger als 1 km Abstand
  const near = (a, b) => (a?.name && b?.name && plainStop(a.name) === plainStop(b.name)) || (a?.lat != null && b?.lat != null && distKm(a, b) < 1);
  if (W?.isReturn || (o.reg && (W?.replaceR || ROUTINES.some(r => near(r.fromPl || { name: r.from }, o.to) && near(r.toPl || { name: r.to }, o.from))))) return;
  RET = o;
}
const retCard = (match) => !RET || !match ? "" : `<section class="card ret-card"><div class="k">Rückfahrt</div>
  <p style="margin:0 0 8px">${RET.reg ? "Auch den Rückweg regelmäßig überwachen?" : "Auch die Rückfahrt überwachen?"} <span class="muted">${esc(cleanStop(RET.to.name))} → ${esc(cleanStop(RET.from.name))}</span></p>
  <div class="row"><button class="btn ${RET.reg ? "" : "sec "}small-btn" data-retgo>${RET.reg ? "Rückweg anlegen" : "Rückfahrt suchen"}</button><button class="btn quiet small-btn" data-retno>Nein danke</button></div></section>`;
function bindRet() {
  $app.querySelector("[data-retno]")?.addEventListener("click", () => { RET = null; render(); });
  $app.querySelector("[data-retgo]")?.addEventListener("click", () => {
    const o = RET; RET = null; startWizard(); W.rFrom = o.to; W.rTo = o.from; W.isReturn = true;   // das ist schon der Rückweg: danach keinen weiteren anbieten
    if (o.reg) { W.regIntent = true; W.reg = { name: o.reg.name ? `${o.reg.name} zurück` : "", days: o.reg.days, kind: o.reg.kind || "fix", at: o.reg.at || "17:00", from: o.reg.from || "16:00", to: o.reg.to || "18:00", hol: o.reg.hol !== false, wmode: o.reg.wmode || "dep", wt: { ...(o.reg.wt || {}) } }; W.step = "regsetup"; }
    else { W.when = Math.max(Date.now(), (o.after || Date.now()) + 2 * 3600e3); W.step = "route"; W.retNote = "Start und Ziel sind getauscht – wähle noch die Uhrzeit."; }
    go("add"); });
}
// ---------- Verbindung teilen: kurzer Link, andere übernehmen sie mit einem Tipp in ihr Umstiegsheld ----------
const legLine = l => { const f = l.from || l.dep, e = l.to || l.arr; return `${hm(f.plan)} ${l.label} ${cleanStop(f.name || "")} → ${cleanStop(e.name || "")}`; };   // gespeicherte (from/to) und angezeigte (dep/arr) Teilstrecken
const tripLines = legs => { const a = legs[0], z = legs[legs.length - 1], f = l => l.from || l.dep, e = l => l.to || l.arr;
  return { head: `${cleanStop(f(a).name)} → ${cleanStop(e(z).name)}`, when: `${day(f(a).plan)} · ${hm(f(a).plan)} – ${hm(e(z).plan)}${legs.length > 1 ? ` · ${legs.length - 1} Umstieg${legs.length > 2 ? "e" : ""}` : ""}` }; };
// Nur „richtige“ Züge (Regional- und Fernverkehr) – S-Bahn, U-Bahn, Tram und Bus bucht man nicht bei der Bahn
const isTrainLeg = l => !/^(SUBURBAN|SUBWAY|METRO|TRAM|BUS|COACH|FERRY)$/.test(l.mode || "") && !/^(S|U|STR|Tram|Bus|Fähre)\s?\d*\b/i.test(String(l.label || ""))
  && (/RAIL|HIGHSPEED|LONG_DISTANCE|NIGHT/.test(l.mode || "") || /^(ICE|IC|EC|ECE|ICD|IRE|RE|RB|MEX|RJX?|NJ|EN|D|TGV|EST|FEX)\s?\d/i.test(String(l.label || "")));
// „Ticket kaufen“ auch bei Sparpreis/Flexpreis – aus, wenn das Ticket schon da ist (Deutschlandticket, BahnCard 100, aus Ticket übernommen oder „Schon gekauft“ getippt)
// Unterwegs: was noch vor einem liegt – die Teilstrecke, in der man sitzt (Ticket im Zug kaufen), oder die nächste (am Umstieg wartend)
// Ticket kaufen: eine Zeile als Link mit Ticket-Zeichen – erkennbar, aber ohne Kasten (Peter 18.12.: „nimmt zu viel Platz weg“)
// Unterwegs: nur ein Ticket-Zeichen oben rechts in der Ansage (Peter 18.12.: die Linkzeile nahm zu viel Platz weg)
const buyIcon = t => `<button class="an-tix" data-bahn="${t.id}" aria-label="${bahnNeed(t) ? "Ticket kaufen" : "Flixtrain-Ticket kaufen"}" title="Ticket kaufen">${ic("ticket")}<span>Ticket</span></button>`;
const buyLink = t => `<p class="buy-link small"><button class="link small" data-bahn="${t.id}">${ic("ticket", "i-in")} ${bahnNeed(t) ? "Ticket kaufen" : "Flixtrain-Ticket kaufen"}</button></p>`;
const restLegs = t => { if (t.phase !== "enroute") return t.legs; const now = Date.now(), k = t.legs.findIndex(l => Date.parse(l.arr.rt || l.arr.plan) > now); return k < 0 ? [] : t.legs.slice(k); };
// Nur wenn S-Bahn oder Bahn dabei ist (Peter 18.12.) – reine Bus-/Tram-/U-Bahn-Wege bekommen keinen Ticket-Hinweis
const isSLeg = l => /^SUBURBAN$/.test(l.mode || "") || /^S\s?\d/i.test(String(l.label || ""));
const bahnNeed = t => !["dticket", "bc100"].includes(t.ticket) && !t.bought && restLegs(t).some(l => (isTrainLeg(l) || isSLeg(l)) && !isFlixL(l));
// „Ticket kaufen“ vor der Abfahrt und unterwegs (Peter 18.12.: auch im Zug oder als Begleiter für jemand anderen) – die App wählt selbst, ab wo
const showBahn = t => (t.phase === "before" || t.phase === "enroute") && !t.follow && (restLegs(t).some(isFlixL) || bahnNeed(t));   // Flixtrain-Ticket gibt es nie über die Bahn   // Sparpreis/BahnCard 100: Ticket ist schon da
// Suche auf bahn.de vorbelegt (Start, Ziel, Abfahrt) – auf dem Handy öffnet sich ggf. der DB Navigator
// Ziel für die Bahn-Übergabe: Ankunft des letzten Zugs an einem deutschen Bahnhof (Bahnhofsnummer 80…).
// Ins Ausland findet die Bahn-Suche mit unseren Daten oft keine Verbindung – dann bis zum letzten deutschen Bahnhof übergeben.
const deStop = s => /^80\d{5}$/.test(String(s?.eva || ""));
// Bahnhof im Ausland ohne Nummer: einmal nachschlagen (Bahnhofsnummer über den VBB), dann geht die Übergabe bis dorthin (z. B. Wien Hbf)
const FOREIGN = new Map();
const foreignEva = s => (s && !s.eva ? FOREIGN.get(s.name) || "" : "");
async function resolveForeign(legs) {
  const trains = legs.filter(isTrainLeg), last = trains[trains.length - 1]; const s = last?.arr;
  if (!s || s.eva || FOREIGN.has(s.name)) return false;
  FOREIGN.set(s.name, "");
  try { const r = await api(`/api/ibnr?name=${encodeURIComponent(cleanStop(s.name))}${s.lat != null ? `&lat=${s.lat}&lon=${s.lon}` : ""}`); if (r?.eva) { FOREIGN.set(s.name, r.eva); return true; } } catch {}
  return false;
}
function bahnDest(legs) {
  const trains = legs.filter(isTrainLeg), last = trains[trains.length - 1] || legs[legs.length - 1];
  if (deStop(last.arr)) return { stop: last.arr };
  const fe = foreignEva(last.arr); if (fe) return { stop: { ...last.arr, eva: fe } };
  const de = [...trains].reverse().find(l => deStop(l.arr)) || [...trains].reverse().find(l => deStop(l.dep));
  if (!de) return { stop: last.arr };
  const stop = deStop(de.arr) ? de.arr : de.dep;
  return { stop, cut: cleanStop(last.arr.name) };
}
function bahnUrl(t) {
  const L = restLegs(t).length ? restLegs(t) : t.legs, d = bahnDest(L);
  // Start = deine erste Haltestelle (auch Bus/Tram), Ziel = Ankunft des letzten Zugs (in Deutschland); Abfahrt = Abfahrt an der ersten Haltestelle
  const url = bahnLink(L[0].dep, d.stop, L[0].dep.plan);
  bahnUrl.last.cut = d.cut || "";
  return url;
}
// Format wie die Links, die bahn.de selbst erzeugt: soid/zoid = „A=1@O=Name@X=Länge·10⁶@Y=Breite·10⁶@U=80@L=Bahnhofsnummer@“
function bahnLink(a, z, at) {
  // Haltestellen ohne Bahnhofsnummer heißen bei der Bahn „Roseneck, Berlin“ statt „Roseneck (Berlin)“
  const nm = s => /^\d{6,9}$/.test(String(s.eva || "")) ? String(s.name || "").replace(/\s*\(Berlin\)$/, "") : String(s.name || "").replace(/\s*\(([^)]+)\)\s*$/, ", $1");
  const loc = s => { const ok = /^\d{6,9}$/.test(String(s.eva || ""));
    return `A=1@O=${nm(s)}@${s.lat != null ? `X=${Math.round(s.lon * 1e6)}@Y=${Math.round(s.lat * 1e6)}@` : ""}${ok ? `U=80@L=${s.eva}@` : ""}`; };
  const hd = new Date(at).toLocaleString("sv-SE", { timeZone: "Europe/Berlin" }).replace(" ", "T").slice(0, 19);
  const q = new URLSearchParams({ sts: "true", so: nm(a), zo: nm(z), kl: "2", r: "13:16:KLASSENLOS:1", soid: loc(a), zoid: loc(z), sot: "ST", zot: "ST", hd, hza: "D" });
  bahnUrl.last = { from: nm(a), to: nm(z), at };
  return `https://www.bahn.de/buchung/fahrplan/suche#${q.toString().replace(/\+/g, "%20")}`;
}
// Plan B bei der Bahn gegenprüfen: ab dem Bahnhof, an dem der Anschluss platzt (bzw. wo du gerade bist), zur echten Ankunftszeit dort
function bahnCheck(t) {
  if (t.phase === "done" || !t.legs.some(isTrainLeg)) return null;
  const now = Date.now(), L = t.legs;
  const k = t.transfers.findIndex(x => x.status === "LOST" || x.status === "RISK");
  let from, at, next;   // next = erste Fahrt ab dort
  if (k >= 0 && Date.parse(L[k].arr.rt) > now - 30 * MIN) { from = L[k].arr; at = L[k].arr.rt; next = k + 1; }   // Ankunft am Umstieg (noch unterwegs oder gerade da)
  else { const i = Math.max(0, L.findIndex(l => Date.parse(l.dep.rt) > now - MIN)); from = L[i].dep; at = new Date(Math.max(now, Date.parse(L[i].dep.rt))).toISOString(); next = i; }
  const last = [...L.slice(next)].reverse().find(isTrainLeg);
  if (!last || sameStation(from.name, last.arr.name)) return null;   // danach fährt kein Zug mehr
  const d = bahnDest(L.slice(next));
  if (sameStation(from.name, d.stop.name)) return null;
  return { url: bahnLink(from, d.stop, at), from: cleanStop(from.name), at, to: cleanStop(d.stop.name), cut: d.cut || "" };
}
// Kurz-Nachricht zum aktuellen Stand – passt zu jeder Lage (vor der Fahrt, unterwegs, Plan B, angekommen)
function statusText(t) {
  const L = t.legs, a = L[0], z = L[L.length - 1], dest = cleanStop(z.arr.name), late = Math.round((Date.parse(z.arr.rt) - Date.parse(z.arr.plan)) / MIN);
  const eta = `${hm(z.arr.rt)}${late >= 3 ? ` (ca. ${late} Min. später)` : ""}`;
  if (t.phase === "done") return `Bin in ${dest} angekommen (${hm(z.arr.rt)}).`;
  if (t.status === "LOST") return `Mein Anschluss klappt nicht – ich suche gerade eine neue Verbindung nach ${dest} und melde mich.`;
  const tr = (t.transfers || []).find(x => x.status === "RISK" || x.status === "WATCH");
  const warn = tr ? ` Der Umstieg in ${cleanStop(tr.at)} wird ${tr.status === "RISK" ? "eng" : "knapp"}.` : "";
  const changed = t.canUndo ? " Neue Verbindung:" + L.filter((l, i) => i >= Math.max(0, t.current)).map(l => ` ${l.label} ${hm(l.dep.rt)}`).join(",") + "." : "";
  const dayTxt = ms => { const d = new Date(ms).toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" }); const w = dateWord(d); return /^(heute|morgen)$/.test(w) ? w : `am ${w}`; };
  const arrDay = sameDay(Date.parse(z.arr.rt), Date.parse(a.dep.rt)) ? "" : ` (${new Date(z.arr.rt).toLocaleDateString("de-DE", { weekday: "short", day: "numeric", month: "numeric", timeZone: "Europe/Berlin" })})`;
  if (t.phase === "before") return `Ich fahre ${dayTxt(Date.parse(a.dep.rt))} um ${hm(a.dep.rt)} in ${cleanStop(a.dep.name)} los und bin ca. ${eta}${arrDay} in ${dest}${z.arr.platform ? `, ${platWord(z, z.arr.platform)}` : ""}.${warn}`;
  return `Bin unterwegs nach ${dest}, Ankunft ca. ${eta}${arrDay}${z.arr.platform ? `, ${platWord(z, z.arr.platform)}` : ""}.${changed}${warn}`;
}
async function shareTrip(t, btn) {
  const pick = await ask(`Was möchtest du schicken?\n\nAnkunft & Live-Link: Kurze Nachricht mit deiner Ankunftszeit. Über den Link sieht man jederzeit den aktuellen Stand – gut fürs Abholen.\n\nVerbindung: Andere können genau diese Fahrt in ihr Umstiegsheld übernehmen.`, { ok: "Ankunft & Live-Link", alt: "Verbindung zum Übernehmen", cancel: "Abbrechen" });
  if (!pick) return;
  return pick === true ? shareLive(t, btn) : shareConn(t, btn);
}
async function sendText(title, text, url) {
  if (navigator.share) { try { await navigator.share({ title, text, url }); } catch (e) { if (e?.name !== "AbortError") throw e; } }
  else { await navigator.clipboard.writeText(`${text}\n${url}`); flash = "Text kopiert – du kannst ihn jetzt z. B. in WhatsApp einfügen."; render(); }
}
async function shareLive(t, btn) {
  if (btn) btn.disabled = true;
  try {
    const { url } = await api(`/api/trips/${t.id}/live`, { method: "POST" });
    await sendText("Meine Fahrt – live", `${statusText(t)}\n\nLive verfolgen:`, url);
  } catch (e) { alert(`Teilen ging nicht\n\n${e.message}`); }
  finally { if (btn) btn.disabled = false; }
}
// Aktuelle Lage für „Verbindung zum Übernehmen“ – die Zeilen darüber nennen die Planzeiten (Testrunde 23.12., Wilfried)
function shareLate(t) {
  const a = t.legs[0].dep, z = t.legs[t.legs.length - 1].arr, d = x => Math.round((Date.parse(x.rt || x.plan) - Date.parse(x.plan)) / MIN), gone = t.legs.find(l => l.dep.cancelled || l.arr.cancelled);
  if (gone) return `Achtung: ${gone.label} fällt laut Live-Daten aus (Stand ${hm(new Date().toISOString())}).`;
  return d(a) < 3 && d(z) < 3 ? "" : `Aktuell (Stand ${hm(new Date().toISOString())}): ab ${hm(a.rt || a.plan)}${d(a) >= 1 ? ` (+${d(a)} Min.)` : ""}, an ${hm(z.rt || z.plan)}${d(z) >= 1 ? ` (+${d(z)} Min.)` : ""}`;
}
async function shareConn(t, btn) {
  if (btn) btn.disabled = true;
  try {
    const { url } = await api(`/api/trips/${t.id}/share`, { method: "POST" });
    const L = tripLines(t.legs), now = shareLate(t), text = `${L.head}\n${L.when}\n${t.legs.map(legLine).join("\n")}${now ? `\n${now}` : ""}\n\nIn Umstiegsheld übernehmen und überwachen lassen:`;
    await sendText(L.head, text, url);
  } catch (e) { alert(`Teilen ging nicht\n\n${e.message}`); }
  finally { if (btn) btn.disabled = false; }
}
const holTxt = R => (R.holidays ? ` · nicht an Feiertagen${R.land && LAENDER[R.land] ? ` (${LAENDER[R.land]})` : ""}` : "");
const routineWhen = (R, legs) => R.week ? `${R.week.mode === "arr" ? "Ankunft bis" : "Abfahrt ab"} ${weekText(R.week)}${holTxt(R)}` : `${daysText(R.days)} · ${R.win_to ? `alle Fahrten ${R.win_from}–${R.win_to}` : `ab ${R.dep}`}${holTxt(R)}`;
async function shareRoutine(r, btn) {
  if (!r) return; if (btn) btn.disabled = true;
  try {
    const { url } = await api(`/api/routines/${r.id}/share`, { method: "POST" });
    const head = `${cleanStop(r.from)} → ${cleanStop(r.to)}`;
    const text = `Regelmäßige Fahrt: ${head}\n${r.week ? `${r.week.mode === "arr" ? "Ankunft bis" : "Abfahrt ab"} ${weekText(r.week)}` : `${daysText(r.days)} · ${r.win ? `alle Fahrten ${r.win[0]}–${r.win[1]}` : `ab ${r.dep} · ${r.label}`}`}\n\nIn Umstiegsheld übernehmen – dann wirst du an jedem Fahrtag gewarnt, wenn etwas nicht klappt:`;
    if (navigator.share) { try { await navigator.share({ title: head, text, url }); } catch (e) { if (e?.name !== "AbortError") throw e; } }
    else { await navigator.clipboard.writeText(`${text}\n${url}`); flash = "Link kopiert – du kannst ihn jetzt z. B. in WhatsApp einfügen."; render(); }
  } catch (e) { alert(`Teilen ging nicht\n\n${e.message}`); }
  finally { if (btn) btn.disabled = false; }
}
// Paket teilen / übernehmen
const pkWayTxt = (w, one, ret) => `${one ? "Weg" : ret ? "zurück" : "hin"}: ${cleanStop(w.from.name)} → ${cleanStop(w.to.name)} · ${w.kind === "win" ? `${w.a}–${w.b}` : `${w.kind === "arr" ? "Ankunft bis" : "Abfahrt ab"} ${w.a}`}${w.next ? " (am nächsten Tag)" : ""}`;
async function sharePackage(k, btn) {
  if (!k) return;
  if (!(await ask(`Paket „${k.name}“ teilen?\n\nDer Link enthält die Orte mit Adresse (z. B. „🏠 Zuhause“). Schick ihn nur an Leute, die das wissen dürfen – z. B. an die Familie.`, { ok: "Link teilen" }))) return;
  if (btn) btn.disabled = true;
  try {
    const { url } = await api(`/api/packages/${k.id}/share`, { method: "POST" });
    const ways = k.ways.map(r => ({ from: { name: r.from }, to: { name: r.to }, kind: wayKind(r), a: r.win ? r.win[0] : r.week?.base || r.dep, b: r.win?.[1], next: !!r.pkgShift }));
    const text = `Paket „${k.name}“${k.days.length ? ` · ${daysText(k.days)}` : ""}\n${ways.map((w, i) => pkWayTxt(w, ways.length < 2, i > 0)).join("\n")}\n\nIn Umstiegsheld übernehmen – dann werden die Fahrten an diesen Tagen überwacht und du bekommst Bescheid, wenn etwas nicht klappt:`;
    if (navigator.share) { try { await navigator.share({ title: `Paket „${k.name}“`, text, url }); } catch (e) { if (e?.name !== "AbortError") throw e; } }
    else { await navigator.clipboard.writeText(`${text}\n${url}`); flash = "Link kopiert – du kannst ihn jetzt z. B. in WhatsApp einfügen."; render(); }
  } catch (e) { alert(`Teilen ging nicht\n\n${e.message}`); }
  finally { if (btn) btn.disabled = false; }
}
async function takeSharedPackage(code, sh) {
  const P = sh.pkg, own = packages().find(k => k.name.toLowerCase() === P.name.toLowerCase());
  const yes = await ask(`Paket „${P.name}“ übernehmen?\n\n${P.ways.map((w, i) => pkWayTxt(w, P.ways.length < 2, i > 0)).join("\n")}\n${P.days.length ? daysText(P.days) : "noch keinem Tag zugeordnet"}\n\nJemand hat dir dieses Paket geschickt. An den Fahrtagen lege ich die Fahrten vorher an und melde mich, wenn etwas nicht klappt. Tage und Zeiten kannst du danach ändern.${own ? `\n\nDu hast schon ein Paket „${own.name}“ – das neue heißt dann „${P.name} 2“.` : ""}`, { ok: "Übernehmen" });
  if (!yes) return;
  try {
    await api("/api/packages", { method: "POST", body: { share: code, name: own ? `${P.name} 2` : undefined, minT: MINT } });
    ROUTINES = await api("/api/routines").catch(() => ROUTINES);
    flash = `Paket „${own ? `${P.name} 2` : P.name}“ übernommen${P.days.length ? ` für ${daysText(P.days)}` : " – ordne es unter „Deine Woche“ den Tagen zu"}.`;
    await loadTrips().catch(() => {}); go("routines"); askPushSoon();
  } catch (e) { alert(`Übernehmen ging nicht\n\n${e.message}`); }
}
async function takeSharedRoutine(code, sh) {
  const R = sh.routine, legs = sh.legs, head = `${cleanStop(legs[0].from.name)} → ${cleanStop(legs[legs.length - 1].to.name)}`;
  const via = R.win_to || R.week ? "" : `\n\n${legs.map(l => `${l.label} ${cleanStop(l.from.name)} → ${cleanStop(l.to.name)}`).join("\n")}`;
  const yes = await ask(`Regelmäßige Fahrt übernehmen?\n\n${head}\n${routineWhen(R)}${via}\n\nJemand hat dir diese Strecke geschickt. An jedem Fahrtag lege ich die Fahrt ein paar Stunden vorher für dich an und melde mich, wenn etwas nicht klappt. Tage und Zeit kannst du danach ändern.`, { ok: "Bei mir überwachen", cancel: "Nein danke" });
  if (!yes) return;
  try {
    const r = await api("/api/routines", { method: "POST", body: { share: code, days: R.days } });
    ROUTINES = await api("/api/routines").catch(() => ROUTINES); R_OPEN = r.id;
    flash = `Übernommen: „${r.name}“. Du kannst sie unter „Umbenennen“ anders nennen.`;
    await loadTrips().catch(() => {}); go("routines"); askPushSoon();
  } catch (e) { alert(/schon überwacht/.test(e.message) ? `Schon vorhanden\n\n${e.message}` : `Übernehmen ging nicht\n\n${e.message}`); }
}
// Vom Live-Link: Fahrt mitverfolgen – erscheint wie eine eigene, gleicht sich aber mit dem Original ab
async function followTrip(code) {
  try {
    const r = await api("/api/follow", { method: "POST", body: { id: code } });
    flash = r.own ? "Das ist deine eigene Fahrt." : r.existed ? "Diese Fahrt verfolgst du schon mit." : "Du verfolgst diese Fahrt jetzt mit. Erlaube Mitteilungen, dann melde ich mich, wenn sie sich verspätet oder geändert wird.";
    await loadTrips(); openId = r.id; sheetId = null; go("home"); askPushSoon();
  } catch (e) { alert(`Mitverfolgen ging nicht\n\n${e.message}`); }
}
// Link „/?v=…“ geöffnet: Verbindung zeigen und auf Wunsch bei sich überwachen
async function takeSharedTrip(code) {
  let sh;
  try { const r = await fetch(`/api/shared/${encodeURIComponent(code)}`); sh = await r.json().catch(() => ({})); if (!r.ok) throw new Error(sh.error || "Link nicht gefunden"); }
  catch (e) { return alert(`Geteilte Verbindung\n\n${e.message}`); }
  if (sh.kind === "routine") return takeSharedRoutine(code, sh);
  if (sh.kind === "package") return takeSharedPackage(code, sh);
  // schon in deinen Fahrten (z. B. eigener Link oder zweimal geöffnet)? Dann gleich öffnen statt nochmal fragen
  const sig = L0 => L0.map(l => `${String(l.label).replace(/\s/g, "")}@${Date.parse((l.from || l.dep).plan)}`).join("|");
  const have = trips.find(t => sig(t.legs) === sig(sh.legs));
  if (have) { flash = "Diese Verbindung ist schon in deinen Fahrten."; openId = have.id; sheetId = null; return go("home"); }
  const L = tripLines(sh.legs);
  const yes = await ask(`Verbindung übernehmen?\n\n${L.head}\n${L.when}\n\n${sh.legs.map(legLine).join("\n")}\n\nJemand hat dir diese Verbindung geschickt. Ich überwache sie dann auch für dich und melde mich, wenn etwas nicht klappt.`, { ok: "Bei mir überwachen", cancel: "Nein danke" });
  if (!yes) return;
  const ticket = await askTicket(sh.legs);
  try {
    const r = await api("/api/trips", { method: "POST", body: { legs: sh.legs.map(l => ({ ...l, minT: MINT })), ticket, src: "share" } });
    flash = r.existed ? "Diese Verbindung überwachst du schon." : "Übernommen – ich überwache die Verbindung jetzt für dich.";
    await loadTrips(); openId = r.id; sheetId = null; go("home"); askPushSoon();
  } catch (e) { alert(/schon überwacht/.test(e.message) ? `Schon vorhanden\n\n${e.message}` : `Übernehmen ging nicht\n\n${e.message}`); }
}
async function takeShared() {
  if (!new URLSearchParams(location.search).has("share")) return;
  history.replaceState(null, "", "/");
  try {
    const c = await caches.open("rb-share"), meta = await (await c.match("/share-meta"))?.json().catch(() => null);
    if (!meta) return;
    const files = [];
    for (const k of meta.files || []) { const r = await c.match(k); if (r) files.push(new File([await r.blob()], "geteilt", { type: r.headers.get("Content-Type") || "image/jpeg" })); }
    await caches.delete("rb-share");
    startWizard(); W.impOpen = true; view = "add";
    const text = [meta.title, meta.text, meta.url].filter(Boolean).join("\n");
    if (files.length) { W.impText = text; importFiles(files); } else if (text) runImport({ text });
  } catch {}
}
// Nur frisch Angefangenes fortsetzen – nach einer Stunde Pause startet die App wieder auf der Startseite (Morgentest 27.12.: immer „Fast fertig“)
try { const w = JSON.parse(sessionStorage.getItem("rb_w") || "null"), at = +sessionStorage.getItem("rb_w_at") || 0;
  if (w?.step && Date.now() - at < 3600e3) { W = w; view = "add"; } else { sessionStorage.removeItem("rb_w"); sessionStorage.removeItem("rb_w_at"); } } catch {}
// Aus einer Meldung geöffnet: gleich die betroffene Reise zeigen
const tripFromUrl = u => { try { return new URL(u, location.origin).searchParams.get("trip"); } catch { return null; } };
const startTrip = tripFromUrl(location.href);
if (startTrip) { openId = startTrip; sheetId = null; openLeg = null; if (pbFromUrl(location.href)) PB_WANT = startTrip; if (view !== "add") view = "home"; history.replaceState(null, "", "/"); }
navigator.serviceWorker?.addEventListener("message", async e => {
  if (e.data?.push) {   // Meldung kam, während die App offen ist
    // Diese Fahrt ist gerade offen und die Ansage zeigt dasselbe (aktueller): kein zweites Banner, die Ansage leuchtet kurz auf (Thomas, 16.12.)
    const pm = e.data.push, same = view === "home" && openId && tripFromUrl(pm.url) === openId && /^(Gleich aussteigen|🔄|⚠️ Umstieg|❌ Anschluss)/.test(pm.title || "") && !/Außerdem/.test(pm.body || "");
    if (same) { PUSH_NOTE = null; AN_PULSE = { id: openId, at: Date.now() }; } else PUSH_NOTE = { ...pm, at: Date.now() };
    if (e.data.push.urgent) navigator.vibrate?.(200);
    await loadTrips().catch(() => {});
    if (!(view === "add" && W)) render();   // laufende Eingabe nicht stören
    return;
  }
  const id = e.data?.open && tripFromUrl(e.data.open);
  if (!id) return;
  if (view === "add" && W && (W.legs?.length || W.rFrom || W.imported)) return;   // laufende Eingabe nicht verwerfen
  W = null; openId = id; sheetId = null; openLeg = null;
  if (pbFromUrl(e.data.open)) { PB_WANT = id; if (OPT_OPEN !== id) SCREEN_SIG = ""; }
  await loadTrips().catch(() => {});
  go("home");
});
// Link „/?link=123456“ von einem anderen Gerät: gleich zum Verbinden
const followCode = new URLSearchParams(location.search).get("f");
if (followCode) history.replaceState(null, "", "/");
const shareCode = new URLSearchParams(location.search).get("v");
if (shareCode) history.replaceState(null, "", "/");
const linkCode = new URLSearchParams(location.search).get("link");
if (linkCode) { history.replaceState(null, "", "/"); view = "settings"; DEV.join = true; DEV.input = linkCode; }
// Sofort den letzten Stand zeigen (aus dem Gerät), dann im Hintergrund frisch laden. loadedAt = Uhrzeit dieses Stands: sonst gilt er
// nach einem Neustart ohne Netz weiter als „Live“ (Testrunde 23.12., Bastian)
try { navigator.sendBeacon("/api/hit", "/"); } catch {}   // App geöffnet (Aufrufzahl auf der Betriebsseite)
funnel("open");
window.addEventListener("appinstalled", () => funnel("install"));
if (isIOS && standalone) funnel("ios_home");   // iPhone/iPad: zum ersten Mal vom Home-Bildschirm geöffnet (appinstalled gibt es dort nicht)
try { const c = JSON.parse(localStorage.getItem("rb_trips_cache") || "null"); if (c?.trips?.length && Date.now() - c.at < 12 * 3600e3) { trips = c.trips; loadedAt = c.at; if (navigator.onLine === false) OFFLINE = c.at; render(); } } catch {}
{ const p0 = pendRead(); if (p0) pendSend(p0, false).catch(() => {}); }   // Löschauftrag vom letzten Mal (App zu früh geschlossen) nachholen
loadTrips().then(() => { render(); schedule(); takeShared(); checkPush(); syncFavs().then(() => { if (view === "add") render(); }); syncPrefs().then(ch => { if (ch) render(); });
  if (linkCode) setTimeout(() => joinDevice(linkCode), 300);
  if (shareCode) setTimeout(() => takeSharedTrip(shareCode), 300);
  if (followCode) setTimeout(() => followTrip(followCode), 100);
  setTimeout(installArrival, 400); },
  e => { $app.innerHTML = `<p class="err">${esc(e.message)}</p><button class="btn sec" onclick="location.reload()">Noch einmal versuchen</button>`; });
