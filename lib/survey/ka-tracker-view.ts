import "server-only";

import type { SurveyData } from "./types";
import { clientText } from "./privacy";
import type { KaTrackerData } from "./ka-tracker";

export type TrackerTab = "summary" | "live" | "strat";

const SUMMARY_KEYS = [
  "profile", "overall", "overall_w", "balanced", "caste_comp", "segments",
  "cm", "cm_w", "cms", "issues", "issue_list", "trans", "points", "boxstats",
  "strip", "ads", "ages", "castes", "history", "rounds", "series",
] as const;
const LIVE_KEYS = ["rounds", "series", "strip", "history", "overall", "overall_w", "ads"] as const;
const STRAT_KEYS = ["strat", "rs", "caste_comp", "cm", "cm_w", "profile", "segments"] as const;

function clean(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(clean);
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) out[key] = clean(item);
    return out;
  }
  return typeof value === "string" ? clientText(value) : value;
}

function trackerAds(tracker: KaTrackerData): Record<string, unknown> {
  const ads = (tracker.ads ?? {}) as Record<string, unknown>;
  const number = (value: unknown) => Number(value) || 0;
  const safe = clean(ads) as Record<string, unknown>;
  return {
    campaign: safe.campaign,
    objective: safe.objective,
    status: safe.status,
    as_of: safe.as_of,
    start: safe.start,
    reach: number(ads.reach),
    impressions: number(ads.impressions),
    link_clicks: number(ads.link_clicks),
    clicks: number(ads.link_clicks),
    age: safe.age,
    age_note: safe.age_note,
  };
}

function pick(tracker: KaTrackerData, keys: readonly string[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of keys) if (key in tracker) out[key] = tracker[key];
  out.ads = trackerAds(tracker);
  return out;
}

/** Only the aggregates the active tracker tab and its controls need. */
export function trackerTabData(data: SurveyData, tab: TrackerTab, owner = false): Record<string, unknown> | null {
  const tracker = data.tracker;
  if (!tracker) return null;
  const keys = tab === "live" ? LIVE_KEYS : tab === "strat" ? STRAT_KEYS : SUMMARY_KEYS;
  const payload = pick(tracker, keys);
  return owner ? payload : clean(payload) as Record<string, unknown>;
}
