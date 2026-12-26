# Reisebegleiter – Einrichtung

Ein Cloudflare Worker liefert App und Schnittstelle unter einer Adresse und prüft jede Minute die laufenden Reisen.
Daten liegen im PlanFlink-Supabase-Projekt in eigenen Tabellen (`rb_…`). Geheime Schlüssel kommen **nie** ins Repo und nie in den Chat.

## 1 · Supabase-Tabellen (2 Min.)
Supabase → PlanFlink-Projekt → **SQL Editor** → Inhalt von `supabase/schema.sql` einfügen → **Run**.
Legt nur `rb_devices` und `rb_trips` an, PlanFlink bleibt unberührt.

## 2 · DB API Marketplace (2 Min.)
In der Anwendung, die PlanFlink nutzt, zusätzlich **OpenBoards** (Free) abonnieren.
Die Bahnhofssuche braucht keine DB-Abfrage (eingebaute Stationsliste, Quelle DB StaDa, CC BY 4.0).

## 3 · Worker anlegen (10 Min.)
1. Cloudflare → **Workers & Pages** → **Erstellen** → **Worker importieren / Mit Git verbinden** → Repo `pseher/reisebegleiter`
   (Build-Befehl leer, Deploy-Befehl `npx wrangler deploy`). Ab dann wird bei jedem Push automatisch bereitgestellt.
2. **Einstellungen → Variablen und Geheimnisse** → als **Secret**:
   - `SUPABASE_SERVICE_KEY` – derselbe Secret Key wie beim PlanFlink-Worker
   - `DB_CLIENT_ID`, `DB_API_KEY` – dieselben wie bei PlanFlink
   - `VAPID_JWK` – denselben Wert wie bei PlanFlink übernehmen oder neu erzeugen: `node tools/vapid.mjs`
   - `ANTHROPIC_KEY` – für „Reise einfügen“ (Screenshot/PDF/Text), derselbe wie beim PlanFlink-KI-Worker
   - optional als Variable: `IMPORT_DAILY_LIMIT` (Standard 10 Einlesungen pro Konto und Tag), `IMPORT_IP_LIMIT` (Standard 40 pro Anschluss und Tag), `IMPORT_GLOBAL_LIMIT` (Standard 150 KI-Anfragen am Tag für alle)
3. Adresse aufrufen (z. B. `https://reisebegleiter.<konto>.workers.dev`), Reise anlegen, Mitteilungen erlauben.
   Eigene Domain später unter **Einstellungen → Domains & Routen**.

## Prüfen, ob alles läuft
- Cloudflare → Worker → **Logs**: jede Minute eine Zeile `Lauf: {"trips":…,"checks":…,"requests":…}`.
- Rohdaten von OpenBoards (nach dem ersten Öffnen der App, mit Geräte-Schlüssel):
  `/api/debug/board?eva=8011160&kind=dep` – hilft, falls eine Angabe falsch angezeigt wird.

## Lokal ausprobieren (ohne Schlüssel, mit Testdaten)
```
npm test        # Logik-Tests
npm run dev     # http://localhost:8787, Testzüge Berlin → Leipzig → München
```
Cron sofort auslösen, auch mit Zeitsprung: `curl "localhost:8787/api/mock/tick?plus=30"` – Meldungen stehen im Terminal.

## Grenzen im kostenlosen Cloudflare-Tarif
50 externe Abfragen pro Lauf und 10 ms Rechenzeit. Für den Familientest reicht das; bei vielen Reisen
den Workers-Paid-Tarif (5 $/Monat) nehmen.

## Diagnose
`/api/health` und `/api/debug/board` geben ihre Details nur noch mit Schlüssel aus:
in Cloudflare unter Settings → Variables and Secrets ein Secret `DIAG_KEY` anlegen (beliebiger langer Text)
und dann `/api/health?probe=1` mit dem Header `X-Diag-Key: <DIAG_KEY>` aufrufen (z. B. `curl -H "X-Diag-Key: …" https://umstiegsheld.de/api/health?probe=1`), mindestens 16 Zeichen. Ohne Schlüssel antwortet `/api/health` nur `{"ok":true}`.

## Testzugang für den Morgentest
`/api/register` lehnt automatische Browser ab. Der eigene Morgentest darf durch, wenn er den Header `X-Test-Key` mitschickt:
in Cloudflare das **Geheimnis** `TEST_KEY` anlegen (langer Zufallstext, mindestens 16 Zeichen) und denselben Wert dem Morgentest als Umgebungsvariable geben – nie ins Repo, nie in den Chat.
Den Header nur an `/api/register` hängen (Playwright: `page.route("**/api/register", r => r.continue({ headers: { ...r.request().headers(), "x-test-key": process.env.TEST_KEY } }))`).
Testgeräte heißen „TEST Morgentest“ und zählen als `reg_test`, nicht als neue Nutzer. Abschalten: Geheimnis löschen.

## Notschalter (im Notfall Funktionen abschalten, ohne Code)

Cloudflare → Workers & Pages → reisebegleiter → Einstellungen → Variablen und Geheimnisse → Variable **NOTSCHALTER** (Typ Text) anlegen oder ändern → Bereitstellen. Wirkt nach wenigen Sekunden; `keep_vars = true` sorgt dafür, dass der nächste git push den Wert nicht löscht.

Werte (mehrere mit Komma): `registrierung`, `hilfe` (KI-Fragen und Mails), `teilen` (Links erstellen und öffnen), `koppeln` (Geräte verbinden, Wiederherstellen), `import` (Screenshot/Text), `suche` (Verbindungs- und Haltestellensuche), `ueberwachung` (Cron-Lauf – dann keine Mitteilungen!), `alles` (Wartung; nur /api/config und /api/health laufen weiter).

Wieder einschalten: Wert leeren oder Variable löschen → Bereitstellen. Nutzer sehen eine freundliche Meldung (HTTP 503). Gesperrte Aufrufe zählen in rb_stats als `off_<bereich>`.


## Offizielle VBB-Schnittstelle (HAFAS ReST)

Zugang vom VBB (api@VBB.de). Doku: https://opendatavbb.github.io/hafas-api-doku/

Im Cloudflare-Dashboard → Worker „reisebegleiter“ → Einstellungen → Variablen und Geheimnisse:

| Name | Art | Wert |
|---|---|---|
| `VBB_ACCESS_ID` | **Geheimnis** | die Access-ID aus der VBB-Mail (nie ins Repo, nie in den Chat) |
| `VBB_HAFAS_URL` | Text (optional) | leer = Testsystem `https://vbb.demo.hafas.cloud/api/fahrinfo/latest`; nach Freischaltung `https://vbb.hafas.cloud/api/fahrinfo/latest` |
| `VBB_HAFAS_LIVE` | Text | erst `1` setzen, wenn der Produktivzugang freigeschaltet ist – dann nutzen echte Fahrten die Schnittstelle (vor dem Gemeinschaftsdienst) |

Prüfen: Betriebsseite → Technik → Kachel „VBB offiziell“ → „Jetzt testen“ (fragt Haltestellen am Zoo und deren Abfahrten ab).
Für den Produktivzugang müssen die Nutzungsbedingungen akzeptiert werden: https://www.vbb.de/vbb-services/api-open-data/api/zugang-produktivsystem/
