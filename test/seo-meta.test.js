// SEO-Feinschliff: Längen von Titel/Beschreibung, Änderungsdatum wie in der Sitemap, Breadcrumbs, Links aus /info
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const read = p => readFileSync(new URL("../public/" + p, import.meta.url), "utf8");
const plain = s => s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;/g, "'");
const arts = readdirSync(new URL("../public/ratgeber", import.meta.url)).map(f => "ratgeber/" + f);

test("Beschreibungen: 120–155 Zeichen", () => {
  for (const f of ["index.html", "info.html", "hilfe.html", ...arts]) {
    const n = plain(read(f).match(/name="description" content="([^"]*)"/)[1]).length;
    assert.ok(n >= 120 && n <= 155, `${f}: ${n}`);
  }
});
test("Gekürzte Titel: höchstens 60 Zeichen", () => {
  for (const k of ["umstiegszeit-planen", "bahnverbindung-ueberwachen", "deutschlandticket-anschluss-fernzug-verpasst", "letzte-verbindung-verpasst", "schichtdienst-pendeln", "zug-verspaetet-was-tun", "s-bahn-muenchen-stoerung", "s-bahn-hamburg-stoerung", "bahn-app-pendler"]) {
    const t = plain(read(`ratgeber/${k}.html`).match(/<title>(.*?)<\/title>/)[1]); assert.ok(t.length <= 60, `${k}: ${t.length}`);
  }
});
test("Ratgeber: dateModified = lastmod der Sitemap, Breadcrumbs vorhanden, JSON-LD gültig", () => {
  const sm = read("sitemap.xml");
  for (const f of arts) {
    const path = "/" + f.replace(/index\.html$/, "").replace(/\.html$/, "");
    const ld = [...read(f).matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => JSON.parse(m[1]));
    assert.equal(ld.find(x => x.dateModified).dateModified, sm.match(new RegExp(`<loc>https://umstiegsheld\\.de${path}</loc><lastmod>([0-9-]+)`))[1], f);
    const b = ld.filter(x => x["@type"] === "BreadcrumbList"); assert.equal(b.length, 1, f);
    assert.equal(b[0].itemListElement.at(-1).item, "https://umstiegsheld.de" + path);
  }
});
test("/live darf gelesen werden, damit noindex wirkt; /info verlinkt die schwach verlinkten Artikel", () => {
  assert.doesNotMatch(read("robots.txt"), /Disallow: \/live/); assert.match(read("live.html"), /name="robots" content="noindex"/);
  for (const k of ["schulweg-bus-bahn", "ankunft-teilen-abholen", "deutschlandticket-anschluss-fernzug-verpasst"]) assert.ok(read("info.html").includes(`href="/ratgeber/${k}"`), k);
});
