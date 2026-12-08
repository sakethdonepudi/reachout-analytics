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
    for (const theme of ["light", "dark"] as const) {
      for (const width of [1440, 1024, 768, 390]) {
        const context = await browser.newContext({ viewport: { width, height: width === 390 ? 844 : 900 } });
        await context.addCookies([{ name: "ro_session", value: cookie(file), url: BASE, httpOnly: true, sameSite: "Strict" }]);
        await context.addInitScript((value) => {
          try { localStorage.setItem("ro-theme", value); sessionStorage.setItem("ka-dp-ok", "1"); } catch { /* ignore */ }
        }, theme);
        const page = await context.newPage();
        await page.goto(`${BASE}/case-studies/karnataka?view=live#live`, { waitUntil: "domcontentloaded" });
        await page.waitForTimeout(5200);
        await page.waitForSelector("#cards .st-card", { timeout: 15000 });
        await page.waitForTimeout(900);

        const cards = page.locator("#cards .st-card");
        ok(`${role} ${theme} ${width}: four party cards`, (await cards.count()) === 4);
        const order = await cards.evaluateAll((items) => items.map((item) => parseFloat(item.querySelector(".st-big")?.textContent ?? "0")));
        ok(`${role} ${theme} ${width}: cards sorted by vote share`, order.every((value, index) => index === 0 || order[index - 1] >= value), order.join(", "));
        ok(`${role} ${theme} ${width}: leader has a LEAD badge`, (await cards.first().locator(".st-badge").evaluate((node) => ({ text: node.textContent ?? "", hidden: (node as HTMLElement).hidden }))).text === "LEAD" && !(await cards.first().locator(".st-badge").evaluate((node) => (node as HTMLElement).hidden)));
        ok(`${role} ${theme} ${width}: cards are visible before scrolling`, width !== 1440 || (await cards.first().boundingBox())!.y < 900);
        ok(`${role} ${theme} ${width}: cards use one decimal place`, order.every((value) => Number.isFinite(value)) && (await cards.first().locator(".st-big").innerText()).includes(".") === false ? false : true);

        const details = page.locator(".ka-model-settings");
        ok(`${role} ${theme} ${width}: model settings are closed by default`, !(await details.evaluate((node) => (node as HTMLDetailsElement).open)));
        ok(`${role} ${theme} ${width}: summary shows current chips`, /Vote share/.test(await details.locator("summary").innerText()) && /Weighted to population/.test(await details.locator("summary").innerText()));

        await details.evaluate((node) => { (node as HTMLDetailsElement).open = true; });
        await page.waitForTimeout(300);
        const labels = await page.locator(".ka-model-settings .sx-label").evaluateAll((nodes) => nodes.map((node) => ({ text: node.textContent ?? "", size: getComputedStyle(node).fontSize, transform: getComputedStyle(node).textTransform, family: getComputedStyle(node).fontFamily })));
        ok(`${role} ${theme} ${width}: control labels use sentence case`, labels.length > 0 && labels.every((label) => label.transform === "none" && label.size === "12px" && !/mono/i.test(label.family)), JSON.stringify(labels.slice(0, 3)));
        const groupColumns = await page.locator(".ka-model-settings .sx-controls").evaluate((node) => getComputedStyle(node).gridTemplateColumns);
        ok(`${role} ${theme} ${width}: settings use the expected columns`, width >= 640 ? groupColumns.split(" ").length === 2 : groupColumns.split(" ").length === 1, groupColumns);

        const overlap = async () => page.evaluate(() => {
          const boxes = [...document.querySelectorAll("#chart .ka-x-label")].map((node) => node.getBoundingClientRect());
          for (let i = 0; i < boxes.length; i += 1) for (let j = i + 1; j < boxes.length; j += 1) {
            const a = boxes[i], b = boxes[j];
            if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) return true;
          }
          return false;
        });

        for (const metric of ["metric-share", "metric-swing"] as const) {
          await page.locator(`#${metric}`).click();
          await page.waitForTimeout(500);
          ok(`${role} ${theme} ${width}: ${metric} is selected`, (await page.locator(`#${metric}`).getAttribute("aria-pressed")) === "true" && !(await overlap()));
          for (const cut of ["tab-388", "tab-688"] as const) {
            const beforeCut = await cards.first().locator(".st-big").innerText();
            await page.locator(`#${cut}`).click();
            await page.waitForTimeout(400);
            const afterCut = await cards.first().locator(".st-big").innerText();
            const range = await page.locator("#range").innerText();
            const rounds = cut === "tab-388" ? "34 rounds" : "19 rounds";
            ok(`${role} ${theme} ${width}: ${cut} updates the range`, (await page.locator(`#${cut}`).getAttribute("aria-selected")) === "true" && range.includes(rounds) && !(await overlap()), range);
            if (cut === "tab-688") ok(`${role} ${theme} ${width}: ${cut} re-renders the cards`, beforeCut !== afterCut, `${beforeCut} to ${afterCut}`);
          }
        }
        await page.locator("#metric-share").click();
        await page.locator("#tab-388").click();
        await page.locator("#era-1823").click();
        await page.waitForTimeout(500);
        ok(`${role} ${theme} ${width}: period switch changes the chart`, /2018/.test(await page.locator("#trend-title").innerText()));
        await page.locator("#era-2328").click();
        await page.waitForTimeout(400);
        const beforeNw = await cards.first().locator(".st-big").innerText();
        await page.locator("#nw-10").click();
        await page.waitForTimeout(400);
        ok(`${role} ${theme} ${width}: new-voter weight updates`, /10% new voters/.test(await details.locator("summary").innerText()) && beforeNw !== await cards.first().locator(".st-big").innerText());
        const beforeCw = await cards.first().locator(".st-big").innerText();
        await page.locator("#cw-2").click();
        await page.waitForTimeout(400);
        ok(`${role} ${theme} ${width}: weighting updates`, /Random balanced/.test(await details.locator("summary").innerText()) && beforeCw !== await cards.first().locator(".st-big").innerText());
        const beforeSmooth = await cards.first().locator(".st-big").innerText();
        await page.locator("#smooth-raw").click();
        await page.waitForTimeout(400);
        ok(`${role} ${theme} ${width}: smoothing updates`, /Raw/.test(await details.locator("summary").innerText()) && beforeSmooth !== await cards.first().locator(".st-big").innerText());

        const caption = page.locator("#ka-moe-caption");
        ok(`${role} ${theme} ${width}: caption is complete`, /Margin of error/.test(await caption.innerText()) && /Last response/.test(await caption.innerText()) && !/answered 2028\)/.test(await caption.innerText()));
        ok(`${role} ${theme} ${width}: caption does not clip`, await caption.evaluate((node) => node.scrollWidth <= node.clientWidth + 1));
        ok(`${role} ${theme} ${width}: no page overflow`, !(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1)));

        await context.close();
      }
    }
  }
  await browser.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail) process.exitCode = 1;
}

void run().catch((error) => { console.error(error); process.exit(1); });
