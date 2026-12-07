/**
 * No full document reload on dashboard view and slot switches.
 * Run against a local server:
 *   E2E_BASE_URL=http://localhost:3103 npx tsx tests/e2e/view-switch.spec.ts
 */
import { readFileSync } from "node:fs";
import { chromium } from "playwright-core";

const BASE = process.env.E2E_BASE_URL || "http://localhost:3103";
const cookie = (file: string) => readFileSync(file, "utf8").trim().split("=").slice(1).join("=");

let pass = 0;
let fail = 0;
function ok(name: string, condition: boolean, detail = "") {
  if (condition) { pass += 1; console.log(`  ✓ ${name}`); }
  else { fail += 1; console.log(`  ✗ ${name}${detail ? ` ${detail}` : ""}`); }
}

async function run() {
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  await context.addCookies([{ name: "ro_session", value: cookie(".context/ka-cookie.txt"), url: BASE, httpOnly: true, sameSite: "Strict" }]);
  await context.addInitScript(() => { try { sessionStorage.setItem("ka-dp-ok", "1"); } catch { /* ignore */ } });
  const page = await context.newPage();

  async function snapshot() {
    return page.evaluate(() => ({
      nav: performance.getEntriesByType("navigation").length,
      scrollY: window.scrollY,
      rowTop: document.querySelector(".period-rail")?.getBoundingClientRect().top ?? null,
      cardsTop: document.querySelector('[aria-label="Party cards"]')?.getBoundingClientRect().top ?? null,
    }));
  }

  async function switchAndCheck(name: string, path: string, selector: string) {
    await page.goto(`${BASE}${path}`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(1400);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(200);
    const before = await snapshot();
    await page.locator(selector).first().click();
    await page.waitForFunction((sel) => {
      const element = document.querySelector(sel);
      return element?.getAttribute("aria-pressed") === "true" || element?.getAttribute("data-slot-active") === "true";
    }, selector, { timeout: 10000 }).catch(() => {});
    await page.waitForTimeout(120);
    const after = await snapshot();
    ok(`${name}: stays in one document`, before.nav === 1 && after.nav === 1, `${before.nav} to ${after.nav}`);
    ok(`${name}: no scroll jump`, before.scrollY === after.scrollY, `${before.scrollY} to ${after.scrollY}`);
    ok(`${name}: period row does not move`, before.rowTop === after.rowTop, `${before.rowTop} to ${after.rowTop}`);
    ok(`${name}: party cards do not move`, before.cardsTop === after.cardsTop, `${before.cardsTop} to ${after.cardsTop}`);
  }

  await switchAndCheck("AP opinion to exit", "/case-studies/andhra-pradesh-2024?view=op", '[data-period-card="ex"]');
  await switchAndCheck("AP exit to post poll", "/case-studies/andhra-pradesh-2024?view=ex&slot=all", '[data-period-card="rd"]');
  await switchAndCheck("TN opinion to exit", "/case-studies/tamil-nadu?view=op", '[data-period-card="ex"]');
  await switchAndCheck("KA month card", "/case-studies/karnataka?view=rd&slot=all", "[data-month-card]");
  await switchAndCheck("TG month card", "/case-studies/telangana?view=rd&slot=all", "[data-month-card]");

  const liveContext = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  await liveContext.addCookies([{ name: "ro_session", value: cookie(".context/ka-cookie.txt"), url: BASE, httpOnly: true, sameSite: "Strict" }]);
  await liveContext.addInitScript(() => { try { sessionStorage.setItem("ka-dp-ok", "1"); } catch { /* ignore */ } });
  const livePage = await liveContext.newPage();
  await livePage.goto(`${BASE}/case-studies/karnataka?view=rd&slot=2026-12`, { waitUntil: "domcontentloaded" });
  await livePage.waitForTimeout(1400);
  const liveBefore = await livePage.evaluate(() => ({ nav: performance.getEntriesByType("navigation").length, scrollY: window.scrollY, rowTop: document.querySelector(".period-rail")?.getBoundingClientRect().top ?? null }));
  const started = Date.now();
  await livePage.locator("[data-live-card]").click();
  await livePage.waitForTimeout(200);
  await livePage.locator("[data-social-card]").click();
  await livePage.waitForTimeout(200);
  await livePage.locator('[data-period-card="rd"]').click();
  await livePage.waitForTimeout(200);
  const liveAfter = await livePage.evaluate(() => ({ nav: performance.getEntriesByType("navigation").length, scrollY: window.scrollY, rowTop: document.querySelector(".period-rail")?.getBoundingClientRect().top ?? null }));
  ok("KA Live Tracker and Social switch client-side", Date.now() - started < 1200 && liveBefore.nav === 1 && liveAfter.nav === 1);
  ok("KA Live and Social switches do not jump", liveBefore.scrollY === liveAfter.scrollY && liveBefore.rowTop === liveAfter.rowTop);
  await liveContext.close();

  await browser.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail) process.exitCode = 1;
}

void run().catch((error) => { console.error(error); process.exit(1); });
