import { z } from "zod";

const row = z.record(z.string(), z.unknown());
const rows = z.array(row);

export const kaTrackerSchema = z.object({
  rounds: rows,
  series: rows,
  strip: rows,
  segments: rows,
  cm: rows,
  cm_w: rows,
  issues: rows,
  points: rows,
  boxstats: rows,
  history: rows,
  caste_comp: rows,
  trans: rows,
  overall: row,
  overall_w: row,
  profile: row,
  balanced: row,
  rs: row,
  strat: row,
  ads: row,
}).passthrough();

export type KaTrackerData = z.infer<typeof kaTrackerSchema>;

function unescapeHtml(value: string): string {
  return value
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

function balancedJsonAt(source: string, start: number): unknown {
  const first = source.indexOf("{", start);
  if (first < 0) throw new Error("The Karnataka tracker data is empty.");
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
  throw new Error("The Karnataka tracker data is not closed.");
}

/** Read the aggregate tracker DATA from the escaped liveframe srcdoc. */
export function extractKaTracker(source: string): KaTrackerData | undefined {
  const attr = /id=["']liveframe["'][^>]*?srcdoc=["']([\s\S]*?)["'](?=\s|\/?>)/i.exec(source)?.[1];
  if (!attr) return undefined;
  const html = unescapeHtml(attr);
  const marker = /const\s+DATA\s*=\s*/.exec(html);
  if (!marker) throw new Error("The Karnataka tracker data block is missing.");
  const raw = balancedJsonAt(html, marker.index + marker[0].length);
  const parsed = kaTrackerSchema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new Error(`The Karnataka tracker data is invalid.${issue ? ` ${issue.path.join(".") || "data"}: ${issue.message}` : ""}`);
  }
  return parsed.data;
}
