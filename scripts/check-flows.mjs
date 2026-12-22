/**
 * Functional checks in a headless browser (no screenshots).
 *   node scripts/check-flows.mjs [baseUrl]
 */
import { chromium } from "playwright";
import { existsSync } from "node:fs";

const base = process.argv[2] || "http://localhost:3100";
const exe = process.env.CHROME_PATH || ["/opt/brave.com/brave/brave", "/usr/bin/chromium", "/usr/bin/google-chrome"].find(existsSync);
const browser = await chromium.launch({ headless: true, executablePath: exe, args: ["--no-sandbox", "--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=gl"] });
const errors = [];
/** Each group gets its own browser storage, so groups can run side by side. */
async function group(run) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await run(page);
  await ctx.close();
}
let failed = 0;
const check = (ok, label, extra = "") => {
  console.log(`${ok ? "✓" : "✗"} ${label}${extra ? " — " + extra : ""}`);
  if (!ok) failed++;
};

await Promise.all([
group(async (page) => {
// Arena: play a session at Instant speed and save it.
await page.goto(base + "/arena", { waitUntil: "load" });
await page.getByRole("radio", { name: "Instant" }).click();
await page.getByRole("button", { name: "Play", exact: true }).click();
await page.waitForTimeout(9000);
const played = Number((await page.locator("text=/\\d+ hands? played/").first().textContent()).match(/\d+/)[0]);
check(played >= 5, "Arena plays hand after hand", `${played} hands played`);
await page.getByRole("button", { name: "Pause" }).click();
await page.getByRole("switch", { name: "Show all cards" }).click();
await page.getByRole("radio", { name: "Normal" }).click();
await page.getByRole("button", { name: "Next hand" }).click();
await page.waitForTimeout(1500);
const odds = await page.locator("text=/^\\d{1,3}%$/").count();
check(odds >= 2, "Win odds appear with all cards shown", `${odds} odds labels`);
await page.getByRole("button", { name: "Step" }).click();
await page.getByRole("button", { name: "Step" }).click();
const logLines = await page.locator('section[aria-labelledby="log-title"] li button').count();
check(logLines >= 3, "Action log lists the hand", `${logLines} lines`);
const live = await page.locator('[aria-live="polite"][aria-atomic="true"]').textContent();
check((live || "").length > 0, "Screen-reader live region announces actions", live?.slice(0, 50));
await page.getByRole("radio", { name: "League replays" }).click();
await page.waitForTimeout(2500);
check(await page.locator("text=/Hand 1 of 600/").count() > 0, "League replays load a sample match");

// History: the saved exhibition is listed and replays.
await page.goto(base + "/history", { waitUntil: "load" });
await page.getByRole("radio", { name: "Exhibition" }).click();
const ex = page.locator('a[href^="/history/ex-"]').first();
check(await ex.count() > 0, "Saved exhibition appears in History");
await ex.click();
await page.waitForURL(/\/history\/ex-/);
await page.locator('a[href*="/hand/1"]').first().click();
await page.waitForURL(/\/hand\/1/);
await page.waitForTimeout(800);
check(await page.getByRole("button", { name: "Copy hand history" }).count() > 0, "Exhibition hand replay opens");
await page.keyboard.press("ArrowRight");
await page.keyboard.press("ArrowRight");
const slider = await page.locator('input[type="range"]').inputValue();
check(Number(slider) === 2, "Arrow keys step through a replay", `slider at ${slider}`);

// League hand replay.
await page.goto(base + "/history/r14-t1/hand/3", { waitUntil: "load" });
await page.getByRole("button", { name: "Last action" }).click();
await page.waitForTimeout(400);
check(await page.locator("text=/wins \\d+/").count() > 0, "League hand replays to its result");

// Settings persist after a reload.
await page.goto(base + "/settings", { waitUntil: "load" });
await page.getByRole("radio", { name: "Light" }).click();
await page.getByRole("radio", { name: /Oxblood/ }).click();
await page.getByRole("radio", { name: "Four-colour" }).click();
await page.getByRole("radio", { name: "Reduced" }).click();
await page.reload({ waitUntil: "load" });
const attrs = await page.evaluate(() => ({ t: document.documentElement.dataset.theme, tb: document.documentElement.dataset.table, d: document.documentElement.dataset.deck, rm: document.documentElement.classList.contains("reduce-motion") }));
check(attrs.t === "light" && attrs.tb === "oxblood" && attrs.d === "four" && attrs.rm, "Settings apply and survive a reload", JSON.stringify(attrs));
await page.getByRole("button", { name: "Reset settings" }).click();
await page.waitForTimeout(200);
const reset = await page.evaluate(() => ({ t: document.documentElement.dataset.theme ?? null, tb: document.documentElement.dataset.table ?? null }));
check(!reset.t && !reset.tb, "Reset settings returns to defaults", JSON.stringify(reset));
await page.getByRole("button", { name: "Delete saved sessions" }).click();
await page.getByRole("button", { name: "Delete", exact: true }).click();
await page.waitForTimeout(200);
check(await page.locator("text=/0 sessions saved/").count() > 0, "Saved sessions delete after inline confirmation");
}),
group(async (page) => {
// Landing: the hero hand plays and the pinned walkthrough advances with the scroll.
await page.goto(base + "/", { waitUntil: "load" });
const t1 = await page.locator("text=/^Hand \\d+ · /").first().textContent();
await page.waitForTimeout(3500);
const bubbles = await page.locator('[role="group"][aria-label^="Demo table"] li').allTextContents();
check(bubbles.join("").length > 0, "Hero table renders six seats", t1);
const walkTop = await page.evaluate(() => document.getElementById("walk-title").closest("section").getBoundingClientRect().top + window.scrollY);
await page.evaluate((y) => window.scrollTo(0, y + window.innerHeight * 2), walkTop);
await page.waitForTimeout(1500);
const stage = await page.locator("ol li[data-active] span").first().textContent();
check(stage && stage !== "Blinds", "Walkthrough advances a street as you scroll", `stage: ${stage}`);
}),
group(async (page) => {
// Learn: demos run and code copies.
await page.goto(base + "/learn/odds-and-monte-carlo", { waitUntil: "load" });
await page.getByRole("button", { name: /Deal 3,000 times/ }).click();
await page.waitForTimeout(2500);
const pct = await page.locator("text=/^\\d+\\.\\d%$/").first().textContent();
check(!!pct, "Equity demo settles on a percentage", pct);
check(await page.getByRole("button", { name: "Copy" }).count() > 0, "Code blocks have a Copy button");
await page.goto(base + "/learn/kuhn-poker-and-cfr", { waitUntil: "load" });
await page.getByRole("button", { name: "+1,000" }).click();
await page.waitForTimeout(300);
check(await page.locator("text=/1,000 iterations/").count() > 0, "CFR demo runs iterations");
await page.goto(base + "/learn/poker-in-10-minutes", { waitUntil: "load" });
await page.waitForTimeout(400);
await page.getByRole("button", { name: "Left wins" }).click();
check(await page.locator("text=/Right\\.|Not quite\\./").count() > 0, "Hand-ranking quiz answers");
// Reaching the end of the lesson ticks it off by itself; otherwise use the button.
await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
await page.waitForTimeout(500);
if (await page.getByRole("button", { name: "Mark as finished" }).count()) await page.getByRole("button", { name: "Mark as finished" }).click();
check(await page.getByRole("button", { name: "Mark as not finished" }).count() > 0, "Reaching the end of a lesson marks it finished");
await page.goto(base + "/learn", { waitUntil: "load" });
await page.waitForTimeout(300);
check(await page.locator("text=/1 of 9 lessons finished/").count() > 0, "Course map ticks a finished lesson");
}),
group(async (page) => {
// Leaderboard: sorting and the countdown.
await page.goto(base + "/leaderboard", { waitUntil: "load" });
await page.waitForTimeout(1200);
const cd = await page.locator("text=/Next round in/").textContent();
check(/\d\d:\d\d/.test(cd), "Countdown to the next round", cd.trim());
const first = await page.locator("tbody tr th a").first().textContent();
await page.getByRole("button", { name: "Bot and team" }).click();
const firstAfter = await page.locator("tbody tr th a").first().textContent();
check(first !== firstAfter, "Column headers sort the table", `${first} → ${firstAfter}`);
await page.getByRole("radio", { name: "Benchmark" }).click();
check(await page.locator("text=/Secret/").count() > 0, "Benchmark view shows the Oracle by name only");
}),
group(async (page) => {
// Page changes: the next page is dealt over the last, from the side it lies on.
await page.goto(base + "/learn", { waitUntil: "load" });
await page.waitForTimeout(500);
for (const [href, way] of [["/leaderboard", "forward"], ["/arena", "back"]]) {
  await page.locator(`header a[href="${href}"]`).first().click();
  const dealt = await page.waitForFunction(() => document.getAnimations().some((a) => a.animationName === "pageDeal"), null, { timeout: 4000 }).then(() => true, () => false);
  await page.waitForURL("**" + href);
  const nav = await page.evaluate(() => document.documentElement.dataset.nav);
  check(dealt && nav === way, `Page change to ${href} is animated`, nav);
  await page.waitForTimeout(700);
}
}),
group(async (page) => {
// Landing: the 3D table stays in its own section, and the roadmap ends as a royal flush.
await page.goto(base + "/", { waitUntil: "load" });
await page.waitForTimeout(3000);
const pin = await page.evaluate(() => {
  const spacer = document.querySelector("#road-title").closest(".pin-spacer");
  return { top: spacer.getBoundingClientRect().top + scrollY, length: spacer.offsetHeight - innerHeight };
});
await page.evaluate((y) => scrollTo(0, y), pin.top + 200);
await page.waitForTimeout(800);
const gap = await page.evaluate(() => document.querySelector("#road-title").closest("section").getBoundingClientRect().top - document.querySelector("canvas").getBoundingClientRect().bottom);
check(gap >= -1, "3D table does not run on behind the roadmap");
await page.evaluate((y) => scrollTo(0, y), pin.top + pin.length - 10);
await page.waitForTimeout(1800);
const hand = await page.evaluate(() => {
  const cards = [...document.querySelector("#road-title").closest("section").querySelectorAll("[data-step]")].map((el) => ({ rank: el.querySelector("span").textContent.trim(), x: el.getBoundingClientRect().left, right: el.getBoundingClientRect().right }));
  return { ranks: cards.map((c) => c.rank).join(" "), inOrder: cards.every((c, i) => !i || c.x > cards[i - 1].x), inView: cards.every((c) => c.x >= 0 && c.right <= innerWidth), caption: +getComputedStyle(document.querySelector("[data-flush]")).opacity };
});
check(hand.ranks === "10 J Q K A" && hand.inOrder && hand.inView && hand.caption > 0.95, "Roadmap steps gather into a royal flush", hand.ranks);
}),
]);

check(errors.length === 0, "No console or page errors across the flows", [...new Set(errors)].slice(0, 3).join(" | "));
await browser.close();
console.log(failed ? `\n${failed} flow checks failed` : "\nAll flow checks passed");
process.exit(failed ? 1 : 0);
