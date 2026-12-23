// Saubere Adressen für Suchmaschinen: eine Form ohne .html, alte Adressen per 301, unbekannte Adressen echte 404
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync, readdirSync } from "node:fs";

const pub = p => new URL("../public/" + p, import.meta.url);
const read = p => readFileSync(pub(p), "utf8");
const fileFor = path => path === "/" ? "index.html" : path.endsWith("/") ? path.slice(1) + "index.html" : path.slice(1) + ".html";
const pages = [...readdirSync(pub("")).filter(f => f.endsWith(".html")), ...readdirSync(pub("ratgeber")).map(f => "ratgeber/" + f)]
  .filter(f => !["admin.html", "live.html", "404.html"].includes(f));

test("Sitemap: nur Adressen ohne .html, jede führt zu einer vorhandenen Seite", () => {
  const locs = [...read("sitemap.xml").matchAll(/<loc>https:\/\/umstiegsheld\.de([^<]*)<\/loc>/g)].map(m => m[1]);
  assert.ok(locs.length >= 19);
  for (const l of locs) { assert.ok(!l.endsWith(".html"), l); assert.ok(existsSync(pub(fileFor(l))), l); }
});

test("Canonical und og:url jeder Seite: ohne .html und auf sich selbst", () => {
  for (const f of pages) {
    const s = read(f), want = "https://umstiegsheld.de/" + f.replace(/(^|\/)index\.html$/, "$1").replace(/\.html$/, "");
    const can = s.match(/rel="canonical" href="([^"]+)"/)?.[1];
    assert.equal(can, want, f);
    const og = s.match(/property="og:url" content="([^"]+)"/)?.[1];
    if (og) assert.equal(og, want, f);
  }
});

test("Keine internen Links mehr auf .html (außer Admin/Live)", () => {
  for (const f of [...pages, "404.html", "app.js", "llms.txt"]) {
    const bad = [...read(f).matchAll(/(?:href="|\(|["'`])(?:https:\/\/umstiegsheld\.de)?(\/[a-z0-9/-]+\.html)/g)].map(m => m[1]).filter(p => !/^\/(admin|live)\.html$/.test(p));
    assert.deepEqual(bad, [], f);
  }
});

test("_redirects: jede alte .html-Adresse dauerhaft (301) auf eine vorhandene Seite", () => {
  const rules = read("_redirects").split("\n").filter(l => l && !l.startsWith("#")).map(l => l.split(/\s+/));
  for (const [from, to, code] of rules) { assert.equal(code, "301", from); assert.ok(existsSync(pub(fileFor(to))), to); }
  const froms = new Set(rules.map(r => r[0]));
  for (const f of pages) assert.ok(froms.has("/" + f), "fehlt: /" + f);
});

test("Unbekannte Adressen: 404-Seite statt Startseite", () => {
  assert.match(readFileSync(new URL("../wrangler.toml", import.meta.url), "utf8"), /not_found_handling = "404-page"/);
  assert.match(read("404.html"), /name="robots" content="noindex"/);
});

test("Startseite: ausführliche Beschreibung für Crawler nur im noscript-Block", () => {
  const s = read("index.html"), ns = s.match(/<noscript>([\s\S]*?)<\/noscript>/)?.[1] || "";
  const words = ns.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;
  assert.ok(words >= 220, `nur ${words} Wörter`);
  assert.match(ns, /<h1>Umstiegsheld – Anschluss-Wächter für Bus und Bahn<\/h1>/);
  assert.match(ns, /Für die App bitte JavaScript einschalten/);
  assert.match(ns, /href="\/info"/);
  assert.equal((s.match(/<noscript>/g) || []).length, 1);
});

test("Ratgeber: jeder Artikel hat 5 Links unter „Mehr im Ratgeber“, wird von anderen Artikeln verlinkt und steht in Übersicht, Sitemap und llms.txt", () => {
  const arts = pages.filter(f => f.startsWith("ratgeber/") && !f.endsWith("index.html")).map(f => "/" + f.replace(/\.html$/, "")), incoming = {};
  for (const a of arts) {
    const more = read(fileFor(a)).split("<h2>Mehr im Ratgeber</h2>")[1] || "", links = [...more.matchAll(/href="(\/ratgeber\/[^"]+)"/g)].map(m => m[1]);
    assert.equal(new Set(links).size, 5, a);
    for (const l of links) { assert.notEqual(l, a); assert.ok(arts.includes(l), l); (incoming[l] ||= []).push(a); }
    for (const f of ["ratgeber/index.html", "sitemap.xml", "llms.txt"]) assert.ok(read(f).includes(a), `${a} fehlt in ${f}`);
  }
  for (const a of arts) assert.ok(incoming[a]?.length, `kein Artikel verlinkt ${a}`);
});

test("Startseite bleibt schlank: kein zusätzlicher sichtbarer Abschnitt, nur Platzhalter gegen den Layout-Sprung", () => {
  assert.doesNotMatch(read("app.js"), /freshAbout|about-home/);
  const css = read("style.css");
  assert.doesNotMatch(css, /\.about-home/);
  assert.match(css, /#app:has\(> noscript\) \{ min-height: 100vh; \}/);
});
