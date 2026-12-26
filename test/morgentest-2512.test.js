// Befunde Morgentest 25.12.: Telegram-Browser nicht sperren, /live ohne Kennung = 404, Tippflächen, „Abends Bescheid“-Hinweis
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import worker, { AUTOMAT } from "../src/worker.js";

test("Echte Browser in Telegram und WhatsApp gelten nicht als Automat", () => {
  const menschen = [
    "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36 Telegram-Android/11.5.3 (Google Pixel 8; Android 14; SDK 34; AVERAGE)",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 WhatsApp/2.24.1",
    "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36 Instagram 350.0",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
  ];
  for (const ua of menschen) assert.equal(AUTOMAT.test(ua), false, ua);
  const automaten = ["TelegramBot (like TwitterBot)", "WhatsApp/2.23.20.0 A", "facebookexternalhit/1.1", "Mozilla/5.0 (compatible; Googlebot/2.1)", "Mozilla/5.0 HeadlessChrome/131.0", "Slackbot-LinkExpanding 1.0", "Mozilla/5.0 (compatible; Google-Read-Aloud; +https://support.google.com) Google Web Preview"];
  for (const ua of automaten) assert.equal(AUTOMAT.test(ua), true, ua);
});

test("/live ohne gültige Kennung → Seite „Nicht gefunden“, mit Kennung → normale Seite", async () => {
  const asked = [];
  const env = { ASSETS: { fetch: r => { const p = new URL(r.url).pathname; asked.push(p); return new Response(p, { status: p === "/live" ? 200 : 404 }); } } };
  for (const q of ["", "?i=", "?i=kurz", "?i=<script>"]) assert.equal((await worker.fetch(new Request(`https://x/live${q}`), env, {})).status, 404, q);
  assert.equal((await worker.fetch(new Request("https://x/live?i=Ab3_xY9-kL"), env, {})).status, 200);
  assert.ok(/run_worker_first = \[[^\]]*"\/live"/.test(readFileSync(new URL("../wrangler.toml", import.meta.url), "utf8")), "Worker muss /live zuerst sehen");
});

test("Tippflächen mind. 44 px: Logo, Fußzeile, Häkchen-Zeilen", () => {
  const css = readFileSync(new URL("../public/style.css", import.meta.url), "utf8");
  for (const sel of [/^\.brand \{[^}]*min-height: 44px/m, /^\.foot-legal a \{[^}]*min-height: 44px/m, /\.foot-more summary \{[^}]*min-height: 44px/, /^\.chk \{[^}]*min-height: 44px/m]) assert.match(css, sel);
});

test("„Abends Bescheid“ sagt, dass es Mitteilungen braucht", () => {
  const js = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
  assert.match(js, /EVE && ps !== "on" \? "<br>Kommt erst, wenn Mitteilungen eingeschaltet sind\." : ""/);
});
