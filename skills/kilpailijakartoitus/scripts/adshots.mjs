#!/usr/bin/env node
// Optional: screenshots of what the ads look like, from the public ad libraries. Run only after the owner says yes.
//   node adshots.mjs --dir <work folder> [--max 2] [--only domain.fi] [--channel google|meta] [--chrome <path to Chrome>]
// Reads mainokset.json (written by "dataforseo.mjs google-ads" and "meta.mjs fetch"), opens the public page of at most
// --max ads per company and channel in the Chrome already installed on this computer (headless, a throwaway profile,
// no logging in, no cookies kept) and saves the ad itself as mainoskuvat/<domain>-<channel>-<n>.png + mainoskuvat/index.json.
// Without Chrome or when a page will not open, nothing breaks: the report shows the ads as links instead.
// LinkedIn is never opened. Node 22+ (built-in WebSocket), no dependencies.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { domainOf } from "./core.mjs";

const rest = process.argv.slice(2);
const args = {};
for (let i = 0; i < rest.length; i++) {
  if (!rest[i].startsWith("--")) continue;
  const next = rest[i + 1];
  args[rest[i].slice(2)] = next !== undefined && !next.startsWith("--") ? rest[++i] : "true";
}
const dir = path.resolve(args.dir ?? ".");
const max = Math.max(1, Math.min(4, Number(args.max ?? 2) || 2));
const only = args.only && args.only !== "true" ? domainOf(args.only) : "";
const stop = (msg, code = 2) => { console.error(msg); process.exit(code); };
if (typeof WebSocket === "undefined") stop("Ad screenshots need Node 22 or newer. Skipped: the report links to each ad instead.");
const adsPath = path.join(dir, "mainokset.json");
if (!fs.existsSync(adsPath)) stop(`mainokset.json not found in ${dir}. Fetch the ads first.`, 1);
const CHROME = [args.chrome !== "true" && args.chrome, process.env.CHROME_PATH,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/Applications/Chromium.app/Contents/MacOS/Chromium", "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
  "/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/bin/chromium", "/usr/bin/chromium-browser", "/snap/bin/chromium",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe", "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
].filter(Boolean).find((p) => fs.existsSync(p));
if (!CHROME) stop("Chrome was not found on this computer. Skipped: the report links to each ad instead. Pass --chrome <path> if it is installed somewhere else.");

const ads = JSON.parse(fs.readFileSync(adsPath, "utf8"));
const jobs = [];
for (const c of ads.companies ?? []) {
  const domain = domainOf(c.domain);
  if (!domain || (only && domain !== only)) continue;
  for (const channel of ["google", "meta"]) {
    if (args.channel && args.channel !== "true" && args.channel !== channel) continue;
    const seen = new Set();
    // One spare per channel: a page that will not open does not leave the company without a picture.
    const list = (c[channel]?.ads ?? []).filter((a) => /^https:\/\/(adstransparency\.google\.com|www\.facebook\.com\/ads\/library)\//.test(a.url ?? "")).filter((a) => { const k = (a.text || a.id || a.url).slice(0, 80); if (seen.has(k)) return false; seen.add(k); return true; });
    for (const a of list.slice(0, max + 1)) jobs.push({ domain, channel, url: a.url, started: a.first_shown ?? a.started ?? "", last: a.last_shown ?? a.stopped ?? "", format: a.format ?? "" });
  }
}
if (!jobs.length) stop("mainokset.json has no ads with a public address. Nothing to capture.", 0);

// --- A small DevTools client: Chrome is driven over its own debugging socket, no library needed.
const profile = fs.mkdtempSync(path.join(os.tmpdir(), "adshots-"));
const chrome = spawn(CHROME, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--lang=fi-FI", "--no-first-run", "--no-default-browser-check", "--disable-extensions", "--hide-scrollbars", "--window-size=1100,1500", "about:blank"], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const cleanup = () => { try { chrome.kill(); } catch {} try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 3 }); } catch {} };
process.on("exit", cleanup);
process.on("SIGINT", () => process.exit(130));

let wsUrl = "";
for (let i = 0; i < 100 && !wsUrl; i++) {
  await sleep(150);
  try { const [port, p] = fs.readFileSync(path.join(profile, "DevToolsActivePort"), "utf8").trim().split("\n"); if (port && p) wsUrl = `ws://127.0.0.1:${port}${p}`; } catch {}
}
if (!wsUrl) stop("Chrome did not start. Skipped: the report links to each ad instead.");
const ws = new WebSocket(wsUrl);
await new Promise((ok, fail) => { ws.onopen = ok; ws.onerror = () => fail(new Error("no connection to Chrome")); });
let seq = 0;
const waiting = new Map();
const listeners = new Set();
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && waiting.has(m.id)) { const { ok, fail } = waiting.get(m.id); waiting.delete(m.id); m.error ? fail(new Error(m.error.message)) : ok(m.result); }
  else for (const l of listeners) l(m);
};
const send = (method, params = {}, sessionId) => new Promise((ok, fail) => { const id = ++seq; waiting.set(id, { ok, fail }); ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) })); setTimeout(() => { if (waiting.delete(id)) fail(new Error(`${method} timed out`)); }, 45000); });
const event = (name, sessionId, ms) => new Promise((ok) => { const l = (m) => { if (m.method === name && m.sessionId === sessionId) { listeners.delete(l); ok(true); } }; listeners.add(l); setTimeout(() => { listeners.delete(l); ok(false); }, ms); });

// Where the ad itself sits on the page. Both run inside the page and return { x, y, width, height } or null.
const FIND = {
  google: `(() => { const e = [...document.querySelectorAll('creative')].find((x) => x.getBoundingClientRect().width > 100); if (!e) return null; const o = e.getBoundingClientRect();
    const inner = [...e.querySelectorAll('*')].map((x) => x.getBoundingClientRect()).filter((q) => q.width >= 200 && q.width <= o.width * 0.8 && q.height >= 120).sort((a, b) => b.width * b.height - a.width * a.height)[0];
    const r = inner || o; return { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height }; })()`,
  meta: `(() => { const ID = /Library ID|Kirjaston tunnus/, SP = /Sponsored|Sponsoroitu/;
    const d = [...document.querySelectorAll('[role=dialog]')].find((x) => ID.test(x.innerText)); if (!d) return null;
    const cards = [...d.querySelectorAll('div')].filter((e) => ID.test(e.innerText) && SP.test(e.innerText) && e.querySelector('hr'));
    const card = cards[cards.length - 1]; if (!card) return null;
    const r = card.getBoundingClientRect(), h = card.querySelector('hr').getBoundingClientRect();
    return { x: r.left + scrollX, y: h.bottom + scrollY + 1, width: r.width, height: r.bottom - h.bottom - 1 }; })()`,
};

const outDir = path.join(dir, "mainoskuvat");
fs.mkdirSync(outDir, { recursive: true });
const indexPath = path.join(outDir, "index.json");
// A new run replaces the pictures of the companies and channels it covers and keeps the rest.
const covered = new Set(jobs.map((j) => `${j.domain} ${j.channel}`));
const done = (fs.existsSync(indexPath) ? JSON.parse(fs.readFileSync(indexPath, "utf8")) : []).filter((x) => !covered.has(`${x.domain} ${x.channel}`));
let failed = 0;
for (const j of jobs) {
  const n = done.filter((x) => x.domain === j.domain && x.channel === j.channel).length;
  if (n >= max) continue;
  const file = `${j.domain}-${j.channel}-${n + 1}.png`;
  let targetId = "";
  try {
    ({ targetId } = await send("Target.createTarget", { url: "about:blank" }));
    const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
    await send("Page.enable", {}, sessionId);
    await send("Emulation.setDeviceMetricsOverride", { width: 1100, height: 1500, deviceScaleFactor: 1.5, mobile: false }, sessionId);
    const loaded = event("Page.loadEventFired", sessionId, 30000);
    await send("Page.navigate", { url: j.url }, sessionId);
    await loaded;
    let clip = null;
    // The libraries draw the ad with scripts after the page has loaded: look for it for up to 12 seconds.
    for (let i = 0; i < 8 && !clip; i++) {
      await sleep(1500);
      const r = await send("Runtime.evaluate", { expression: FIND[j.channel], returnByValue: true }, sessionId);
      if (r.result?.value && r.result.value.height >= 40) clip = r.result.value;
    }
    if (!clip) throw new Error("the ad was not found on the page");
    await sleep(1500);
    const shot = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true, clip: { x: clip.x, y: clip.y, width: clip.width, height: Math.min(clip.height, 900), scale: 1 } }, sessionId);
    fs.writeFileSync(path.join(outDir, file), Buffer.from(shot.data, "base64"));
    done.push({ domain: j.domain, channel: j.channel, file, url: j.url, started: j.started, format: j.format, last: j.last });
    console.log(`  ok    ${file}  ${Math.round(clip.width)}×${Math.round(Math.min(clip.height, 900))}`);
  } catch (err) {
    failed += 1;
    console.log(`  skip  ${j.domain} ${j.channel}: ${err.message}  (${j.url})`);
  }
  if (targetId) await send("Target.closeTarget", { targetId }).catch(() => {});
}
fs.writeFileSync(indexPath, JSON.stringify(done, null, 2) + "\n");
ws.close();
console.log(`\n${done.length} ad images in mainoskuvat/${failed ? `, ${failed} pages gave no image` : ""}. Look at each image before the report: a picture that shows something else than the ad is deleted from mainoskuvat/ and from index.json.`);
process.exit(0);
