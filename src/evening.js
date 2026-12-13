// Abends Bescheid für morgen: einmal am Abend (20 Uhr) je Konto eine kurze Mitteilung mit der ersten regelmäßigen Fahrt
// des nächsten Tages – und ob für die Linien schon Störungen/Baustellen gemeldet sind (VBB). Abschaltbar in den Einstellungen.
import * as db from "./db.js";
import { nextRun, berlinDate, addDays } from "./routines.js";
import { lineMsgs, activeIn, touches } from "./vbbhim.js";
import { lineOf } from "./vbbhafas.js";
import { count } from "./stats.js";

const MIN = 60e3;
const hm = ms => new Date(ms).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" });
const hourB = ms => +new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: "Europe/Berlin" }).format(new Date(ms));
const minB = ms => new Date(ms).getUTCMinutes();
const clean = n => String(n || "").replace(/\s*\((Berlin|Potsdam)\)$/, "").replace(/^\p{Extended_Pictographic}️?\s*/u, "");
const inVBB = s => s?.lat != null && s.lat > 51.3 && s.lat < 53.6 && s.lon > 11.2 && s.lon < 14.8;

export const EVE_HOUR = 20;

// Gemeldete Störungen für die Linien einer Vorlage am Tag `date` rund um die Abfahrt
async function disruption(env, r, date, at) {
  if (!(env.VBB_ACCESS_ID && env.VBB_HAFAS_LIVE === "1") && env.MOCK !== "1") return null;
  for (const l of r.tpl || []) {
    const line = lineOf(l.label || "");
    if (!line || line.length > 8 || !inVBB(l.from)) continue;
    const msgs = env.MOCK === "1" ? [] : await lineMsgs(env, line, date).catch(() => null);
    for (const m of msgs || []) {
      if (m.act === false || !activeIn(m, at - 15 * MIN, at + 3 * 60 * MIN) || !touches(m, new Set(), l)) continue;
      return { line: l.label, head: String(m.head || "Hinweis").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 90) };
    }
  }
  return null;
}

export function eveningText(items) {
  const a = items[0], more = items.length - 1;
  const l0 = a.r.tpl?.[0], what = l0?.label ? `${l0.label} ab ${clean(l0.from?.name)}` : `ab ${clean(l0?.from?.name || "")}`;
  const title = `🌙 Morgen ${a.next.arrBy ? `an ${a.next.arrBy}` : hm(Date.parse(a.next.at))} · ${a.r.name || "deine Fahrt"}${more ? ` (+${more})` : ""}`;
  const dis = items.find(x => x.dis)?.dis;
  const body = dis ? `🚧 Für morgen gemeldet: ${dis.head} (${dis.line}). Ich prüfe vorher, ob du anders fahren solltest.`
    : `${what}. Bisher keine Störung gemeldet – ich passe morgen auf und melde mich, wenn etwas nicht passt.`;
  return { title, body };
}

export async function eveningCheck(env, now = Date.now()) {
  if (hourB(now) !== EVE_HOUR || minB(now) > 9) return [];
  const today = berlinDate(now), tomorrow = addDays(today, 1);
  const done = await db.opsGet(env, "eve").catch(() => null);
  if (done?.date === today) return [];
  await db.opsSet(env, "eve", { date: today, at: new Date(now).toISOString() }).catch(() => {});
  const rs = await db.activeRoutines(env).catch(() => []), byAcc = new Map();
  for (const r of rs) {
    const next = nextRun(r, now);
    if (!next || next.date !== tomorrow) continue;
    byAcc.set(r.account_id, [...(byAcc.get(r.account_id) || []), { r, next }]);
  }
  const out = [];
  for (const [acc, list] of byAcc) {
    const a = await db.get(env, "rb_accounts", acc).catch(() => null);
    if (a?.prefs?.eve === false) continue;
    list.sort((x, y) => Date.parse(x.next.at) - Date.parse(y.next.at));
    const items = list.slice(0, 3);
    for (const x of items) x.dis = await disruption(env, x.r, tomorrow, Date.parse(x.next.at)).catch(() => null);
    out.push({ acc, ...eveningText(items), tag: `eve-${tomorrow}`, url: "/" });
    count("p_abend");
  }
  return out;
}
