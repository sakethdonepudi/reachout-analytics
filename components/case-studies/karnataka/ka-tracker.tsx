"use client";

import { useEffect, useRef, useState } from "react";
import * as d3 from "d3";
import { Loader2 } from "lucide-react";
import { KA_TRACKER_HTML } from "./ka-tracker/ka-tracker-shell";
import { mountKaTracker } from "./ka-tracker/ka-tracker-mount";

type Tracker = Record<string, unknown>;
export default function KaLiveTracker({ owner = false }: { owner?: boolean }) {
  const root = useRef<HTMLDivElement | null>(null);
  const [tracker, setTracker] = useState<Tracker | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const tabs = ["summary", "live", "strat"] as const;
        const responses = await Promise.all(tabs.map((tab) => fetch(`/api/survey/ka/tracker?tab=${tab}`, { cache: "no-store" })));
        const payloads = await Promise.all(responses.map((response) => response.json().catch(() => ({}))));
        if (!responses.every((response) => response.ok) || !payloads.every((payload) => payload.ok)) {
          throw new Error(typeof payloads[0]?.error === "string" ? payloads[0].error : "The Live Tracker data could not be loaded.");
        }
        if (cancelled) return;
        setTracker(Object.assign({}, ...payloads.map((payload) => payload.tracker as Tracker)));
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
      const fixScrollables = () => {
        for (const element of scope.querySelectorAll<HTMLElement>("*")) {
          const style = window.getComputedStyle(element);
          const scrolls = /auto|scroll/.test(`${style.overflowX} ${style.overflowY}`) && (element.scrollWidth > element.clientWidth + 1 || element.scrollHeight > element.clientHeight + 1);
          if (scrolls && !element.hasAttribute("tabindex")) element.tabIndex = 0;
        }
      };
      fixScrollables();
      scope.querySelectorAll<HTMLElement>(".vw-tab").forEach((tab) => tab.addEventListener("click", () => window.setTimeout(fixScrollables, 120)));
      scope.setAttribute("data-rendered", "true");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The Live Tracker could not be drawn.");
    }
  }, [tracker]);

  return (
    <section className="mt-4" aria-label="KA Live Tracker">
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
        <div className="ka-live-panel">
          <div ref={root} className="ka-tracker-host" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: KA_TRACKER_HTML }} />
        </div>
      )}
      {owner ? <span className="sr-only">Owner view</span> : null}
    </section>
  );
}
