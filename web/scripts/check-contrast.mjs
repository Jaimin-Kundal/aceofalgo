/**
 * Text contrast audit in both themes (no screenshots). For every visible
 * text node, compares its colour with whatever is painted behind it.
 * Every table style is measured on a hand replay. Pages run four at a time.
 *   node scripts/check-contrast.mjs [baseUrl]
 */
import { chromium } from "playwright";
import { liveMatch } from "./live-match.mjs";
import { existsSync } from "node:fs";

const base = process.argv[2] || "http://localhost:3100";
const MATCH = await liveMatch(base);
const exe = process.env.CHROME_PATH || ["/opt/brave.com/brave/brave", "/usr/bin/chromium"].find(existsSync);
const ROUTES = ["/", "/arena", "/learn", "/learn/poker-in-10-minutes", "/learn/your-first-bot", "/learn/odds-and-monte-carlo", "/learn/reading-opponents", "/learn/kuhn-poker-and-cfr", "/learn/rl-from-zero", "/learn/deep-rl-and-self-play", "/learn/test-like-the-arena", "/learn/rules-and-submission", "/history", ...(MATCH ? [MATCH] : []), ...(MATCH ? [`${MATCH}/hand/4`] : []), "/leaderboard", "/bots/house-rock", "/settings", "/sign-in", "/status", "/start", "/rules", "/results", "/privacy"];
const browser = await chromium.launch({ headless: true, executablePath: exe });
let bad = 0;

const HAND = MATCH ? `${MATCH}/hand/4` : "/arena";
const jobs = ["dark", "light"].flatMap((theme) => [
  ...ROUTES.map((route) => ({ theme, route, table: "house" })),
  ...["blue", "oxblood", "slate"].map((table) => ({ theme, route: HAND, table })),
]);
async function worker() {
  for (let job = jobs.shift(); job; job = jobs.shift()) {
  const { theme, route, table } = job;
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: theme, reducedMotion: "reduce" });
  await ctx.addInitScript((o) => localStorage.setItem("aoa.settings", JSON.stringify({ v: 1, ...o })), { theme, table });
  const page = await ctx.newPage();
  {
    await page.goto(base + route, { waitUntil: "load" });
    await page.waitForTimeout(700);
    const fails = await page.evaluate(() => {
      const parse = (c) => {
        const mix = c.match(/^color\(srgb ([^)]+)\)/);
        if (mix) {
          const q = mix[1].split(/[ /]+/).filter(Boolean).map(Number);
          return { r: q[0] * 255, g: q[1] * 255, b: q[2] * 255, a: q[3] ?? 1 };
        }
        const m = c.match(/rgba?\(([^)]+)\)/);
        if (!m) return null;
        const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
        return { r: p[0], g: p[1], b: p[2], a: p[3] ?? 1 };
      };
      const lum = ({ r, g, b }) => {
        const f = (v) => {
          v /= 255;
          return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
        };
        return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
      };
      const blend = (top, bottom) => ({ r: top.r * top.a + bottom.r * (1 - top.a), g: top.g * top.a + bottom.g * (1 - top.a), b: top.b * top.a + bottom.b * (1 - top.a), a: 1 });
      // What is painted under the element, including positioned siblings such as the felt.
      const under = (el) => {
        el.scrollIntoView({ block: "center", inline: "center" });
        const r = el.getBoundingClientRect();
        const stack = document.elementsFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        const at = stack.indexOf(el);
        if (at >= 0) return stack.slice(at);
        const up = [];
        for (let e = el; e; e = e.parentElement) up.push(e);
        return up;
      };
      const bgOf = (el) => {
        const layers = [];
        for (const e of under(el)) {
          const cs = getComputedStyle(e);
          // The felt is lit in the middle: measure light text against its lightest colour.
          const c = parse(String(e.className).includes("_felt") && cs.backgroundImage !== "none" ? cs.getPropertyValue("--felt-light").trim().replace(/^#(..)(..)(..)$/, (_, r, g, b) => `rgb(${[r, g, b].map((h) => parseInt(h, 16)).join(",")})`) : cs.backgroundColor);
          if (c && c.a > 0) {
            layers.push(c);
            if (c.a >= 1) break;
          }
        }
        let out = { r: 255, g: 255, b: 255, a: 1 };
        for (let i = layers.length - 1; i >= 0; i--) out = blend(layers[i], out);
        return out;
      };
      const hit = document.createElement("style");
      hit.textContent = "*{pointer-events:auto!important}";
      document.head.append(hit);
      const out = [];
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      const seen = new Set();
      while (walker.nextNode()) {
        const t = walker.currentNode;
        const el = t.parentElement;
        if (!el || seen.has(el) || !t.textContent.trim()) continue;
        seen.add(el);
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) continue;
        const cs = getComputedStyle(el);
        if (cs.visibility === "hidden" || Number(cs.opacity) < 0.5 || el.closest("[aria-hidden=true] .visually-hidden, .visually-hidden, svg")) continue;
        // Folded seats are inactive and the felt mark is a decorative logo, so both are exempt.
        if (el.closest("[data-folded], [class*=_feltMark]")) continue;
        let op = 1;
        for (let e = el; e; e = e.parentElement) op *= Number(getComputedStyle(e).opacity);
        if (op < 0.5) continue;
        const fg = parse(cs.color);
        const bg = bgOf(el);
        if (!fg || !bg) {
          out.push(`unmeasured (${cs.color}): "${t.textContent.trim().slice(0, 40)}"`);
          continue;
        }
        const f = blend({ ...fg, a: fg.a * op }, bg);
        const L1 = lum(f);
        const L2 = lum(bg);
        const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
        const size = parseFloat(cs.fontSize);
        const large = size >= 24 || (size >= 18.66 && Number(cs.fontWeight) >= 700);
        const need = large ? 3 : 4.5;
        if (ratio < need) out.push(`${ratio.toFixed(2)} < ${need}: "${t.textContent.trim().slice(0, 40)}" (${el.tagName.toLowerCase()}.${String(el.className).slice(0, 30)})`);
      }
      return [...new Set(out)].slice(0, 14);
    });
    if (fails.length) {
      bad++;
      console.log(`✗ [${theme} ${table}] ${route}\n    ${fails.join("\n    ")}`);
    } else console.log(`✓ [${theme} ${table}] ${route}`);
  }
  await ctx.close();
  }
}
await Promise.all(Array.from({ length: 4 }, worker));
await browser.close();
console.log(bad ? `\n${bad} pages with low-contrast text` : "\nAll text passes contrast in both themes");
process.exit(bad ? 1 : 0);
