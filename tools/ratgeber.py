# Erzeugt die Ratgeber-Seiten in public/ratgeber/ (Texte hier pflegen, dann: python3 tools/ratgeber.py).
# Adressen immer ohne .html. Die Artikel in FERTIG werden direkt als HTML gepflegt; hier wird dort nur die Liste „Mehr im Ratgeber“ gesetzt.
import re, html, json, pathlib
R=str(pathlib.Path(__file__).resolve().parent.parent/"public")+"/"
tpl=open(R+"ueber.html").read()
style=re.search(r'  <style>main\.legal.*?</style>\n', tpl, re.S).group(0)
O="https://umstiegsheld.de"
SM=open(R+"sitemap.xml").read()
def lastmod(path):   # eine Quelle für das Änderungsdatum: public/sitemap.xml
    return re.search(r"<loc>%s</loc><lastmod>([0-9-]+)"%re.escape(O+path), SM)[1]
def crumbs(path, name):
    x=[("Umstiegsheld","/"),("Ratgeber","/ratgeber/")]+([(name,path)] if path!="/ratgeber/" else [])
    return '  <script type="application/ld+json">'+json.dumps({"@context":"https://schema.org","@type":"BreadcrumbList","itemListElement":[{"@type":"ListItem","position":i+1,"name":n,"item":O+p} for i,(n,p) in enumerate(x)]},ensure_ascii=False,separators=(",",":"))+"</script>\n"
def page(path, title, desc, body, date="2026-11-30"):
    ld = '{"@context":"https://schema.org","@type":"Article","headline":%s,"inLanguage":"de","datePublished":"%s","dateModified":"%s","author":{"@type":"Person","name":"Peter Seher"},"publisher":{"@type":"Organization","name":"Umstiegsheld","url":"https://umstiegsheld.de/"},"image":"https://umstiegsheld.de/og.png","mainEntityOfPage":"%s%s"}' % ('"'+title.replace('"','\\"')+'"', date, lastmod(path), O, path)
    out=f'''<!doctype html>
<html lang="de">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{html.escape(title)}</title>
  <meta name="description" content="{html.escape(desc)}">
  <link rel="canonical" href="{O}{path}">
  <meta property="og:type" content="article">
  <meta property="og:site_name" content="Umstiegsheld">
  <meta property="og:locale" content="de_DE">
  <meta property="og:url" content="{O}{path}">
  <meta property="og:title" content="{html.escape(title)}">
  <meta property="og:description" content="{html.escape(desc)}">
  <meta property="og:image" content="{O}/og.png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="theme-color" content="#0f2a3d">
  <link rel="icon" href="/icon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="/style.css">
{style}  <style>main.legal .cta {{ background: var(--card); border: 1.5px solid var(--accent); border-radius: 14px; padding: 14px 16px; margin: 20px 0; }} main.legal .cta a.btn {{ display: inline-block; margin-top: 8px; text-decoration: none; color: var(--on-accent); }} main.legal .stand {{ color: var(--muted); font-size: 14px; }} main.legal ol {{ padding-left: 22px; }} main.legal .more {{ list-style: none; padding: 0; }} main.legal .more li {{ margin: 6px 0; }}</style>
  <script type="application/ld+json">{ld}</script>
{crumbs(path, title)}  <script>try {{ const t = localStorage.getItem("rb_theme"); if (t && t !== "auto") document.documentElement.dataset.theme = t; }} catch {{}}</script>
</head>
<body>
  <header class="top"><a class="hdr-back" href="/ratgeber/" style="text-decoration:none">‹ Ratgeber</a><a class="brand" href="/" style="text-decoration:none"><img src="/logo-mark.svg" alt="" width="30" height="30"><span>Umstiegsheld</span></a></header>
  <main class="legal">
{body}
    <h2>Mehr im Ratgeber</h2>
    <ul class="more">
{more(path)}    </ul>
  </main>
<script src="/hit.js" defer></script>
</body>
</html>
'''
    if path=="/ratgeber/":
        out=out.replace('"@type":"Article"','"@type":"CollectionPage"',1).replace('href="/ratgeber/" style="text-decoration:none">‹ Ratgeber','href="/" style="text-decoration:none">‹ Umstiegsheld öffnen',1).replace("<h2>Mehr im Ratgeber</h2>","<h2>Alle Artikel</h2>",1)
    open(R+path.lstrip("/")+("index.html" if path.endswith("/") else ".html"),"w").write(out)

MORE=[("/ratgeber/anschluss-verpasst","Anschlusszug verpasst – was tun?"),("/ratgeber/zugbindung-aufgehoben","Zugbindung aufgehoben – was du dann darfst"),
      ("/ratgeber/regionalzug-verpasst-deutschlandticket","Regionalzug verspätet mit Deutschlandticket – darf ich in den ICE?"),("/ratgeber/deutschlandticket-anschluss-fernzug-verpasst","Deutschlandticket + ICE-Ticket: Zubringer zu spät – was jetzt?"),
      ("/ratgeber/anschlusszug-erreichen","Anschlusszug bei Verspätung doch noch erreichen"),("/ratgeber/letzte-verbindung-verpasst","Letzte Verbindung verpasst – Taxi und Heimweg in der Nacht"),
      ("/ratgeber/bus-anschluss-verpasst","Zug zu spät, Bus weg – Anschluss vom Zug zum Bus sichern"),("/ratgeber/umstiegszeit-planen","Wie viel Umstiegszeit brauche ich? Mit Koffer, Kind oder Rollstuhl"),
      ("/ratgeber/umsteigen-berlin-hbf","Umsteigen in Berlin Hbf – wie viel Zeit brauche ich?"),("/ratgeber/s-bahn-berlin-stoerung","S-Bahn Berlin gestört – so kommst du trotzdem an"),
      ("/ratgeber/alternative-verbindung-verspaetung","Alternative Zugverbindung bei Verspätung finden"),("/ratgeber/bahnverbindung-ueberwachen","Bahnverbindung automatisch überwachen"),
      ("/ratgeber/stressfrei-pendeln","Stressfrei Bahn fahren: Tipps für Pendler"),("/ratgeber/schichtdienst-pendeln","Pendeln im Schichtdienst – ohne Stress zur Früh-, Spät- und Nachtschicht"),
      ("/ratgeber/schulweg-bus-bahn","Schulweg mit Bus und Bahn – entspannt für Kind und Eltern"),("/ratgeber/ankunft-teilen-abholen","Abholen am Bahnhof – Ankunft live teilen statt warten"),
      ("/ratgeber/zug-verspaetet-was-tun","Zug verspätet – was jetzt? Rechte und Plan B"),("/ratgeber/s-bahn-muenchen-stoerung","S-Bahn München gestört – so kommst du trotzdem an"),
      ("/ratgeber/s-bahn-hamburg-stoerung","S-Bahn Hamburg gestört – Alternativen mit U-Bahn und Bus"),("/ratgeber/bahn-app-pendler","Bahn-App für Pendler – was du wirklich brauchst")]
# Je Artikel 5 thematisch passende Links; die Übersicht zeigt alle
REL={"anschluss-verpasst":"zug-verspaetet-was-tun alternative-verbindung-verspaetung zugbindung-aufgehoben letzte-verbindung-verpasst bus-anschluss-verpasst",
 "zugbindung-aufgehoben":"anschluss-verpasst alternative-verbindung-verspaetung deutschlandticket-anschluss-fernzug-verpasst letzte-verbindung-verpasst regionalzug-verpasst-deutschlandticket",
 "regionalzug-verpasst-deutschlandticket":"deutschlandticket-anschluss-fernzug-verpasst anschluss-verpasst alternative-verbindung-verspaetung bus-anschluss-verpasst letzte-verbindung-verpasst",
 "deutschlandticket-anschluss-fernzug-verpasst":"regionalzug-verpasst-deutschlandticket zugbindung-aufgehoben umstiegszeit-planen anschluss-verpasst umsteigen-berlin-hbf",
 "anschlusszug-erreichen":"umstiegszeit-planen umsteigen-berlin-hbf anschluss-verpasst alternative-verbindung-verspaetung bus-anschluss-verpasst",
 "letzte-verbindung-verpasst":"anschluss-verpasst alternative-verbindung-verspaetung bus-anschluss-verpasst zugbindung-aufgehoben schichtdienst-pendeln",
 "bus-anschluss-verpasst":"umstiegszeit-planen anschluss-verpasst letzte-verbindung-verpasst schulweg-bus-bahn alternative-verbindung-verspaetung",
 "umstiegszeit-planen":"umsteigen-berlin-hbf anschlusszug-erreichen anschluss-verpasst bus-anschluss-verpasst alternative-verbindung-verspaetung",
 "umsteigen-berlin-hbf":"umstiegszeit-planen anschlusszug-erreichen s-bahn-berlin-stoerung alternative-verbindung-verspaetung anschluss-verpasst",
 "s-bahn-berlin-stoerung":"alternative-verbindung-verspaetung umsteigen-berlin-hbf s-bahn-hamburg-stoerung s-bahn-muenchen-stoerung bahnverbindung-ueberwachen",
 "alternative-verbindung-verspaetung":"zug-verspaetet-was-tun anschluss-verpasst zugbindung-aufgehoben s-bahn-berlin-stoerung letzte-verbindung-verpasst",
 "bahnverbindung-ueberwachen":"bahn-app-pendler alternative-verbindung-verspaetung stressfrei-pendeln schichtdienst-pendeln s-bahn-berlin-stoerung",
 "stressfrei-pendeln":"bahnverbindung-ueberwachen bahn-app-pendler schichtdienst-pendeln umstiegszeit-planen zug-verspaetet-was-tun",
 "schichtdienst-pendeln":"letzte-verbindung-verpasst bahnverbindung-ueberwachen stressfrei-pendeln bus-anschluss-verpasst alternative-verbindung-verspaetung",
 "schulweg-bus-bahn":"bus-anschluss-verpasst bahnverbindung-ueberwachen ankunft-teilen-abholen umstiegszeit-planen stressfrei-pendeln",
 "ankunft-teilen-abholen":"schulweg-bus-bahn letzte-verbindung-verpasst bahnverbindung-ueberwachen bus-anschluss-verpasst anschluss-verpasst",
 "zug-verspaetet-was-tun":"alternative-verbindung-verspaetung zugbindung-aufgehoben anschluss-verpasst regionalzug-verpasst-deutschlandticket letzte-verbindung-verpasst",
 "s-bahn-muenchen-stoerung":"s-bahn-berlin-stoerung s-bahn-hamburg-stoerung alternative-verbindung-verspaetung zug-verspaetet-was-tun bahnverbindung-ueberwachen",
 "s-bahn-hamburg-stoerung":"s-bahn-berlin-stoerung s-bahn-muenchen-stoerung bus-anschluss-verpasst zug-verspaetet-was-tun bahnverbindung-ueberwachen",
 "bahn-app-pendler":"bahnverbindung-ueberwachen stressfrei-pendeln zug-verspaetet-was-tun ankunft-teilen-abholen schichtdienst-pendeln"}
FERTIG=["letzte-verbindung-verpasst","bus-anschluss-verpasst","umstiegszeit-planen","s-bahn-berlin-stoerung"]
def more(path):
    t=dict(MORE); key=path.split("/")[-1]
    us=["/ratgeber/"+k for k in REL[key].split()] if key else list(t)
    return "".join(f'      <li><a href="{u}">{t[u]} →</a></li>\n' for u in us)
def relink(key):
    f=R+f"ratgeber/{key}.html"; h=open(f).read()
    new,n=re.subn(r'(<h2>Mehr im Ratgeber</h2>\n    <ul class="more">\n).*?(    </ul>)', lambda m: m[1]+more("/ratgeber/"+key)+m[2], h, flags=re.S)
    assert n==1, key
    new,n=re.subn(r'("dateModified":")[0-9-]+', lambda m: m[1]+lastmod("/ratgeber/"+key), new); assert n==1, key
    if "BreadcrumbList" not in new:
        title=html.unescape(re.search("<title>(.*?)</title>",new)[1]); i=new.index("</script>",new.index("application/ld+json"))+10
        new=new[:i]+crumbs("/ratgeber/"+key,title)+new[i:]
    open(f,"w").write(new)
def cta(t, txt="Umstiegsheld öffnen – kostenlos, ohne Anmeldung"):
    return f'''    <div class="cta"><b>{t}</b><br><a class="btn" href="/">{txt}</a></div>'''

page("/ratgeber/anschluss-verpasst", "Anschlusszug verpasst – was tun? Möglichkeiten und Fahrgastrechte",
 "Anschlusszug verpasst? So kommst du am schnellsten weiter, wann die Zugbindung entfällt und welche Entschädigung dir zusteht – auch mit Deutschlandticket.", f'''    <h1>Anschlusszug verpasst – was tun?</h1>
    <p class="lead">Der erste Zug ist zu spät, der Anschluss ist weg. Das passiert – und meistens gibt es einen guten Weg weiter. So gehst du vor.</p>
    <h2>1. Erst schauen, dann rennen</h2>
    <p>Bevor du zum nächsten Gleis hetzt: Prüf kurz, welche Verbindung dich jetzt wirklich am schnellsten ans Ziel bringt. Oft ist nicht der nächste Zug der beste, sondern einer mit weniger Umstiegen oder eine andere Linie.</p>
    <h2>2. Sparpreis? Die Zugbindung kann entfallen</h2>
    <p>Bei Tickets mit Zugbindung ist diese aufgehoben, wenn am Ziel eine Verspätung von <b>mindestens 20 Minuten</b> zu erwarten ist (bei Reisen innerhalb Deutschlands), wenn der Zug ausfällt oder du deshalb deinen Anschluss verpasst. Dann darfst du einen anderen Zug nehmen – eine Bestätigung vom Zugpersonal brauchst du dafür nicht. <a href="/ratgeber/zugbindung-aufgehoben">Was du dann genau darfst →</a></p>
    <h2>3. Nahverkehrs-Ticket und Deutschlandticket</h2>
    <p>Mit einer normalen Nahverkehrsfahrkarte darfst du bei absehbar mindestens 20 Minuten Verspätung am Ziel auch einen anderen Zug nehmen, unter Umständen sogar einen Fernverkehrszug, der nicht reservierungspflichtig ist. <b>Mit dem Deutschlandticket gilt das nicht:</b> Du bleibst im Nahverkehr und kannst dir einen ICE- oder IC-Fahrschein nicht erstatten lassen.</p>
    <p>Wichtig: Die Fahrgastrechte gelten für Bahn und Bus jeweils getrennt. Verpasst du wegen eines verspäteten Busses deinen Zug, ergibt das keinen Anspruch gegenüber der Bahn.</p>
    <h2>4. Geld zurück bei großer Verspätung</h2>
    <ul>
      <li><b>Einzelfahrkarte:</b> ab 60 Minuten Verspätung am Ziel 25 % des Fahrpreises, ab 120 Minuten 50 %.</li>
      <li><b>Zeitkarten im Nahverkehr und Deutschlandticket:</b> pro Fall ab 60 Minuten eine Pauschale von 1,50 € (2. Klasse). Fälle kannst du sammeln – ausgezahlt wird erst ab 4 €, insgesamt höchstens 25 % des Ticketwerts.</li>
      <li>Liegt die Ursache außerhalb der Verantwortung des Bahnunternehmens, etwa bei extremem Wetter, gibt es seit Juni 2023 keine Entschädigung mehr.</li>
    </ul>
    <p>Entschädigung beantragst du beim Servicecenter Fahrgastrechte bzw. beim Verkehrsunternehmen, mit dem du gefahren bist – online oder per Formular.</p>
    <p class="stand">Stand: November 2026. Alle Angaben ohne Gewähr – die genauen Regeln findest du bei <a href="https://www.bahn.de/service/zug/was-tun-wenn-es-mal-schief-laeuft" rel="noopener">bahn.de</a>, der <a href="https://www.verbraucherzentrale.de/wissen/reise-mobilitaet/unterwegs-sein/erstattung-bei-zugverspaetung-so-gibts-geld-zurueck-12080" rel="noopener">Verbraucherzentrale</a> und beim <a href="https://www.bmv.de/SharedDocs/DE/Artikel/E/schiene-schienenpersonenverkehr/fahrgastrechte-zug.html" rel="noopener">Bundesverkehrsministerium</a>.</p>
    <h2>Besser: es vorher wissen</h2>
    <p>Am entspanntesten ist es, wenn du schon im ersten Zug erfährst, dass es knapp wird. Umstiegsheld überwacht deine Fahrt: Wird der Umstieg eng oder fällt ein Zug aus, bekommst du Bescheid – und siehst gleich, wie du am besten weiterkommst (Plan B). Mit Deutschlandticket zeigt dir die App auf Wunsch nur Nahverkehrs-Verbindungen.</p>
{cta("Fahrt anlegen und entspannt umsteigen")}''')

page("/ratgeber/schichtdienst-pendeln", "Pendeln im Schichtdienst: Früh, Spät, Nacht mit Bus und Bahn",
 "Früh-, Spät- und Nachtdienst mit Bus und Bahn: So planst du Wechselschichten, vermeidest Stress bei Verspätungen und behältst den Dienstplan im Blick.", f'''    <h1>Pendeln im Schichtdienst</h1>
    <p class="lead">Frühdienst um sechs, nächste Woche Spätschicht, dazwischen ein Nachtdienst: Wer im Schichtdienst mit Bus und Bahn pendelt, hat jeden Tag andere Zeiten – und um 5 Uhr morgens oder nach 22 Uhr fahren oft weniger Züge.</p>
    <h2>Was im Schichtdienst schwierig ist</h2>
    <ul>
      <li><b>Wechselnde Zeiten:</b> Ein fester Zug passt nicht für jeden Tag.</li>
      <li><b>Randzeiten:</b> Früh morgens und spät abends fahren Züge seltener. Fällt einer aus, kann die nächste Verbindung eine halbe Stunde später kommen.</li>
      <li><b>Nachtdienst:</b> Hin- und Rückweg liegen an verschiedenen Tagen.</li>
      <li><b>Pünktlich zur Übergabe:</b> Gerade in Pflege, Logistik oder Produktion kommt es auf die Minute an.</li>
    </ul>
    <h2>Tipps, die den Alltag leichter machen</h2>
    <ol>
      <li><b>Mit Zeitfenstern statt festem Zug planen:</b> „Ich fahre zwischen 5:00 und 5:20“ ist robuster als ein einzelner Zug.</li>
      <li><b>Puffer einplanen</b> – besonders bei der letzten Verbindung des Tages.</li>
      <li><b>Plan B vorher kennen:</b> Welche zweite Linie, welcher Bus bringt dich notfalls hin?</li>
      <li><b>Feiertage beachten:</b> Im Schichtdienst wird auch an Feiertagen gearbeitet – dann gilt oft ein anderer Fahrplan.</li>
    </ol>
    <h2>So geht es mit Umstiegsheld: Pakete für jede Schicht</h2>
    <p>In Umstiegsheld legst du für jede Schicht einmal ein <b>Paket</b> an, z. B. „Früh“: hin 5:00–5:20, zurück 14:10–14:30, oder „Spät“: hin 13:10–13:30, zurück 22:05–22:25. Danach ordnest du in „Deine Woche“ jedem Tag die passende Schicht zu – ein Tipp pro Tag. Ändert sich der Dienstplan, hakst du einfach um.</p>
    <p>Beim <b>Nachtdienst</b> erkennt die App, dass der Rückweg früher liegt als der Hinweg, und überwacht ihn am nächsten Morgen. Vor jeder Fahrt prüft Umstiegsheld die Verbindungen und meldet sich, wenn ein Zug ausfällt oder der Umstieg knapp wird.</p>
{cta("Schicht-Pakete anlegen")}''')

page("/ratgeber/schulweg-bus-bahn", "Schulweg mit Bus und Bahn: entspannt für Kind und Eltern",
 "Dein Kind fährt allein mit Bus und Bahn zur Schule? Tipps für einen sicheren Schulweg, einen gemeinsamen Plan B und Bescheid, wenn etwas ausfällt.", f'''    <h1>Schulweg mit Bus und Bahn</h1>
    <p class="lead">Irgendwann fährt das Kind allein zur Schule. Für viele Eltern ist das ein großer Schritt – vor allem, wenn unterwegs umgestiegen wird. Mit ein wenig Vorbereitung wird es für alle entspannter.</p>
    <h2>Den Weg gemeinsam üben</h2>
    <ul>
      <li>Fahrt die Strecke ein paar Mal zusammen – auch einmal zur Hauptverkehrszeit.</li>
      <li>Zeig, wo der Bus oder Zug abfährt, wo die Anzeigen hängen und wie man das richtige Gleis findet.</li>
      <li>Besprecht, woran man erkennt, dass etwas nicht stimmt: Anzeige „fällt aus“, Ersatzverkehr, Durchsagen.</li>
    </ul>
    <h2>Einen Plan B verabreden</h2>
    <ul>
      <li>Welche andere Linie oder welcher Bus geht notfalls?</li>
      <li>Wo wartet das Kind, wenn gar nichts fährt – und wen ruft es an?</li>
      <li>Was gilt, wenn es zu spät zur Schule kommt? Ein kurzer Satz für die Lehrkraft hilft.</li>
    </ul>
    <h2>Wenn an manchen Tagen etwas anderes ansteht</h2>
    <p>Dienstags nach der Schule direkt zum Training, donnerstags früher Schluss: Schreibt die Wege der Woche einmal auf. So weiß das Kind, wann es welchen Weg nimmt.</p>
    <h2>So hilft Umstiegsheld</h2>
    <p>Lege in Umstiegsheld ein <b>Paket „Schule“</b> an – z. B. hin mit „Ankunft bis 7:50“ und zurück ab 13:15 – und ordne es den Schultagen zu. Für Tage mit Training legst du ein zweites Paket „Schule + Training“ an. Die App prüft vor jeder Fahrt die Verbindungen und sagt dir Bescheid, wenn ein Bus oder Zug ausfällt oder der Umstieg knapp wird – mit der nächsten guten Verbindung.</p>
    <p>Das Paket kannst du per Link teilen, z. B. aufs Handy deines Kindes. <b>Gut zu wissen:</b> Umstiegsheld überwacht die Verbindungen, nicht den Standort deines Kindes – es werden keine Bewegungsdaten erfasst.</p>
{cta("Schulweg-Paket anlegen")}''')

page("/ratgeber/ankunft-teilen-abholen", "Abholen am Bahnhof: Ankunft live teilen statt warten",
 "Wann kommst du an? Per Live-Link sieht, wer dich abholt, die aktuelle Ankunftszeit – mit Verspätung und Gleis. Ohne Anmeldung, ohne Standort.", f'''    <h1>Abholen am Bahnhof – Ankunft live teilen</h1>
    <p class="lead">„Bin gleich da“ – und dann hat der Zug doch 25 Minuten Verspätung. Wer abholt, wartet am Bahnhof oder fährt zu früh los. Einfacher geht es mit einem Live-Link.</p>
    <h2>Was ein Live-Link ist</h2>
    <p>Ein Live-Link zeigt, wer ihn bekommt, den aktuellen Stand deiner Fahrt: wann du voraussichtlich ankommst, auf welchem Gleis, ob ein Zug Verspätung hat oder ein Umstieg knapp wird. Die Seite aktualisiert sich von selbst – ohne App und ohne Anmeldung.</p>
    <h2>So geht es mit Umstiegsheld</h2>
    <ol>
      <li>Fahrt in Umstiegsheld anlegen (Von – Nach, Verbindung wählen).</li>
      <li>In der Fahrt auf <b>„Ankunft &amp; Live-Link“</b> tippen.</li>
      <li>Link per WhatsApp, SMS oder Mail an die Person schicken, die dich abholt.</li>
    </ol>
    <p>Ändert sich etwas, sieht sie es sofort – und du musst unterwegs nicht ständig Nachrichten schreiben.</p>
    <h2>Was der Link nicht zeigt</h2>
    <p>Der Live-Link zeigt nur diese eine Fahrt: Züge oder Busse, Halte, Zeiten und Gleise. <b>Nicht</b> deinen Namen, dein Gerät, deinen Standort oder andere Fahrten. Ein paar Stunden nach der Ankunft zeigt er nichts mehr an.</p>
{cta("Fahrt anlegen und Ankunft teilen")}''')

page("/ratgeber/zugbindung-aufgehoben", "Zugbindung aufgehoben: wann sie entfällt und was du dann darfst",
 "Sparpreis und der Zug ist zu spät? Wann die Zugbindung aufgehoben ist (ab 20 Minuten, bei Ausfall, verpasstem Anschluss) und welche Züge du nehmen darfst.", f"""    <h1>Zugbindung aufgehoben – was heißt das?</h1>
    <p class="lead">Mit einem Sparpreis darfst du normalerweise nur den gebuchten Zug nehmen. Läuft etwas schief, fällt diese Bindung weg – automatisch, ohne dass du jemanden fragen musst.</p>
    <h2>Wann die Zugbindung aufgehoben ist</h2>
    <ul>
      <li>wenn am Zielort eine Verspätung von <b>mindestens 20 Minuten</b> zu erwarten ist (bei Reisen innerhalb Deutschlands; international ab 60 Minuten),</li>
      <li>wenn dein Zug <b>ausfällt</b> oder an deinem Bahnhof <b>nicht hält</b>,</li>
      <li>wenn du deinen <b>Anschlusszug verpasst</b>,</li>
      <li>wenn der Zug wegen einer Fahrplanänderung <b>früher abfährt</b>.</li>
    </ul>
    <p>Entscheidend ist die <b>erwartbare</b> Verspätung: Du musst nicht abwarten, bis sie tatsächlich eintritt.</p>
    <h2>Was du dann darfst</h2>
    <ul>
      <li>Einen <b>anderen Zug</b> nehmen – mit einem Fernverkehrsticket alle Fernzüge der DB (ICE, IC/EC) und Nahverkehrszüge.</li>
      <li>Auch eine <b>frühere</b> Verbindung am selben Reisetag oder eine <b>spätere</b> Verbindung.</li>
      <li>Eine <b>andere Strecke</b> zum Ziel auf deiner Fahrkarte wählen.</li>
    </ul>
    <p>Eine Bescheinigung brauchst du innerhalb Deutschlands nicht; du kannst dir aber eine im Zug, im Reisezentrum oder an der DB Information geben lassen. Eine Sitzplatzreservierung gilt nur für den ursprünglichen Zug. Eine neue Reservierung kannst du kaufen und dir die Kosten der ungenutzten über das Servicecenter Fahrgastrechte erstatten lassen.</p>
    <h2>Und mit Nahverkehrsticket oder Deutschlandticket?</h2>
    <p>Dort gibt es keine Zugbindung im engeren Sinn. Mit einer normalen Nahverkehrsfahrkarte darfst du bei absehbar mindestens 20 Minuten Verspätung auch einen anderen Zug nehmen; für einen höherwertigen Zug brauchst du aber zunächst eine eigene Fahrkarte, die du dir später erstatten lassen kannst. <b>Beim Deutschlandticket und bei Länder-Tickets gilt das nicht.</b></p>
    <p class="stand">Stand: November 2026. Alle Angaben ohne Gewähr – maßgeblich sind die Regeln auf <a href="https://www.bahn.de/bahnbusiness/faq/pk/service/buchung/fahrgastrechte/regelungen" rel="noopener">bahn.de</a> und die <a href="https://www.verbraucherzentrale.de/wissen/reise-mobilitaet/unterwegs-sein/erstattung-bei-zugverspaetung-so-gibts-geld-zurueck-12080" rel="noopener">Verbraucherzentrale</a>.</p>
    <h2>Wissen, wann es so weit ist</h2>
    <p>Hast du einen Sparpreis, sagt dir Umstiegsheld unterwegs, wann die Zugbindung voraussichtlich aufgehoben ist – und zeigt dir gleich, welcher andere Zug dich jetzt am besten ans Ziel bringt.</p>
{cta("Gebuchte Fahrt überwachen")}""")

page("/ratgeber/anschlusszug-erreichen", "Anschlusszug bei Verspätung erreichen: 7 Tipps für knappe Umstiege",
 "Der Zug ist zu spät, der Umstieg wird knapp: So erreichst du deinen Anschluss trotzdem – mit realistischer Umstiegszeit, richtigem Gleis und Warnung.", f"""    <h1>Anschlusszug bei Verspätung erreichen</h1>
    <p class="lead">Fünf Minuten Verspätung und vier Minuten Umstiegszeit – jetzt zählt jede Sekunde. Mit ein paar Handgriffen klappt der knappe Umstieg öfter, als man denkt.</p>
    <h2>Vor der Fahrt</h2>
    <ol>
      <li><b>Realistische Umstiegszeit wählen.</b> Die Fahrplan-Auskunft rechnet mit der Mindestzeit. Mit Gepäck, Kinderwagen oder an großen Bahnhöfen sind 8–10 Minuten oft realistischer.</li>
      <li><b>Gleise vorher kennen.</b> Ankunfts- und Abfahrtsgleis vorab nachschauen: Gegenüber am selben Bahnsteig ist etwas ganz anderes als quer durch den Bahnhof.</li>
      <li><b>Richtig sitzen.</b> Steig so ein, dass du beim Umstieg nahe am Ausgang zur Treppe bist – der Wagenstandsanzeiger am Bahnsteig hilft.</li>
    </ol>
    <h2>Unterwegs</h2>
    <ol start="4">
      <li><b>Früh wissen, dass es knapp wird.</b> Je eher du es weißt, desto mehr Möglichkeiten hast du – vielleicht ist ein früherer Umstieg an einem anderen Bahnhof besser.</li>
      <li><b>Anschluss auch prüfen.</b> Ist der Anschlusszug selbst verspätet, kann es trotzdem passen.</li>
      <li><b>Gleiswechsel beachten.</b> Kurzfristige Änderungen stehen auf den Anzeigen und in der Durchsage.</li>
      <li><b>Plan B im Kopf haben.</b> Welche Verbindung nimmst du, wenn es nicht klappt? Mit einem Sparpreis kann die <a href="/ratgeber/zugbindung-aufgehoben">Zugbindung aufgehoben</a> sein.</li>
    </ol>
    <h2>So hilft Umstiegsheld</h2>
    <p>Du stellst deine übliche Umstiegszeit ein (z. B. 8 Minuten). Umstiegsheld überwacht dann deine Fahrt, zeigt die Gleise an und meldet sich, sobald ein Umstieg knapp wird – mit der Information, ob es noch reicht, und mit der nächsten guten Verbindung als Plan B.</p>
{cta("Fahrt anlegen und Umstieg überwachen")}""")

page("/ratgeber/alternative-verbindung-verspaetung", "Alternative Zugverbindung bei Verspätung oder Ausfall schnell finden",
 "Zug fällt aus oder ist stark verspätet? So findest du schnell eine alternative Verbindung – andere Züge, S-Bahn oder Bus – und was dein Ticket erlaubt.", f'''    <h1>Alternative Verbindung bei Verspätung finden</h1>
    <p class="lead">Der Zug fällt aus oder kommt viel zu spät. Jetzt brauchst du schnell eine Alternative – aber eine, die dich wirklich früher ans Ziel bringt.</p>
    <h2>In 5 Schritten zur besseren Verbindung</h2>
    <ol>
      <li><b>Kurz prüfen, was wirklich los ist.</b> Ist nur dein Zug betroffen oder die ganze Strecke? Bei einer Streckensperrung hilft der nächste Zug derselben Linie wenig, dann brauchst du einen anderen Weg.</li>
      <li><b>Vom Ziel her denken.</b> Entscheidend ist, wann du ankommst – nicht, wann du losfährst. Ein späterer Zug ohne Umstieg kann schneller sein als der nächste mit zwei Umstiegen.</li>
      <li><b>Neu suchen, ab dort, wo du gerade bist.</b> Sitzt du schon im Zug, such ab dem nächsten größeren Halt statt ab deinem Startbahnhof. Oft ist ein früherer Umstieg besser als der geplante.</li>
      <li><b>Andere Züge und Strecken prüfen.</b> Regionalzug statt ICE, S-Bahn statt Regionalzug, ein anderer Knotenbahnhof oder Bus und Straßenbahn für das letzte Stück. Was davon erlaubt ist, hängt vom Ticket ab (siehe unten).</li>
      <li><b>Umstiege realistisch einschätzen.</b> Eine Alternative mit sehr knappem Umstieg ist nur eine halbe Alternative. <a href="/ratgeber/umstiegszeit-planen">Wie viel Umstiegszeit du brauchst →</a></li>
    </ol>
    <h2>Ein Beispiel</h2>
    <p>Die Zeiten sind ausgedacht, die Situation kennst du vielleicht: Du willst um 18:00 Uhr zu Hause sein. Dein Zug hat 25 Minuten Verspätung, der Anschluss ist damit weg. Drei Möglichkeiten:</p>
    <ul>
      <li><b>Warten und den nächsten Anschluss nehmen:</b> Ankunft 19:00 Uhr.</li>
      <li><b>Sofort in den Regionalzug am Nachbargleis,</b> mit zwei Umstiegen, einer davon mit 3 Minuten: Ankunft 18:35 Uhr, wenn alles klappt. Sonst 19:35 Uhr.</li>
      <li><b>Eine Viertelstunde später direkt fahren,</b> ohne Umstieg: Ankunft 18:45 Uhr.</li>
    </ul>
    <p>Die dritte Möglichkeit fährt später los als die zweite und ist trotzdem meist die beste: nur zehn Minuten langsamer als der Idealfall, dafür ohne Risiko.</p>
    <h2>Was dein Ticket erlaubt</h2>
    <ul>
      <li><b>Sparpreis mit Zugbindung:</b> ab absehbar 20 Minuten Verspätung am Ziel, bei Ausfall oder verpasstem Anschluss aufgehoben – dann darfst du auch andere Züge und Strecken nehmen. <a href="/ratgeber/zugbindung-aufgehoben">Mehr dazu →</a></li>
      <li><b>Flexpreis:</b> freie Zugwahl auf der Strecke.</li>
      <li><b>Deutschlandticket:</b> nur Nahverkehr – auch bei Verspätung kein Umstieg in ICE oder IC. <a href="/ratgeber/regionalzug-verpasst-deutschlandticket">Warum das so ist →</a></li>
    </ul>
    <h2>Häufige Fragen</h2>
    <h3>Muss ich mir die Verspätung bestätigen lassen?</h3>
    <p>Um bei aufgehobener Zugbindung einen anderen Zug zu nehmen, brauchst du keine Bestätigung vom Zugpersonal. Ein Bildschirmfoto der Verspätung schadet trotzdem nicht, falls du später eine Entschädigung beantragst.</p>
    <h3>Ist der nächste Zug immer die beste Wahl?</h3>
    <p>Nein. Vergleiche die Ankunftszeiten und die Zahl der Umstiege. Wenn mehrere Züge ausfallen, wird der nächste außerdem oft voll.</p>
    <h3>Es fährt heute gar nichts mehr – was nun?</h3>
    <p>Dann gelten eigene Regeln, zum Beispiel für ein Taxi. Die stehen hier: <a href="/ratgeber/letzte-verbindung-verpasst">Letzte Verbindung verpasst →</a></p>
    <h3>Mein Bus ist weg, weil der Zug zu spät war – und jetzt?</h3>
    <p>Prüf, ob eine andere Linie in deine Richtung fährt oder ein Stück zu Fuß schneller ist. <a href="/ratgeber/bus-anschluss-verpasst">Mehr zum Anschluss vom Zug zum Bus →</a></p>
    <p class="stand">Stand: Dezember 2026, Angaben ohne Gewähr. Die genauen Regeln stehen bei <a href="https://www.bahn.de/service/zug/was-tun-wenn-es-mal-schief-laeuft" rel="noopener">bahn.de</a>.</p>
    <h2>So hilft Umstiegsheld</h2>
    <p>Wird es knapp oder fällt ein Zug aus, zeigt dir Umstiegsheld unter <b>Plan B</b> die besten Möglichkeiten – mit Ankunftszeit und kurzer Begründung, warum diese Verbindung besser ist. Mit dem Deutschlandticket wählst du „Nur Nahverkehr“, dann sind ICE und IC gar nicht erst dabei.</p>
{cta("Plan B ausprobieren")}''')

page("/ratgeber/umsteigen-berlin-hbf", "Umsteigen in Berlin Hbf: Wie viel Zeit brauche ich?",
 "Umsteigen in Berlin Hauptbahnhof: welche Gleise oben und tief liegen, wie viele Minuten du brauchst – auch mit Koffer – und was bei Verspätung hilft.", f'''    <h1>Umsteigen in Berlin Hbf: Wie viel Zeit brauche ich?</h1>
    <p class="lead">Kurz gesagt: 5 bis 15 Minuten, wenn beide Züge auf derselben Ebene halten. Für den Wechsel zwischen oben und tief plan besser 20 Minuten ein.</p>
    <h2>Oben oder tief? Das entscheidet alles</h2>
    <p>In Berlin Hauptbahnhof kreuzen sich zwei Strecken übereinander. Dazwischen liegen mehrere Ebenen mit Geschäften, Treppen, Rolltreppen und Aufzügen.</p>
    <ul>
      <li><b>Oben:</b> Gleise 11 bis 14 für Fern- und Regionalzüge in Ost-West-Richtung, Gleise 15 und 16 für die S-Bahn auf der Stadtbahn.</li>
      <li><b>Tief:</b> Gleise 1 bis 8 für Fern- und Regionalzüge in Nord-Süd-Richtung. In der Auskunft steht dann oft „Berlin Hbf (tief)“.</li>
      <li><b>S15:</b> Die S-Bahn-Linie S15 hält seit Juni 2026 an einem eigenen Behelfsbahnsteig (Gleis 22), direkt neben der U5. Er ist über eine Brücke (Passerelle) mit dem übrigen Bahnhof verbunden, ein Aufzug führt hinauf.</li>
    </ul>
    <p>Schau also vor der Fahrt auf beide Gleisnummern: Gleise 1 bis 8 liegen tief, Gleise 11 bis 16 oben. Liegen beide in derselben Gruppe, bleibst du auf einer Ebene.</p>
    <h2>So viel Zeit solltest du einplanen</h2>
    <ul>
      <li><b>Tief, benachbarte Gleise</b> (z. B. 3 und 4): Die Bahn nennt meist 5 bis 10 Minuten, bei weiter auseinanderliegenden Gleisen (z. B. 8 und 5) je nach Andrang 10 bis 15 Minuten.</li>
      <li><b>Oben, anderer Bahnsteig:</b> Die Bahn nennt 10 bis 15 Minuten.</li>
      <li><b>Oben ↔ tief:</b> Die Bahn empfiehlt mindestens 20 Minuten.</li>
      <li><b>S-Bahn ↔ Fernzug oben:</b> gleiche Ebene, aber ein anderer Bahnsteig. Du gehst also eine Ebene hinunter und wieder hinauf – rechne mit 10 bis 15 Minuten.</li>
      <li><b>S-Bahn (Gleis 15/16) ↔ Fernzug tief:</b> Das ist der lange Weg, rechne wie bei oben ↔ tief.</li>
    </ul>
    <h2>Mit Koffer, Kinderwagen oder Rollstuhl</h2>
    <ol>
      <li>Rechne mit dem Aufzug und mit Wartezeit davor. Die Aufzüge stehen jeweils in der Mitte der Bahnsteige. Ob sie laufen, zeigt die <a href="https://www.bahnhof.de/berlin-hauptbahnhof/aufzuege" rel="noopener">Bahnhofsseite der Bahn</a>.</li>
      <li>Nimm bei der Suche lieber eine Verbindung mit mehr Puffer, vor allem wenn danach lange nichts fährt.</li>
      <li>Brauchst du Hilfe beim Umsteigen, melde sie vorab bei der Mobilitätsservice-Zentrale der Bahn an.</li>
    </ol>
    <h2>Warum zeigt die App weniger Minuten an?</h2>
    <p>Umstiegsheld rechnet für den Wechsel zwischen oben und tief mit etwa 10 Minuten. Das ist die Zeit, ab der wir einen Umstieg für machbar halten, wenn du zügig gehst – kein bequemer Wert. Die 20 Minuten der Bahn enthalten mehr Reserve. Kennst du den Bahnhof nicht oder hast Gepäck, stell in den Einstellungen deine <b>eigene Umstiegszeit</b> ein, dann warnt dich die App entsprechend früher.</p>
    <h2>Es wird trotzdem knapp?</h2>
    <ul>
      <li>Schau schon im Zug nach dem Abfahrtsgleis. Gleise können sich kurzfristig ändern.</li>
      <li>Prüf, ob dein Anschluss selbst verspätet ist.</li>
      <li>Leg dir einen Plan B zurecht. Mit einem Sparpreis kann die <a href="/ratgeber/zugbindung-aufgehoben">Zugbindung aufgehoben</a> sein, wenn du den Anschluss wegen einer Verspätung verpasst.</li>
    </ul>
    <p class="stand">Stand: Dezember 2026, Angaben ohne Gewähr. Gleise und Zeiten nach <a href="https://www.bahnhof.de/berlin-hauptbahnhof/umsteigen-berlin-hbf" rel="noopener">bahnhof.de</a>, S15 nach <a href="https://www.vbb.de/news/neue-s-bahn-linie-s15-startet-am-15-juni-2026/" rel="noopener">VBB</a>, dazu <a href="https://de.wikivoyage.org/wiki/Berlin_Hauptbahnhof" rel="noopener">Wikivoyage</a>. Bei Bauarbeiten kann es Abweichungen geben.</p>
    <h2>So hilft Umstiegsheld</h2>
    <p>Trag deine Fahrt ein, und Umstiegsheld behält den Umstieg in Berlin im Auge: mit Gleisen, Verspätungen und einer Mitteilung, wenn es eng wird – samt Plan B.</p>
{cta("Umstieg in Berlin überwachen lassen")}''', date="2026-12-23")

page("/ratgeber/bahnverbindung-ueberwachen", "Bahnverbindung automatisch überwachen: So geht’s",
 "Zug- und Busverbindung automatisch überwachen: Du bekommst Bescheid bei Verspätung, Ausfall oder knappem Umstieg – auch für tägliche Wege.", f"""    <h1>Bahnverbindung automatisch überwachen</h1>
    <p class="lead">Wer pendelt oder eine wichtige Reise hat, schaut immer wieder in die Auskunft: Fährt mein Zug? Reicht der Umstieg? Das lässt sich automatisieren.</p>
    <h2>Was eine Überwachung leisten sollte</h2>
    <ul>
      <li><b>Echtzeitdaten</b> zu Verspätungen, Ausfällen und Gleiswechseln – für Züge und, wo verfügbar, für Bus und Bahn in der Stadt.</li>
      <li><b>Umstiege im Blick:</b> Nicht nur „Zug 5 Minuten zu spät“, sondern „dein Umstieg in Erfurt wird knapp“.</li>
      <li><b>Bescheid nur, wenn es wichtig ist</b> – keine Mitteilung bei jeder Minute.</li>
      <li><b>Eine Lösung dazu:</b> Was ist jetzt die beste Alternative?</li>
      <li><b>Wiederkehrende Wege</b> wie Arbeits- oder Schulweg, ohne sie jeden Tag neu einzutragen.</li>
    </ul>
    <h2>So funktioniert es mit Umstiegsheld</h2>
    <ol>
      <li><b>Einzelne Fahrt:</b> Von – Nach eingeben und Verbindung wählen – oder eine gebuchte Fahrt per Ticket, Screenshot oder Link übernehmen.</li>
      <li><b>Regelmäßige Fahrten:</b> einen festen Weg (z. B. Mo–Fr 7:30) oder Pakete für wechselnde Zeiten (Früh-/Spätdienst, Schule und Training). Die App legt die Fahrt an jedem Fahrtag rechtzeitig selbst an.</li>
      <li><b>Mitteilungen einschalten:</b> Dann meldet sich Umstiegsheld aufs Handy, wenn etwas nicht klappt – mit Plan B.</li>
    </ol>
    <p>Umstiegsheld ist kostenlos, braucht keine Anmeldung und zeigt keine Werbung. Alle Angaben ohne Gewähr – die Daten kommen aus den öffentlichen Fahrplan- und Echtzeitquellen (<a href="/daten">Daten &amp; Quellen</a>).</p>
{cta("Erste Fahrt überwachen")}""")

page("/ratgeber/stressfrei-pendeln", "Stressfrei Bahn fahren: Tipps und App für Bahnpendler",
 "Jeden Tag mit Bus und Bahn zur Arbeit? So pendelst du entspannter: realistische Umstiegszeiten, ein Plan B und eine App, die auf Verspätungen achtet.", f"""    <h1>Stressfrei Bahn fahren – Tipps für Pendler</h1>
    <p class="lead">Pendeln mit Bus und Bahn kann entspannt sein: lesen, Musik hören, ankommen. Stressig wird es meist erst, wenn etwas schiefgeht – und man es zu spät merkt.</p>
    <h2>Sieben Tipps für entspannteres Pendeln</h2>
    <ol>
      <li><b>Puffer statt Punktlandung:</b> Lieber eine Verbindung früher, wenn ein wichtiger Termin ansteht.</li>
      <li><b>Realistische Umstiegszeit:</b> Die Mindestzeit der Auskunft ist sportlich – plane deine eigene ein.</li>
      <li><b>Zwei Wege kennen:</b> Für deinen Arbeitsweg gibt es fast immer eine zweite Möglichkeit. Kenn sie, bevor du sie brauchst.</li>
      <li><b>Ticket passend wählen:</b> Mit dem Deutschlandticket bist du im Nahverkehr flexibel, aber nicht im ICE.</li>
      <li><b>Nicht ständig selbst prüfen:</b> Dauerndes Nachschauen kostet Nerven. Lass das eine App erledigen, die sich nur meldet, wenn es nötig ist.</li>
      <li><b>Abholen entspannt organisieren:</b> Eine <a href="/ratgeber/ankunft-teilen-abholen">geteilte Ankunft</a> erspart „Wo bist du?“-Nachrichten.</li>
      <li><b>Rechte kennen:</b> Wann die <a href="/ratgeber/zugbindung-aufgehoben">Zugbindung entfällt</a> und was dir bei Verspätung zusteht.</li>
    </ol>
    <h2>Eine App für Bahnpendler</h2>
    <p>Umstiegsheld ist für genau diesen Alltag gemacht: Du legst deinen Arbeitsweg einmal an – als festen Weg oder als <a href="/ratgeber/schichtdienst-pendeln">Paket für wechselnde Schichten</a> –, die App überwacht ihn an jedem Fahrtag und meldet sich nur, wenn ein Zug ausfällt oder ein Umstieg knapp wird. Mit Plan B, ohne Anmeldung, ohne Werbung.</p>
{cta("Arbeitsweg einrichten")}""")

page("/ratgeber/regionalzug-verpasst-deutschlandticket", "Regionalzug verspätet mit Deutschlandticket – darf ich in den ICE?",
 "Regionalzug zu spät und nur das Deutschlandticket? Warum der ICE tabu ist, welche Ausnahmen gelten und welche Entschädigung dir zusteht.", f"""    <h1>Regionalzug verspätet mit Deutschlandticket – darf ich in den ICE?</h1>
    <p class="lead">Der RE fällt aus, auf dem Nachbargleis steht ein ICE in deine Richtung. Mit dem Deutschlandticket ist die Antwort meistens klar: Einsteigen kostet extra. Was du stattdessen tun kannst.</p>
    <h2>Kurz: nein, du bleibst im Nahverkehr</h2>
    <p>Mit einer normalen Nahverkehrsfahrkarte darfst du bei absehbar mindestens 20 Minuten Verspätung am Ziel auf einen Fernzug ausweichen, der nicht reservierungspflichtig ist. <b>Für das Deutschlandticket gilt das seit dem 7. Juni 2023 nicht mehr.</b> Du darfst mit einem anderen Nahverkehrszug weiterfahren – in IC, EC oder ICE nur mit eigenem Fernverkehrsticket, und das bekommst du nicht erstattet.</p>
    <h2>Zwei Ausnahmen am späten Abend und in der Nacht</h2>
    <p>Laut Bahn darfst du doch in den Fernzug, wenn</p>
    <ul>
      <li>der <b>letzte Zug des Tages</b> (bis 24 Uhr) ausfällt oder so spät ist, dass du nicht mehr weiterkommst, oder</li>
      <li>du bei einer Ankunft <b>zwischen 0 und 5 Uhr</b> mindestens 60 Minuten später ankommen würdest.</li>
    </ul>
    <p>Auch dann kaufst du zuerst ein Fernverkehrsticket. Den Preis bekommst du über die Fahrgastrechte erstattet, bis 120 €.</p>
    <h2>Was du in den nächsten 5 Minuten tun kannst</h2>
    <ol>
      <li><b>Andere Nahverkehrs-Verbindung suchen:</b> Oft gibt es eine zweite Linie, einen anderen RE oder S-Bahn plus Bus. In Umstiegsheld stellst du bei der Suche „Nur Nahverkehr“ ein oder wählst bei deiner Fahrt das Ticket „Deutschlandticket“ – dann zeigt dir die App auch als Plan B nur Wege ohne ICE und IC.</li>
      <li><b>Rechnen, ob sich ein Fernverkehrsticket lohnt:</b> Fährt der nächste Nahverkehrszug erst in einer Stunde, kann ein Ticket für die kurze Strecke die bessere Wahl sein. Das zahlst du aber selbst.</li>
      <li><b>Verspätung festhalten:</b> Screenshot der Anzeige oder der App, Uhrzeit notieren. Das hilft später beim Antrag.</li>
    </ol>
    <h2>Strecken, auf denen das Deutschlandticket im IC gilt</h2>
    <p>Auf wenigen Abschnitten erkennen Bahn und Länder das Deutschlandticket auch im Fernzug an – dort darfst du immer einsteigen, ganz ohne Verspätung. 2027 sind das laut Bahn-Angaben, über die mehrere Medien berichtet haben:</p>
    <ul>
      <li>Dresden Hbf – Freiberg (Sachs) – Chemnitz Hbf</li>
      <li>Bremen – Emden Außenhafen / Norddeich Mole</li>
      <li>Rostock – Ribnitz-Damgarten West – Velgast – Stralsund</li>
      <li>Rostock – Schwerin – Hamburg (nur ICE 1030 und 1031)</li>
      <li>Stuttgart Hbf – Singen (Htw) – Konstanz (Gäubahn)</li>
    </ul>
    <p>Weggefallen sind zum Fahrplanwechsel im Dezember 2026 Erfurt – Gera und Dortmund – Dillenburg. Maßgeblich ist immer die <a href="https://www.bahn.de/service/individuelle-reise/fahrrad/nahverkehrsfreigabe" rel="noopener">Liste der Bahn</a>.</p>
    <h2>Geld zurück</h2>
    <ul>
      <li>Ab <b>60 Minuten</b> Verspätung am Ziel gibt es pro Fall eine Pauschale von 1,50 € (2. Klasse).</li>
      <li>Fälle kannst du sammeln – ausgezahlt wird erst ab 4 €, insgesamt höchstens 25 % des Ticketwerts.</li>
      <li>Den Antrag stellst du innerhalb von drei Monaten beim Servicecenter Fahrgastrechte bzw. beim Verkehrsunternehmen, mit dem du gefahren bist.</li>
      <li>Bei extremem Wetter oder Personen im Gleis gibt es seit Juni 2023 keine Entschädigung. Bei einem Streik des Bahnunternehmens schon.</li>
    </ul>
    <p class="stand">Stand: Dezember 2026. Alle Angaben ohne Gewähr – maßgeblich sind die Regeln bei <a href="https://www.bahn.de/faq/pk/angebot/regionale-angebote/deutschland-ticket/fahrgastrechte" rel="noopener">bahn.de</a> und die Hinweise der <a href="https://www.verbraucherzentrale.de/wissen/reise-mobilitaet/unterwegs-sein/erstattung-bei-zugverspaetung-so-gibts-geld-zurueck-12080" rel="noopener">Verbraucherzentrale</a>.</p>
    <h2>Besser: es vorher wissen</h2>
    <p>Umstiegsheld überwacht deine Fahrt mit Bus und Bahn und meldet sich, sobald ein Umstieg wackelt – mit Plan B, auf Wunsch nur im Nahverkehr. Mehr dazu: <a href="/ratgeber/anschluss-verpasst">Anschlusszug verpasst – was tun?</a></p>
{cta("Fahrt mit Deutschlandticket anlegen")}""", date="2026-12-21")

page("/ratgeber/deutschlandticket-anschluss-fernzug-verpasst", "Deutschlandticket + ICE: Anschluss verpasst – was jetzt?",
 "Mit Deutschlandticket zum Bahnhof, dann Sparpreis im ICE? Warum ein verspäteter Regionalzug die Zugbindung nicht aufhebt und wie du dich absicherst.", f"""    <h1>Deutschlandticket + ICE-Ticket: Zubringer verspätet, Anschluss weg</h1>
    <p class="lead">Viele fahren mit dem Deutschlandticket zum Hauptbahnhof und buchen nur für den ICE ein Ticket. Das spart Geld – bis der Regionalzug zu spät kommt.</p>
    <h2>Das Problem: zwei Tickets, keine durchgehenden Rechte</h2>
    <p>Hast du beim Buchen angegeben, dass du ein Deutschlandticket hast, steht der Nahverkehrsteil nicht auf deinem Fernverkehrsticket. Dann sind es zwei getrennte Fahrten. Laut Bahn gilt:</p>
    <ul>
      <li>Es gibt <b>keine durchgehenden Fahrgastrechte</b> zwischen Nah- und Fernverkehr.</li>
      <li>Verpasst du wegen des verspäteten Zubringers deinen ICE, <b>bleibt die Zugbindung</b> deines Sparpreises bestehen. Einen späteren Fernzug darfst du mit diesem Ticket nicht nehmen.</li>
      <li>Kommst du mit U-Bahn, Tram oder Bus zum Bahnhof, gilt das genauso.</li>
    </ul>
    <p>Im schlimmsten Fall kaufst du also ein neues Ticket.</p>
    <h2>So sicherst du dich ab</h2>
    <ol>
      <li><b>Zubringer mitbuchen:</b> Buch die Verbindung mit dem Nahverkehrsteil, also ohne den Deutschlandticket-Filter. Dann ist es eine durchgehende Fahrkarte: Verpasst du den ICE wegen des Zubringers, ist die <a href="/ratgeber/zugbindung-aufgehoben">Zugbindung aufgehoben</a> und du nimmst den nächsten Zug. Das kostet etwas mehr, schützt aber deinen Anschluss.</li>
      <li><b>Puffer einplanen:</b> Wenn du getrennt buchst, nimm einen früheren Regionalzug. Umstiegsheld plant beim Anlegen der Fahrt so, dass der Umstieg auch mit Verspätung zu schaffen ist, und warnt dich, sobald es eng wird.</li>
    </ol>
    <h2>Wenn es schon passiert ist</h2>
    <ul>
      <li>Frag im Reisezentrum oder beim Zugpersonal nach. Manchmal hilft Kulanz – einen Anspruch darauf hast du aber nicht.</li>
      <li>Entschädigung gibt es nur getrennt: fürs Deutschlandticket ab 60 Minuten Verspätung die Pauschale, fürs Fernverkehrsticket nur, wenn der Fernzug selbst zu spät war.</li>
    </ul>
    <p class="stand">Stand: Dezember 2026. Alle Angaben ohne Gewähr – maßgeblich sind die Regeln bei <a href="https://www.bahn.de/faq/dt-filter-fv-fahrgastrechte" rel="noopener">bahn.de</a>.</p>
    <h2>Besser: es vorher wissen</h2>
    <p>Umstiegsheld überwacht gerade den Umstieg vom Regionalzug in den Fernzug und meldet sich, wenn der Anschluss wackelt – mit Plan B. Mehr: <a href="/ratgeber/regionalzug-verpasst-deutschlandticket">Regionalzug verspätet mit Deutschlandticket</a></p>
{cta("Fahrt anlegen und Anschluss im Blick behalten")}""", date="2026-12-21")

page("/ratgeber/zug-verspaetet-was-tun", "Zug verspätet – was jetzt? Deine Rechte und Plan B",
 "Zug verspätet? Was du in den ersten Minuten tun solltest, ab wann die Zugbindung fällt und welche Entschädigung dir zusteht – auch mit Deutschlandticket.", f"""    <h1>Zug verspätet – was jetzt?</h1>
    <p class="lead">Die Anzeige springt auf „+25“, der Anschluss wackelt. Jetzt zählen zwei Dinge: schnell den besten Weg finden – und wissen, was dein Ticket erlaubt.</p>
    <h2>Die ersten fünf Minuten</h2>
    <ol>
      <li><b>Auf die Ankunft schauen, nicht auf die Abfahrt.</b> Wichtig ist, wie spät du am Ziel bist. Davon hängen deine Rechte ab.</li>
      <li><b>Den Anschluss prüfen.</b> Reicht die Zeit beim Umsteigen noch? Wenn nicht, such gleich eine andere Verbindung, solange noch Plätze frei sind. <a href="/ratgeber/alternative-verbindung-verspaetung">So findest du eine gute Alternative →</a></li>
      <li><b>Ein Bildschirmfoto machen.</b> Von der Verspätungsanzeige oder der App. Das hilft später beim Antrag auf Entschädigung.</li>
      <li><b>Bescheid sagen.</b> Wer dich abholt oder auf dich wartet, freut sich über eine kurze Nachricht – oder du teilst deine Ankunft gleich live. <a href="/ratgeber/ankunft-teilen-abholen">Ankunft teilen →</a></li>
    </ol>
    <h2>Ab 20 Minuten: mehr Freiheit</h2>
    <ul>
      <li><b>Sparpreis mit Zugbindung:</b> Ist absehbar, dass du mindestens 20 Minuten zu spät am Ziel bist, ist die Zugbindung aufgehoben. Du darfst dann einen anderen Zug nehmen. <a href="/ratgeber/zugbindung-aufgehoben">Was dann genau erlaubt ist →</a></li>
      <li><b>Nahverkehrsticket:</b> Auch hier darfst du ab absehbar 20 Minuten einen anderen Zug nehmen, in der Regel auch einen Fernzug ohne Reservierungspflicht. Das Ticket dafür kaufst du erst selbst und lässt es dir später erstatten.</li>
      <li><b>Deutschlandticket:</b> Hier gilt diese Regel nicht. ICE und IC bleiben tabu, auch bei Verspätung. <a href="/ratgeber/regionalzug-verpasst-deutschlandticket">Warum das so ist →</a></li>
    </ul>
    <h2>Ab 60 Minuten: Geld zurück</h2>
    <ul>
      <li><b>Einzelfahrkarte:</b> ab 60 Minuten Verspätung am Ziel 25 Prozent des Fahrpreises, ab 120 Minuten 50 Prozent.</li>
      <li><b>Deutschlandticket und andere Zeitkarten im Nahverkehr:</b> 1,50 Euro pro Verspätung in der 2. Klasse. Beträge unter 4 Euro zahlt die Bahn nicht aus – du kannst Verspätungen aber sammeln und zusammen einreichen.</li>
      <li><b>Nachts:</b> Kommst du spät abends nicht mehr weiter, kann die Bahn auch ein Taxi oder eine Übernachtung zahlen. <a href="/ratgeber/letzte-verbindung-verpasst">Letzte Verbindung verpasst →</a></li>
    </ul>
    <p>Bei manchen Ursachen, etwa schwerem Unwetter oder Personen im Gleis, muss die Bahn seit Juni 2023 keine Entschädigung mehr zahlen. Den Antrag stellst du online, in der App der Bahn oder mit dem Formular.</p>
    <h2>Häufige Fragen</h2>
    <h3>Zählt die Verspätung meines Zugs oder meine Ankunft?</h3>
    <p>Deine Ankunft am Ziel. Verpasst du durch 15 Minuten Verspätung einen Anschluss und kommst eine Stunde später an, zählen 60 Minuten.</p>
    <h3>Zwei Tickets, zwei Züge – wird das zusammengerechnet?</h3>
    <p>Nein, jedes Ticket für sich. Ein Fall, der viele trifft: <a href="/ratgeber/deutschlandticket-anschluss-fernzug-verpasst">Deutschlandticket zum Bahnhof, dann ICE →</a></p>
    <p class="stand">Stand: Dezember 2026, Angaben ohne Gewähr. Die genauen Regeln stehen bei <a href="https://www.bahn.de/service/zug/was-tun-wenn-es-mal-schief-laeuft" rel="noopener">bahn.de</a>.</p>
    <h2>So hilft Umstiegsheld</h2>
    <p>Umstiegsheld schaut für dich auf die Ankunft und den Umstieg. Wird es knapp, bekommst du eine Mitteilung und unter <b>Plan B</b> die besten anderen Verbindungen – mit Ankunftszeit. Für deinen täglichen Weg legst du einmal eine regelmäßige Fahrt an.</p>
{cta("Fahrt anlegen und Verspätungen früh sehen")}""", date="2026-12-27")

page("/ratgeber/s-bahn-muenchen-stoerung", "S-Bahn München gestört – so kommst du trotzdem an",
 "Störung auf der Stammstrecke der S-Bahn München? Die besten Alternativen mit U-Bahn, Regionalzug, Tram und Bus – und welches Ticket dafür gilt.", f"""    <h1>S-Bahn München gestört: So kommst du trotzdem an</h1>
    <p class="lead">Fast alle Münchner S-Bahn-Linien fahren durch denselben Tunnel unter der Innenstadt, die Stammstrecke. Hakt es dort, merkt man es im ganzen Netz. Mit dem richtigen Umstieg kommst du trotzdem gut an.</p>
    <h2>Die üblichen Alternativen</h2>
    <ul>
      <li><b>U-Bahn:</b> Zwischen Hauptbahnhof und Ostbahnhof fährt die U5 fast parallel zur Stammstrecke, über Karlsplatz (Stachus) und Odeonsplatz. Kommst du von außen, lohnt oft der Umstieg in die U-Bahn schon vor der Innenstadt, zum Beispiel in Moosach oder Feldmoching.</li>
      <li><b>Regionalzug:</b> Zwischen Pasing und Hauptbahnhof sowie zwischen Ostbahnhof und Hauptbahnhof fahren auch Regionalzüge. Mit einem MVV-Ticket für die passenden Zonen oder dem Deutschlandticket darfst du sie nutzen.</li>
      <li><b>Tram und Bus:</b> Für kurze Stücke in der Stadt oft die entspanntere Wahl, weil sie unabhängig von der S-Bahn fahren.</li>
      <li><b>Ersatzbusse:</b> Bei Bauarbeiten fahren Busse statt S-Bahnen. Sie brauchen meist länger – manchmal ist der Weg über die U-Bahn schneller.</li>
    </ul>
    <h2>So gehst du vor</h2>
    <ol>
      <li><b>Früh umsteigen:</b> Ist die Stammstrecke gestört, staut es sich dort. Ein Umstieg am Rand der Innenstadt ist oft schneller als das Warten im Tunnel.</li>
      <li><b>Vom Ziel her denken:</b> Welche Verbindung bringt dich zuerst an? Nicht die, die als Nächstes abfährt.</li>
      <li><b>Mit vollen U-Bahnen rechnen:</b> Bei einer großen S-Bahn-Störung weichen viele aus. Wer kann, nimmt eine Linie, die weniger andere nehmen.</li>
      <li><b>Bauarbeiten vorher prüfen:</b> Sperrungen am Wochenende oder in den Ferien stehen meist Tage vorher fest.</li>
    </ol>
    <h2>Welches Ticket gilt</h2>
    <p>Die S-Bahn gehört zum MVV. Ein MVV-Ticket gilt in den gekauften Zonen auch in U-Bahn, Tram, Bus und Regionalzug. Das Deutschlandticket gilt in all diesen Verkehrsmitteln, aber nicht in ICE und IC.</p>
    <p class="stand">Stand: Dezember 2026, Angaben ohne Gewähr. Aktuelle Störungen und Bauarbeiten veröffentlichen die S-Bahn München und der MVV.</p>
    <h2>So hilft Umstiegsheld</h2>
    <p>Umstiegsheld nutzt deutschlandweit die Daten der Deutschen Bahn, zu der auch die S-Bahn München gehört. Für deinen täglichen Weg legst du eine <b>regelmäßige Fahrt</b> an. Wird es auf deiner Strecke knapp oder fällt ein Zug aus, bekommst du eine Mitteilung und unter <b>Plan B</b> andere Verbindungen mit Ankunftszeit.</p>
{cta("Deinen Weg durch München überwachen")}""", date="2026-12-27")

page("/ratgeber/s-bahn-hamburg-stoerung", "S-Bahn Hamburg gestört – Alternativen mit U-Bahn & Bus",
 "S-Bahn Hamburg gestört oder gesperrt? Wie du mit U-Bahn, Bus und Regionalzug trotzdem ankommst, was der Ersatzverkehr bringt und welches Ticket gilt.", f"""    <h1>S-Bahn Hamburg gestört: So kommst du trotzdem an</h1>
    <p class="lead">Stellwerksstörung, Bauarbeiten, Ersatzverkehr am Wochenende – wer in Hamburg S-Bahn fährt, braucht ab und zu einen Plan B. Mit U-Bahn und dem dichten Busnetz gibt es fast immer einen.</p>
    <h2>Die üblichen Alternativen</h2>
    <ul>
      <li><b>U-Bahn:</b> Viele Ziele erreichst du auch mit der U-Bahn, die unabhängig von der S-Bahn fährt. Vom Hauptbahnhof nach Barmbek oder Wandsbeker Chaussee ist sie oft sogar schneller. Zum Flughafen geht es mit der U1 bis Ohlsdorf und von dort weiter mit der S-Bahn.</li>
      <li><b>Bus:</b> Hamburg hat ein dichtes Busnetz, auch mit Schnellbussen. Für das letzte Stück ist der Bus oft die beste Lösung.</li>
      <li><b>Regionalzug:</b> Auf einigen Strecken, etwa Richtung Harburg oder Bergedorf, fahren auch Regionalzüge. Mit einem HVV-Ticket für den passenden Bereich oder dem Deutschlandticket darfst du sie nutzen.</li>
      <li><b>Ersatzbusse:</b> Bei Bauarbeiten fahren Busse statt S-Bahnen. Sie beginnen und enden nicht immer am selben Bahnhof wie die S-Bahn – lies kurz nach, wo sie halten.</li>
    </ul>
    <h2>So gehst du vor</h2>
    <ol>
      <li><b>Vom Ziel her denken:</b> Welche Verbindung bringt dich zuerst an? Nicht die, die als Nächstes abfährt.</li>
      <li><b>Umstiege zählen:</b> Eine Alternative mit zwei knappen Umstiegen ist bei Störungen riskant, weil sich Verspätungen übertragen. <a href="/ratgeber/umstiegszeit-planen">Wie viel Umstiegszeit du brauchst →</a></li>
      <li><b>Bauarbeiten vorher prüfen:</b> Geplante Sperrungen stehen meist Tage vorher fest – ein Blick am Vorabend erspart morgens Stress.</li>
    </ol>
    <h2>Welches Ticket gilt</h2>
    <p>Die S-Bahn gehört zum HVV. Ein HVV-Ticket gilt im gekauften Bereich auch in U-Bahn, Bus, Hafenfähre und Regionalzug. Das Deutschlandticket gilt ebenfalls in diesen Verkehrsmitteln, aber nicht in ICE und IC.</p>
    <p class="stand">Stand: Dezember 2026, Angaben ohne Gewähr. Aktuelle Störungen und Bauarbeiten veröffentlichen die S-Bahn Hamburg und der HVV.</p>
    <h2>So hilft Umstiegsheld</h2>
    <p>Umstiegsheld nutzt deutschlandweit die Daten der Deutschen Bahn, zu der auch die S-Bahn Hamburg gehört. Für deinen täglichen Weg legst du eine <b>regelmäßige Fahrt</b> an. Wird es auf deiner Strecke knapp oder fällt ein Zug aus, bekommst du eine Mitteilung und unter <b>Plan B</b> andere Verbindungen mit Ankunftszeit.</p>
{cta("Deinen Weg durch Hamburg überwachen")}""", date="2026-12-27")

page("/ratgeber/bahn-app-pendler", "Bahn-App für Pendler – was du wirklich brauchst",
 "Welche Bahn-App brauchen Pendler? Was der DB Navigator gut kann, wo die Apps der Verkehrsverbünde helfen und was für den täglichen Weg zusätzlich hilft.", f"""    <h1>Bahn-App für Pendler: Was du wirklich brauchst</h1>
    <p class="lead">Für eine einzelne Reise reicht eine App, die Verbindungen sucht und Tickets verkauft. Wer jeden Tag fährt, hat andere Fragen: Klappt mein Umstieg heute? Und was mache ich, wenn nicht?</p>
    <h2>Was die großen Apps gut können</h2>
    <ul>
      <li><b>DB Navigator:</b> Verbindungen in ganz Deutschland suchen, Tickets kaufen, das Deutschlandticket aufs Handy holen und Echtzeit-Infos zu Zügen. Für gespeicherte Reisen meldet die App Verspätungen und Gleiswechsel.</li>
      <li><b>Apps der Verkehrsverbünde</b> (zum Beispiel in Berlin, Hamburg oder München): Tickets für die Region und Infos zu U-Bahn, Tram und Bus vor Ort.</li>
      <li><b>DB Streckenagent:</b> ein kostenloser E-Mail-Dienst der Bahn, der über Störungen und Bauarbeiten auf ausgewählten Strecken informiert.</li>
    </ul>
    <h2>Was Pendler zusätzlich brauchen</h2>
    <ol>
      <li><b>Den täglichen Weg einmal anlegen</b> – statt jeden Morgen neu zu suchen.</li>
      <li><b>Den Umstieg im Blick:</b> nicht nur „Zug +10“, sondern „Schaffst du den Anschluss noch?“.</li>
      <li><b>Einen fertigen Plan B,</b> wenn es nicht klappt – mit der Ankunftszeit, nicht nur der nächsten Abfahrt.</li>
      <li><b>Am Vorabend Bescheid,</b> wenn morgen etwas anders ist, etwa wegen Bauarbeiten.</li>
      <li><b>Ankunft teilen,</b> wenn dich jemand abholt.</li>
    </ol>
    <h2>Unser Tipp</h2>
    <p>Nutz die App, in der dein Ticket steckt, zum Kaufen und Nachschlagen. Für den täglichen Weg kann eine zweite App helfen, die nur aufpasst und sich meldet, wenn es nötig ist. Das spart jeden Morgen den Blick auf die Anzeigetafel.</p>
    <p class="stand">Stand: Dezember 2026, Angaben ohne Gewähr. Funktionen anderer Apps können sich ändern.</p>
    <h2>So hilft Umstiegsheld</h2>
    <p>Umstiegsheld ist genau für den täglichen Weg gemacht: Du legst eine <b>regelmäßige Fahrt</b> an, und die App passt auf. Wird ein Umstieg knapp oder fällt ein Zug aus, bekommst du eine Mitteilung und unter <b>Plan B</b> die beste andere Verbindung. Abends kommt ein kurzer Bescheid für morgen. Umstiegsheld verkauft keine Tickets und braucht keine Anmeldung.</p>
{cta("Täglichen Weg anlegen – kostenlos, ohne Anmeldung")}""", date="2026-12-27")

page("/ratgeber/", "Ratgeber: entspannt pendeln mit Bus und Bahn",
 "Tipps zum Pendeln mit Bus und Bahn: Anschluss verpasst, Schichtdienst, Schulweg und Abholen am Bahnhof – mit deinen Rechten und praktischen Lösungen.", '''    <h1>Ratgeber</h1>
    <p class="lead">Praktische Tipps rund ums Pendeln mit Bus und Bahn – von Umstiegsheld, einem unabhängigen Projekt aus Berlin.</p>''')

for k in FERTIG: relink(k)
