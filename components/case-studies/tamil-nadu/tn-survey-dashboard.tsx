"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { ArrowDownToLine, ArrowLeft, ChevronDown, LockKeyhole, Megaphone } from "lucide-react";
import TnSocialMedia, { prefetchSocialFilter } from "./tn-social-media";
const KaLiveTracker = dynamic(() => import("../karnataka/ka-tracker"), { ssr: false, loading: () => <div className="mt-4 h-24 animate-pulse rounded-2xl border border-[color:var(--theme-border)] bg-[color:var(--theme-surface)]" aria-label="Loading KA Live Tracker" /> });
import KaDpGate, { KA_DP_STORAGE_KEY } from "../karnataka/ka-dp-gate";
import KaCmPreference from "../karnataka/ka-cm-preference";
import type { SocialFilter, TnSocialOverview } from "@/lib/survey/social-types";
import TnProfileTable, { weightedPartyAverage } from "./tn-profile-table";
import { PartyBadge } from "./party-badge";
import type { SurveyDemo, SurveyShare } from "@/lib/survey/types";
import type { TnClientModel, TnSerializedMap, TnSlotModel, TnSwingPayload } from "@/lib/survey/tn-view-model";
import { TN_2021_BASE } from "@/lib/tamil-nadu/baseline";
import { canonicalDistrictName } from "@/lib/tamil-nadu/aliases";
import { partyColour, partyNeedsWhiteInk, TN_GROUP_KEY } from "@/lib/tamil-nadu/party-brand";
import { projectedMajority } from "@/lib/tamil-nadu/majority";
import { swingLabel, swingTone } from "@/lib/tamil-nadu/swing";
import { usePrefersReducedMotion } from "@/components/case-studies/telangana/chart-motion";
import { latestMonthFromSlots } from "@/lib/survey/post-poll";
import { cn } from "@/lib/utils";
import { SocialCluster } from "./social-icons";
import LiveHeader from "./live-header";
import { LockedCard, LockedSection } from "../shared/locked-section";
import { sectionLocksFor, lockDetail, type ViewPolicy } from "@/lib/view-policy";
import { TrendChart } from "./trend-chart";
import { Pill, PillRow } from "@/components/case-studies/shared/pill-row";
import { useTheme } from "@/components/site/theme";
import { TN_CONFIG, type CaseStudyConfig } from "@/lib/case-study/config";

const TamilNaduMap = dynamic(() => import("./tamil-nadu-map"), {
  ssr: false,
  loading: () => <div className="grid h-full min-h-[420px] w-full place-items-center text-[14px] text-[color:var(--theme-text-3)]">Loading map...</div>,
});
const ApMap = dynamic(() => import("../andhra-pradesh/ap-map"), {
  ssr: false,
  loading: () => <div className="grid h-full min-h-[420px] w-full place-items-center text-[14px] text-[color:var(--theme-text-3)]">Loading map...</div>,
});

const int = (value: number) => new Intl.NumberFormat("en-IN").format(Math.round(value));
const pct = (value: number | null | undefined) => (value == null || !Number.isFinite(value) ? "—" : `${value.toFixed(1)}%`);
const pct2 = (value: number | null | undefined) => (value == null || !Number.isFinite(value) ? "—" : `${value.toFixed(2)}%`);
const displayParty = (config: CaseStudyConfig, party: string) => config.partyLabels?.[party] ?? party;

function parsedDay(value: string) {
  const match = /^(\d{1,2})\s+([A-Za-z]{3})\s+\d{4}$/.exec(value.trim());
  return match ? { day: Number(match[1]), month: match[2] } : null;
}

function weekLabel(from: string, to: string, n: number) {
  const start = parsedDay(from);
  const end = parsedDay(to);
  if (!start || !end) return `${int(n)} answers`;
  if (start.day === end.day && start.month === end.month) return `${start.day} ${start.month} · ${int(n)} answers`;
  if (start.month === end.month) return `${start.day}–${end.day} ${start.month} · ${int(n)} answers`;
  return `${start.day} ${start.month}–${end.day} ${end.month} · ${int(n)} answers`;
}


type SearchState = { view: string; slot: string; profile: string };

function searchFrom(state: SearchState, filter?: SocialFilter | null) {
  const params = new URLSearchParams();
  params.set("view", state.view);
  if (state.view !== "social") params.set("slot", state.slot || "all");
  if (state.profile) params.set("profile", state.profile);
  if (filter) {
    params.set("match", filter.match);
    if (filter.kind) params.set("kind", filter.kind);
    if (filter.place) params.set("place", filter.place);
    if (filter.label) params.set("label", filter.label);
    if (filter.value) params.set("value", filter.value);
    if (filter.average) params.set("average", filter.average);
    if (filter.group) params.set("group", filter.group);
  }
  return params.toString();
}

function leaderOf(shares: SurveyShare | null | undefined, parties: string[]) {
  if (!shares) return null;
  return [...parties].sort((a, b) => (shares[b] ?? 0) - (shares[a] ?? 0))[0] ?? null;
}

function weightedLeader(demo: SurveyDemo | undefined, parties: string[]) {
  if (!demo?.rows.length) return null;
  const total = demo.rows.reduce((sum, row) => sum + row.n, 0);
  if (!total) return null;
  const weighted = parties.map((party, index) => ({ party, value: demo.rows.reduce((sum, row) => sum + (row.v[index] ?? 0) * row.n, 0) / total }));
  weighted.sort((a, b) => b.value - a.value);
  return weighted[0]?.party ?? null;
}

function seatParties(seats: Record<string, unknown>, parties: string[]) {
  return parties.filter((party) => typeof seats[party] === "number");
}

function seatTotal(seats: Record<string, unknown>, parties: string[]) {
  return seatParties(seats, parties).reduce((sum, party) => sum + Number(seats[party] ?? 0), 0);
}

function CountUp({ value, decimals = 0, suffix = "" }: { value: number; decimals?: number; suffix?: string }) {
  const reduced = usePrefersReducedMotion();
  const [shown, setShown] = useState(value);
  const previous = useRef(value);
  useEffect(() => {
    if (reduced) { setShown(value); previous.current = value; return; }
    const from = previous.current;
    if (from === value) { setShown(value); return; }
    const started = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - started) / 260);
      const eased = 1 - Math.pow(1 - t, 3);
      setShown(from + (value - from) * eased);
      if (t < 1) frame = requestAnimationFrame(step);
      else previous.current = value;
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [reduced, value]);
  return <>{shown.toFixed(decimals)}{suffix}</>;
}

function Section({ title, note, children, className }: { title: string; note?: string; children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { setSeen(true); observer.disconnect(); } }, { threshold: 0.08 });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return (
    <section ref={ref} className={cn("tn-reveal scroll-mt-28 rounded-2xl border border-[color:var(--theme-border)] bg-[color:var(--theme-surface)] p-5 shadow-[0_10px_30px_rgba(0,0,0,0.035)] sm:p-6", seen && "tn-reveal-in", className)} aria-label={title}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-[23px] font-semibold leading-tight tracking-[-0.02em] text-[color:var(--theme-text)]">{title}</h2>
        {note && <p className="text-[13px] text-[color:var(--theme-text-3)]">{note}</p>}
      </div>
      {children}
    </section>
  );
}

function LazyMount({ children, minHeight = 420, eager = false }: { children: React.ReactNode; minHeight?: number; eager?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(eager);
  useEffect(() => {
    const node = ref.current;
    if (!node || eager) return;
    if (typeof IntersectionObserver === "undefined") { setShown(true); return; }
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { setShown(true); observer.disconnect(); } }, { rootMargin: "320px 0px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return <div ref={ref} style={{ minHeight: shown ? undefined : minHeight }}>{shown ? children : null}</div>;
}

export default function TnSurveyDashboard({
  model,
  owner,
  policy = "full",
  pageTitle,
  initialView,
  initialSlot,
  initialProfile,
  initialSocialFilter,
  initialSocialOverview,
  config = TN_CONFIG,
}: {
  model: TnClientModel;
  owner: boolean;
  policy?: ViewPolicy;
  pageTitle?: string;
  config?: CaseStudyConfig;
  initialView: string;
  initialSlot?: string | null;
  initialProfile?: string | null;
  initialSocialFilter?: SocialFilter | null;
  initialSocialOverview?: TnSocialOverview | null;
}) {
  const { theme } = useTheme();
  const [kaDpUnlocked, setKaDpUnlocked] = useState(false);
  const colour = (party: string) => config.brand[party]?.color ?? partyColour(party);
  const needsWhite = (party: string) => config.partyInk?.[party] ? config.partyInk[party] === "white" : partyNeedsWhiteInk(party);
  const partyLabel = (party: string) => config.partyLabels?.[party] ?? party;
  const [view, setView] = useState<string>(initialView);
  const [socialMounted, setSocialMounted] = useState(initialView === "social");
  const [slotKey, setSlotKey] = useState(initialSlot ?? "all");
  const [profileKey, setProfileKey] = useState(initialProfile ?? "");
  const [socialFilter, setSocialFilter] = useState<SocialFilter | null>(initialSocialFilter ?? null);
  const [district, setDistrict] = useState<string | null>(null);
  const [acNo, setAcNo] = useState<number | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [mapMounted, setMapMounted] = useState(false);
  const [mapLoading, setMapLoading] = useState(false);
  const [lazyLoading, setLazyLoading] = useState(false);
  const [slowLoad, setSlowLoad] = useState(false);
  const [lazyProfiles, setLazyProfiles] = useState<Record<string, SurveyDemo>>({});
  const socialOverviewRef = useRef<TnSocialOverview | null>(initialSocialOverview ?? null);
  const socialPrefetched = useRef(false);
  const mapHostRef = useRef<HTMLElement>(null);
  const initialMapKey = initialView === "ex" ? "ex" : initialView === "rd" ? "rd" : "op";
  const mapCache = useRef(new Map<string, TnSerializedMap>([[`${initialMapKey}:${initialSlot ?? "all"}`, model.initialMap]]));
  const mapInflight = useRef(new Map<string, Promise<TnSerializedMap | null>>());
  const profileCache = useRef(new Map<string, SurveyDemo>());
  const prefetched = useRef(new Set<string>());
  const fetchedProfile = useRef(new Set<string>());
  const pendingRestore = useRef<number | null>(null);

  useEffect(() => {
    if (config.slug !== "karnataka") return;
    try { if (window.sessionStorage.getItem(KA_DP_STORAGE_KEY) === "1") setKaDpUnlocked(true); } catch { /* storage can be blocked */ }
  }, [config.slug]);
  const kaDpLocked = config.slug === "karnataka" && !kaDpUnlocked;
  const periodKey = view === "social" || view === "live" ? config.defaultView : view;
  const dpRef = useRef<HTMLDivElement | null>(null);
  const locks = sectionLocksFor(config.slug, view, policy);
  const socialLocked = config.slug === "karnataka" ? false : locks.social === "locked";
  const targetMode = config.target ? (view === "rd" && config.target.postPollMode ? config.target.postPollMode : config.target.mode) : "below-average";
  const activeTargetParty = targetMode === "gap" ? config.target?.pillParty ?? config.parties[0] : config.target?.party ?? config.parties[0];
  const slots = model.slots[periodKey] ?? [];
  const postPollDefault = latestMonthFromSlots(model.slots.rd ?? [], config.latestSlot !== "month");
  const slot: TnSlotModel = slots.find((item) => item.key === slotKey) ?? slots[0];
  const mapKey = `${periodKey}:${slot.key}`;
  const map = mapCache.current.get(mapKey) ?? model.initialMap;
  const parties = model.parties;
  const expected = slot.expected[config.stateName] ?? {};
  const actual = model.actual[config.stateName] ?? {};
  const cardParties = config.sortPartyCards ? [...parties].sort((a, b) => (expected[b] ?? 0) - (expected[a] ?? 0)) : parties;
  const topMonthCards = config.singleTabBar ? slots.filter((item) => !item.subKey && item.key !== "all") : [];
  const cardCount = model.cards.length + topMonthCards.length + 1 + (config.slug === "karnataka" ? 1 : 0);
  const desktopGrid = config.slug === "karnataka" ? "min-[1280px]:grid-cols-[1.4fr_0.85fr_0.85fr_0.85fr_1fr_1.25fr]" : config.singleTabBar ? "min-[1280px]:grid-cols-[1.4fr_1fr_1fr_1fr]" : cardCount >= 4 ? "min-[1280px]:grid-cols-4" : "min-[1280px]:grid-cols-3";
  const shareLine = (share: SurveyShare) => (
    <p className="mt-1.5 flex min-w-0 flex-wrap items-center gap-1">
      {parties.slice(0, 3).map((party) => (
        <span key={party} className="inline-flex items-center gap-1 rounded-full bg-[color:var(--theme-surface-2)] px-2 py-0.5 text-[14.5px] tabular-nums text-[color:var(--theme-text-2)]">
          <PartyBadge party={party} size={20} />
          <span>{partyLabel(party)}</span>
          <span className="font-semibold text-[color:var(--theme-text-3)]">{(share[party] ?? 0).toFixed(1)}%</span>
        </span>
      ))}
    </p>
  );
  const seatLine = (seatMap: Record<string, number>) => {
    const order = [...parties].sort((a, b) => Number(seatMap[b] ?? 0) - Number(seatMap[a] ?? 0));
    const leader = order[0];
    const leaderSeats = Number(seatMap[leader] ?? 0);
    return (
      <p className="mt-1 flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[13.5px] tabular-nums text-[color:var(--theme-text-3)]">
        <span className="font-semibold text-[color:var(--theme-text-2)]">Seats</span>
        {leaderSeats >= config.map.majority ? (
          <span className="inline-flex items-center gap-1 whitespace-nowrap"><PartyBadge party={leader} size={18} />{partyLabel(leader)} {int(leaderSeats)} of {config.map.totalSeats}</span>
        ) : (
          <>
            {order.slice(0, 3).map((party, index) => <span key={party} className="inline-flex items-center gap-1 whitespace-nowrap">{index > 0 && <span aria-hidden>·</span>}<PartyBadge party={party} size={18} />{partyLabel(party)} {int(Number(seatMap[party] ?? 0))}</span>)}
            <span className="whitespace-nowrap">· No majority</span>
          </>
        )}
      </p>
    );
  };
  const seats = slot.seats ?? {};
  const leadParty = leaderOf(expected, parties);
  const profiles = useMemo(() => {
    const catalog = slot.demoCatalog ?? {};
    const order = config.profileOrder[periodKey] ?? [];
    const keys = order.filter((key) => catalog[key]);
    for (const key of Object.keys(catalog)) if (!keys.includes(key)) keys.push(key);
    return keys;
  }, [config.profileOrder, periodKey, slot.demoCatalog]);
  const activeProfile = profiles.includes(profileKey) ? profileKey : profiles[0] ?? "";
  const activeThreshold = config.profileThresholds?.[activeProfile] ?? 30;
  useEffect(() => {
    const node = document.querySelector<HTMLElement>(`[data-profile-tab="${activeProfile}"]`);
    const strip = node?.parentElement;
    if (!node || !strip) return;
    strip.scrollTo({ left: node.offsetLeft - strip.clientWidth / 2 + node.offsetWidth / 2, behavior: "auto" });
  }, [activeProfile]);
  const demo = slot.profiles[activeProfile] ?? lazyProfiles[`${mapKey}:${activeProfile}`] ?? (activeProfile === "ac" ? undefined : null);
  const average = demo ? weightedPartyAverage(demo.rows, parties, activeTargetParty) : 0;

  const setState = useCallback((next: SearchState, filter?: SocialFilter | null, replace = false) => {
    const query = searchFrom(next, filter);
    const url = `${window.location.pathname}?${query}`;
    if (replace) window.history.replaceState(null, "", url);
    else window.history.pushState(null, "", url);
    setView(next.view);
    setSlotKey(next.slot);
    setProfileKey(next.profile);
    setSocialFilter(filter ?? null);
  }, []);

  const navigate = useCallback((next: Partial<SearchState> & { filter?: SocialFilter | null }, replace = false) => {
    const state: SearchState = {
      view: next.view ?? view,
      slot: next.slot ?? slotKey,
      profile: next.profile ?? profileKey,
    };
    const filter = next.filter === undefined ? socialFilter : next.filter;
    try { sessionStorage.setItem("ro:tn-survey-scroll", JSON.stringify({ ...state, y: window.scrollY })); } catch { /* storage can be blocked */ }
    setState(state, filter, replace);
  }, [profileKey, setState, slotKey, socialFilter, view]);

  useEffect(() => {
    const onPop = () => {
      const params = new URLSearchParams(window.location.search);
      const rawView = params.get("view");
      const nextView = rawView === "social" ? "social" : rawView === "ex" ? "ex" : rawView === "rd" ? "rd" : "op";
      setView(nextView);
      setSlotKey(params.get("slot") ?? (nextView === "rd" ? postPollDefault : "all"));
      setProfileKey(params.get("profile") ?? "");
      setSocialFilter(params.get("match") ? {
        match: params.get("match") as SocialFilter["match"],
        kind: params.get("kind") ?? undefined,
        place: params.get("place") ?? undefined,
        label: params.get("label") ?? undefined,
        value: params.get("value") ?? undefined,
        average: params.get("average") ?? undefined,
        group: params.get("group") ?? undefined,
      } : null);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [postPollDefault]);

  const fetchMap = useCallback(async (period: string, key: string) => {
    const cacheKey = `${period}:${key}`;
    const cached = mapCache.current.get(cacheKey);
    if (cached) return cached;
    const existing = mapInflight.current.get(cacheKey);
    if (existing) return existing;
    const request = fetch(`${config.apiBase}/map?state=${config.slug}&period=${period}&slot=${encodeURIComponent(key)}`, { headers: { "Cache-Control": "max-age=300" } })
      .then((response) => response.json())
      .then((payload) => {
        if (!payload.ok) return null;
        const next = payload.map as TnSerializedMap;
        mapCache.current.set(cacheKey, next);
        return next;
      })
      .catch(() => null)
      .finally(() => { mapInflight.current.delete(cacheKey); });
    mapInflight.current.set(cacheKey, request);
    return request;
  }, []);

  useEffect(() => {
    if (view === "social") setSocialMounted(true);
  }, [view]);

  const revealActive = useCallback(() => {
    const frame = requestAnimationFrame(() => {
      for (const node of document.querySelectorAll<HTMLElement>("[data-slot-active='true']")) {
        const strip = node.closest<HTMLElement>(".no-scrollbar");
        if (!strip) continue;
        const sr = strip.getBoundingClientRect(), br = node.getBoundingClientRect();
        strip.scrollTo({ left: strip.scrollLeft + br.left - sr.left - (strip.clientWidth - br.width) / 2, behavior: "auto" });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => revealActive(), [slotKey, view, revealActive]);

  useEffect(() => {
    const node = mapHostRef.current;
    if (!node) return;
    if (typeof IntersectionObserver === "undefined") { setMapMounted(true); return; }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setMapMounted(true); observer.disconnect(); }
    }, { rootMargin: "320px 0px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (view === "social") return;
    const cacheKey = `${view}:${slotKey}`;
    const cached = mapCache.current.get(cacheKey);
    if (cached) { setMapLoading(false); return; }
    let cancelled = false;
    setMapLoading(true);
    void fetchMap(view, slotKey).then((next) => {
      if (!cancelled && next) { mapCache.current.set(cacheKey, next); setMapLoading(false); }
      else if (!cancelled) setMapLoading(false);
    });
    return () => { cancelled = true; };
  }, [fetchMap, slotKey, view]);

  const prefetchProfile = useCallback((key: string) => {
    if (key !== "ac") return;
    const cacheKey = `${mapKey}:ac`;
    if (profileCache.current.has(cacheKey)) return;
    fetchedProfile.current.add(cacheKey);
    void fetch(`${config.apiBase}/profile?state=${config.slug}&period=${periodKey}&slot=${encodeURIComponent(slot.key)}&profile=ac`, { headers: { "Cache-Control": "max-age=300" } })
      .then((response) => response.json())
      .then((payload) => {
        if (payload.ok) { profileCache.current.set(cacheKey, payload.demo as SurveyDemo); setLazyProfiles((current) => ({ ...current, [cacheKey]: payload.demo as SurveyDemo })); }
      })
      .catch(() => {});
  }, [mapKey, periodKey, slot.key]);

  const prefetch = useCallback((period: string, key: string) => {
    const cacheKey = `${period}:${key}`;
    if (prefetched.current.has(cacheKey) || mapCache.current.has(cacheKey)) return;
    prefetched.current.add(cacheKey);
    void fetchMap(period, key);
  }, [fetchMap]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      for (const key of config.cardKeys) {
        if (key === view) continue;
        if (sectionLocksFor(config.slug, key, policy).map) continue;
        const viewSlots = model.slots[key] ?? [];
        const targetSlot = latestMonthFromSlots(viewSlots, config.latestSlot !== "month");
        prefetch(key, targetSlot || "all");
      }
    }, 700);
    return () => window.clearTimeout(timer);
  }, [config.cardKeys, config.latestSlot, config.slug, model.slots, policy, prefetch, view]);

  useEffect(() => {
    if (view === "social" || !profiles.includes("ac")) return;
    const cacheKey = `${mapKey}:ac`;
    if (profileCache.current.has(cacheKey)) { setLazyProfiles((current) => ({ ...current, [cacheKey]: profileCache.current.get(cacheKey)! })); return; }
    if (activeProfile !== "ac" || lazyProfiles[cacheKey]) return;
    let cancelled = false;
    setLazyLoading(true);
    void fetch(`${config.apiBase}/profile?state=${config.slug}&period=${periodKey}&slot=${encodeURIComponent(slot.key)}&profile=ac`, { headers: { "Cache-Control": "max-age=300" } })
      .then((response) => response.json())
      .then((payload) => {
        if (cancelled || !payload.ok) return;
        profileCache.current.set(cacheKey, payload.demo as SurveyDemo);
        setLazyProfiles((current) => ({ ...current, [cacheKey]: payload.demo as SurveyDemo }));
      })
      .catch(() => {})
      .finally(() => { if (!cancelled) setLazyLoading(false); });
    return () => { cancelled = true; };
  }, [activeProfile, lazyProfiles, mapKey, periodKey, profiles, slot.key, view]);

  useEffect(() => {
    if (!mapLoading && !lazyLoading) { setSlowLoad(false); return; }
    const timer = window.setTimeout(() => setSlowLoad(true), 200);
    return () => window.clearTimeout(timer);
  }, [lazyLoading, mapLoading]);

  useEffect(() => {
    if (!mapMounted) return;
    const id = window.setTimeout(() => {
      for (const item of slots) prefetch(periodKey, item.key);
    }, 700);
    return () => window.clearTimeout(id);
  }, [mapMounted, periodKey, prefetch, slots]);

  const prefetchSocial = useCallback(() => {
    if (socialPrefetched.current || socialOverviewRef.current) { socialPrefetched.current = true; return; }
    socialPrefetched.current = true;
    void fetch(`/api/survey/social?state=${config.slug}`)
      .then((response) => response.json())
      .then((payload) => { if (payload.ok) socialOverviewRef.current = payload.overview as TnSocialOverview; })
      .catch(() => { socialPrefetched.current = false; });
  }, []);

  useEffect(() => {
    const onScroll = () => prefetchSocial();
    window.addEventListener("scroll", onScroll, { once: true, passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [prefetchSocial]);

  const targetFilter = useCallback((payload: { kind: string; place: string; label: string; value: number; average: number }): SocialFilter => ({
    match: "target",
    kind: payload.kind,
    place: payload.place,
    label: `${payload.label} \u00b7 ${payload.place} \u00b7 ${activeTargetParty} ${targetMode === "leads" ? "leads" : `${payload.value.toFixed(1)}% (average ${payload.average.toFixed(1)})`}`,
    value: String(payload.value),
    average: String(payload.average),
    party: activeTargetParty,
    period: periodKey,
  }), [activeTargetParty, periodKey, targetMode]);

  const prefetchTarget = useCallback((filter: SocialFilter) => {
    void prefetchSocialFilter(config.slug, filter, owner);
  }, [config.slug, owner]);

  const openSocial = useCallback((filter?: SocialFilter) => {
    navigate({ view: "social", filter: filter ?? null });
  }, [navigate]);

  const closeSocial = useCallback(() => {
    let saved: SearchState | null = null;
    let y = 0;
    try {
      const raw = JSON.parse(sessionStorage.getItem("ro:tn-survey-scroll") ?? "null") as (SearchState & { y?: number }) | null;
      saved = raw; y = raw?.y ?? 0;
    } catch { saved = null; }
    pendingRestore.current = y;
    if (saved && saved.view !== "social") navigate(saved, true);
    else if (window.history.length > 1) window.history.back();
    else navigate({ view: "op", slot: "all", profile: "" }, true);
  }, [navigate]);

  useEffect(() => {
    if (view === "social" || pendingRestore.current == null) return;
    const y = pendingRestore.current;
    pendingRestore.current = null;
    const restore = () => window.scrollTo({ top: y, behavior: "auto" });
    const timer = window.setTimeout(restore, 320);
    const late = window.setTimeout(restore, 640);
    const settle = window.setTimeout(restore, 850);
    const frame = requestAnimationFrame(() => requestAnimationFrame(restore));
    return () => { cancelAnimationFrame(frame); window.clearTimeout(timer); window.clearTimeout(late); window.clearTimeout(settle); };
  }, [profileKey, slotKey, socialFilter, view]);

  async function download() {
    setDownloading(true);
    try {
      const response = await fetch(`/api/survey/download?state=${config.slug}`);
      if (!response.ok) throw new Error("That data could not be downloaded.");
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${config.slug}-survey-export.xlsx`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } finally {
      setDownloading(false);
    }
  }

  return (
    <main className={cn("tn-dashboard relative min-h-0 bg-[color:var(--theme-surface)] text-[16px] text-[var(--p-ink)]", config.slug === "karnataka" ? "ka-theme" : config.slug === "telangana" ? "tg-theme" : undefined)}>
      {pageTitle && <h1 className="sr-only">{pageTitle}</h1>}
      <div className={cn("fixed left-0 top-0 z-50 h-0.5 bg-[color:var(--theme-text)] transition-all duration-200", slowLoad ? "w-full opacity-100" : "w-0 opacity-0")} aria-hidden />
      <div className={cn("mx-auto w-full px-4 pb-20 pt-20 sm:pt-20", config.slug === "karnataka" ? "max-w-[1184px] sm:px-8" : "max-w-[1680px] sm:px-6 xl:px-8")}>
        <header className="flex w-full flex-wrap items-center gap-3">
          <div className="order-2 flex w-full min-w-0 flex-wrap items-center gap-2 min-[900px]:order-1 min-[900px]:w-auto min-[900px]:gap-3">
            {config.neutralHeader ? (
              <LiveHeader stateShort={config.stateShort} title={config.neutralHeader} />
            ) : (
              <div className="inline-flex min-h-11! shrink-0 items-center gap-2 rounded-full border border-[color:var(--theme-border)] bg-[color:var(--theme-surface)] py-1.5 pl-1.5 pr-4">
                <span data-identity-logo className="grid size-11 place-items-center rounded-full bg-[color:var(--party-badge-surface)] ring-1 ring-black/5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={config.identity.logo} alt={`${config.identity.name} symbol`} width={40} height={27} className="h-auto w-10 object-contain" />
                </span>
                <span className="leading-tight">
                  <span className="block text-[17px] font-bold text-[color:var(--theme-text)]">{config.identity.name}</span>
                  <span className="block text-[14px] text-[color:var(--theme-text-3)]">{config.identity.state}</span>
                </span>
              </div>
            )}
            {config.slug !== "andhra-pradesh-2024" && (
              <div
                role="img"
                aria-label="ReachOut Analytics & Pramanya Strategy"
                data-partner-lockup
                className="flex w-full min-h-[60px] flex-wrap items-center gap-2 rounded-2xl border border-[color:var(--theme-border)] bg-[color:var(--theme-surface)] px-3 py-2 sm:w-auto sm:gap-3 sm:px-4 min-[900px]:min-h-[72px] min-[900px]:gap-[14px] min-[900px]:px-[18px]"
              >
                <span className="logo-light contents">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/brand/reachout-logo-light.svg" alt="" width={1290} height={285} className="h-7 w-auto max-w-[132px] object-contain sm:h-[30px] sm:max-w-[142px] min-[900px]:h-[34px] min-[900px]:max-w-[154px]" decoding="async" />
                </span>
                <span className="logo-dark contents">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/brand/reachout-logo-dark.svg" alt="" width={1290} height={285} className="h-7 w-auto max-w-[132px] object-contain sm:h-[30px] sm:max-w-[142px] min-[900px]:h-[34px] min-[900px]:max-w-[154px]" decoding="async" />
                </span>
                <span aria-hidden className="text-[18px] font-medium leading-none text-[color:var(--theme-text-3)] sm:text-[20px] min-[900px]:text-[22px]">&amp;</span>
                <span className="rounded-md bg-white px-1 py-0.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/partners/pramanya.png" alt="" width={312} height={66} className="h-7 w-auto max-w-[132px] object-contain sm:h-[30px] sm:max-w-[142px] min-[900px]:h-[34px] min-[900px]:max-w-[160px]" decoding="async" />
                </span>
              </div>
            )}
            {config.slug === "karnataka" && (
              <Link href="/case-studies" className="tap-44 ml-auto inline-flex min-h-11 shrink-0 items-center min-[900px]:hidden">
                <span className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[color:var(--theme-border)] bg-[color:var(--theme-surface)] px-3 text-[12.5px] text-[color:var(--theme-text-3)] transition-colors hover:border-[color:var(--theme-text)] hover:text-[color:var(--theme-text)]">
                  <ArrowLeft className="size-3.5" /><span className="sm:hidden">Back</span>
                </span>
              </Link>
            )}
          </div>
          <div className="order-1 flex w-full flex-wrap items-center gap-2 min-[900px]:order-2 min-[900px]:ml-auto min-[900px]:w-auto">
            {config.slug !== "karnataka" && <Link href="/case-studies" className="tap-44 inline-flex min-h-11 shrink-0 items-center">
              <span className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[color:var(--theme-border)] bg-[color:var(--theme-surface)] px-3 text-[12.5px] text-[color:var(--theme-text-3)] transition-colors hover:border-[color:var(--theme-text)] hover:text-[color:var(--theme-text)]">
                <ArrowLeft className="size-3.5" /><span className="hidden sm:inline">Back to Projects & Predictions</span><span className="sm:hidden">Back</span>
              </span>
            </Link>}
            {!config.neutralHeader && <p className="text-[15px] font-medium tabular-nums text-[color:var(--theme-text-2)]">{int(model.n_total)} responses</p>}
            {owner && (
              <button type="button" onClick={() => void download()} disabled={downloading} className="inline-flex min-h-11! items-center gap-1.5 rounded-full border border-[color:var(--theme-text)] px-4 text-[13px] font-semibold text-[color:var(--theme-text)] hover:bg-[color:var(--theme-text)] hover:text-[color:var(--theme-surface)] disabled:opacity-50">
                <ArrowDownToLine className="size-4" /> {downloading ? "Preparing..." : "Download data"}
              </button>
            )}
            {config.slug === "karnataka" && (
              <Link href="/case-studies" className="tap-44 hidden min-h-11 shrink-0 items-center min-[900px]:inline-flex">
                <span className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[color:var(--theme-border)] bg-[color:var(--theme-surface)] px-3 text-[12.5px] text-[color:var(--theme-text-3)] transition-colors hover:border-[color:var(--theme-text)] hover:text-[color:var(--theme-text)]">
                  <ArrowLeft className="size-3.5" /><span>Back to Projects & Predictions</span>
                </span>
              </Link>
            )}
          </div>
        </header>

        {config.slug === "karnataka" ? (
          <div className="ka-rail mt-4">
            <div className="ka-rail-primary">
              {(() => {
                const card = model.cards.find((item) => item.key === "rd");
                if (!card) return null;
                return (
                  <button type="button" data-period-card="rd" aria-pressed={view === "rd"} onMouseEnter={() => prefetch("rd", postPollDefault)} onClick={() => { setDistrict(null); setAcNo(null); navigate({ view: "rd", slot: postPollDefault, profile: "", filter: null }); revealActive(); if (kaDpLocked && view !== "rd") window.setTimeout(() => dpRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 80); }}
                    className="tn-period-card group relative flex min-h-[104px] w-full flex-col px-4 py-[14px] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--theme-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--theme-surface)]">
                    <div className="flex w-full items-center gap-2">
                      <p className="min-w-0 text-[17px] font-bold leading-tight text-[color:var(--theme-text)]">Dissemination Plan</p>
                      {kaDpLocked && <LockKeyhole className="size-3.5 shrink-0 text-[color:var(--theme-text-3)]" aria-label="Locked" />}
                    </div>
                    <div className={cn(kaDpLocked && "pointer-events-none select-none blur-[4px] opacity-70")} aria-hidden={kaDpLocked || undefined}>
                      {shareLine(card.expected)}
                      {card.seats ? seatLine(card.seats) : null}
                    </div>
                  </button>
                );
              })()}
              <div className="ka-month-chips" role="group" aria-label="Dissemination months">
                {topMonthCards.map((item) => {
                  const selected = view === "rd" && (slot.key === item.key || slot.monthKey === item.key);
                  return (
                    <button key={`month-${item.key}`} type="button" data-month-card data-slot-active={selected ? "true" : undefined} aria-pressed={selected} onMouseEnter={() => prefetch("rd", item.key)} onClick={() => { setDistrict(null); setAcNo(null); navigate({ view: "rd", slot: item.key, profile: "", filter: null }); if (kaDpLocked && view !== "rd") window.setTimeout(() => dpRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 80); }}
                      className={cn("ka-month-chip", selected && "ka-month-chip-selected")}>
                      <span className={cn(kaDpLocked && "blur-[3px] opacity-70")}>{item.buttonLabel}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            <button type="button" data-live-card aria-pressed={view === "live"} onClick={() => { setDistrict(null); setAcNo(null); navigate({ view: "live", slot: "all", profile: "", filter: null }); }}
              className="tn-period-card group relative flex min-h-[104px] w-full flex-col px-4 py-[14px] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--theme-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--theme-surface)]">
              <div className="flex w-full items-center justify-between gap-2">
                <p className="min-w-0 text-[17px] font-bold leading-tight text-[color:var(--theme-text)]">KA Live Tracker</p>
                <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-[color:var(--theme-negative)]"><span className="relative grid size-2 place-items-center"><span aria-hidden className="live-ping live-anim absolute inset-0 rounded-full border border-[color:var(--theme-negative)]" /><span aria-hidden className="size-1.5 rounded-full bg-[color:var(--theme-negative)]" /></span>Live</span>
              </div>
              <p className="mt-1.5 text-[13.5px] font-medium text-[color:var(--theme-text-3)]">Rounds, history and stratified</p>
            </button>
            {socialLocked ? (
              <LockedCard title={config.socialCardTitle ?? "Social Media Dissemination"} subtitle="Reach & engagement" detail={lockDetail("social-card")} icons={<SocialCluster iconSize={22} tileSize={24} columns={2} />} />
            ) : (
              <button type="button" aria-pressed={view === "social"} data-social-card className="tn-period-card group relative flex min-h-[104px] w-full flex-col px-4 py-[14px] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--theme-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--theme-surface)]" onMouseEnter={() => prefetchSocial()} onPointerDown={() => prefetchSocial()} onFocus={() => prefetchSocial()} onClick={() => openSocial()}>
                <p data-social-title className="flex min-w-0 items-center text-[17px] font-bold leading-tight text-[color:var(--theme-text)]">{config.socialCardTitle ?? "Social Media Dissemination"}</p>
                <span data-social-icons className="mt-1.5 flex items-center"><SocialCluster iconSize={22} tileSize={24} columns={2} /></span>
                <p data-social-subtitle className="mt-1 text-[12.5px] font-medium text-[color:var(--theme-text-3)]">Reach & engagement</p>
              </button>
            )}
          </div>
        ) : (
        <div className={cn("period-rail no-scrollbar -mx-4 mt-4 flex snap-x items-stretch gap-3 overflow-x-auto px-4 pb-1 min-[640px]:mx-0 min-[640px]:grid min-[640px]:grid-cols-2 min-[640px]:overflow-visible min-[640px]:px-0", desktopGrid)}>
          {model.cards.map((card) => {
            const selected = !config.singleTabBar && view === card.key;
            const label = config.singleTabBar && card.key === "rd" ? (config.slug === "karnataka" ? "Dissemination Plan" : "Opinion poll") : card.label.replace(" (Live tracking)", "");
            return (
              <button key={card.key} type="button" data-period-card={card.key} data-slot-active={selected ? "true" : undefined} aria-pressed={selected} onMouseEnter={() => prefetch(card.key, card.key === "rd" ? postPollDefault : "all")} onClick={() => { setDistrict(null); setAcNo(null); navigate({ view: card.key, slot: card.key === "rd" ? postPollDefault : "all", profile: "", filter: null }); if (config.singleTabBar && card.key === "rd") revealActive(); }}
                className="tn-period-card group relative flex min-h-[104px] w-[300px] max-w-[calc(100vw-2rem)] min-w-[260px] shrink-0 min-[640px]:w-auto min-[640px]:max-w-none snap-start flex-col px-4 py-[14px] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--theme-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--theme-surface)] min-[640px]:min-w-0">
                <div className="flex w-full items-center justify-between gap-2">
                  <p className="min-w-0 text-[17px] font-bold leading-tight text-[color:var(--theme-text)]">{label}</p>
                  {config.singleTabBar ? (
                    <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-[color:var(--theme-positive)]">
                      <span className="relative grid size-2 place-items-center"><span aria-hidden className="live-ping live-anim absolute inset-0 rounded-full border border-[color:var(--live-green)]" /><span aria-hidden className="size-1.5 rounded-full bg-[color:var(--live-green)]" /></span>
                      Live
                    </span>
                  ) : (
                    <span className="shrink-0 text-[13px] font-medium tabular-nums text-[color:var(--theme-text-3)]">{int(card.n)} responses</span>
                  )}
                </div>
                {shareLine(card.expected)}
                {config.singleTabBar && card.seats ? seatLine(card.seats) : null}
              </button>
            );
          })}
          {topMonthCards.map((item) => {
            const selected = view === "rd" && (slot.key === item.key || slot.monthKey === item.key);
            const itemExpected = item.expected[config.stateName] ?? {};
            const subs = slots.filter((candidate) => candidate.subKey && candidate.monthKey === item.key);
            const hint = `${int(item.n)} answers${item.from ? ` · ${item.from} to ${item.to}` : ""}${subs.length ? ` · ${subs.map((sub) => weekLabel(sub.from, sub.to, sub.n)).join(", ")}` : ""}`;
            return (
              <button key={`month-${item.key}`} type="button" data-month-card data-slot-active={selected ? "true" : undefined} aria-pressed={selected} title={hint} disabled={kaDpLocked} aria-hidden={kaDpLocked || undefined} tabIndex={kaDpLocked ? -1 : undefined} onMouseEnter={() => prefetch(periodKey, item.key)} onClick={() => { setDistrict(null); setAcNo(null); navigate({ slot: item.key, profile: "" }); }}
                className={cn("tn-period-card group relative flex min-h-[104px] w-[300px] max-w-[calc(100vw-2rem)] min-w-[260px] shrink-0 min-[640px]:w-auto min-[640px]:max-w-none snap-start flex-col px-4 py-[14px] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--theme-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--theme-surface)] min-[640px]:min-w-0", kaDpLocked && "pointer-events-none blur-[3px] opacity-75")}>
                <div className="flex w-full items-center justify-between gap-2">
                  <p className="min-w-0 text-[17px] font-bold leading-tight text-[color:var(--theme-text)]">{item.buttonLabel}</p>
                </div>
                {shareLine(itemExpected)}
              </button>
            );
          })}
          {config.slug === "karnataka" && (
            <button type="button" data-live-card aria-pressed={view === "live"} onClick={() => { setDistrict(null); setAcNo(null); navigate({ view: "live", slot: "all", profile: "", filter: null }); }}
              className={cn("tn-period-card group relative flex min-h-[104px] w-[300px] max-w-[calc(100vw-2rem)] min-w-[260px] shrink-0 min-[640px]:w-auto min-[640px]:max-w-none snap-start flex-col px-4 py-[14px] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--theme-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--theme-surface)] min-[640px]:min-w-0")}>
              <div className="flex w-full items-center justify-between gap-2">
                <p className="min-w-0 text-[17px] font-bold leading-tight text-[color:var(--theme-text)]">KA Live Tracker</p>
                <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-[color:var(--theme-positive)]"><span className="relative grid size-2 place-items-center"><span aria-hidden className="live-ping live-anim absolute inset-0 rounded-full border border-[color:var(--live-green)]" /><span aria-hidden className="size-1.5 rounded-full bg-[color:var(--live-green)]" /></span>Live</span>
              </div>
              <p className="mt-1.5 text-[13.5px] font-medium text-[color:var(--theme-text-3)]">Rounds, history and stratified</p>
            </button>
          )}
          {socialLocked ? (
            <LockedCard
              title={config.socialCardTitle ?? "Social Media Dissemination"}
              subtitle="Reach & engagement"
              detail={lockDetail("social-card")}
              icons={<SocialCluster iconSize={22} tileSize={24} columns={2} />}
              className={cn(!config.singleTabBar && cardCount === 3 && "min-[640px]:col-span-2 min-[1280px]:col-span-1")}
            />
          ) : (
            <button type="button" aria-pressed={view === "social"} data-social-card className={cn("tn-period-card group relative flex min-h-[104px] w-[300px] max-w-[calc(100vw-2rem)] min-w-[260px] shrink-0 min-[640px]:w-auto min-[640px]:max-w-none snap-start flex-col px-4 py-[14px] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--theme-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--theme-surface)] min-[640px]:min-w-0", !config.singleTabBar && cardCount === 3 && "min-[640px]:col-span-2 min-[1280px]:col-span-1")} onMouseEnter={() => prefetchSocial()} onPointerDown={() => prefetchSocial()} onFocus={() => prefetchSocial()} onClick={() => openSocial()}>
              <p data-social-title className="flex min-w-0 items-center text-[17px] font-bold leading-tight text-[color:var(--theme-text)]">{config.socialCardTitle ?? "Social Media Dissemination"}</p>
              <span data-social-icons className="mt-1.5 flex items-center"><SocialCluster iconSize={22} tileSize={24} columns={2} /></span>
              <p data-social-subtitle className="mt-1 text-[12.5px] font-medium text-[color:var(--theme-text-3)]">Reach & engagement</p>
            </button>
          )}
        </div>
        )}


        {config.slug === "karnataka" && view === "rd" && slots.some((item) => item.subKey && item.monthKey === slot.monthKey) && (
          <div className={cn("mt-2 flex min-w-0 flex-wrap items-center gap-1.5", kaDpLocked && "pointer-events-none blur-[2px] opacity-75")} aria-hidden={kaDpLocked || undefined}>
            <span className="shrink-0 text-[11px] font-bold uppercase tracking-[0.12em] text-[color:var(--theme-warning)]">Rounds</span>
            {slots.filter((item) => item.subKey && item.monthKey === slot.monthKey).map((item) => {
              const subLead = leaderOf(item.expected[config.stateName] ?? {}, parties) ?? config.parties[0];
              return <Pill key={item.key} selected={slot.key === item.key} dataActive={slot.key === item.key} colour={colour(subLead)} party={subLead} label={item.buttonLabel} disabled={kaDpLocked} onMouseEnter={() => prefetch(periodKey, item.key)} onClick={() => navigate({ slot: item.key, profile: "" })}>{item.buttonLabel}</Pill>;
            })}
          </div>
        )}
        {!config.singleTabBar && view !== "social" && (
          <div className="mt-4 flex min-w-0 items-center gap-2">
            <span className="shrink-0 text-[12px] font-bold uppercase tracking-[0.12em] text-[color:var(--theme-warning)]">{config.periodLabels[view] ?? config.monthLabel}</span>
            <div className="edge-fade-right no-scrollbar flex min-w-0 flex-1 flex-nowrap items-center gap-2 overflow-x-auto pb-1 snap-x" role="group" aria-label="Survey time slot">
            {slots.filter((item) => !item.subKey).map((item) => {
              const itemLead = leaderOf(item.expected[config.stateName] ?? {}, parties) ?? config.parties[0];
              const subs = slots.filter((candidate) => candidate.subKey && candidate.monthKey === item.key);
              return (
                <div key={item.key} className="relative shrink-0 snap-start">
                  <button type="button" data-month-pill data-slot-active={slot.key === item.key || slot.monthKey === item.key ? "true" : undefined} aria-pressed={slot.key === item.key || slot.monthKey === item.key} onMouseEnter={() => prefetch(periodKey, item.key)} onClick={(event) => {
                      navigate({ slot: item.key, profile: "" });
                      const strip = event.currentTarget.closest(".no-scrollbar") as HTMLElement | null;
                      if (strip) {
                        const sr = strip.getBoundingClientRect(), br = event.currentTarget.getBoundingClientRect();
                        strip.scrollTo({ left: strip.scrollLeft + br.left - sr.left - (strip.clientWidth - br.width) / 2, behavior: "smooth" });
                      }
                    }}
                    className={cn("min-h-11! rounded-full border px-4 text-[14px] font-semibold transition-colors duration-[120ms]", slot.key === item.key || slot.monthKey === item.key ? "border-[1.5px] border-[color:var(--theme-text)] shadow-[0_1px_2px_rgba(0,0,0,0.06),0_4px_12px_rgba(0,0,0,0.05)]" : "border-[color:var(--theme-border)] hover:border-[color:var(--theme-border-strong)]")}
                    style={{ background: slot.key === item.key || slot.monthKey === item.key ? colour(itemLead) : `color-mix(in srgb, ${colour(itemLead)} 16%, var(--theme-surface))`, color: slot.key === item.key || slot.monthKey === item.key ? (needsWhite(itemLead) ? "#fff" : "#0B0B0C") : "var(--theme-text)" }}>
                    {item.buttonLabel}{subs.length ? <ChevronDown className="ml-1 inline size-4" /> : null}
                  </button>
                </div>
              );
            })}
            {slots.filter((candidate) => candidate.subKey && candidate.monthKey === (slot.monthKey ?? "")).map((item) => {
              const subLead = leaderOf(item.expected[config.stateName] ?? {}, parties) ?? config.parties[0];
              return <Pill key={item.key} selected={slot.key === item.key} dataActive={slot.key === item.key} colour={colour(subLead)} party={subLead} label={item.buttonLabel} onMouseEnter={() => prefetch(periodKey, item.key)} onClick={(event) => {
                navigate({ slot: item.key, profile: "" });
                const strip = event.currentTarget.closest(".no-scrollbar") as HTMLElement | null;
                if (strip) {
                  const sr = strip.getBoundingClientRect(), br = event.currentTarget.getBoundingClientRect();
                  strip.scrollTo({ left: strip.scrollLeft + br.left - sr.left - (strip.clientWidth - br.width) / 2, behavior: "smooth" });
                }
              }}>{item.buttonLabel}</Pill>;
            })}
          </div>
          </div>
        )}

        {socialMounted && (
          <div className={cn("mt-4", view === "social" ? "tn-crossfade" : "hidden")}>
            {view === "social" && socialLocked ? (
              <LockedSection title={config.socialCardTitle ?? "Social Media Dissemination"} detail={lockDetail("social")} height={460} rows={5} />
            ) : (
              <TnSocialMedia stateSlug={config.slug} config={config} initialFilter={socialFilter} initialOverview={socialOverviewRef.current} onClose={closeSocial} owner={owner} socialScope={socialLocked ? "locked" : locks.social} />
            )}
          </div>
        )}
        {view === "live" && config.slug === "karnataka" && <KaLiveTracker owner={owner} />}
        <div ref={dpRef} className={view === "social" || view === "live" ? "hidden" : "relative"}>
          {kaDpLocked && (
            <div className="pointer-events-none sticky top-24 z-20 h-0">
              <div className="pointer-events-auto mx-auto flex w-full justify-center px-3 pt-6">
                <KaDpGate onUnlock={() => setKaDpUnlocked(true)} />
              </div>
            </div>
          )}
          <div className={cn("ka-dp-reference transition-[filter,opacity] duration-[400ms]", kaDpLocked && "pointer-events-none select-none blur-[14px] opacity-75")} aria-hidden={kaDpLocked || undefined} inert={kaDpLocked ? true : undefined}>

          <>
            <div tabIndex={0} role="region" aria-label="Party cards" className={cn("edge-fade-right no-scrollbar mt-4 grid grid-cols-2 gap-3 min-[640px]:flex min-[640px]:snap-x min-[640px]:overflow-x-auto min-[640px]:pb-1 min-[1100px]:grid", parties.length === 4 ? "min-[1100px]:grid-cols-4" : "min-[1100px]:grid-cols-5")}>
              {cardParties.map((party, partyIndex) => {
                const value = expected[party] ?? 0;
                const perParty = Math.max(0, 100 - Math.abs(value - (actual[party] ?? 0)));
                return (
                  <div key={party} className={cn("min-w-0 rounded-2xl border border-[color:var(--theme-border)] bg-[color:var(--theme-surface)] p-4 shadow-[0_8px_24px_rgba(0,0,0,0.03)] min-[640px]:min-w-[160px] min-[640px]:flex-1 min-[640px]:snap-start min-[1100px]:min-w-0", partyIndex === 4 && "col-span-2 min-[640px]:col-span-1")}>
                    <p className="flex items-center gap-1.5 text-[13px] font-semibold text-[color:var(--theme-text-2)]"><PartyBadge party={party} size={28} />{partyLabel(party)} · {view === "ex" ? "share" : "expected"}</p>
                    <p className="tn-number mt-1 text-[38px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-[color:var(--theme-text)]"><CountUp value={value} decimals={2} suffix="%" /></p>
                    <p className="mt-1.5 text-[12.5px] font-semibold text-[color:var(--theme-negative)]">Actual {config.actualYear ?? (config.cardStyle === "ap" ? "2024" : "2026")}: {pct2(actual[party])}</p>
                    {!(config.cardStyle === "ap" && view === "rd") && <p className="mt-0.5 text-[12.5px] font-semibold text-[color:var(--theme-positive)]">Accuracy {perParty.toFixed(1)}%</p>}
                  </div>
                );
              })}
            </div>

            {locks.profile ? (
              <LockedSection title={`${config.profileHeading ?? "Voter profile"} · ${slot.buttonLabel}`} detail={lockDetail("profile")} height={520} rows={5} className="mt-3" />
            ) : profiles.length > 0 && (
              <Section title={`${config.profileHeading ?? "Voter profile"} · ${slot.buttonLabel}`} className="mt-3">
                <PillRow label="PROFILE" ariaLabel="Voter profile" className="mt-3" wrap={config.singleTabBar}>
                  {(() => {
                    const configured = config.profileGroups?.[periodKey];
                    const groups = configured?.length
                      ? configured.map((group) => ({ label: group.label, keys: group.keys.filter((key) => profiles.includes(key)) })).filter((group) => group.keys.length)
                      : [{ label: "", keys: profiles }];
                    return groups.map((group, groupIndex) => (
                      <span key={`${group.label}-${groupIndex}`} className="contents">
                        {group.label && (
                          <span className="flex shrink-0 items-center gap-1.5 pl-1 text-[12px] font-bold uppercase tracking-[0.12em] text-[color:var(--theme-text-3)]">
                            {groupIndex > 0 && <span className="mr-1 h-5 w-px bg-[color:var(--theme-border)]" aria-hidden />}
                            {group.label}
                          </span>
                        )}
                        {group.keys.map((key) => {
                          const profileLead = weightedLeader(slot.profiles[key], parties) ?? leadParty ?? parties[0] ?? "Others";
                          return (
                            <Pill
                              key={key}
                              selected={activeProfile === key}
                              colour={config.profileAccent ?? colour(profileLead)}
                              variant="profile"
                              profileTab={key}
                              label={slot.demoCatalog[key]?.label ?? key}
                              onClick={(event) => {
                                navigate({ profile: key });
                                const strip = event.currentTarget.closest(".no-scrollbar") as HTMLElement | null;
                                if (strip) {
                                  const sr = strip.getBoundingClientRect(), br = event.currentTarget.getBoundingClientRect();
                                  strip.scrollTo({ left: strip.scrollLeft + br.left - sr.left - (strip.clientWidth - br.width) / 2, behavior: "smooth" });
                                }
                              }}
                            >
                              {slot.demoCatalog[key]?.label ?? key}
                            </Pill>
                          );
                        })}
                      </span>
                    ));
                  })()}
                </PillRow>
                <div className="mt-3">
                  <LazyMount minHeight={540} eager={config.slug === "karnataka"}>
                    {!demo && activeProfile === "ac" ? <div className="rounded-xl border border-[color:var(--theme-border)] bg-[color:var(--theme-surface-3)] p-6 text-[14px] text-[color:var(--theme-text-3)]">Loading assembly table...</div> :
                      demo ? <div key={`${slot.key}:${activeProfile}`} className="tn-fade-slide"><TnProfileTable demo={demo} parties={parties} profileKey={activeProfile} periodKey={view} slotLabel={slot.label} average={average} slotLeader={leadParty ?? parties[0] ?? ""} targetParty={activeTargetParty} targetMode={targetMode} targetPillParty={config.target?.pillParty ?? config.parties[0]} targetTooltip={config.target ? (targetMode === "gap" ? config.target.tooltipGap ?? config.target.tooltipGeo : ["zone", "area", "dist", "ac"].includes(activeProfile) ? config.target.tooltipGeo : config.target.tooltipOther) : ""} allowTarget={Boolean(config.target?.periods.includes(view))} showCampaignsLink={config.showCampaignLinks ?? config.cardStyle !== "ap"} threshold={activeThreshold} countBelowThreshold={Boolean(config.countBelowThreshold)} partyLabels={config.partyLabels}
                        onTarget={(payload) => openSocial(targetFilter(payload))}
                        onPrefetchTarget={(payload) => prefetchTarget(targetFilter(payload))}
                        onCampaigns={(payload) => openSocial({ match: "campaigns", kind: payload.kind, place: payload.place, label: payload.place })}
                        onGroup={(group) => openSocial({ match: "group", group, label: group })}
                      /></div> : null}
                  </LazyMount>
                </div>
              </Section>
            )}
            {locks.swing ? (
              <LockedSection title={`${config.cardStyle === "ap" ? "Region swing" : "Zone swing"} · ${slot.label}`} detail={lockDetail("swing")} height={380} rows={5} className="mt-3" />
            ) : (
              <LazyMount minHeight={380} eager={config.slug === "karnataka"}><SwingSection data={model} swing={model.swing} parties={parties} period={view} slot={slot.key} config={config} /></LazyMount>
            )}
            {!config.hideMap && (locks.map ? (
              <LockedSection title={config.map.heading} detail={lockDetail("map")} heightClass="min-h-[380px] md:min-h-[680px] xl:min-h-[700px]" rows={6} className="mt-3" />
            ) : (
            <section ref={mapHostRef} className="relative mt-3 scroll-mt-28 rounded-2xl border border-[color:var(--theme-border)] bg-[color:var(--theme-surface)] p-3 shadow-[0_10px_30px_rgba(0,0,0,0.035)] sm:p-4" aria-label={`${config.stateName} map`}>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-[23px] font-semibold leading-tight tracking-[-0.02em] text-[color:var(--theme-text)]">{district ?? (acNo != null ? `Assembly constituency ${acNo}` : config.map.heading)}</h2>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(district || acNo != null) && (
                      <button type="button" onClick={() => { setDistrict(null); setAcNo(null); }} className="inline-flex min-h-11! items-center gap-1.5 rounded-full border border-[color:var(--theme-border)] bg-[color:var(--theme-surface)] px-3.5 text-[13px] font-semibold text-[color:var(--theme-text)] transition-colors hover:border-[color:var(--theme-text)] hover:bg-[color:var(--theme-surface-3)]">
                        <ArrowLeft className="size-4" /> Back to state
                      </button>
                    )}
                  </div>
                </div>
                <div className={cn("relative h-[380px] overflow-hidden rounded-xl border border-[color:var(--theme-border)] bg-[color:var(--theme-surface-2)] transition-opacity md:h-[680px] xl:h-[700px]", mapLoading && "opacity-60")}>
                  {mapMounted ? (config.slug === "andhra-pradesh-2024" ? <ApMap
                    acs={map.acs}
                    districts={map.districts}
                    district={district}
                    acNo={acNo}
                    year="2026"
                    theme={theme}
                    fitKey={0}
                    onSelectDistrict={(name) => { setDistrict(name); setAcNo(null); }}
                    onSelectAc={(no) => setAcNo(no)}
                    onReset={() => { setDistrict(null); setAcNo(null); }}
                    tooltip={(payload) => {
                      const row = payload.kind === "district" ? map.districtRows[payload.name] : payload.no != null ? map.acRows[String(payload.no)] : undefined;
                      const shares = row?.shares as Record<string, number> | null | undefined;
                      const ranked = parties
                        .map((party) => ({ party, value: Number(shares?.[config.map.shareKey[party] ?? party] ?? 0) * 100 }))
                        .sort((a, b) => b.value - a.value);
                      return { title: payload.name, leader: shares && ranked[0] && ranked[0].value > 0 ? ranked[0].party : null, rows: shares ? ranked : [] };
                    }}
                  /> : <TamilNaduMap
                    acs={map.acs}
                    districts={map.districts}
                    district={district}
                    acNo={acNo}
                    year="2026"
                    theme={theme}
                    fitKey={0}
                    onSelectDistrict={(name) => { setDistrict(name); setAcNo(null); }}
                    onSelectAc={(no) => setAcNo(no)}
                    onReset={() => { setDistrict(null); setAcNo(null); }}
                    tooltip={(payload) => {
                      const row = payload.kind === "district" ? map.districtRows[canonicalDistrictName(payload.name)] : payload.no != null ? map.acRows[String(payload.no)] : undefined;
                      const shares = row?.shares as Record<string, number> | null | undefined;
                      const ranked = parties
                        .map((party) => ({ party, value: Number(shares?.[config.map.shareKey[party] ?? party] ?? 0) * 100 }))
                        .sort((a, b) => b.value - a.value);
                      return { title: payload.name, leader: shares && ranked[0] && ranked[0].value > 0 ? ranked[0].party : null, rows: shares ? ranked : [] };
                    }}
                  />) : <div className="grid h-full place-items-center text-[14px] text-[color:var(--theme-text-3)]">Preparing map...</div>}
                  {mapLoading && <p role="status" className="absolute inset-0 grid place-items-center text-[14px] font-semibold text-[color:var(--theme-text-3)]">Loading map...</p>}
                </div>
                <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-[color:var(--theme-text-2)]">
                  {parties.map((party) => <span key={party} className="inline-flex items-center gap-1.5"><PartyBadge party={party} size={16} />{party}</span>)}
                  <span className="inline-flex items-center gap-1.5"><span className="h-3 w-6 rounded-[2px] bg-[#94A3B8] ring-1 ring-inset ring-black/10" />No data / under 30</span>
                </div>
                <div className="sr-only">
                <table>
                  <caption>{config.stateName} district results</caption>
                  <thead><tr><th scope="col">District</th>{parties.map((party) => <th key={party} scope="col">{party}</th>)}</tr></thead>
                  <tbody>
                    {Object.entries(map.districtRows).map(([districtName, row]) => {
                      const shares = row?.shares as Record<string, number> | null | undefined;
                      return <tr key={districtName}><th scope="row">{districtName}</th>{parties.map((party) => <td key={party}>{shares?.[config.map.shareKey[party] ?? party] != null ? `${(Number(shares[config.map.shareKey[party] ?? party]) * 100).toFixed(1)}%` : "No data"}</td>)}</tr>;
                    })}
                  </tbody>
                </table>
                </div>
              </section>
              ))}
            {config.slug === "karnataka" && <KaCmPreference data={model.meta?.cm} />}
            {locks.seats ? (
              <LockedSection title={`${config.seatsHeading ?? "Seats by zone"} · ${slot.label}`} detail={lockDetail("seats")} height={460} rows={5} className="mt-3" />
            ) : (
              <LazyMount minHeight={520} eager={config.slug === "karnataka"}><SeatsByZone data={model} parties={parties} seats={seats} periodKey={view} slotLabel={slot.label} config={config} /></LazyMount>
            )}
            {config.summaryCard ? <KarnatakaSummary model={model} parties={parties} expected={expected} slot={slot} /> : null}
          </>
          </div>
        </div>
      </div>
    </main>
  );
}


function KarnatakaSummary({ model, parties, slot }: { model: TnClientModel; parties: string[]; expected: SurveyShare; slot: TnSlotModel }) {
  const meta = (model.meta ?? {}) as Record<string, unknown>;
  const summary = (meta.summary ?? {}) as { latestEntry?: string; pastVote?: Record<string, { INC: number; BJP: number; JDS: number; Others: number; seats: number[]; majority: string | null }> };
  const pastVote = summary.pastVote ?? {};
  const all = model.slots.rd?.find((item) => item.key === "all") ?? slot;
  const months = (model.slots.rd ?? []).filter((item) => item.key !== "all" && !item.subKey).sort((a, b) => b.key.localeCompare(a.key));
  const rows = [all, ...months];
  const display = (party: string) => party === "JDS" ? "JD(S)" : party;
  const suffix = (seats: number[]) => {
    const leader = seats[0] >= seats[1] && seats[0] >= seats[2] && seats[0] >= seats[3] ? "INC" : seats[1] >= seats[0] && seats[1] >= seats[2] && seats[1] >= seats[3] ? "BJP" : seats[2] >= seats[0] && seats[2] >= seats[1] && seats[2] >= seats[3] ? "JD(S)" : "Others";
    const max = Math.max(...seats);
    return max >= 113 ? `(majority ${leader})` : "(hung)";
  };
  const pv = (key: string) => {
    if (key === "all") {
      const values = meta.pv as Record<string, number> | undefined;
      const seats = meta.pv_seats as Record<string, number> | undefined;
      if (!values || !seats) return null;
      return { INC: values.pv_INC, BJP: values.pv_BJP, JDS: values.pv_JDS, Others: values.pv_Others, seats: [seats.INC, seats.BJP, seats.JDS, seats.Others], majority: null };
    }
    return pastVote[key] ?? null;
  };
  return (
    <Section title="Data & projection summary" className="mt-3">
      <div className="mt-3 overflow-x-auto rounded-xl border border-[color:var(--theme-border)]" tabIndex={0} role="region" aria-label="Karnataka projection summary">
        <table className="w-full min-w-[900px] border-collapse text-[13px]">
          <thead className="bg-[color:var(--theme-surface-3)] text-left text-[11px] uppercase tracking-wide text-[color:var(--theme-text-3)]"><tr><th className="px-3 py-2.5">Period</th><th className="px-3 py-2.5 text-right">Answers</th><th className="px-3 py-2.5">Projection</th>{["INC", "BJP", "JDS"].map((party) => <th key={party} className="px-3 py-2.5 text-right"><span className="inline-flex items-center gap-1.5"><PartyBadge party={party} size={18} />{display(party)}</span></th>)}<th className="px-3 py-2.5 text-right">Seats</th></tr></thead>
          <tbody>
            {rows.map((item) => {
              const methodVote = item.expected.Karnataka ?? {};
              const methodSeats = [Number((item.seats as Record<string, unknown>).INC ?? 0), Number((item.seats as Record<string, unknown>).BJP ?? 0), Number((item.seats as Record<string, unknown>).JDS ?? 0), Number((item.seats as Record<string, unknown>).Others ?? 0)];
              const weighted = pv(item.key);
              const weightedVote = weighted ? weighted : null;
              const weightedSeats = weighted?.seats ?? null;
              return (
                <Fragment key={item.key}>
                  <tr className="border-t border-[color:var(--theme-border)]">
                    <th scope="row" rowSpan={weightedVote || weightedSeats ? 2 : 1} className="px-3 py-2.5 text-left font-semibold">{item.key === "all" ? "All months" : item.buttonLabel}</th>
                    <td rowSpan={weightedVote || weightedSeats ? 2 : 1} className="px-3 py-2.5 text-right tabular-nums">{int(item.n)}</td>
                    <td className="px-3 py-2 text-[color:var(--theme-text-2)]">2023 result + swing</td>
                    {["INC", "BJP", "JDS"].map((party) => <td key={party} className="px-3 py-2 text-right tabular-nums">{Number(methodVote[party] ?? 0).toFixed(1)}%</td>)}
                    <td className="px-3 py-2 text-right tabular-nums">{methodSeats.slice(0, 3).join(" – ")} <span className="text-[color:var(--theme-text-3)]">{suffix(methodSeats)}</span></td>
                  </tr>
                  {(weightedVote || weightedSeats) && (
                    <tr className="border-t border-[color:var(--theme-border)]">
                      <td className="px-3 py-2 text-[color:var(--theme-text-2)]">Past-vote weighted</td>
                      {["INC", "BJP", "JDS"].map((party) => <td key={party} className="px-3 py-2 text-right tabular-nums">{weightedVote ? `${Number(weightedVote[party as keyof typeof weightedVote] ?? 0).toFixed(1)}%` : "n/a"}</td>)}
                      <td className="px-3 py-2 text-right tabular-nums">{weightedSeats ? <>{weightedSeats.slice(0, 3).join(" – ")} <span className="text-[color:var(--theme-text-3)]">{suffix(weightedSeats)}</span></> : "n/a"}</td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </Section>
  );
}

function SwingSection({ data, swing, parties, period, slot, config }: { data: TnClientModel; swing: TnSwingPayload; parties: string[]; period: string; slot: string; config: CaseStudyConfig }) {
  const state = config.stateName;
  const sources = swing.sources[period] ?? [];
  const source = sources.find((item) => item.key === slot) ?? sources[0];
  if (!source) return <Section title={`${config.cardStyle === "ap" ? "Region swing" : "Zone swing"} · ${period === "ex" ? "Exit poll" : "Opinion poll"}`} className="mt-3"><p className="mt-2 text-[14px] text-[color:var(--theme-text-3)]">No swing data in this upload.</p></Section>;
  const fromLabel = config.swing.fromLabel[period] ?? "";
  const showActual = config.swing.showActual.includes(period);
  return (
    <Section title={`${config.cardStyle === "ap" ? "Region swing" : "Zone swing"} · ${source.label}`} className="mt-3">
      <div className="edge-fade-right mt-3 overflow-x-auto rounded-xl border border-[color:var(--theme-border)]" tabIndex={0} role="region" aria-label={`${config.cardStyle === "ap" ? "Region" : "Zone"} swing table`}>
        <table className="w-full min-w-[980px] border-collapse text-[15px]">
          <thead className="bg-[color:var(--theme-surface-3)] text-left text-[13px] uppercase tracking-wide text-[color:var(--theme-text-3)]"><tr><th scope="col" className="px-4 py-3">{config.cardStyle === "ap" ? "Region" : "Zone"}</th>{parties.map((party) => <th key={party} scope="col" className="px-4 py-3 text-center"><span className="inline-flex items-center gap-1.5"><PartyBadge party={party} size={20} />{displayParty(config, party)} {fromLabel}</span></th>)}</tr></thead>
          <tbody>
            {data.regions.map((region) => {
              const before = source.base?.[region] ?? data.base?.[region] ?? TN_2021_BASE[region as keyof typeof TN_2021_BASE];
              const after = source.expected[region];
              if (!before || !after) return null;
              return (
                <tr key={region} className={cn("border-t border-[color:var(--theme-border)]", region === state && "font-bold")}>
                  <th scope="row" className="sticky left-0 z-10 bg-[color:var(--theme-surface)] px-4 py-2.5 text-left">{data.zonelabels?.[region] ?? region}</th>
                  {parties.map((party) => {
                    const swing = (after[party] ?? 0) - (before[party] ?? 0);
                    const tone = swingTone(swing);
                    return <td key={party} className="px-4 py-2.5 text-center tabular-nums">{pct(before[party])} → {pct(after[party])} <span className={cn("ml-1 rounded px-1.5 py-0.5 text-[12px] font-bold", tone === "up" ? "bg-[color:var(--theme-positive-soft)] text-[color:var(--theme-positive)]" : tone === "down" ? "bg-[color:var(--theme-negative-soft)] text-[color:var(--theme-negative)]" : "text-[color:var(--theme-text-3)]")}>{swingLabel(swing)}</span>{showActual && region === state && data.actual[region]?.[party] != null && <span className="mt-0.5 block text-[12px] font-bold text-[color:var(--theme-negative)]">Actual {config.actualYear ?? (config.cardStyle === "ap" ? "2024" : "2026")}: {pct(data.actual[region][party])}</span>}</td>;
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Section>
  );
}

function SeatsByZone({ data, parties, seats, periodKey, slotLabel, config }: { data: TnClientModel; parties: string[]; seats: Record<string, unknown>; periodKey: string; slotLabel: string; config: CaseStudyConfig }) {
  const zones = (seats.zones as Record<string, Record<string, unknown>> | undefined) ?? {};
  const actualZones = (data.actualZones as Record<string, Record<string, unknown>> | undefined) ?? {};
  const actualSeats = data.actualSeats as Record<string, unknown>;
  const summaryParties = config.seatParties;
  const actualParties = config.actualParties;
  const majority = projectedMajority(seats, summaryParties, config.map.majority);
  const showActualColumns = config.cardStyle !== "ap";
  const compactSeatTable = !showActualColumns;
  const numberColumns = summaryParties.length + (showActualColumns ? actualParties.length : 0);
  const zoneWidth = compactSeatTable ? 34 : 26;
  const acsWidth = compactSeatTable ? 11 : 9;
  return (
    <Section title={`${config.seatsHeading ?? "Seats by zone"} · ${slotLabel}`} className="mt-3">
      <div className={cn("mt-3 grid gap-3", summaryParties.length === 2 ? "grid-cols-2" : summaryParties.length >= 5 ? "grid-cols-2 sm:grid-cols-5" : "grid-cols-2 sm:grid-cols-4")}>
        {summaryParties.map((party) => (
          <div key={party} className="rounded-xl border border-[color:var(--theme-border)] p-4">
            <p className="flex items-center gap-1.5 text-[13px] font-semibold text-[color:var(--theme-text-2)]"><PartyBadge party={party} size={28} />{displayParty(config, party)}</p>
            <p className="mt-1 font-display text-[32px] font-semibold leading-none tabular-nums text-[color:var(--theme-text)]"><CountUp value={Number(seats[party] ?? 0)} /></p>
            <p className="mt-1.5 text-[12.5px] text-[color:var(--theme-text-3)]">2023: {int(Number(actualSeats[party] ?? 0))}</p>
          </div>
        ))}
      </div>
      <div className={cn("mt-3 overflow-x-auto rounded-xl border border-[color:var(--theme-border)]", !compactSeatTable && "edge-fade-right")} tabIndex={0} role="region" aria-label={`${config.cardStyle === "ap" ? "Seats by region" : "Seats by zone"} table`}>
        <table className={cn("w-full table-fixed border-collapse text-[15px]", showActualColumns ? "min-w-[1080px]" : summaryParties.length >= 5 ? "min-w-[720px]" : "min-w-0")} aria-label={majority.status === "majority" ? `${majority.leader} projected majority with ${majority.seats} seats` : "Projected assembly is hung"}>
          <colgroup>
            <col style={{ width: `${zoneWidth}%` }} />
            <col style={{ width: `${acsWidth}%` }} />
            {Array.from({ length: numberColumns }, (_value, index) => (
              <col key={index} style={{ width: `${(100 - zoneWidth - acsWidth) / numberColumns}%` }} />
            ))}
          </colgroup>
          <thead className="bg-[color:var(--theme-surface-3)] text-left text-[13px] uppercase tracking-wide text-[color:var(--theme-text-3)]">
            <tr><th rowSpan={2} className="break-words px-1.5 py-3 text-[13.5px] sm:px-4 sm:text-[13px]">{config.singleTabBar ? "Region" : "Zone"}</th><th rowSpan={2} className="px-1.5 py-3 text-right sm:px-3">{config.singleTabBar ? "Seats" : "ACs"}</th><th colSpan={summaryParties.length} className="px-4 py-3 text-center">Projected</th>{showActualColumns && <th colSpan={actualParties.length} className="px-4 py-3 text-center">Actual {config.actualYear ?? (config.cardStyle === "ap" ? "2024" : "2026")}</th>}</tr>
            <tr>{summaryParties.map((party) => <th key={party} className="px-1.5 py-2 text-right sm:px-3"><span className="inline-flex items-center gap-1.5 whitespace-nowrap"><PartyBadge party={party} size={20} />{displayParty(config, party)}</span></th>)}{showActualColumns && actualParties.map((party) => <th key={party} className="px-1.5 py-2 text-right sm:px-3"><span className="inline-flex items-center gap-1.5 whitespace-nowrap"><PartyBadge party={party} size={20} />{displayParty(config, party)}</span></th>)}</tr>
          </thead>
          <tbody>
            {Object.entries(zones).map(([zone, row]) => (
              <tr key={zone} className="border-t border-[color:var(--theme-border)]">
                <th scope="row" className="break-words px-1.5 py-2.5 text-left text-[13.5px] font-semibold sm:px-4 sm:text-[15px]">{data.zonelabels?.[zone] ?? zone}</th>
                <td className="px-1.5 py-2.5 text-right tabular-nums sm:px-3">{int(Number(row.acs ?? 0))}</td>
                {summaryParties.map((party) => <td key={party} className="px-1.5 py-2.5 text-right tabular-nums sm:px-3">{int(Number(row[party] ?? 0))}</td>)}
                {showActualColumns && actualParties.map((party) => <td key={party} className="px-1.5 py-2.5 text-right tabular-nums sm:px-3">{int(Number(actualZones[zone]?.[party] ?? 0))}</td>)}
              </tr>
            ))}
            <tr className="border-t-2 border-[color:var(--theme-text)] font-bold">
              <th scope="row" className="break-words px-1.5 py-3 text-left text-[13.5px] sm:px-4 sm:text-[15px]">{config.stateName}</th>
              <td className="px-1.5 py-3 text-right tabular-nums sm:px-3">{config.map.totalSeats}</td>
              {summaryParties.map((party) => <td key={party} className="px-1.5 py-3 text-right tabular-nums sm:px-3">{int(Number(seats[party] ?? 0))}</td>)}
              {showActualColumns && actualParties.map((party) => <td key={party} className="px-1.5 py-3 text-right tabular-nums sm:px-3">{int(Number(actualSeats[party] ?? 0))}</td>)}
            </tr>
          </tbody>
        </table>
      </div>
    </Section>
  );
}
