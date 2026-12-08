/**
 * KA Dissemination Plan presentation lock.
 * Run against a local server seeded with the new KA dashboard:
 *   E2E_BASE_URL=http://localhost:3103 npx tsx tests/e2e/ka-dp-lock.spec.ts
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
  for (const [role, file] of [["owner", ".context/owner-cookie.txt"], ["ka-client", ".context/ka-cookie.txt"]] as const) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    await context.addCookies([{ name: "ro_session", value: cookie(file), url: BASE, httpOnly: true, sameSite: "Strict" }]);
    const page = await context.newPage();
    const good = await context.request.post(`${BASE}/api/ka/dp-check`, { data: { code: "262828" } });
    const bad = await context.request.post(`${BASE}/api/ka/dp-check`, { data: { code: "000000" } });
    ok(`${role}: the DP check route accepts only the real code`, (await good.json()).ok === true && (await bad.json()).ok === false);
    const gate = page.locator('[role="dialog"][aria-labelledby="ka-dp-title"]');
    const months = page.locator("[data-month-card]");

    await page.goto(`${BASE}/case-studies/karnataka?view=rd&slot=2026-12`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(1400);
    ok(`${role}: DP starts locked`, await gate.isVisible());
    ok(`${role}: digit boxes are masked`, (await page.locator('[aria-label="Digit 1 of 6"]').first().getAttribute("type")) === "password");
    ok(`${role}: month chips stay clickable and blurred`, (await page.locator("[data-month-card][disabled]").count()) === 0 && (await page.locator("[data-month-card] span.blur-\\[3px\\]").count()) === 3);
    await page.locator('[aria-label="Digit 1 of 6"]').first().fill("000000");
    await page.getByText("Incorrect password").waitFor({ state: "visible", timeout: 15000 });
    await page.waitForTimeout(200);
    ok(`${role}: wrong code stays locked`, await gate.isVisible());
    ok(`${role}: wrong code clears boxes`, (await page.locator('[aria-label="Digit 1 of 6"]').first().inputValue()) === "");
    ok(`${role}: wrong code refocuses first box`, (await page.evaluate(() => document.activeElement?.getAttribute("aria-label"))) === "Digit 1 of 6");
    ok(`${role}: wrong code marks boxes invalid`, (await page.locator('[aria-label="Digit 1 of 6"]').first().getAttribute("aria-invalid")) === "true");
    for (let index = 0; index < 10; index += 1) await page.keyboard.press("Tab");
    ok(`${role}: Tab cannot reach blurred content`, !(await page.evaluate(() => Boolean(document.activeElement?.closest('[aria-hidden="true"]')))));

    await page.locator('[aria-label="Digit 1 of 6"]').first().fill("262828");
    await page.waitForTimeout(150);
    ok(`${role}: unlock splash is visible`, await page.locator(".ka-dp-splash").isVisible().catch(() => false));
    await page.locator(".ka-dp-splash").waitFor({ state: "hidden", timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(300);
    ok(`${role}: correct code unlocks`, !(await gate.isVisible().catch(() => false)));
    ok(`${role}: month chips unblur`, (await page.locator("[data-month-card] span.blur-\\[3px\\]").count()) === 0);
    ok(`${role}: session remembers unlock`, (await page.evaluate(() => sessionStorage.getItem("ka-dp-ok"))) === "1");

    await months.nth(1).click();
    await page.waitForTimeout(500);
    ok(`${role}: Nov does not ask again`, !(await gate.isVisible().catch(() => false)));
    const roundLabels = await page.locator("button[data-pill-party]").filter({ hasText: /Nov$/ }).allInnerTexts();
    ok(`${role}: Nov shows six cleaned round chips`, roundLabels.includes("1 Nov") && roundLabels.includes("30 Nov") && roundLabels.includes("2–8 Nov"), roundLabels.join(", "));
    await months.nth(2).click(); await page.waitForTimeout(300);
    await months.nth(0).click(); await page.waitForTimeout(300);
    ok(`${role}: Oct and Dec also stay unlocked`, !(await gate.isVisible().catch(() => false)));

    await page.locator("[data-live-card]").click();
    await page.waitForTimeout(900);
    ok(`${role}: Live Tracker is never locked`, !(await gate.isVisible().catch(() => false)) && /Data summary/.test(await page.locator("body").innerText()));
    await page.locator("[data-social-card]").click();
    await page.waitForTimeout(900);
    ok(`${role}: Social is never locked`, !(await gate.isVisible().catch(() => false)) && /Social Media/.test(await page.locator("body").innerText()));

    const pasteContext = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    await pasteContext.addCookies([{ name: "ro_session", value: cookie(file), url: BASE, httpOnly: true, sameSite: "Strict" }]);
    const pastePage = await pasteContext.newPage();
    await pastePage.goto(`${BASE}/case-studies/karnataka?view=rd&slot=2026-12`, { waitUntil: "domcontentloaded" });
    await pastePage.waitForTimeout(1200);
    await pastePage.locator('[aria-label="Digit 1 of 6"]').first().evaluate((element) => {
      const transfer = new DataTransfer();
      transfer.setData("text/plain", "262828");
      element.dispatchEvent(new ClipboardEvent("paste", { bubbles: true, cancelable: true, clipboardData: transfer }));
    });
    await pastePage.waitForTimeout(1200);
    ok(`${role}: pasting 262828 unlocks`, (await pastePage.evaluate(() => sessionStorage.getItem("ka-dp-ok"))) === "1");
    await pasteContext.close();

    const fresh = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await fresh.addCookies([{ name: "ro_session", value: cookie(file), url: BASE, httpOnly: true, sameSite: "Strict" }]);
    const freshPage = await fresh.newPage();
    await freshPage.goto(`${BASE}/case-studies/karnataka?view=rd&slot=2026-12`, { waitUntil: "domcontentloaded" });
    await freshPage.waitForTimeout(1200);
    ok(`${role}: a new session asks again`, await freshPage.locator('[role="dialog"][aria-labelledby="ka-dp-title"]').isVisible());
    ok(`${role}: no 390 overflow while locked`, !(await freshPage.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1)));
    await fresh.close();
    await context.close();
  }
  await browser.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail) process.exitCode = 1;
}

void run().catch((error) => { console.error(error); process.exit(1); });
