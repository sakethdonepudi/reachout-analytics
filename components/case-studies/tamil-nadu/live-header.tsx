"use client";

import { useEffect } from "react";

export default function LiveHeader({ stateShort, title }: { stateShort: string; title: string }) {
  useEffect(() => {
    const root = document.documentElement;
    const sync = () => {
      if (document.hidden) root.dataset.tabHidden = "true";
      else delete root.dataset.tabHidden;
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => {
      document.removeEventListener("visibilitychange", sync);
      delete root.dataset.tabHidden;
    };
  }, []);

  return (
    <div className="live-header inline-flex min-h-11! min-w-0 items-center gap-2 rounded-full border border-[color:var(--theme-border)] bg-[color:var(--theme-surface)] py-1.5 pl-1.5 pr-4">
      <span className="relative grid size-11 shrink-0 place-items-center rounded-full bg-[color:var(--party-badge-surface)] text-[11px] font-bold uppercase tracking-[0.08em] text-[#0b0b0c] ring-1 ring-black/5">
        <span aria-hidden className="live-state-ring live-anim absolute -inset-1 rounded-full border border-[color:var(--live-green)]" />
        <span className="relative z-10">{stateShort}</span>
      </span>
      <span className="min-w-0 leading-tight">
        <span className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <span className="block text-[15px] font-bold leading-tight text-[color:var(--theme-text)] sm:text-[17px]">{title}</span>
          <span className="live-badge relative inline-flex h-7 shrink-0 items-center gap-2 rounded-full px-2.5 text-[10.5px] leading-none">
            <span className="relative z-10 grid size-2 shrink-0 place-items-center">
              <span aria-hidden className="live-ping live-anim absolute inset-0 rounded-full border border-[color:var(--live-green)]" />
              <span aria-hidden className="size-1.5 rounded-full bg-[color:var(--live-green)]" />
            </span>
            <span className="relative z-10 flex items-center gap-1.5 whitespace-nowrap">
              <b className="font-bold tracking-[0.04em]">LIVE</b>
              <span aria-hidden className="h-3 w-px bg-[color:var(--live-badge-line)]" />
              <span className="font-normal">Data collection in progress</span>
            </span>
            <span aria-hidden className="live-meter relative z-10 flex h-[10px] items-end gap-[2px]">
              {[0, 1, 2, 3].map((index) => <span key={index} className="live-bar live-anim" />)}
            </span>
          </span>
        </span>
      </span>
    </div>
  );
}
