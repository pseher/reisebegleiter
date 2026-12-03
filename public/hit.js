// Seitenaufrufe zählen – ohne Cookies, ohne IP, nur „welche Seite“ (für die Betriebsseite)
try { navigator.sendBeacon("/api/hit", location.pathname); } catch (e) {}
