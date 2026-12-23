/**
 * From upload to leaderboard in a real browser. Needs a throwaway site and a worker:
 *   LEAGUE_DATA_DIR=/tmp/x LOCAL_SIGN_IN_CODE=12345678 ADMIN_EMAILS=boss@example.com PORT=3100 npm start
 *   LEAGUE_DATA_DIR=/tmp/x SITE_URL=http://localhost:3100 python ../worker/worker.py
 *   LEAGUE_DATA_DIR=/tmp/x LOCAL_SIGN_IN_CODE=12345678 ADMIN_EMAILS=boss@example.com node scripts/check-bots.mjs
 * Build first: a site that was used with other data keeps some of its old pages.
 * It CHANGES the league. SHOTS=folder also saves screenshots there.
 */
import { chromium } from "playwright";
import { existsSync, readFileSync } from "node:fs";

const base = process.argv[2] || "http://localhost:3100";
const { LEAGUE_DATA_DIR, LOCAL_SIGN_IN_CODE: code, ADMIN_EMAILS: admin, SHOTS } = process.env;
if (!LEAGUE_DATA_DIR || !code || !admin) throw new Error("Set LEAGUE_DATA_DIR, LOCAL_SIGN_IN_CODE and ADMIN_EMAILS of a throwaway site first.");
const exe = process.env.CHROME_PATH || ["/opt/brave.com/brave/brave", "/usr/bin/chromium", "/usr/bin/google-chrome"].find(existsSync);
const browser = await chromium.launch({ headless: true, executablePath: exe, args: ["--no-sandbox"] });
let failed = 0;
const check = (ok, label, extra = "") => {
  console.log(`${ok ? "✓" : "✗"} ${label}${extra ? " — " + extra : ""}`);
  if (!ok) failed++;
};
const errors = [];
const stamp = Date.now().toString(36);
const bot = readFileSync(new URL("../../examples/my_bot.py", import.meta.url));

async function person(email, viewport = { width: 1280, height: 900 }) {
  const page = await (await browser.newContext({ viewport, reducedMotion: "reduce" })).newPage();
  page.setDefaultTimeout(15000);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(base + "/sign-in", { waitUntil: "load" });
  await page.getByLabel("Institute mail").fill(email);
  await page.getByLabel("Test code").fill(code);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL(/\/(start|me|admin)$/);
  if (page.url().endsWith("/start")) {
    check(await page.getByText("1 of 6 steps done").isVisible(), "A new player starts with the guide");
    check(await page.locator('header a[href="/me"]').first().waitFor({ timeout: 8000 }).then(() => true, () => false), "The header knows they are signed in");
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/start-${viewport.width}.png`, fullPage: true });
    await page.goto(base + "/me", { waitUntil: "load" });
  }
  return page;
}
const seen = (page, text, timeout = 60000) => page.getByText(text).first().waitFor({ timeout }).then(() => true, () => false);
const shot = (page, name) => (SHOTS ? page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true }) : null);
async function upload(page, buffer, name = "bot.py") {
  await page.locator('input[type="file"]').setInputFiles({ name, mimeType: "text/x-python", buffer });
  await page.getByRole("button", { name: "Upload", exact: true }).click();
}

const visitor = await (await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" })).newPage();
visitor.on("response", (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));
visitor.on("pageerror", (e) => errors.push(e.message));
visitor.on("console", (m) => m.type() === "error" && errors.push(m.text()));
if (!(await fetch(base + "/api/league").then((r) => r.json())).lastRoundAt) {
  for (const [path, text] of [["/leaderboard", /No results yet/], ["/history", /No league match has been played yet/], ["/", /played by house bots/]]) {
    await visitor.goto(base + path, { waitUntil: "load" });
    check(await seen(visitor, text, 5000), `${path} is honest before the first round`);
    await shot(visitor, `empty-${path.slice(1) || "home"}`);
  }
  await visitor.goto(base + "/arena", { waitUntil: "load" });
  await shot(visitor, "empty-arena");
  await visitor.getByRole("radio", { name: "League replays" }).click();
  check(await seen(visitor, /first league round has not been played/, 5000), "The Arena says there is nothing to replay yet");
  await shot(visitor, "empty-replays");
}
const players = await Promise.all(["a", "b", "c"].map((x) => person(`${x}-${stamp}@iiitdmj.ac.in`, x === "b" ? { width: 360, height: 780 } : undefined)));
const [good, small, bad] = players;
await shot(good, "me-before");

await Promise.all([
  (async () => {
    await upload(good, Buffer.from("x"), "notes.txt");
    check(await seen(good, /ending in \.py/), "A file that is not Python is turned away");
    await upload(good, bot);
    check(await seen(good, /Version 1 is uploaded/), "A bot uploads");
    check(await seen(good, /Passed with/, 90000), "Its check passes and the page shows it by itself");
    check(await good.getByText("Playing", { exact: true }).isVisible(), "Version 1 is marked as playing");
  })(),
  (async () => {
    const full = Buffer.alloc(1024 * 1024, "#");
    full[bot.length] = 10;
    bot.copy(full);
    await upload(small, Buffer.concat([full, Buffer.from("#")]));
    check(await seen(small, /limit is 1 MB/), "A file one byte over 1 MB is turned away");
    await upload(small, full);
    check(await seen(small, /Passed with/, 90000), "A file of exactly 1 MB passes, on a phone-sized screen");
    check(await small.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "The page does not scroll sideways on a phone");
  })(),
  (async () => {
    await upload(bad, Buffer.concat([bot, Buffer.from("\nimport os\nopen('/etc/passwd')\n")]));
    check((await seen(bad, /Did not pass/, 90000)) && (await seen(bad, /import os.*not allowed/)), "A bot that breaks the rules is rejected with the line and reason");
  })(),
]);
await shot(bad, "me-rejected");

const boss = await person(admin.split(",")[0]);
await boss.goto(base + "/admin", { waitUntil: "load" });
await boss.getByRole("button", { name: "Play one round now" }).click();
check(await seen(boss, /has started/), "An organiser starts a round with the players' bots");
await shot(boss, "admin-round");
await good.getByRole("button", { name: "Shuffle avatar" }).click();
await seen(good, "You have unsaved changes.");
check(await good.getByRole("button", { name: "Save changes" }).evaluate((b) => b.getBoundingClientRect().bottom <= innerHeight), "Save is in reach after a change at the top of the page");
const api = () => fetch(base + "/api/league").then((r) => r.json());
let league = await api();
for (let i = 0; i < 60 && (league.playing || !league.lastRoundAt); i++) {
  await new Promise((r) => setTimeout(r, 1500));
  league = await api();
}
check(!league.playing && league.lastRoundAt, "The worker plays the round to its end", `round ${league.round}`);
await good.goto(base + "/me", { waitUntil: "load" });
check((await seen(good, /Your last matches/)) && (await seen(good, /strikes? in \d+ decisions/)), "The player sees a report of the match");
check(await seen(good, /first match and finished/), "The player gets a message about the first match");
await shot(good, "me-after");
await good.goto(base + "/me/inbox", { waitUntil: "load" });
check((await seen(good, /passed its check/)) && (await good.getByRole("link", { name: "See your matches" }).count()) === 1, "The inbox keeps every message, with a link to what it is about");
await shot(good, "inbox");
await good.goto(base + "/start", { waitUntil: "load" });
check(await seen(good, /5 of 6 steps done. Next: name your bot/), "The guide knows which steps are done");
await shot(good, "start-played");
let owners = [];
for (let i = 0; i < 8 && !owners.includes(`a-${stamp}`); i++) {
  await good.goto(base + "/leaderboard", { waitUntil: "load" });
  owners = await good.locator("tbody th a + span").allTextContents();
  await good.waitForTimeout(1000);
}
check(owners.includes(`a-${stamp}`) && owners.includes("House") && !owners.includes("Demo"), "The leaderboard lists players and house bots, and no demo bots", `${owners.length} rows`);
await shot(good, "leaderboard");
await good.goto(base + "/me", { waitUntil: "load" });
const name = await good.getByLabel("Bot name").inputValue();
await visitor.goto(base + "/arena", { waitUntil: "load" });
await visitor.getByRole("radio", { name: "League replays" }).click();
await visitor.getByText(/Hand 1 of 600/).waitFor();
check((await visitor.getByText(name).count()) > 0, "League replays in the Arena show players' bots by name");
await shot(visitor, "replays");
await good.getByRole("link", { name: /Round \d+, table \d+/ }).first().click();
await good.waitForURL(/\/history\/s\d/);
check(await good.locator('a[href*="/hand/"]').first().isVisible(), "The match opens with its hands");

await boss.goto(base + "/admin", { waitUntil: "load" });
await boss.getByRole("switch", { name: "Players can upload new versions" }).click();
check(await seen(boss, /Uploads are closed/), "An organiser closes uploads");
await good.goto(base + "/me", { waitUntil: "load" });
check((await seen(good, /The bot you have now plays until the end/)) && !(await good.locator('input[type="file"]').count()), "Players can then no longer upload");
await boss.getByRole("switch", { name: "Players can upload new versions" }).click();
await seen(boss, /can upload again/);
await shot(boss, "admin-after");
for (const path of ["/status", "/privacy"]) {
  await small.goto(base + path, { waitUntil: "load" });
  check((await small.locator("h1").count()) === 1 && (await small.evaluate(() => document.documentElement.scrollWidth <= innerWidth)), `${path} opens on a phone`);
  await shot(small, path.slice(1));
}
check(!errors.length, "No errors in the browser console", errors.slice(0, 3).join(" | "));
await browser.close();
console.log(failed ? `${failed} checks failed` : "All checks passed");
process.exit(failed ? 1 : 0);
