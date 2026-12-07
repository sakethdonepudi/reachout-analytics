"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as d3 from "d3";
import { Loader2 } from "lucide-react";
import { KA_TRACKER_HTML } from "./ka-tracker/ka-tracker-shell";
import { mountKaTracker } from "./ka-tracker/ka-tracker-mount";

type Tracker = Record<string, unknown>;
type TrackerTab = "summary" | "live" | "strat";
const TABS: Array<{ key: TrackerTab; label: string }> = [
  { key: "summary", label: "Data summary" },
  { key: "live", label: "Live dashboard" },
  { key: "strat", label: "Stratified" },
];
const rows = (value: unknown) => (Array.isArray(value) ? value as Record<string, unknown>[] : []);
const text = (value: unknown) => String(value ?? "");

function tabFromHash(hash: string): TrackerTab {
  const value = hash.replace(/^#/, "").toLowerCase();
  return value === "summary" || value === "live" || value === "strat" ? value : "summary";
}

function useCountUp(value: number | null) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (value == null) return;
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setShown(value); return; }
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / 800);
      setShown(Math.round(value * (1 - Math.pow(1 - progress, 3))));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return shown;
}

export default function KaLiveTracker({ owner = false }: { owner?: boolean }) {
  const root = useRef<HTMLDivElement | null>(null);
  const openTabRef = useRef<(tab: TrackerTab, replaceHash?: boolean) => void>(() => {});
  const [tracker, setTracker] = useState<Tracker | null>(null);
  const [tab, setTab] = useState<TrackerTab>("summary");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const host = useMemo(() => <div ref={root} className="ka-tracker-host" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: KA_TRACKER_HTML }} />, []);
  const profile = (tracker?.profile ?? {}) as Record<string, unknown>;
  const responses = Number(profile.responses ?? 0);
  const counted = useCountUp(Number.isFinite(responses) ? responses : null);
  const latest = rows(tracker?.strip).at(-1);
  const updated = text(latest?.to_dt ?? latest?.to ?? "");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const tabs = ["summary", "live", "strat"] as const;
        const responses = await Promise.all(tabs.map((name) => fetch(`/api/survey/ka/tracker?tab=${name}`, { cache: "no-store" })));
        const payloads = await Promise.all(responses.map((response) => response.json().catch(() => ({}))));
        if (!responses.every((response) => response.ok) || !payloads.every((payload) => payload.ok)) {
          throw new Error(typeof payloads[0]?.error === "string" ? payloads[0].error : "The Live Tracker data could not be loaded.");
        }
        if (!cancelled) setTracker(Object.assign({}, ...payloads.map((payload) => payload.tracker as Tracker)));
      } catch (cause) {
        if (!cancelled) setError(cause instanceof Error ? cause.message : "The Live Tracker data could not be loaded.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!tracker || !root.current || root.current.dataset.mounted === "true") return;
    const host = root.current;
    host.dataset.mounted = "true";
    const scope = host.querySelector<HTMLElement>("#dash-root") ?? host;
    try {
      (window as unknown as { d3?: unknown }).d3 = d3;
      mountKaTracker(tracker);
      scope.querySelectorAll("#sf-vtabs").forEach((element) => element.remove());
      const fixScrollables = () => {
        for (const element of scope.querySelectorAll<HTMLElement>("*")) {
          const style = window.getComputedStyle(element);
          const scrolls = /auto|scroll/.test(`${style.overflowX} ${style.overflowY}`) && (element.scrollWidth > element.clientWidth + 1 || element.scrollHeight > element.clientHeight + 1);
          if (scrolls && !element.hasAttribute("tabindex")) element.tabIndex = 0;
        }
      };
      const markLatest = () => {
        const chart = scope.querySelector<SVGSVGElement>("#chart svg");
        if (!chart) return;
        scope.querySelectorAll(".ka-latest-marker").forEach((element) => element.remove());
        const polyline = chart.querySelector("polyline");
        const last = (polyline?.getAttribute("points") ?? "").trim().split(/\s+/).at(-1)?.split(",");
        if (!last || last.length < 2) return;
        const x = Number(last[0]);
        const y = Number(last[1]);
        const height = chart.viewBox.baseVal.height || 360;
        const svgNs = "http://www.w3.org/2000/svg";
        const group = document.createElementNS(svgNs, "g");
        group.setAttribute("class", "ka-latest-marker");
        const line = document.createElementNS(svgNs, "line");
        line.setAttribute("x1", String(x)); line.setAttribute("x2", String(x));
        line.setAttribute("y1", String(y)); line.setAttribute("y2", String(height - 28));
        line.setAttribute("stroke", "var(--theme-text-3)"); line.setAttribute("stroke-dasharray", "4 4");
        line.setAttribute("stroke-opacity", "0.55");
        const dot = document.createElementNS(svgNs, "circle");
        dot.setAttribute("cx", String(x)); dot.setAttribute("cy", String(y)); dot.setAttribute("r", "5");
        dot.setAttribute("fill", "var(--theme-text)"); dot.setAttribute("class", "ka-latest-dot");
        group.append(line, dot);
        chart.append(group);
      };
      const openTab = (next: TrackerTab, replaceHash = true) => {
        const windowDash = window as unknown as { setTop?: (name: string) => void };
        if (next === "strat") {
          windowDash.setTop?.("strat");
        } else {
          windowDash.setTop?.("swing");
          document.getElementById(next === "live" ? "view-live" : "view-data")?.click();
        }
        setTab(next);
        if (replaceHash) {
          try { window.history.replaceState(null, "", `#${next}`); } catch { /* hash is optional */ }
        }
        window.setTimeout(() => { (window as unknown as { dash?: { refresh?: () => void } }).dash?.refresh?.(); markLatest(); fixScrollables(); }, 260);
      };
      openTabRef.current = openTab;
      openTab(tabFromHash(window.location.hash), true);
      const refreshTimers = [320, 900, 1800].map((delay) => window.setTimeout(() => { (window as unknown as { dash?: { refresh?: () => void } }).dash?.refresh?.(); markLatest(); fixScrollables(); }, delay));
      const onHash = () => openTab(tabFromHash(window.location.hash), false);
      window.addEventListener("hashchange", onHash);
      fixScrollables();
      markLatest();
      scope.setAttribute("data-rendered", "true");
      return () => { refreshTimers.forEach((timer) => window.clearTimeout(timer)); window.removeEventListener("hashchange", onHash); };
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The Live Tracker could not be drawn.");
    }
  }, [tracker]);

  return (
    <section className="ka-live-tracker mt-4" aria-label="KA Live Tracker">
      {error && (
        <div role="alert" className="rounded-xl border border-[color:var(--theme-negative)]/30 bg-[color:var(--theme-negative-soft)] px-3 py-2 text-[12.5px] text-[color:var(--theme-negative)]">
          {error}{error.includes("Live Tracker") ? " Upload the new Karnataka dashboard from the owner dashboard." : ""}
        </div>
      )}
      {loading && !tracker && (
        <div className="flex items-center gap-2 rounded-2xl border border-[color:var(--theme-border)] bg-[color:var(--theme-surface)] p-6 text-[13px] text-[color:var(--theme-text-3)]">
          <Loader2 className="size-4 animate-spin" /> Loading the Live Tracker...
        </div>
      )}
      {tracker && (
        <>
          <div className="ka-live-head">
            <div>
              <h2>Karnataka 2028 · Live Tracker</h2>
              <p className="flex flex-wrap items-center gap-2"><span className="ka-live-badge"><span className="ka-live-dot" aria-hidden />Live</span><span>Data collection in progress</span></p>
            </div>
            <div className="ka-live-stats">
              <span><b>{new Intl.NumberFormat("en-IN").format(counted)}</b>responses</span>
              {updated && <span><b className="text-[13px] leading-5">{updated}</b>last updated</span>}
            </div>
          </div>
          <div className="ka-live-shimmer" aria-hidden />
          <div className="ka-live-tabs" role="tablist" aria-label="KA Live Tracker tabs">
            {TABS.map((item) => (
              <button key={item.key} type="button" role="tab" aria-selected={tab === item.key} onClick={() => openTabRef.current(item.key)}>{item.label}</button>
            ))}
          </div>
          {host}
        </>
      )}
      {owner ? <span className="sr-only">Owner view</span> : null}
    </section>
  );
}
