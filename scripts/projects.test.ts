/**
 * Projects rename, partner lockup, period card scale and the pramanya account.
 * Run: npx tsx --conditions react-server scripts/projects.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

let pass = 0;
function check(name: string, fn: () => void) {
  try { fn(); pass += 1; console.log(`  ✓ ${name}`); }
  catch (error) { console.error(`  ✗ ${name}`); throw error; }
}

function filesUnder(root: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(root)) {
    const path = join(root, entry);
    const stat = statSync(path);
    if (stat.isDirectory()) out.push(...filesUnder(path));
    else if (/\.(ts|tsx|css|md)$/.test(entry)) out.push(path);
  }
  return out;
}

const uiFiles = [...filesUnder("app"), ...filesUnder("components"), ...filesUnder("lib")];
const read = (path: string) => readFileSync(path, "utf8");

console.log("\n1. Projects and predictions rename");
check("no client-visible source string says case study", () => {
  const hits = uiFiles.filter((path) => /case stud/i.test(read(path)));
  assert.deepEqual(hits, []);
});
check("the primary navigation uses the new label", () => {
  const nav = read("lib/nav.ts");
  assert.ok(nav.includes('"Projects & Predictions"'));
  assert.ok(!/Case Studies/.test(nav));
});
check("the list page title and heading use the new label", () => {
  const page = read("app/case-studies/page.tsx");
  assert.ok(page.includes('title: "Projects & Predictions | ReachOut Analytics"'));
  assert.ok(page.includes('title="Projects & Predictions"'));
});
check("back links use the new label", () => {
  for (const path of [
    "app/case-studies/andhra-pradesh-2024/page.tsx",
    "app/case-studies/karnataka/page.tsx",
    "app/case-studies/tamil-nadu/page.tsx",
    "app/case-studies/telangana/page.tsx",
    "components/case-studies/tamil-nadu/tn-survey-dashboard.tsx",
  ]) {
    assert.ok(read(path).includes("Back to Projects & Predictions"), path);
  }
});

console.log("\n2. Partner lockup");
check("TN, KA and TG show the lockup and AP does not", () => {
  const dashboard = read("components/case-studies/tamil-nadu/tn-survey-dashboard.tsx");
  assert.ok(dashboard.includes('config.slug !== "andhra-pradesh-2024"'));
  assert.ok(dashboard.includes('aria-label="ReachOut Analytics & Pramanya Strategy"'));
  assert.ok(dashboard.includes("data-partner-lockup"));
  assert.ok(dashboard.includes("/partners/pramanya.png"));
  assert.ok(dashboard.includes(">&amp;</span>"));
  assert.ok(!dashboard.includes("in association with"));
});
check("the lockup is 60 to 72px tall and full width at 390", () => {
  const dashboard = read("components/case-studies/tamil-nadu/tn-survey-dashboard.tsx");
  const start = dashboard.indexOf("data-partner-lockup");
  const block = dashboard.slice(start, start + 1800);
  assert.ok(block.includes("min-h-[60px]"));
  assert.ok(block.includes("min-[900px]:min-h-[72px]"));
  assert.ok(block.includes("w-full"));
  assert.ok(block.includes("flex-wrap"));
  assert.ok(block.includes("h-[34px]"));
});

console.log("\n3. Period cards");
check("cards are 104px tall and titles are 17px bold", () => {
  const dashboard = read("components/case-studies/tamil-nadu/tn-survey-dashboard.tsx");
  const locked = read("components/case-studies/shared/locked-section.tsx");
  const css = read("app/globals.css");
  assert.ok(dashboard.includes("min-h-[104px]"));
  assert.ok(dashboard.includes("text-[17px] font-bold"));
  assert.ok(locked.includes("min-h-[104px]"));
  assert.ok(locked.includes("text-[17px] font-bold"));
  assert.ok(/\.tn-period-card \{\n  min-height: 104px;/.test(css));
});
check("share chips, counts and seats use the larger scale", () => {
  const dashboard = read("components/case-studies/tamil-nadu/tn-survey-dashboard.tsx");
  assert.ok(dashboard.includes("text-[14.5px]"));
  assert.ok(dashboard.includes('<PartyBadge party={party} size={18} />'));
  assert.ok(dashboard.includes("text-[13px] font-medium"));
  assert.ok(dashboard.includes("text-[13.5px] tabular-nums"));
  assert.ok(dashboard.includes('className="font-semibold text-[color:var(--theme-text-3)]"'));
});
check("the social card uses the short subline and 22px icons", () => {
  const dashboard = read("components/case-studies/tamil-nadu/tn-survey-dashboard.tsx");
  assert.ok(dashboard.includes('subtitle="Reach & engagement"'));
  assert.ok(dashboard.includes("SocialCluster iconSize={22} tileSize={24}"));
  assert.ok(dashboard.includes("icons={<SocialCluster iconSize={22} tileSize={24} columns={2} />}"));
  assert.ok(dashboard.includes('data-social-subtitle className="mt-1 text-[12.5px] font-medium text-[color:var(--theme-text-3)]">Reach & engagement'));
  assert.ok(!dashboard.includes("Ad campaigns · reach & engagement"));
});

console.log("\n4. The pramanya account script");
check("pramanya uses the same safe one-off pattern", () => {
  const script = read("scripts/create-pramanya.ts");
  assert.ok(/const USERNAME = "pramanya"/.test(script));
  assert.ok(/const DISPLAY_NAME = "Pramanya Strategy"/.test(script));
  assert.ok(/const POLICY = "ka-client"/.test(script));
  assert.ok(/already exists|existing/i.test(script));
  assert.ok(/randomBytes\(32\)/.test(script));
  assert.ok(/hash\(discarded/.test(script));
  assert.ok(!/password\s*[:=]\s*["'][^"']{8,}["']/i.test(script));
});

console.log("\n5. Follow-up: TN social and the NDA stack");
check("TN social is open for ka-client and stripped in the DTO", () => {
  const policy = read("lib/view-policy.ts");
  assert.ok(policy.includes('if (slug === "tamil-nadu") return UNLOCKED;'));
  const route = read("app/api/survey/social/route.ts");
  assert.ok(route.includes('if (locks.social === "locked") return forbidden'));
  const dto = read("lib/survey/tn-view-dto.ts");
  assert.ok(dto.includes("return owner ? result : stripMoney(result, { words: true });"));
});
check("NDA is three white plates with context sizes", () => {
  const badge = read("components/case-studies/tamil-nadu/party-badge.tsx");
  assert.ok(badge.includes('aria-label="NDA (TDP, JSP, BJP)"'));
  assert.ok(badge.includes('title={title ?? "NDA (TDP, JSP, BJP)"}'));
  assert.ok(badge.includes('data-nda-stack="true"'));
  assert.ok(badge.includes('background: "#ffffff"'));
  assert.ok(badge.includes("const plate = card ? 26 : px"));
  assert.ok(badge.includes("const overlap = card ? 8 : px >= 20 ? 6 : 5"));
  for (const asset of ["/parties/tdp.png", "/parties/jsp.svg", "/parties/bjp.png"]) assert.ok(badge.includes(asset), asset);
});
check("target prefetch, instant panel and policy-safe view prefetch are wired", () => {
  const dashboard = read("components/case-studies/tamil-nadu/tn-survey-dashboard.tsx");
  const social = read("components/case-studies/tamil-nadu/tn-social-media.tsx");
  assert.ok(dashboard.includes("prefetchSocialFilter"));
  assert.ok(dashboard.includes("onPrefetchTarget"));
  assert.ok(dashboard.includes("sectionLocksFor(config.slug, key, policy).map"));
  assert.ok(social.includes("provisionalFilter"));
  assert.ok(social.includes("data-target-panel"));
  assert.ok(social.includes("data-campaign-row"));
  assert.ok(social.includes("LoadingRows"));
});

check("chips and legends use the requested plate sizes", () => {
  const dashboard = read("components/case-studies/tamil-nadu/tn-survey-dashboard.tsx");
  assert.ok(dashboard.includes("<PartyBadge party={party} size={20} />\n          <span>{partyLabel(party)}</span>"));
  assert.ok(dashboard.includes("inline-flex items-center gap-1.5\"><PartyBadge party={party} size={16} />"));
});

console.log(`\n${pass} passed`);
