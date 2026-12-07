/**
 * Server policies, locked payloads and the production account script.
 * Run: npx tsx --conditions react-server scripts/view-policy.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { sectionLocksFor } from "@/lib/view-policy";
import { emptyClientMap, partialApSocialOverview, sanitizeClientModel } from "@/lib/survey/client-policy";
import type { TnClientModel } from "@/lib/survey/tn-view-model";
import type { TnSocialOverview } from "@/lib/survey/social-types";

let pass = 0;
function check(name: string, fn: () => void) {
  try { fn(); pass += 1; console.log(`  ✓ ${name}`); }
  catch (error) { console.error(`  ✗ ${name}`); throw error; }
}

function model(): TnClientModel {
  const share = { NDA: 55.3, YSRCP: 39.4, INC: 2.1, Others: 3.2 };
  const slot = (key: string, label: string) => ({
    key, label, buttonLabel: label, n: 100, from: "1 Apr 2026", to: "30 Apr 2026",
    expected: { "Andhra Pradesh": share, Telangana: share, Karnataka: share } as Record<string, typeof share>,
    seats: { NDA: 164 },
    demoCatalog: { zone: { label: "Zone" } },
    profiles: { zone: { label: "Zone", rows: [{ g: "North", n: 100, v: [55.3, 39.4, 2.1, 3.2] }] } },
    lazyProfiles: ["zone"],
  });
  return {
    parties: ["NDA", "YSRCP", "INC", "Others"],
    regions: ["Andhra Pradesh", "Telangana"],
    actual: { "Andhra Pradesh": share, Telangana: share, Karnataka: share },
    base: { "Andhra Pradesh": share, Telangana: share },
    zonelabels: { zone: "Zone" },
    n_total: 100,
    actualSeats: { NDA: 164, YSRCP: 11 },
    actualZones: { North: { NDA: 10, YSRCP: 2 } },
    cards: [{ key: "rd", label: "Post poll", n: 100, expected: share, seats: { NDA: 164 } }],
    slots: { op: [slot("all", "All")], ex: [slot("all", "All")], rd: [slot("all", "All")] },
    swing: { sources: {
      op: [{ key: "all", label: "All", expected: { "Andhra Pradesh": share }, seats: {}, n: 100 }],
      rd: [{ key: "all", label: "All", expected: { "Andhra Pradesh": share }, seats: {}, n: 100 }],
    } },
    initialMap: { ...emptyClientMap(), acs: [{ no: 1 } as never] },
    socialMonthly: [{ month: "2026-04", label: "April", campaigns: 2, reach: 10, impressions: 20, views: 5, clicks: 1, engagements: 3 }],
    meta: { cost: "₹4,000", note: "Approx ₹37,350 crore", summary: { latestEntry: "April" } },
  };
}

console.log("\n1. Section locks");
check("full policy keeps every section", () => {
  for (const slug of ["andhra-pradesh-2024", "tamil-nadu", "telangana", "karnataka"]) {
    assert.deepEqual(sectionLocksFor(slug, "rd", "full"), { profile: false, swing: false, map: false, seats: false, social: "full" });
  }
});
check("KA client keeps Karnataka and Tamil Nadu fully open", () => {
  assert.equal(sectionLocksFor("karnataka", "rd", "ka-client").seats, false);
  const tn = sectionLocksFor("tamil-nadu", "op", "ka-client");
  assert.equal(tn.profile, false);
  assert.equal(tn.seats, false);
  assert.equal(tn.social, "full");
});
check("Tamil Nadu social view is open for ka-client", () => {
  const locks = sectionLocksFor("tamil-nadu", "social", "ka-client");
  assert.equal(locks.social, "full");
});
check("AP opinion and exit stay open but social is partial", () => {
  for (const view of ["op", "ex"]) {
    const locks = sectionLocksFor("andhra-pradesh-2024", view, "ka-client");
    assert.equal(locks.profile, false);
    assert.equal(locks.swing, false);
    assert.equal(locks.map, false);
    assert.equal(locks.seats, false);
    assert.equal(locks.social, "partial");
  }
});
check("AP post poll locks profile, swing, map and seats", () => {
  const locks = sectionLocksFor("andhra-pradesh-2024", "rd", "ka-client");
  assert.equal(locks.profile, true);
  assert.equal(locks.swing, true);
  assert.equal(locks.map, true);
  assert.equal(locks.seats, true);
  assert.equal(locks.social, "partial");
});
check("Telangana locks everything below the party cards", () => {
  const locks = sectionLocksFor("telangana", "rd", "ka-client");
  assert.equal(locks.profile, true);
  assert.equal(locks.swing, true);
  assert.equal(locks.map, true);
  assert.equal(locks.seats, true);
  assert.equal(locks.social, "locked");
});

console.log("\n2. Locked payloads");
check("AP post poll keeps party shares but drops profiles, swing, map and seats", () => {
  const next = sanitizeClientModel("andhra-pradesh-2024", model(), "rd", "ka-client");
  const rd = next.slots.rd[0];
  assert.equal(rd.expected["Andhra Pradesh"].NDA, 55.3);
  assert.deepEqual(rd.profiles, {});
  assert.deepEqual(rd.demoCatalog, {});
  assert.deepEqual(rd.seats, {});
  assert.deepEqual(rd.lazyProfiles, []);
  assert.deepEqual(next.swing.sources, {});
  assert.deepEqual(next.regions, []);
  assert.equal(next.base, undefined);
  assert.deepEqual(Object.keys(next.actual), ["Andhra Pradesh"]);
  assert.deepEqual(next.actualSeats, {});
  assert.deepEqual(next.actualZones, {});
  assert.deepEqual(next.meta, {});
  assert.equal(next.initialMap.acs.length, 0);
  assert.equal(next.slots.op[0].profiles.zone, undefined);
  assert.equal(next.slots.op[0].expected["Andhra Pradesh"].NDA, 55.3);
  assert.equal(next.cards[0].seats, undefined);
});
check("AP opinion keeps its profiles", () => {
  const next = sanitizeClientModel("andhra-pradesh-2024", model(), "op", "ka-client");
  assert.equal(next.slots.op[0].profiles.zone.rows.length, 1);
  assert.equal(next.slots.rd[0].profiles.zone.rows.length, 1);
  assert.equal(next.swing.sources.op.length, 1);
});
check("Telangana keeps only the party-card shares", () => {
  const next = sanitizeClientModel("telangana", model(), "rd", "ka-client");
  const rd = next.slots.rd[0];
  assert.equal(rd.expected.Telangana.NDA, 55.3);
  assert.deepEqual(rd.profiles, {});
  assert.deepEqual(rd.seats, {});
  assert.deepEqual(next.regions, []);
  assert.deepEqual(next.actualSeats, {});
  assert.deepEqual(next.actualZones, {});
  assert.deepEqual(next.socialMonthly, []);
  assert.deepEqual(next.swing.sources, { rd: [] });
  assert.equal(next.initialMap.acs.length, 0);
  assert.deepEqual(next.meta, {});
});
check("Tamil Nadu removes money fields and the social month data", () => {
  const next = sanitizeClientModel("tamil-nadu", model(), "op", "ka-client");
  const text = JSON.stringify(next);
  assert.ok(!text.includes("₹"));
  assert.ok(!/"cost"/.test(text));
  assert.deepEqual(next.socialMonthly, []);
  assert.equal(next.slots.op[0].profiles.zone.rows.length, 1);
});
check("the full policy payload is unchanged", () => {
  const original = model();
  const next = sanitizeClientModel("tamil-nadu", original, "op", "full");
  assert.equal(next, original);
});

console.log("\n3. AP social partial payload");
check("reach, engagement and trend stay, impressions and accounts do not", () => {
  const overview: TnSocialOverview = {
    label: "Meta ads", range: "2023 to 2026", asOf: "April 2026",
    totals: { accounts: 2, campaigns: 3, reach: 509_300_000, impressions: 999, views: 5, clicks: 6, engagements: 12 },
    accounts: [{ key: "acct-1", name: "Ad account 1", campaignCount: 3, reach: 1, impressions: 2, views: 3, clicks: 4, engagements: 5 }],
    periods: [{ key: "op", label: "Opinion poll", name: "Opinion poll", range: "April", campaigns: 3, reach: 1, impressions: 2, views: 3, clicks: 4, engagements: 5 }],
    monthly: [{ month: "2026-04", label: "April", campaigns: 3, reach: 509_300_000, impressions: 999, views: 5, clicks: 6, engagements: 12 }],
  };
  const next = partialApSocialOverview(overview);
  const text = JSON.stringify(next);
  assert.equal(next.totals.reach, 509_300_000);
  assert.equal(next.totals.engagements, 12);
  assert.equal(next.accounts.length, 0);
  assert.equal(next.periods.length, 0);
  assert.ok(!text.includes("impressions"));
  assert.ok(!text.includes("views"));
  assert.ok(!text.includes("clicks"));
  assert.ok(!text.includes("campaigns\":3"));
  assert.equal(next.monthly[0].reach, 509_300_000);
});

console.log("\n4. NDA and partner assets");
check("the NDA badge stacks TDP, JSP and BJP", () => {
  const badge = readFileSync("components/case-studies/tamil-nadu/party-badge.tsx", "utf8");
  for (const asset of ["/parties/tdp.png", "/parties/jsp.svg", "/parties/bjp.png"]) assert.ok(badge.includes(asset), asset);
  assert.ok(badge.includes('data-nda-stack'));
  for (const asset of ["public/parties/tdp.png", "public/parties/jsp.svg", "public/parties/bjp.png"]) assert.ok(existsSync(asset), asset);
});
check("the lock overlay meets the motion and accessibility contract", () => {
  const locked = readFileSync("components/case-studies/shared/locked-section.tsx", "utf8");
  assert.ok(locked.includes('role="note"'));
  assert.ok(locked.includes('aria-hidden'));
  assert.ok(locked.includes("blur-[14px]"));
  assert.ok(locked.includes("data-locked-section"));
  const css = readFileSync("app/globals.css", "utf8");
  assert.ok(/lock-sweep 4s/.test(css));
  assert.ok(/lock-breathe 3s/.test(css));
  assert.ok(/lock-section-reveal/.test(css));
  assert.ok(/data-tab-hidden/.test(css));
  assert.ok(/prefers-reduced-motion: reduce/.test(css));
});
check("the Pramanya lockup shows on TN, KA and TG only", () => {
  const dashboard = readFileSync("components/case-studies/tamil-nadu/tn-survey-dashboard.tsx", "utf8");
  assert.ok(dashboard.includes('/partners/pramanya.png'));
  assert.ok(dashboard.includes('config.slug !== "andhra-pradesh-2024"'));
  assert.ok(dashboard.includes('aria-label="ReachOut Analytics & Pramanya Strategy"'));
  assert.ok(existsSync("public/partners/pramanya.png"));
  assert.ok(readFileSync("public/partners/SOURCES.md", "utf8").includes("Pramanya"));
});

console.log("\n5. Production account script");
check("the user1 script has no password literal and refuses an existing user", () => {
  const script = readFileSync("scripts/create-user1.ts", "utf8");
  assert.ok(/user1/.test(script));
  assert.ok(/ka-client/.test(script));
  assert.ok(/Karnataka Client/.test(script));
  assert.ok(/already exists|existing/i.test(script));
  assert.ok(/randomBytes\(32\)/.test(script));
  assert.ok(/hash\(discarded/.test(script));
  assert.ok(!/passwordHash:\s*"!"/.test(script));
  assert.ok(!/password\s*[:=]\s*["'][^"']{8,}["']/i.test(script));
  assert.ok(!/["'][A-Za-z0-9!@#$%^&*._-]{16,}["']\s*;?\s*\/\/\s*password/i.test(script));
});

console.log(`\n${pass} passed`);
