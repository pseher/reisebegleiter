// Erzeugt public/og.png aus tools/og.html (braucht den lokalen Testserver: MOCK=1 node tools/dev.mjs)
import { chromium } from "/opt/node-tools/node_modules/playwright/index.mjs";
import { copyFileSync } from "node:fs";
copyFileSync("tools/og.html", "public/_og.html");
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome" });
const p = await (await b.newContext({ viewport: { width: 1200, height: 630 } })).newPage();
await p.goto("http://localhost:8787/_og.html"); await p.waitForTimeout(800);
await p.screenshot({ path: "public/og.png" });
await b.close();
