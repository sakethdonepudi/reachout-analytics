"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

type CmColumn = { label: string; answers: number };
type CmPeriod = { columns: CmColumn[]; rows: Array<{ candidate: string; values: Array<{ weighted: number | null; sample: number | null }> }> };
type CmFactor = { label: string; headers: string[]; rows: Array<{ group: string; answers: number; values: number[] }> };
type CmData = { periods?: CmPeriod; factors?: Record<string, CmFactor> };

const pct = (value: number | null | undefined) => (value == null || !Number.isFinite(value) ? "n/a" : `${value.toFixed(1)}%`);

export default function KaCmPreference({ data }: { data: unknown }) {
  const cm = (data && typeof data === "object" ? data : {}) as CmData;
  const factors = Object.entries(cm.factors ?? {});
  const [factor, setFactor] = useState(factors[0]?.[0] ?? "");
  const factorData = cm.factors?.[factor];
  if (!cm.periods && !factors.length) return null;
  return (
    <section className="mt-3 scroll-mt-28 rounded-2xl border border-[color:var(--theme-border)] bg-[color:var(--theme-surface)] p-5 shadow-[0_10px_30px_rgba(0,0,0,0.035)] sm:p-6" aria-label="2028 Chief Minister preference">
      <h2 className="font-display text-[23px] font-semibold leading-tight tracking-[-0.02em] text-[color:var(--theme-text)]">2028 Chief Minister preference</h2>
      {cm.periods && (
        <div className="mt-3 overflow-x-auto rounded-xl border border-[color:var(--theme-border)]" role="region" tabIndex={0} aria-label="Chief Minister preference by period">
          <table className="w-full min-w-[700px] border-collapse text-left text-[13px]">
            <thead className="bg-[color:var(--theme-surface-3)] text-[11px] uppercase tracking-wide text-[color:var(--theme-text-3)]">
              <tr><th className="px-3 py-2.5">Candidate</th>{cm.periods.columns.map((column) => <th key={column.label} className="px-3 py-2.5 text-right"><span className="block">{column.label}</span><span className="mt-0.5 block text-[10px] font-medium normal-case tracking-normal">{new Intl.NumberFormat("en-IN").format(column.answers)} answers</span></th>)}</tr>
            </thead>
            <tbody>
              {cm.periods.rows.map((row) => (
                <tr key={row.candidate} className="border-t border-[color:var(--theme-border)]">
                  <th scope="row" className="px-3 py-2.5 text-left font-semibold">{row.candidate}</th>
                  {row.values.map((value, index) => (
                    <td key={index} className="px-3 py-2.5 text-right tabular-nums">
                      <span className="font-semibold text-[color:var(--theme-text)]">{pct(value.weighted)}</span>
                      <span className="mt-0.5 block text-[11px] text-[color:var(--theme-text-3)]">sample {pct(value.sample)}</span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {factors.length > 0 && (
        <>
          <div className="mt-4 flex flex-wrap gap-1.5" role="tablist" aria-label="Chief Minister factor">
            {factors.map(([key, value]) => <button key={key} type="button" role="tab" aria-selected={factor === key} onClick={() => setFactor(key)} className={cn("min-h-9 rounded-full border px-3 text-[12px] font-semibold", factor === key ? "border-[color:var(--theme-text)] bg-[color:var(--theme-text)] text-[color:var(--theme-surface)]" : "border-[color:var(--theme-border)] text-[color:var(--theme-text-2)] hover:border-[color:var(--theme-text)]")}>{value.label}</button>)}
          </div>
          {factorData && (
            <div className="mt-3 overflow-x-auto rounded-xl border border-[color:var(--theme-border)]" role="region" tabIndex={0} aria-label={`Chief Minister preference by ${factorData.label}`}>
              <table className="w-full min-w-[680px] border-collapse text-left text-[13px]">
                <thead className="bg-[color:var(--theme-surface-3)] text-[11px] uppercase tracking-wide text-[color:var(--theme-text-3)]"><tr>{factorData.headers.map((header, index) => <th key={header} className={cn("px-3 py-2.5", index >= 2 && "text-right")}>{header}</th>)}</tr></thead>
                <tbody>
                  {factorData.rows.map((row) => (
                    <tr key={row.group} className="border-t border-[color:var(--theme-border)]">
                      <th scope="row" className="px-3 py-2.5 text-left font-semibold">{row.group}</th>
                      <td className="px-3 py-2.5 text-right tabular-nums text-[color:var(--theme-text-3)]">{new Intl.NumberFormat("en-IN").format(row.answers)}</td>
                      {row.values.map((value, index) => <td key={index} className="px-3 py-2.5 text-right tabular-nums">{pct(value)}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  );
}
