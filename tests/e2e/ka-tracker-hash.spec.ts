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
    await context.addInitScript(() => { try { sessionStorage.setItem("ka-dp-ok", "1"); } catch { /* ignore */ } });
    for (const [hash, expected] of [["#summary", "Data summary"], ["#live", "Live dashboard"], ["#strat", "Stratified"], ["#junk", "Data summary"]] as const) {
      const page = await context.newPage();
      await page.goto(`${BASE}/case-studies/karnataka?view=live${hash}`, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(5200);
      const body = await page.locator("body").innerText();
      ok(`${role} ${hash}: no error boundary`, !body.includes("Something went wrong"));
      ok(`${role} ${hash}: ${expected} opens`, (await page.locator(".ka-live-tabs button[aria-selected=true]").innerText()) === expected);
      ok(`${role} ${hash}: exactly one visible tab bar`, (await page.locator(".ka-live-tabs").count()) === 1 && (await page.locator(".vw-tabs:visible").count()) === 0);
      await page.close();
    }
    const page = await context.newPage();
    await page.goto(`${BASE}/case-studies/karnataka?view=live`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(5200);
    for (const label of ["Live dashboard", "Stratified", "Data summary"]) {
      await page.locator(".ka-live-tabs button").filter({ hasText: label }).click();
      await page.waitForTimeout(700);
      await page.reload({ waitUntil: "domcontentloaded" });
      await page.waitForTimeout(5000);
      const selected = await page.locator(".ka-live-tabs button[aria-selected=true]").innerText();
      ok(`${role} refresh after ${label}`, selected === label && !(await page.locator("body").innerText()).includes("Something went wrong"), selected);
    }
    await context.close();
  }
  await browser.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail) process.exitCode = 1;
}

void run().catch((error) => { console.error(error); process.exit(1); });
