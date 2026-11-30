/**
 * KA/TG cleanup checks against a running local server.
 *
 *   E2E_BASE_URL=http://localhost:3103 npx tsx tests/e2e/ka-tg-cleanup.spec.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium } from "playwright-core";

const BASE = process.env.E2E_BASE_URL || "http://localhost:3103";
const cookie = readFileSync(".context/client-cookie.txt", "utf8").trim().split("=").slice(1).join("=");
let pass = 0;
const check = async (name: string, fn: () => void | Promise<void>) => { await fn(); pass += 1; console.log(`  ✓ ${name}`); };

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" });
  for (const slug of ["karnataka", "telangana"]) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await context.addCookies([{ name: "ro_session", value: cookie, url: BASE, httpOnly: true, sameSite: "Strict" }]);
    const page = await context.newPage();
    await page.goto(`${BASE}/case-studies/${slug}?slot=2026-10`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(800);

    await check(`${slug}: period rail has no response counts`, async () => {
      const text = await page.locator(".period-rail").innerText();
      assert.ok(!/responses/i.test(text));
    });
    await check(`${slug}: month labels are clean`, async () => {
      const text = await page.locator(".period-rail").innerText();
      assert.ok(!/\(till date\)|1[–-]28 Nov/i.test(text));
      assert.match(text, /Nov 2026/);
    });
    await check(`${slug}: header has no subline`, async () => {
      const text = await page.locator(".live-header").innerText();
      assert.ok(!/unique responses|with a 2028 vote|27 Oct 2026 to|17 Jul 2026 to/i.test(text));
    });
    await page.locator('[data-period-card="rd"]').click();
    await page.waitForTimeout(500);
    await check(`${slug}: Opinion poll opens the newest month`, async () => {
      assert.match(page.url(), /slot=2026-11/);
      const selected = await page.locator('[data-month-card][aria-pressed="true"]').innerText();
      assert.match(selected, /Nov 2026/);
      const one = await page.locator('[data-period-card][aria-pressed="true"], [data-month-card][aria-pressed="true"], [data-social-card][aria-pressed="true"]').count();
      assert.equal(one, 1);
    });
    await check(`${slug}: headings use the clean month label`, async () => {
      const text = await page.locator("body").innerText();
      assert.ok(!text.includes("Nov 2026 (till date)"));
    });
    if (slug === "karnataka") {
      const height = await page.evaluate(() => document.body.scrollHeight);
      for (let y = 0; y < height; y += 600) { await page.evaluate((value) => window.scrollTo(0, value), y); await page.waitForTimeout(60); }
      await page.waitForTimeout(300);
      await check("Karnataka: summary follows Seats by region", async () => {
        const order = await page.evaluate(() => {
          const headings = [...document.querySelectorAll("h2")].map((el) => el.textContent?.trim() ?? "");
          return { seats: headings.findIndex((text) => text.startsWith("Seats by region")), summary: headings.findIndex((text) => text === "Data & projection summary") };
        });
        assert.ok(order.seats >= 0 && order.summary > order.seats, JSON.stringify(order));
      });
    }
    await context.close();
  }
  await browser.close();
  console.log(`\nKA/TG CLEANUP ${pass} passed`);
})().catch((error) => { console.error(error); process.exit(1); });
