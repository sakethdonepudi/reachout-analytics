"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { LockKeyhole } from "lucide-react";
import { cn } from "@/lib/utils";

/** Pause the lock motion while the tab is in the background. */
function useDocumentVisible() {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const update = () => setVisible(!document.hidden);
    update();
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);
  return visible;
}

function Skeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-3 p-5" aria-hidden>
      <div className="h-3 w-1/3 rounded-full bg-[color:var(--theme-text)]/12" />
      <div className="grid gap-3 sm:grid-cols-3">
        {Array.from({ length: 3 }, (_value, index) => (
          <div key={index} className="rounded-xl border border-[color:var(--theme-border)] p-3">
            <div className="h-2.5 w-1/2 rounded-full bg-[color:var(--theme-text)]/10" />
            <div className="mt-3 h-7 w-2/3 rounded-md bg-[color:var(--theme-text)]/12" />
            <div className="mt-2 h-2 w-1/3 rounded-full bg-[color:var(--theme-text)]/8" />
          </div>
        ))}
      </div>
      <div className="space-y-2 pt-1">
        {Array.from({ length: rows }, (_value, index) => (
          <div key={index} className="flex items-center gap-3">
            <div className="h-2.5 w-20 shrink-0 rounded-full bg-[color:var(--theme-text)]/10" />
            <div className="h-2.5 flex-1 rounded-full bg-[color:var(--theme-text)]/8" style={{ maxWidth: `${86 - index * 9}%` }} />
          </div>
        ))}
      </div>
      <div className="h-24 rounded-xl bg-[color:var(--theme-text)]/6" />
    </div>
  );
}

export function LockOverlay({
  detail,
  compact = false,
  className,
}: {
  detail?: string;
  compact?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("lock-rise flex items-center text-center", compact ? "flex-row gap-2" : "flex-col gap-3", className)}>
      <span className={cn("relative grid place-items-center", compact ? "size-7" : "size-11")}>
        <span aria-hidden className={cn("lock-ring absolute inset-0 rounded-full border border-[color:var(--theme-text)]/25", compact ? "" : "border-2")} />
        <span className={cn("grid place-items-center rounded-full bg-[color:var(--theme-surface)] text-[color:var(--theme-text)] ring-1 ring-[color:var(--theme-text)]/15", compact ? "size-6" : "size-9")}>
          <LockKeyhole className={compact ? "size-3.5" : "size-5"} aria-hidden />
        </span>
      </span>
      <p role="note" className={cn("font-semibold text-[color:var(--theme-text)]", compact ? "text-left text-[11px] leading-snug" : "text-[15px] leading-snug")}>
        Please contact admin for further details{" "}
        {detail && !compact ? <span className="mt-1 block text-[12.5px] font-normal text-[color:var(--theme-text-3)]">{detail}</span> : null}
      </p>
    </div>
  );
}

/**
 * A locked dashboard section. The real heading and height stay in place, the
 * fake content is blurred behind a frosted surface, and the shared overlay is
 * the only piece the screen reader announces.
 */
export function LockedSection({
  title,
  detail,
  height = 380,
  heightClass,
  rows = 4,
  className,
  note,
}: {
  title: string;
  detail?: string;
  height?: number;
  heightClass?: string;
  rows?: number;
  className?: string;
  note?: string;
}) {
  const visible = useDocumentVisible();
  const ref = useRef<HTMLElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (typeof IntersectionObserver === "undefined") { setSeen(true); return; }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setSeen(true); observer.disconnect(); }
    }, { threshold: 0.08 });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return (
    <section
      ref={ref}
      className={cn(
        "lock-section-reveal scroll-mt-28 rounded-2xl border border-[color:var(--theme-border)] bg-[color:var(--theme-surface)] p-5 shadow-[0_10px_30px_rgba(0,0,0,0.035)] sm:p-6",
        seen && "lock-section-in",
        className,
      )}
      aria-label={title}
      data-locked-section
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-[23px] font-semibold leading-tight tracking-[-0.02em] text-[color:var(--theme-text)]">{title}</h2>
        {note && <p className="text-[13px] text-[color:var(--theme-text-3)]">{note}</p>}
      </div>
      <div className={cn("relative mt-3 overflow-hidden rounded-xl border border-[color:var(--theme-border)] bg-[color:var(--theme-surface-2)]", heightClass)} style={heightClass ? undefined : { minHeight: height }}>
        <div aria-hidden className={cn("absolute inset-0 select-none blur-[14px] saturate-[0.55]", !visible && "lock-paused")} style={heightClass ? undefined : { minHeight: height }}>
          <Skeleton rows={rows} />
        </div>
        <div className={cn("lock-sweep absolute inset-0 bg-[color:var(--theme-surface)]/35 backdrop-blur-[2px]", !visible && "lock-paused")}>
          <div className="absolute inset-0 grid place-items-center p-5">
            <div className="max-w-[340px] rounded-2xl border border-[color:var(--theme-border)] bg-[color:var(--theme-surface)]/92 px-5 py-4 shadow-[0_16px_40px_rgba(0,0,0,0.10)]">
              <LockOverlay detail={detail} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/**
 * A locked period card. It keeps the real card size and title but is not a
 * button, so the social view can never be opened by a locked policy.
 */
export function LockedCard({
  title,
  subtitle,
  className,
  detail,
  icons,
}: {
  title: string;
  subtitle?: string;
  className?: string;
  detail?: string;
  icons?: ReactNode;
}) {
  const visible = useDocumentVisible();
  return (
    <div
      className={cn(
        "tn-period-card relative flex min-h-[104px] w-[300px] max-w-[calc(100vw-2rem)] min-w-[260px] shrink-0 min-[640px]:w-auto min-[640px]:max-w-none snap-start flex-col overflow-hidden px-4 py-[14px] text-left",
        className,
      )}
      aria-disabled="true"
      data-locked-card
    >
      <p className="relative z-10 min-w-0 text-[17px] font-bold leading-tight text-[color:var(--theme-text)]">{title}</p>
      <div aria-hidden className={cn("mt-1.5 flex items-center gap-1.5 opacity-45 blur-[2px]", !visible && "lock-paused")}>
        {icons ?? Array.from({ length: 4 }, (_value, index) => (
          <span key={index} className="size-5 rounded-md bg-[color:var(--theme-text)]/15" />
        ))}
      </div>
      {subtitle && <p className="mt-1 text-[12.5px] font-medium text-[color:var(--theme-text-3)]">{subtitle}</p>}
      <div className={cn("lock-sweep absolute inset-0 bg-[color:var(--theme-surface)]/45 backdrop-blur-[1.5px]", !visible && "lock-paused")}>
        <div className="absolute inset-0 grid place-items-center p-2">
          <LockOverlay compact detail={detail} />
        </div>
      </div>
    </div>
  );
}
