/**
 * Keyboard check: tabs through each page and reports controls that focus never
 * reaches, focus without a visible ring, and focus hidden behind the sticky nav.
 *   node scripts/check-keyboard.mjs [baseUrl]
 */
import { chromium } from "playwright";
import { liveMatch } from "./live-match.mjs";
import { existsSync } from "node:fs";

const base = process.argv[2] || "http://localhost:3100";
const MATCH = await liveMatch(base);
const exe = process.env.CHROME_PATH || ["/opt/brave.com/brave/brave", "/usr/bin/chromium", "/usr/bin/google-chrome"].find(existsSync);
const ROUTES = ["/", "/arena", "/learn", "/learn/poker-in-10-minutes", "/learn/odds-and-monte-carlo", "/learn/rules-and-submission", "/history", ...(MATCH ? [MATCH] : []), ...(MATCH ? [`${MATCH}/hand/4`] : []), "/leaderboard", "/bots/house-rock", "/settings", "/sign-in", "/start", "/rules", "/results"];
const jobs = [1440, 360].flatMap((width) => ROUTES.map((route) => ({ width, route })));
const browser = await chromium.launch({ headless: true, executablePath: exe });
let bad = 0;

async function worker() {
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    const { width, route } = job;
    const ctx = await browser.newContext({ viewport: { width, height: 800 }, reducedMotion: "reduce" });
    const page = await ctx.newPage();
    await page.goto(base + route, { waitUntil: "load" });
    await page.waitForTimeout(900);
    const total = await page.evaluate(() => {
      window.__reached = new Set();
      window.__targets = () => [...document.querySelectorAll("a[href], button, input, select, textarea, summary, [tabindex]")].filter((el) => {
        if (el.disabled || el.tabIndex < 0 || !el.checkVisibility({ visibilityProperty: true })) return false;
        // Native radios: one tab stop per group, arrows move inside it.
        if (el.type === "radio" && el.name) return el.checked;
        return true;
      });
      return window.__targets().length;
    });
    const issues = new Set();
    for (let i = 0; i < total + 15; i++) {
      await page.keyboard.press("Tab");
      // Let the skip link finish sliding in before measuring it.
      if (i === 0) await page.waitForFunction(() => document.activeElement.getBoundingClientRect().top >= 0 && document.activeElement.getAnimations().length === 0, null, { timeout: 3000 }).catch(() => {});
      const r = await page.evaluate(() => {
        const el = document.activeElement;
        if (!el || el === document.body) return { end: true };
        const again = window.__reached.has(el);
        window.__reached.add(el);
        const label = `${el.tagName.toLowerCase()} "${(el.getAttribute("aria-label") || el.textContent || el.name || "").trim().slice(0, 30)}"`;
        // The ring may be drawn on the control, its label, or a neighbour (custom radios and switches).
        const ringed = (x) => {
          const cs = getComputedStyle(x);
          return cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) >= 1.5;
        };
        const ring = [el, el.parentElement, el.nextElementSibling].filter(Boolean).some(ringed);
        const b = el.getBoundingClientRect();
        const x = Math.min(Math.max(b.left + b.width / 2, 0), innerWidth - 1);
        const inView = b.bottom > 0 && b.top < innerHeight;
        const nav = document.querySelector("header");
        const top = inView ? document.elementFromPoint(x, Math.min(Math.max(b.top + b.height / 2, 0), innerHeight - 1)) : null;
        const covered = !!(nav && top && nav.contains(top) && !nav.contains(el));
        return { again, label, ring, inView, covered };
      });
      if (r.end || r.again) break;
      if (!r.ring) issues.add(`no focus ring: ${r.label}`);
      if (!r.inView) issues.add(`focused off screen: ${r.label}`);
      if (r.covered) issues.add(`hidden behind the nav: ${r.label}`);
    }
    const missed = await page.evaluate(() => window.__targets().filter((el) => !window.__reached.has(el)).map((el) => `${el.tagName.toLowerCase()} "${(el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 30)}"`));
    if (missed.length) issues.add(`never reached (${missed.length}): ${missed.slice(0, 5).join("; ")}`);
    if (issues.size) bad++;
    console.log(`${issues.size ? "✗" : "✓"} [${width}] ${route} — ${total} controls${issues.size ? "\n    " + [...issues].slice(0, 8).join("\n    ") : ""}`);
    await ctx.close();
  }
}
await Promise.all(Array.from({ length: 4 }, worker));
await browser.close();
console.log(bad ? `\n${bad} pages with keyboard problems` : "\nEverything is reachable by keyboard with a visible ring");
process.exit(bad ? 1 : 0);
