/**
 * KA dashboard parser, tracker chunks and presentation cleanup.
 * Run: npx tsx --conditions react-server scripts/ka-tracker.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseSurveyHtml, parseSurveyUpload } from "@/lib/survey/parse";
import { kaClientModel } from "@/lib/survey/ka-view-dto";
import { trackerTabData } from "@/lib/survey/ka-tracker-view";
import type { SurveyData } from "@/lib/survey/types";
import { gzipSync } from "node:zlib";
import { gunzipSurveyUpload, uploadWarning } from "@/lib/survey/upload-body";
import { isKaDpCode } from "@/lib/ka/dp-code";

let pass = 0;
function check(name: string, fn: () => void) {
  try { fn(); pass += 1; console.log(`  ✓ ${name}`); }
  catch (error) { console.error(`  ✗ ${name}`); throw error; }
}

const share = { INC: 40, BJP: 35, JDS: 15, Others: 10 };
const sub = (label: string) => ({ label, n: 10, expected: { Karnataka: share }, seats: { INC: 1 } });
const main = {
  parties: ["INC", "BJP", "JDS", "Others"],
  regions: ["Karnataka"],
  periods: {
    rd: {
      label: "Karnataka 2028", n: 100, from: "27 Oct 2026", to: "5 Dec 2026",
      expected: { Karnataka: share }, seats: { INC: 100, BJP: 80, JDS: 40, Others: 4 }, demo: {},
      months: {
        "2026-10": { label: "Oct 2026", n: 30, expected: { Karnataka: share }, seats: {}, demo: {} },
        "2026-11": { label: "Nov 2026", n: 50, expected: { Karnataka: share }, seats: {}, demo: {}, sub: {
          "2026-10-26": sub("01–01 Nov"), "2026-11-02": sub("02–08 Nov"), "2026-11-09": sub("09–15 Nov"),
          "2026-11-16": sub("16–22 Nov"), "2026-11-23": sub("23–29 Nov"), "2026-11-30": sub("30–30 Nov"),
        } },
        "2026-12": { label: "Dec 2026 (till date)", n: 20, expected: { Karnataka: share }, seats: {}, demo: {} },
      },
    },
  },
  actual: { Karnataka: share },
  ads: {
    label: "Meta ads", range: "Oct to Dec 2026",
    total: { n: 1, reach: 915940, impr: 2318176, eng: 138850 },
    accounts: [{ acct: "a1", acct_name: "Secret Business", n: 1, reach: 915940, impr: 2318176, eng: 138850 }],
    camps: { a1: [{ id: "120210000000001", name: "WPForms 19354 survey", per: "Live", st: "Active", start: "2026-10-27", reach: 915940, impr: 2318176, clicks: 138850, eng: 0, spend: 12345 }] },
    periods: {},
  },
  n_total: 100,
  meta: {},
  geo: {},
};

const tracker = {
  rounds: [{ cut: "388@8@2", round: 1, to_dt: "2026-10-28 05:17", samples: 388, neff: 328, BJP: 36.78, INC: 40.92, JDS: 14.08, Others: 8.21, moe: 5.41, lead: "INC", rawlead: "BJP" }],
  series: [{ cut: "388@8@2", round: 1, party: "BJP", value: 36.78, swing: 0.78, flag: true, value_7: 36.78, swing_7: 0.78, value_14: 36.78, swing_14: 0.78, value_30: 36.78, swing_30: 0.78, value_91: 36.78, swing_91: 0.78 }],
  strip: [{ cut: "388@8@2", latest_rounds_cum: 1, latest_n_cum: 328, moe_latest_cum: 5.41, to_dt: "2026-10-28 05:17" }],
  segments: [{ type: "caste", name: "Vokkaliga", within: "all", samples: 10, answered_2028: 10, BJP: 35, INC: 40, JDS: 15, Others: 10, lead: "INC" }, { type: "age", name: "18–25", within: "all", samples: 10, answered_2028: 10, BJP: 35, INC: 40, JDS: 15, Others: 10, lead: "INC" }],
  cm: [{ group: "all", name: "All respondents", n: 10, "H. D. Kumaraswamy": 43.9 }],
  cm_w: [{ group: "all", name: "All respondents", n: 10, neff: 5, "H. D. Kumaraswamy": 33.9, "n_H. D. Kumaraswamy": 4 }],
  issues: [{ group: "all", name: "All respondents", n: 10, "Price rise": 68.37 }],
  points: [{ unit: "day", label: "27 Oct 2026", n: 10, BJP: 39.49, INC: 38.26, JDS: 15.05, Others: 7.19 }],
  boxstats: [{ unit: "day", party: "BJP", n: 1, min: 39.49, q1: 39.49, median: 39.49, q3: 39.49, max: 39.49, outliers: 1 }],
  history: [{ party: "BJP", share_2013: 19.89, share_2018: 36.35, share_2023: 36, real_swing: -0.35 }],
  caste_comp: [{ caste: "Vokkaliga", samples: 10, share: 72.41, pop_share: 10.31 }],
  trans: [{ from: "BJP", n: 10, BJP: 93.24, INC: 1.47, JDS: 4.87, Others: 0.42 }],
  overall: { samples: 100, answered_2028: 90, BJP: 35, INC: 40, JDS: 15, Others: 10, moe: 0.95 },
  overall_w: { samples: 100, answered_2028: 90, BJP: 35, INC: 40, JDS: 15, Others: 10, moe: 1.8 },
  profile: { responses: 100, answered_2028: 90, answered_2023: 80, both: 70, cm_answered: 60 },
  balanced: { full: { BJP: 37.8, INC: 38.3, JDS: 16, Others: 7.9, composition: { Vokkaliga: 10 } }, vok: { BJP: 37.8, INC: 38.3, JDS: 16, Others: 7.9 } },
  rs: { cuts: {} },
  strat: { ages: ["18–25"], castes: ["Vokkaliga"], age_share: { "18–25": 12.9 }, caste_share: { Vokkaliga: 10.31 }, cells: [{ a: "18–25", c: "Vokkaliga", n: 10, pop: 1.3, m28_BJP: 35, m28_INC: 40, m28_JDS: 15, m28_Others: 10 }] },
  ads: { reach: 915940, impressions: 2318176, link_clicks: 138850, campaign: "WPForms 19354", business: "Secret", status: "Active" },
};

const cmSection = `<section class="card" id="kacm"><h2>CM</h2><table><thead><tr><th>Candidate</th><th>All 10 answers</th><th>Dec 2026 5 answers</th></tr></thead><tbody><tr><td>H. D. Kumaraswamy</td><td><b>33.9%</b><br><small>sample 43.9%</small></td><td><b>35.0%</b><br><small>sample 44.2%</small></td></tr></tbody></table><div class="xs cmp" data-f="v28"><table><thead><tr><th>Group</th><th>Answers</th><th>HDK</th><th>BYV</th></tr></thead><tbody><tr><td>All respondents</td><td>10</td><td>33.9%</td><td>22.1%</td></tr></tbody></table></div><button class="tab cmf" data-f="v28">2028 vote</button></section>`;

const srcdoc = `<script>const DATA=${JSON.stringify(tracker)};</script>`.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const html = `<!doctype html><html><head><title>Karnataka</title></head><body>${cmSection}<section id="livesec"><iframe id="liveframe" srcdoc="${srcdoc}"></iframe></section><script>window.KA=(()=>{})("Karnataka", ${JSON.stringify(main)});</script></body></html>`;
const htmlWithStyle = html.replace('srcdoc="', 'srcdoc="').replace('></iframe>', '" style="width:100%"></iframe>');

const data = parseSurveyHtml(html, "karnataka") as SurveyData;

console.log("\n1. Parser");
check("parses the main KA payload, CM tables and escaped tracker DATA", () => {
  assert.ok(data.periods.rd);
  assert.equal(data.n_total, 100);
  assert.ok(data.tracker);
  assert.equal(data.tracker?.rounds.length, 1);
  const cm = (data.meta as Record<string, unknown>).cm as Record<string, unknown>;
  assert.ok(cm);
  assert.ok((cm.periods as Record<string, unknown>).rows);
  assert.ok((cm.factors as Record<string, unknown>).v28);
});
check("srcdoc parsing also works when the iframe has a style attribute", () => {
  const upload = parseSurveyUpload(htmlWithStyle, "karnataka");
  assert.ok(upload.tracker);
  assert.equal(upload.tracker?.rounds.length, 1);
});
check("owner upload accepts the synthetic fixture", () => {
  const upload = parseSurveyUpload(html, "karnataka");
  assert.ok(upload.tracker);
});
check("gzip upload round-trips the original HTML", () => {
  const original = Buffer.from(html, "utf8");
  assert.deepEqual(gunzipSurveyUpload(gzipSync(original)), original);
});
check("the 15 MB cap applies after gunzip", () => {
  const bomb = gzipSync(Buffer.alloc(15 * 1024 * 1024 + 1, 32));
  assert.throws(() => gunzipSurveyUpload(bomb), /15 MB|larger|Cannot create/i);
});
check("an upload without tracker data returns the warning", () => {
  const plain = parseSurveyHtml(html.replace(/<section id="livesec">[\s\S]*?<\/section>/, ""), "karnataka");
  assert.equal(plain.tracker, undefined);
  assert.equal(uploadWarning("karnataka", plain), "Uploaded, but the Live Tracker data was not found.");
  assert.equal(uploadWarning("telangana", plain), undefined);
});
check("Nov has six cleaned round chips", () => {
  const model = kaClientModel(data, "rd", "2026-12");
  const buttons = model.slots.rd.filter((slot) => slot.subKey).map((slot) => slot.buttonLabel);
  assert.deepEqual(buttons, ["1 Nov", "2–8 Nov", "9–15 Nov", "16–22 Nov", "23–29 Nov", "30 Nov"]);
});
check("Dec is the newest month and labels never say till date", () => {
  const model = kaClientModel(data, "rd", "2026-12");
  assert.equal(model.slots.rd.find((slot) => slot.key === "2026-12")?.buttonLabel, "Dec 2026");
  assert.ok(!JSON.stringify(model.cards).includes("till date"));
});

console.log("\n2. Tracker chunks");
check("live chunk is limited to the live tab", () => {
  const payload = trackerTabData(data, "live", false);
  assert.ok(payload);
  const text = JSON.stringify(payload);
  assert.ok(text.includes("rounds"));
  assert.ok(!text.includes('"strat"'));
  assert.ok(!text.includes('"cm_w"'));
});
check("tracker ads keep funnel totals but no money or business names", () => {
  const payload = trackerTabData(data, "summary", false) as Record<string, unknown>;
  const ads = payload.ads as Record<string, unknown>;
  assert.equal(ads.reach, 915940);
  assert.equal(ads.impressions, 2318176);
  assert.equal(ads.link_clicks, 138850);
  assert.equal(ads.business, undefined);
  const text = JSON.stringify(payload);
  assert.ok(!/WPForms|Ads Manager|Secret Business|ceo|12345|spend|cost/i.test(text));
  assert.ok(!text.includes("₹"));
});
check("the DP code check is server-side and exact", () => {
  assert.equal(isKaDpCode("262828"), true);
  assert.equal(isKaDpCode("262827"), false);
  assert.equal(isKaDpCode(262828), false);
});
check("summary and strat keep their own aggregates", () => {
  const summary = trackerTabData(data, "summary", false) as Record<string, unknown>;
  const strat = trackerTabData(data, "strat", false) as Record<string, unknown>;
  assert.ok(summary.cm_w);
  assert.ok(strat.strat);
  assert.ok(!JSON.stringify(summary).includes('"rs"'));
});
check("the tracker uses the reference rendering core without an iframe or CDN", () => {
  const wrapper = readFileSync("components/case-studies/karnataka/ka-tracker.tsx", "utf8");
  const runtime = readFileSync("components/case-studies/karnataka/ka-tracker/ka-tracker-mount.ts", "utf8");
  const shell = readFileSync("components/case-studies/karnataka/ka-tracker/ka-tracker-shell.ts", "utf8");
  assert.ok(runtime.includes("2013"));
  assert.ok(runtime.includes("2028"));
  assert.ok(!/iframe|srcdoc|cdnjs|cdn\.jsdelivr|@font-face|Anthropic Sans/i.test(wrapper + runtime + shell));
  assert.ok(!wrapper.includes("new Function"));
});

console.log("\n3. Copy and safety");
check("removed KA copy is absent", () => {
  const files = [
    "components/case-studies/karnataka/ka-tracker.tsx",
    "components/case-studies/karnataka/ka-cm-preference.tsx",
    "components/case-studies/karnataka/ka-dp-gate.tsx",
    "components/case-studies/karnataka/ka-tracker/ka-tracker-shell.ts",
    "components/case-studies/tamil-nadu/tn-survey-dashboard.tsx",
    "lib/survey/ka-view-dto.ts",
  ];
  const text = files.map((file) => readFileSync(file, "utf8")).join("\n");
  for (const banned of ["Showing Dissemination Plan", "13,128 unique respondents", "Majority 113 of 224", "Method & caveats", "AP method", "Present", "Toggle dark", "Meta campaigns run to collect", "Karnataka ad campaigns", "Reachout Ads Desk"]) assert.ok(!text.includes(banned), banned);
  assert.ok(!text.includes("Ads Manager"));
});
check("there is no admin or user password hash literal", () => {
  const files = ["app", "components", "lib", "scripts"];
  const walk = (root: string): string[] => {
    const out: string[] = [];
    for (const entry of require("node:fs").readdirSync(root)) {
      const path = `${root}/${entry}`;
      const stat = require("node:fs").statSync(path);
      if (stat.isDirectory()) out.push(...walk(path));
      else if (/\.(ts|tsx)$/.test(entry)) out.push(path);
    }
    return out;
  };
  const hits = files.flatMap(walk).filter((file) => /passwordHash\s*:\s*["'][^"']{4,}["']/.test(readFileSync(file, "utf8")));
  assert.deepEqual(hits, []);
});

console.log(`\n${pass} passed`);
