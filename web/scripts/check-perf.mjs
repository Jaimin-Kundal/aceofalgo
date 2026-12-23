/**
 * Largest Contentful Paint and layout shift on a throttled mid-range phone
 * (4x CPU slowdown, 1.6 Mbps, 150 ms latency). One page at a time, cold cache,
 * so runs don't disturb each other: don't run other checks alongside.
 *   node scripts/check-perf.mjs [baseUrl]
 */
import { chromium } from "playwright";
import { liveMatch } from "./live-match.mjs";
import { existsSync } from "node:fs";

const base = process.argv[2] || "http://localhost:3100";
const MATCH = await liveMatch(base);
const exe = process.env.CHROME_PATH || ["/opt/brave.com/brave/brave", "/usr/bin/chromium", "/usr/bin/google-chrome"].find(existsSync);
const ROUTES = ["/", "/arena", "/learn", "/learn/poker-in-10-minutes", "/history", ...(MATCH ? [`${MATCH}/hand/4`] : []), "/leaderboard", "/settings"];
const browser = await chromium.launch({ headless: true, executablePath: exe, args: ["--no-sandbox", "--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=gl"] });
let bad = 0;
// Warm up the browser and server once, uncounted.
const warm = await browser.newPage();
await warm.goto(base + "/", { waitUntil: "load" });
await warm.close(); // or its 3D table keeps running behind every measurement
for (const route of ROUTES) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: (1.6e6 / 8), uploadThroughput: 750e3 / 8 });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  let bytes = 0;
  cdp.on("Network.loadingFinished", (e) => (bytes += e.encodedDataLength));
  await page.addInitScript(() => {
    window.__p = { lcp: 0, el: "", cls: 0, shifts: [] };
    new PerformanceObserver((l) => { for (const e of l.getEntries()) { window.__p.lcp = e.startTime; window.__p.el = `${e.element?.tagName} ${String(e.element?.className).slice(0, 40)}`; } }).observe({ type: "largest-contentful-paint", buffered: true });
    new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) { window.__p.cls += e.value; window.__p.shifts.push(...e.sources.map((s) => `${s.node?.nodeName} ${String(s.node?.className).slice(0, 40)}`)); } }).observe({ type: "layout-shift", buffered: true });
  });
  await page.goto(base + route, { waitUntil: "load", timeout: 60000 });
  await page.waitForTimeout(2000);
  const p = await page.evaluate(() => window.__p);
  const ok = p.lcp > 0 && p.lcp <= 2500 && p.cls < 0.02;
  if (!ok) bad++;
  console.log(`${ok ? "✓" : "✗"} ${route} — LCP ${Math.round(p.lcp)} ms (${p.el}), CLS ${p.cls.toFixed(3)}, ${Math.round(bytes / 1024)} KB${p.cls >= 0.02 ? "\n    shifted: " + [...new Set(p.shifts)].slice(0, 6).join("; ") : ""}`);
  await ctx.close();
}
await browser.close();
process.exit(bad ? 1 : 0);
