// Reisebegleiter – Service Worker: App startet auch mit schlechtem Netz, Meldungen kommen an
const V = "rb-379";
const SHELL = ["/", "/app.js", "/style.css", "/icon.svg", "/logo-mark.svg", "/icon-192.png", "/manifest.webmanifest"];
self.addEventListener("install", e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
// Teilen-Ziel (Android): Inhalte aus „Teilen → Reisebegleiter“ zwischenspeichern, dann App öffnen
async function shareIn(req) {
  const fd = await req.formData(), c = await caches.open("rb-share"), files = [];
  let i = 0;
  for (const f of fd.getAll("files")) { if (!(f instanceof File) || i >= 3) continue; const k = `/share-file-${i++}`; await c.put(k, new Response(f, { headers: { "Content-Type": f.type } })); files.push(k); }
  await c.put("/share-meta", new Response(JSON.stringify({ title: fd.get("title") || "", text: fd.get("text") || "", url: fd.get("url") || "", files })));
  return Response.redirect("/?share=1", 303);
}
const noNet = () => new Response(`<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Keine Verbindung – Umstiegsheld</title><link rel="stylesheet" href="/style.css"><body><main style="max-width:720px;margin:0 auto;padding:24px 18px"><h1>Keine Internetverbindung</h1><p>Diese Seite kann ich gerade nicht laden. Sobald du wieder Netz hast, geht es weiter.</p><p><a class="btn" href="">Noch einmal versuchen</a></p><p><a href="/">Zur App</a></p></main></body></html>`, { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } });
self.addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url);
  if (r.method === "POST" && u.origin === location.origin && u.pathname === "/share") { e.respondWith(shareIn(r)); return; }
  if (r.method !== "GET" || u.origin !== location.origin || u.pathname.startsWith("/api/")) return;
  // Erst Netz (immer aktuell), ohne Netz die gespeicherte Version
  // Eigene Seiten (Impressum, Datenschutz, Zähler) nicht als App-Startseite speichern
  if (u.pathname === "/admin.html" || u.pathname === "/live" || u.pathname === "/live.html" || u.pathname.startsWith("/video/")) return;   // Video lädt der Browser stückweise selbst
  const app = r.mode === "navigate" && (u.pathname === "/" || u.pathname === "/index.html"), key = app ? "/" : r;
  // Erst Netz – braucht es länger als 2,5 Sek. (schlechtes Netz), die gespeicherte Version; die frische landet trotzdem im Speicher
  const net = fetch(r).then(res => { if (res.ok) { const c = res.clone(); caches.open(V).then(x => x.put(key, c)); } return res; });
  // Hilfe, Datenschutz & Co.: nie die App unter fremder Adresse zeigen – gespeicherte Seite oder (ganz ohne Netz) ein klarer Hinweis (Testrunde 23.12.)
  const saved = () => caches.match(key);
  e.respondWith(new Promise(resolve => {
    let done = false; const give = x => { if (!done && x) { done = true; resolve(x); } };
    const t = setTimeout(() => saved().then(give), 2500);
    net.then(res => { clearTimeout(t); give(res); }).catch(() => { clearTimeout(t); saved().then(m => { if (m) give(m); else if (!done) { done = true; resolve(r.mode === "navigate" && !app ? noNet() : Response.error()); } }); });
  }));
});
// Ist die App gerade offen und sichtbar, zeigt sie die Meldung selbst – keine zusätzliche Benachrichtigung.
// Safari verlangt zu jeder Meldung eine sichtbare Benachrichtigung (sonst endet das Abo): dort still zeigen und gleich wieder schließen.
const APPLE = /iPhone|iPad|Macintosh/.test(navigator.userAgent) && !/Chrome|CriOS|Chromium|Edg|Firefox|FxiOS/.test(navigator.userAgent);
self.addEventListener("push", e => {
  let m = {}; try { m = e.data ? e.data.json() : {}; } catch { m = { body: e.data ? e.data.text() : "" }; }
  const opts = { body: m.body || "", tag: m.tag || undefined, renotify: !!m.tag, icon: "/icon-192.png", badge: "/icon-192.png", data: { url: m.url || "/" }, requireInteraction: !!m.urgent, silent: !!m.silent };
  e.waitUntil((async () => {
    const ws = await clients.matchAll({ type: "window", includeUncontrolled: true });
    const vis = ws.find(w => w.visibilityState === "visible");
    if (!vis) return self.registration.showNotification(m.title || "Umstiegsheld", opts);
    vis.postMessage({ push: { title: m.title || "", body: m.body || "", url: m.url || "/", urgent: !!m.urgent } });
    if (!APPLE) return;
    const tag = m.tag || `rb-${Date.now()}`;
    await self.registration.showNotification(m.title || "Umstiegsheld", { ...opts, tag, renotify: false, silent: true, requireInteraction: false });
    (await self.registration.getNotifications({ tag })).forEach(n => n.close());
  })());
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || "/", self.location.origin).href;
  // Tippen auf die Meldung: direkt zur betroffenen Reise – offene App umschalten, sonst mit dieser Reise starten
  e.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then(ws => {
    const w = ws[0];
    if (!w) return clients.openWindow(url);
    w.postMessage({ open: url });
    return w.focus().catch(() => clients.openWindow(url));
  }));
});
