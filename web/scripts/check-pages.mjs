/**
 * Headless page checks (no screenshots): console errors, page errors,
 * sideways overflow and small tap targets at 360, 768 and 1440 px, with
 * normal and reduced motion.
 *
 *   node scripts/check-pages.mjs [baseUrl] [--routes /,/arena]
 * Uses Playwright with a local Chromium-family browser (CHROME_PATH or Brave).
 */
import { chromium } from "playwright";
import { liveMatch } from "./live-match.mjs";
import { existsSync } from "node:fs";

const base = process.argv[2]?.startsWith("http") ? process.argv[2] : "http://localhost:3100";
const MATCH = await liveMatch(base);
const routesArg = process.argv.indexOf("--routes");
const ROUTES = routesArg > 0 ? process.argv[routesArg + 1].split(",") : [
  "/", "/arena", "/learn", "/learn/poker-in-10-minutes", "/learn/your-first-bot", "/learn/odds-and-monte-carlo", "/learn/reading-opponents", "/learn/kuhn-poker-and-cfr", "/learn/rl-from-zero", "/learn/deep-rl-and-self-play", "/learn/test-like-the-arena", "/learn/glossary", "/history", ...(MATCH ? [MATCH] : []),
  ...(MATCH ? [`${MATCH}/hand/5`] : []), "/leaderboard", "/status", "/start", "/rules", "/results", "/privacy", "/learn/rules-and-submission", "/bots/house-rock", "/bots/house-shark", "/settings", "/sign-in",
];
const WIDTHS = [360, 768, 1440];
const exe = process.env.CHROME_PATH || ["/opt/brave.com/brave/brave", "/usr/bin/chromium", "/usr/bin/google-chrome"].find(existsSync);

const browser = await chromium.launch({ headless: true, executablePath: exe, args: ["--no-sandbox", "--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=gl"] });
let problems = 0;

const jobs = ["no-preference", "reduce"].flatMap((motion) => WIDTHS.flatMap((width) => ROUTES.map((route) => ({ motion, width, route }))));
async function worker() {
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    const { motion, width, route } = job;
    const ctx = await browser.newContext({ viewport: { width, height: width < 500 ? 780 : 900 }, reducedMotion: motion });
    const page = await ctx.newPage();
    const errors = [];
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
    {
      const res = await page.goto(base + route, { waitUntil: "load", timeout: 45000 }).catch((e) => ({ status: () => "ERR " + e.message }));
      // Scroll through the page so scroll-driven scenes run.
      await page.evaluate(async () => {
        const h = document.documentElement.scrollHeight;
        for (let y = 0; y < h; y += 700) {
          window.scrollTo(0, y);
          await new Promise((r) => setTimeout(r, 60));
        }
        window.scrollTo(0, 0);
      });
      await page.waitForTimeout(route === "/arena" ? 4000 : 900);
      const report = await page.evaluate(() => {
        const vw = document.documentElement.clientWidth;
        const over = [];
        for (const el of document.querySelectorAll("body *")) {
          const r = el.getBoundingClientRect();
          if (r.width === 0 || r.height === 0 || getComputedStyle(el).visibility === "hidden") continue;
          if (r.right > vw + 1 || r.left < -1) {
            // Ignore content inside elements meant to scroll sideways or be clipped.
            let p = el.parentElement;
            let ok = false;
            while (p && p !== document.body) {
              const cs = getComputedStyle(p);
              if (["auto", "scroll", "hidden", "clip"].includes(cs.overflowX)) { ok = true; break; }
              p = p.parentElement;
            }
            if (!ok) over.push(`${el.tagName.toLowerCase()}.${String(el.className).slice(0, 40)} (${Math.round(r.left)}..${Math.round(r.right)})`);
          }
        }
        const small = [];
        for (const el of document.querySelectorAll("a, button, input, select, [role=switch], [role=radio]")) {
          const r = el.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) continue;
          const cs = getComputedStyle(el);
          if (cs.visibility === "hidden" || el.classList.contains("skip-link")) continue;
          // A hidden checkbox is as big as the label around it.
          if (el.tagName === "INPUT" && cs.opacity === "0" && el.closest("label")?.getBoundingClientRect().height >= 24) continue;
          const inText = el.tagName === "A" && el.closest("p, li, td, dd") && getComputedStyle(el).display === "inline";
          if (!inText && (r.height < 24 || r.width < 24)) small.push(`${el.tagName.toLowerCase()} "${(el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 30)}" ${Math.round(r.width)}x${Math.round(r.height)}`);
        }
        return { scrollW: document.documentElement.scrollWidth, vw, over: over.slice(0, 6), small: small.slice(0, 6) };
      });
      const status = typeof res?.status === "function" ? res.status() : "?";
      const issues = [];
      if (status !== 200) issues.push(`status ${status}`);
      if (report.scrollW > report.vw + 1) issues.push(`page scrolls sideways: ${report.scrollW} > ${report.vw}`);
      if (report.over.length) issues.push(`outside viewport: ${report.over.join("; ")}`);
      if (errors.length) issues.push(`console: ${[...new Set(errors)].slice(0, 4).join(" | ")}`);
      if (report.small.length) issues.push(`small targets: ${report.small.join("; ")}`);
      if (issues.length) {
        problems++;
        console.log(`✗ [${motion} ${width}] ${route}\n    ${issues.join("\n    ")}`);
      } else {
        console.log(`✓ [${motion} ${width}] ${route}`);
      }
    }
    await ctx.close();
  }
}
await Promise.all(Array.from({ length: 6 }, worker));
await browser.close();
console.log(problems ? `\n${problems} page checks with problems` : "\nAll page checks passed");
process.exit(problems ? 1 : 0);
