// Testrunde 23.12. (Annelie): Statusfarben als Text im hellen und dunklen Modus mindestens 4,5:1
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../public/style.css", import.meta.url), "utf8");
const vars = block => Object.fromEntries([...block.matchAll(/--([a-z-]+):\s*(#[0-9a-f]{3,6})/g)].map(m => [m[1], m[2].length === 4 ? "#" + [...m[2].slice(1)].map(c => c + c).join("") : m[2]]));
const light = vars(css.match(/:root \{([\s\S]*?)\n\}/)[1]), dark = { ...light, ...vars(css.match(/:root:not\(\[data-theme=light\]\) \{([\s\S]*?)\}/)[1]) };
const lum = h => { const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

for (const [name, v] of [["hell", light], ["dunkel", dark]]) test(`Kontrast ${name}`, () => {
  for (const c of ["ok", "watch", "risk", "lost"]) for (const bg of [`${c}-bg`, "card", "bg"]) {
    const r = ratio(v[c], v[bg]); assert.ok(r >= 4.5, `--${c} auf --${bg}: ${r.toFixed(2)}`);
  }
});
