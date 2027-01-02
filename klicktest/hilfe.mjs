// Gemeinsame Helfer für die Klicktests: eigener Testserver (MOCK=1) je Datei, echter Browser in Handygröße.
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");

// Handy-Kennung: Der Testserver legt für automatische Browser sonst kein Gerät an (siehe worker.js, /api/register).
const HANDY = { viewport: { width: 390, height: 844 }, hasTouch: true, locale: "de-DE", timezoneId: "Europe/Berlin", serviceWorkers: "block",
  userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36" };
const freierPort = () => new Promise((ok, no) => { const s = createServer().once("error", no).listen(0, () => { const p = s.address().port; s.close(() => ok(p)); }); });

export async function start() {
  const port = await freierPort(), url = `http://localhost:${port}`;
  const srv = spawn(process.execPath, ["tools/dev.mjs"], { cwd: new URL("..", import.meta.url).pathname, env: { ...process.env, PORT: String(port) }, stdio: "ignore" });
  for (let i = 0; ; i++) {
    if (await fetch(`${url}/api/config`).then(r => r.ok, () => false)) break;
    if (i > 100) { srv.kill(); throw new Error("Testserver startet nicht"); }
    await new Promise(r => setTimeout(r, 100));
  }
  const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
  return { url, ende: async () => { await browser.close(); srv.kill(); },
    // Neues Handy mit leerem Speicher; meldet Programmfehler und Aufrufe an fremde Adressen
    async handy(opts = {}) {
      const ctx = await browser.newContext({ ...HANDY, permissions: ["clipboard-read", "clipboard-write"], ...opts }), p = await ctx.newPage();
      p.setDefaultTimeout(8000); p.fehler = []; p.fremd = [];
      p.on("pageerror", e => p.fehler.push(e.message));
      p.on("request", r => { if (/^http/.test(r.url()) && !r.url().startsWith(url)) p.fremd.push(r.url()); });
      await p.goto(url); await p.locator(".hero-h").waitFor(); return p;
    } };
}

// Die App überhört Klicks in den ersten 350 ms nach jedem Bildschirmwechsel (Schutz vor Doppeltipp)
export const tipp = async (p, ziel) => { const l = typeof ziel === "string" ? p.locator(ziel).first() : ziel; await l.waitFor(); await p.waitForTimeout(450); await l.click(); };
export const knopf = (p, name) => p.getByRole("button", { name }).first();

export async function ort(p, feld, suche, name) {
  await tipp(p, p.locator(".pf", { hasText: feld }).first()); await p.fill("#pkQ", suche);
  await tipp(p, p.locator(".pk-row", { hasText: name }).first()); await p.locator("#pkQ").waitFor({ state: "detached" });
}
export async function vonNach(p) { await ort(p, "Von", "Berlin", "Berlin Hbf"); await ort(p, "Nach", "Leipzig", "Leipzig Hbf"); }
// ohne den Hinweis „Verspäteter Zug noch erreichbar: ICE …“ (auch ein Knopf) – sonst tippt der Test je nach Uhrzeit den Hinweis statt der Verbindung an
export const verbindungen = p => p.locator("main button:not(.late-hint)", { hasText: /ICE \d+/ });

// Fahrt Berlin → Leipzig anlegen; nr = wievielte Verbindung der Liste, "bald" = die nächste, die in 5 bis 90 Min. fährt
// (die Ansage unterwegs gibt es erst 90 Min. vor der Abfahrt – sonst hängt das Ergebnis von der Uhrzeit des Testlaufs ab)
export async function fahrtAnlegen(p, nr = 1) {
  await tipp(p, '[data-go="add"]'); await vonNach(p); await tipp(p, "#go");
  if (nr === "bald") { await verbindungen(p).first().waitFor();
    const mins = await verbindungen(p).evaluateAll(bs => bs.map(b => { const m = b.innerText.match(/(\d\d):(\d\d)(?: \+(\d+) Min\.)?/); if (!m) return 1e9;
      const now = new Date(), d = new Date(now.toLocaleString("en-US", { timeZone: "Europe/Berlin" })), t = new Date(d); t.setHours(+m[1], +m[2] + (+m[3] || 0), 0, 0);
      let x = (t - d) / 60e3; if (x < -120) x += 1440; return x; }));
    nr = Math.max(0, mins.findIndex(x => x >= 5 && x <= 90)); }
  await tipp(p, verbindungen(p).nth(nr)); await tipp(p, "#done"); await tipp(p, knopf(p, /Weiß ich nicht/)); await p.locator("[data-share]").first().waitFor();
}
export async function festerWeg(p, name = "TEST Arbeit") {
  await tipp(p, knopf(p, /Regelmäßige Fahrten/)); await tipp(p, knopf(p, /Fester Weg/)); await p.fill("#rsName", name);
  await tipp(p, knopf(p, /Abfahrtszeit/)); await p.fill("#rsAt", "09:00"); await tipp(p, knopf(p, "Weiter zu den Haltestellen"));
  await vonNach(p); await tipp(p, "#go"); await tipp(p, verbindungen(p).first()); await tipp(p, "#done"); await tipp(p, knopf(p, /Weiß ich nicht/));
  await p.locator(".rhead", { hasText: name }).waitFor();
}
export async function wegLoeschen(p, name = "TEST Arbeit") {
  await tipp(p, p.locator(".rhead", { hasText: name })); await tipp(p, knopf(p, "Weitere Aktionen"));
  await tipp(p, p.getByRole("menuitem", { name: /Löschen/ }).or(p.locator(".more-menu button, [role=menu] button", { hasText: "Löschen" })).first());
  await tipp(p, ".dlg [data-yes]");
}
export async function liveTeilen(p) {
  await tipp(p, "[data-share]"); await tipp(p, ".dlg [data-yes]"); await p.getByText("Text kopiert").first().waitFor();
  const link = (await p.evaluate(() => navigator.clipboard.readText())).match(/https?:\/\/\S+/)[0];
  await zurFahrt(p);   // der Knopf zum Beenden kommt erst mit dem nächsten Laden der Fahrt
  await p.locator("[data-liveoff]").first().waitFor(); return link;
}
// App neu öffnen und in die (einzige) Fahrt gehen
export async function zurFahrt(p) {
  await p.reload(); const s = p.locator("[data-share]").first(), k = p.locator("[data-open], .trip-card, .ride").first();
  await s.or(k).first().waitFor(); if (!(await s.isVisible())) await tipp(p, k); await s.waitFor();
}
export async function wegeListe(p) { await p.goto(new URL("/", p.url()).href); await tipp(p, knopf(p, /Regelmäßige Fahrten/)); await knopf(p, /Fester Weg/).waitFor(); await p.waitForTimeout(1000); }
