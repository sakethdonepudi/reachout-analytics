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
      for (const width of [1440, 390]) {
        const context = await browser.newContext({ viewport: { width, height: width === 390 ? 844 : 1000 } });
        await context.addCookies([{ name: "ro_session", value: cookie(file), url: BASE, httpOnly: true, sameSite: "Strict" }]);
        await context.addInitScript((value) => {
          try { localStorage.setItem("ro-theme", value); sessionStorage.setItem("ka-dp-ok", "1"); } catch { /* ignore */ }
        }, theme);
        const page = await context.newPage();
        await page.goto(`${BASE}/case-studies/karnataka?view=live#summary`, { waitUntil: "domcontentloaded" });
        await page.waitForTimeout(5200);
        await page.locator("#ds-age-sec").scrollIntoViewIfNeeded();
        await page.waitForTimeout(1400);
        const text = await page.locator(".ka-tracker-host").innerText();
        ok(`${role} ${theme} ${width}: tracker copy has no em dash`, !text.includes("—"));
        ok(`${role} ${theme} ${width}: Age and Community legends`, /AGE/i.test(await page.locator("#ds-age-leg").innerText()) && /COMMUNITY/i.test(await page.locator("#ds-age-leg").innerText()));
        ok(`${role} ${theme} ${width}: zero-answer sample rows hidden`, !(await page.locator("#ds-age-trees .ka-leaf text").allInnerTexts()).some((line) => / · 0$/.test(line)));

        const ageFills = await page.evaluate<Array<{ fill: string; inks: string[] }>>(`(() => {
          return Array.from(document.querySelectorAll("#ds-age-trees .ka-age")).map((group) => {
            const rect = group.querySelector("rect");
            const texts = group.querySelectorAll("text");
            return { fill: rect ? getComputedStyle(rect).fill : "", inks: Array.from(texts).map((node) => getComputedStyle(node).fill) };
          });
        })()`);
        const luminance = (rgb: string) => {
          const parts = (rgb.match(/[\d.]+/g) || []).slice(0, 3).map(Number);
          const f = (value: number) => { const c = value / 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
          return 0.2126 * f(parts[0] || 0) + 0.7152 * f(parts[1] || 0) + 0.0722 * f(parts[2] || 0);
        };
        const contrast = ageFills.flatMap((age) => age.inks.map((ink) => {
          const l1 = luminance(age.fill), l2 = luminance(ink);
          return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
        }));
        ok(`${role} ${theme} ${width}: every age label is at least 4.5:1`, contrast.length > 0 && contrast.every((ratio) => ratio >= 4.5), contrast.map((value) => value.toFixed(2)).join(", "));

        const layout = await page.evaluate<{ treeWidths: number[]; treeTops: number[]; ageOverlap: boolean; clipped: boolean; usesHeight: boolean; leafCount: number }>(`(() => {
          const trees = Array.from(document.querySelectorAll("#ds-age-trees .sf-tree")).map((tree) => tree.getBoundingClientRect());
          const ages = Array.from(document.querySelectorAll("#ds-age-trees .ka-age rect")).map((rect) => rect.getBoundingClientRect());
          const leaves = Array.from(document.querySelectorAll("#ds-age-trees .ka-leaf")).map((leaf) => leaf.getBoundingClientRect());
          const boxes = Array.from(document.querySelectorAll("#ds-age-trees svg")).map((svg) => ({ height: svg.viewBox.baseVal.height, rect: svg.getBoundingClientRect() }));
          let ageOverlap = false;
          for (let i = 0; i < ages.length; i += 1) for (let j = i + 1; j < ages.length; j += 1) {
            const a = ages[i], b = ages[j];
            if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) ageOverlap = true;
          }
          const clipped = Array.from(document.querySelectorAll("#ds-age-trees .ka-leaf")).some((leaf) => {
            const svg = leaf.closest("svg");
            return svg ? leaf.getBoundingClientRect().bottom > svg.getBoundingClientRect().bottom + 1 : false;
          });
          return { treeWidths: trees.map((tree) => Math.round(tree.width)), treeTops: trees.map((tree) => Math.round(tree.top)), ageOverlap, clipped, usesHeight: boxes.every((box) => box.height > 0), leafCount: leaves.length };
        })()`);
        ok(`${role} ${theme} ${width}: age blocks do not overlap`, !layout.ageOverlap);
        ok(`${role} ${theme} ${width}: SVG height contains the rows`, !layout.clipped && layout.usesHeight);
        if (width === 1440) ok(`${role} ${theme}: trees are side by side with equal widths`, layout.treeWidths.length === 2 && Math.abs(layout.treeWidths[0] - layout.treeWidths[1]) <= 1 && layout.treeTops[0] === layout.treeTops[1]);
        else ok(`${role} ${theme}: trees stack`, layout.treeTops.length === 2 && layout.treeTops[1] > layout.treeTops[0]);

        const sample = page.locator("#ds-age-trees .sf-tree").first();
        const openHeight = await sample.locator("svg").evaluate((svg) => (svg as SVGSVGElement).viewBox.baseVal.height);
        for (let index = 0; index < 5; index += 1) {
          await sample.locator(".ka-age").nth(index).evaluate((node) => node.dispatchEvent(new MouseEvent("click", { bubbles: true })));
          await page.waitForTimeout(300);
        }
        await page.waitForTimeout(700);
        const foldedHeight = await sample.locator("svg").evaluate((svg) => (svg as SVGSVGElement).viewBox.baseVal.height);
        ok(`${role} ${theme} ${width}: folding ages compacts the tree`, foldedHeight < openHeight);

        await sample.locator(".ka-age").last().evaluate((node) => node.dispatchEvent(new MouseEvent("click", { bubbles: true })));
        await page.waitForTimeout(800);
        const ngText = await sample.innerText();
        ok(`${role} ${theme} ${width}: Not given opens as its own block`, /Not given/.test(ngText) && /Lingayat|Vokkaliga|Kuruba|Brahmin/.test(ngText));
        await context.close();
      }
    }
  }
  await browser.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail) process.exitCode = 1;
}

void run().catch((error) => { console.error(error); process.exit(1); });
