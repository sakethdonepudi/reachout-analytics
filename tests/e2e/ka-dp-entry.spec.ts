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
    for (const width of [1440, 390]) {
      const context = await browser.newContext({ viewport: { width, height: width === 390 ? 844 : 1000 } });
      await context.addCookies([{ name: "ro_session", value: cookie(file), url: BASE, httpOnly: true, sameSite: "Strict" }]);
      const page = await context.newPage();
      const gate = page.locator('[role="dialog"][aria-labelledby="ka-dp-title"]');

      await page.goto(`${BASE}/case-studies/karnataka`, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(5200);
      ok(`${role} ${width}: default landing is the Live Tracker`, (await page.locator("[data-live-card]").getAttribute("aria-pressed")) === "true" && /Karnataka 2028 · Live Tracker/.test(await page.locator("body").innerText()));
      ok(`${role} ${width}: landing has no PIN`, !(await gate.isVisible().catch(() => false)));
      ok(`${role} ${width}: landing has no horizontal overflow`, !(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1)));

      await page.locator("[data-social-card]").click();
      await page.waitForTimeout(1400);
      ok(`${role} ${width}: Social opens without a PIN`, !(await gate.isVisible().catch(() => false)) && /Social Media Dissemination/.test(await page.locator("body").innerText()));

      await page.locator("[data-period-card='rd']").click();
      await page.waitForTimeout(1000);
      ok(`${role} ${width}: DP card opens the inline PIN`, await gate.isVisible());
      ok(`${role} ${width}: PIN sits inside the DP area`, (await page.evaluate(() => Boolean(document.querySelector('[role="dialog"][aria-labelledby="ka-dp-title"]')?.closest(".ka-dp-reference, .relative")))));

      await page.locator("[data-social-card]").click();
      await page.waitForTimeout(1200);
      ok(`${role} ${width}: rail stays usable while the PIN shows`, !(await gate.isVisible().catch(() => false)) && /Social Media Dissemination/.test(await page.locator("body").innerText()));
      await context.close();
    }
  }
  await browser.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail) process.exitCode = 1;
}

void run().catch((error) => { console.error(error); process.exit(1); });
