import "server-only";

import { sectionLocksFor, type ViewPolicy } from "@/lib/view-policy";
import type { TnClientModel, TnSerializedMap, TnSlotModel } from "./tn-view-model";
import type { TnSocialMonth, TnSocialOverview } from "./social-types";

const MONEY_KEY = /spend|cost|cpm|cpc|cpr|billing|amount|inr|budget|payment|price/i;

/** Remove money-shaped keys and rupee amounts from a client payload. */
function stripMoney<T>(value: T): T {
  if (Array.isArray(value)) return value.map((item) => stripMoney(item)) as T;
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      if (MONEY_KEY.test(key)) continue;
      out[key] = stripMoney(item);
    }
    return out as T;
  }
  if (typeof value === "string") {
    return value
      .replace(/₹\s?[\d,.]+/g, "")
      .replace(/\b(?:INR|Rs\.?)\s?[\d,.]+/gi, "")
      .replace(/\s{2,}/g, " ")
      .trim() as T;
  }
  return value;
}

export function emptyClientMap(slot = "all"): TnSerializedMap {
  return {
    slot: { key: slot, label: slot, periodKey: "rd", slotKey: slot, n: 0, from: "", to: "", demo: {}, expected: {}, seats: {} },
    acs: [],
    districts: [],
    districtRows: {},
    acRows: {},
    resultRows: {},
  };
}

/**
 * Keep the expected shares that the month row and party cards need, but drop
 * profiles, seats, lobby data and lazy profile hints from the locked periods.
 */
function lockSlots(model: TnClientModel, state: string, periods: string[], allPeriods: boolean): Record<string, TnSlotModel[]> {
  return Object.fromEntries(Object.entries(model.slots).map(([key, list]) => {
    if (!allPeriods && !periods.includes(key)) return [key, list];
    return [key, list.map((slot) => ({
      ...slot,
      expected: { [state]: slot.expected[state] ?? {} },
      seats: {},
      demoCatalog: {},
      profiles: {},
      lazyProfiles: [],
    }))];
  }));
}

function sanitizeAp(model: TnClientModel, view: string): TnClientModel {
  const copy = structuredClone(model);
  copy.socialMonthly = [];
  if (view === "rd") {
    copy.cards = copy.cards.map((card) => card.key === "rd"
      ? { ...card, seats: undefined, summaryLine: undefined, seatsLine: undefined }
      : card);
    copy.slots = lockSlots(copy, "Andhra Pradesh", ["op", "ex", "rd"], false);
    copy.swing = { sources: {} };
    copy.regions = [];
    copy.zonelabels = {};
    copy.actual = { "Andhra Pradesh": copy.actual["Andhra Pradesh"] };
    copy.base = undefined;
    copy.actualSeats = {};
    copy.actualZones = {};
    copy.meta = {};
    copy.initialMap = emptyClientMap();
  }
  return stripMoney(copy);
}

function sanitizeTg(model: TnClientModel): TnClientModel {
  const copy = structuredClone(model);
  copy.cards = copy.cards.map((card) => ({ ...card, seats: undefined, summaryLine: undefined, seatsLine: undefined }));
  copy.slots = lockSlots(copy, "Telangana", ["rd"], true);
  copy.swing = { sources: { rd: [] } };
  copy.regions = [];
  copy.zonelabels = {};
  copy.actual = { Telangana: copy.actual.Telangana };
  copy.base = undefined;
  copy.actualSeats = {};
  copy.actualZones = {};
  copy.initialMap = emptyClientMap();
  copy.socialMonthly = [];
  copy.meta = {};
  return stripMoney(copy);
}

/** Strip everything a ka-client may not receive before it reaches the browser. */
export function sanitizeClientModel(slug: string, model: TnClientModel, view: string, policy: ViewPolicy): TnClientModel {
  if (policy !== "ka-client") return model;
  if (slug === "andhra-pradesh-2024") return sanitizeAp(model, view);
  if (slug === "telangana") return sanitizeTg(model);
  if (slug === "tamil-nadu") {
    const copy = structuredClone(model);
    copy.socialMonthly = [];
    return stripMoney(copy);
  }
  return model;
}

/**
 * Andhra Pradesh social keeps only the reach headline, engagement and the
 * monthly trend. Impressions, views, clicks, campaigns, accounts and the
 * period explorer are never put in the payload.
 */
export function partialApSocialOverview(overview: TnSocialOverview): TnSocialOverview {
  const totals = {
    accounts: 0,
    campaigns: 0,
    reach: overview.totals.reach,
    engagements: overview.totals.engagements,
  };
  const monthly = overview.monthly.map((month): TnSocialMonth => ({
    month: month.month,
    label: month.label,
    campaigns: 0,
    reach: month.reach,
    engagements: month.engagements,
  } as TnSocialMonth));
  return {
    label: overview.label,
    range: overview.range,
    asOf: overview.asOf,
    note: overview.note,
    totals: totals as TnSocialOverview["totals"],
    accounts: [],
    periods: [],
    monthly,
  };
}

/** True when a policy must never receive this dashboard section. */
export function sectionIsLocked(slug: string, view: string, policy: ViewPolicy, section: "profile" | "swing" | "map" | "seats"): boolean {
  return sectionLocksFor(slug, view, policy)[section];
}
