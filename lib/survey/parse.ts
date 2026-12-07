import { readFileSync } from "node:fs";
import { surveySchema } from "./schema";
import { extractKaTracker } from "./ka-tracker";
import { SURVEY_STATES, type SurveyData, type SurveyPeriod } from "./types";

function balancedJsonAt(source: string, start: number): unknown {
  const first = source.indexOf("{", start);
  if (first < 0) throw new Error("The survey payload does not contain a JSON object.");
  let depth = 0;
  let quoted = false;
  let escaped = false;
  for (let index = first; index < source.length; index += 1) {
    const char = source[index];
    if (quoted) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') quoted = false;
      continue;
    }
    if (char === '"') { quoted = true; continue; }
    if (char === "{") depth += 1;
    else if (char === "}") {
      depth -= 1;
      if (depth === 0) return JSON.parse(source.slice(first, index + 1));
    }
  }
  throw new Error("The survey payload JSON object is not closed.");
}

function parsePayload(source: string, start: number) {
  try {
    return balancedJsonAt(source, start);
  } catch (error) {
    const text = source.slice(start, start + 5000)
      .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
    try {
      return balancedJsonAt(text, 0);
    } catch {
      throw error instanceof Error ? error : new Error("The survey payload is not valid JSON.");
    }
  }
}

function extractTn(source: string): unknown {
  const text = source.replace(/^\uFEFF/, "");
  const marker = /window\.TN_DATA\s*=\s*/.exec(text);
  if (!marker) throw new Error("This HTML does not contain window.TN_DATA. Upload the survey dashboard HTML, not the workbook.");
  return parsePayload(text, marker.index + marker[0].length);
}

function extractAp(source: string): unknown {
  const text = source.replace(/^\uFEFF/, "");
  const end = text.lastIndexOf("</script>");
  const idx = text.lastIndexOf("})(", end);
  if (idx < 0) throw new Error("This HTML does not contain the Andhra Pradesh survey payload. Upload the Andhra Pradesh survey dashboard HTML.");
  return parsePayload(text, idx + 3);
}


function stripHtml(value: string) {
  return value.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
}

function decodeHtml(value: string) {
  return value.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
}

function htmlCell(value: string) {
  return stripHtml(decodeHtml(value));
}

type ParsedTable = { headers: string[]; rows: string[][] };

function parseHtmlTable(html: string): ParsedTable | null {
  const head = /<thead[^>]*>([\s\S]*?)<\/thead>/i.exec(html)?.[1] ?? "";
  const body = /<tbody[^>]*>([\s\S]*?)<\/tbody>/i.exec(html)?.[1] ?? "";
  const headerRow = /<tr[^>]*>([\s\S]*?)<\/tr>/i.exec(head)?.[1] ?? "";
  const headers = [...headerRow.matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/gi)].map((match) => htmlCell(match[1]));
  const rows = [...body.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)].map((match) => [...match[1].matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/gi)].map((cell) => htmlCell(cell[1])));
  if (!headers.length || !rows.length) return null;
  return { headers, rows };
}

function parseCmHeader(value: string) {
  const answers = /([\d,]+)\s*answers?/i.exec(value)?.[1]?.replace(/,/g, "");
  return { label: value.replace(/\s*([\d,]+)\s*answers?/i, "").replace(/\s*\([^)]*till date[^)]*\)\s*/gi, " ").trim(), answers: Number(answers ?? 0) };
}

function parseCmPeriodCell(value: string) {
  const percentages = [...value.matchAll(/([\d.]+)\s*%/g)].map((match) => Number(match[1]));
  const sample = /sample\s*([\d.]+)\s*%/i.exec(value)?.[1];
  return { weighted: percentages[0] ?? null, sample: sample == null ? null : Number(sample) };
}

/** The new KA upload carries the CM tables as static HTML. Parse aggregates only. */
function extractKarnatakaCm(source: string) {
  const section = /<section[^>]*id=["']kacm["'][\s\S]*?<\/section>/i.exec(source)?.[0];
  if (!section) return undefined;
  try {
    const tables = [...section.matchAll(/<table[^>]*>[\s\S]*?<\/table>/gi)].map((match) => match[0]);
    const periodTable = tables[0] ? parseHtmlTable(tables[0]) : null;
    if (!periodTable) return undefined;
    const periods = {
      columns: periodTable.headers.slice(1).map(parseCmHeader),
      rows: periodTable.rows.map((cells) => ({ candidate: cells[0], values: cells.slice(1).map(parseCmPeriodCell) })),
    };
    const factorLabels: Record<string, string> = {};
    for (const match of section.matchAll(/<button[^>]*class=["'][^"']*cmf[^"']*["'][^>]*data-f=["']([^"']+)["'][^>]*>([\s\S]*?)<\/button>/gi)) {
      factorLabels[match[1]] = htmlCell(match[2]);
    }
    const factors: Record<string, unknown> = {};
    for (const match of section.matchAll(/data-f=["']([^"']+)["'][^>]*>\s*<table[^>]*>([\s\S]*?)<\/table>/gi)) {
      const key = match[1];
      const table = parseHtmlTable(match[2]);
      if (!table) continue;
      factors[key] = {
        label: factorLabels[key] ?? key,
        headers: table.headers,
        rows: table.rows.map((cells) => ({
          group: cells[0],
          answers: Number(cells[1]?.replace(/,/g, "") ?? 0),
          values: cells.slice(2).map((value) => Number(value.replace(/[^\d.]/g, "")) || 0),
        })),
      };
    }
    return { periods, factors };
  } catch {
    return undefined;
  }
}

/** The Karnataka summary card carries past-vote weighted rows that are not in the IIFE payload. */
function extractKarnatakaSummary(source: string): { latestEntry?: string; pastVote: Record<string, unknown> } | undefined {
  const section = /<section[^>]*id=["']kasum["'][\s\S]*?<\/section>/i.exec(source)?.[0];
  if (!section) return undefined;
  const latestEntry = /latest entry is ([^<.]+)/i.exec(section)?.[1]?.trim();
  const body = /<tbody>([\s\S]*?)<\/tbody>/i.exec(section)?.[1] ?? "";
  const pastVote: Record<string, unknown> = {};
  let key = "";
  for (const row of body.matchAll(/<tr>([\s\S]*?)<\/tr>/gi)) {
    const cells = [...row[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((match) => stripHtml(match[1]));
    if (cells.length < 7) continue;
    if (/^All/i.test(cells[0])) key = "all";
    else if (/^Nov/i.test(cells[0])) key = "2026-11";
    else if (/^Oct/i.test(cells[0])) key = "2026-10";
    if (!key || !/past-vote weighted/i.test(cells[2])) continue;
    const shares = cells.slice(3, 6).map((value) => Number.parseFloat(value));
    const seatNumbers = [...cells[6].matchAll(/(\d+)/g)].map((match) => Number(match[1])).slice(0, 4);
    if (shares.some((value) => !Number.isFinite(value)) || seatNumbers.length !== 4) continue;
    const majority = /majority\s+([A-Za-z]+)/i.exec(cells[6])?.[1];
    pastVote[key] = { INC: shares[0], BJP: shares[1], JDS: shares[2], Others: Number((100 - shares.reduce((sum, value) => sum + value, 0)).toFixed(2)), seats: seatNumbers, majority: majority ?? null };
  }
  return { latestEntry, pastVote };
}

function surveyTitle(source: string) {
  return /<title[^>]*>([^<]*)<\/title>/i.exec(source)?.[1]?.trim() ?? "";
}

function assertSurveyState(source: string, state: string) {
  const title = surveyTitle(source);
  const tnMarker = /window\.TN_DATA\s*=/.test(source);
  const detected = tnMarker || /Tamil Nadu/i.test(title)
    ? "tamil-nadu"
    : /Andhra Pradesh/i.test(title)
      ? "andhra-pradesh-2024"
      : /Karnataka/i.test(title)
        ? "karnataka"
        : /Telangana/i.test(title)
          ? "telangana"
          : null;
  if (!detected) {
    if (state === "tamil-nadu") throw new Error("This HTML does not contain window.TN_DATA. Upload the Tamil Nadu dashboard HTML.");
    throw new Error("This HTML does not contain the state survey payload. Upload the state dashboard HTML.");
  }
  if (detected !== state) {
    const name = SURVEY_STATES[detected]?.name ?? detected;
    throw new Error(`This is the ${name} dashboard. Use the ${name} upload card.`);
  }
}

export function parseSurveyHtml(source: string, state: string): SurveyData {
  assertSurveyState(source, state);
  const raw = state === "tamil-nadu" ? extractTn(source) : extractAp(source);
  if (!raw || typeof raw !== "object") throw new Error("The survey payload is empty.");
  const parsed = surveySchema(state).safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const path = issue?.path.length ? `${issue.path.join(".")}: ` : "";
    throw new Error(`The survey dashboard does not match the ${state} schema. ${path}${issue?.message ?? ""}`.trim());
  }
  const data = raw as Record<string, unknown>;
  const periods = data.periods as Record<string, SurveyPeriod>;
  for (const period of Object.values(periods)) {
    if (!period.demo) period.demo = {};
    if (!period.from) period.from = "";
    if (!period.to) period.to = "";
  }
  const meta = (data.meta as Record<string, unknown> | undefined) ?? undefined;
  if (state === "karnataka" && meta) {
    const summary = extractKarnatakaSummary(source);
    if (summary) meta.summary = summary;
    const cm = extractKarnatakaCm(source);
    if (cm) meta.cm = cm;
  }
  const tracker = state === "karnataka" ? extractKaTracker(source) : undefined;
  return {
    parties: data.parties as string[],
    regions: Array.isArray(data.regions) ? data.regions as string[] : Object.keys((data.actual as Record<string, unknown>) ?? {}),
    periods,
    actual: data.actual as SurveyData["actual"],
    base: data.base as SurveyData["base"],
    ads: data.ads as SurveyData["ads"],
    n_total: Number(data.n_total ?? 0),
    meta,
    tracker,
    geo: data.geo,
    zonelabels: data.zonelabels as Record<string, string> | undefined,
  };
}

export function assertAdsSection(data: SurveyData): void {
  const ads = data.ads as Record<string, unknown> | undefined;
  const total = ads?.total as Record<string, unknown> | undefined;
  const accounts = ads?.accounts;
  const camps = ads?.camps;
  const campaigns = Number(total?.n ?? 0);
  const accountRows = Array.isArray(accounts) ? accounts.length : 0;
  if (!ads || !total || !camps || accountRows === 0 || campaigns === 0) {
    throw new Error("This dashboard has no ads section. Upload the full state dashboard HTML that includes the ads report.");
  }
}

/** The owner upload path: parse the state payload, reject the wrong state and require ads. */
export function parseSurveyUpload(source: string, state: string): SurveyData {
  const data = parseSurveyHtml(source, state);
  assertAdsSection(data);
  return data;
}

export function parseSurveyFile(path: string, state: string): SurveyData {
  return parseSurveyHtml(readFileSync(path, "utf8"), state);
}

/** Keep only aggregate ads numbers in the dashboard payload. The full campaign list is never sent. */
export function surveyAdsSummary(data: SurveyData, includeSpend: boolean) {
  const ads = data.ads as Record<string, unknown>;
  const clean = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(clean);
    if (!value || typeof value !== "object") return value;
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      if (!includeSpend && /spend|cost|cpm|cpc|cpr|billing/i.test(key)) continue;
      if (key === "camps" || key === "accounts" || key === "adsets") continue;
      out[key] = clean(item);
    }
    return out;
  };
  return clean({
    label: ads.label,
    range: ads.range,
    asOf: ads.asOf,
    note: ads.note,
    total: ads.total,
    periods: ads.periods,
  }) as SurveyData["ads"];
}
