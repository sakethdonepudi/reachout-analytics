"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronRight, Loader2 } from "lucide-react";
import { PartyBadge } from "../tamil-nadu/party-badge";
import { partyDisplayName } from "@/lib/tamil-nadu/party-brand";
import { cn } from "@/lib/utils";

type Tab = "summary" | "live" | "strat";
type Row = Record<string, unknown>;
type Tracker = Record<string, unknown>;

const PARTIES = ["BJP", "INC", "JDS", "Others"];
const LABEL: Record<string, string> = { BJP: "BJP", INC: "INC", JDS: "JD(S)", Others: "Others" };
const num = (value: unknown) => Number(value) || 0;
const int = (value: unknown) => new Intl.NumberFormat("en-IN").format(Math.round(num(value)));
const pct = (value: unknown, digits = 1) => (value == null || !Number.isFinite(Number(value)) ? "n/a" : `${Number(value).toFixed(digits)}%`);
const signed = (value: unknown) => (value == null || !Number.isFinite(Number(value)) ? "n/a" : `${Number(value) > 0 ? "+" : ""}${Number(value).toFixed(1)}pp`);
const rows = (value: unknown): Row[] => (Array.isArray(value) ? value as Row[] : []);
const record = (value: unknown): Row => (value && typeof value === "object" && !Array.isArray(value) ? value as Row : {});
const text = (value: unknown) => String(value ?? "");
const partyLabel = (party: string) => LABEL[party] ?? partyDisplayName(party);

function Section({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="mt-3 rounded-2xl border border-[color:var(--theme-border)] bg-[color:var(--theme-surface)] p-4 shadow-[0_10px_30px_rgba(0,0,0,0.035)] sm:p-5" aria-label={title}>
      <h2 className="font-display text-[21px] font-semibold leading-tight tracking-[-0.02em] text-[color:var(--theme-text)]">{title}</h2>
      {note && <p className="mt-1 max-w-[90ch] text-[12.5px] leading-relaxed text-[color:var(--theme-text-3)]">{note}</p>}
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-xl border border-[color:var(--theme-border)] bg-[color:var(--theme-surface)] p-3.5">
      <p className="text-[11.5px] font-semibold uppercase tracking-[0.1em] text-[color:var(--theme-text-3)]">{label}</p>
      <p className="mt-1 font-display text-[26px] font-semibold leading-none tabular-nums text-[color:var(--theme-text)]">{value}</p>
      {note && <p className="mt-1 text-[11.5px] text-[color:var(--theme-text-3)]">{note}</p>}
    </div>
  );
}

function Table({ head, children, minWidth = 720 }: { head: React.ReactNode; children: React.ReactNode; minWidth?: number }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-[color:var(--theme-border)]" role="region" tabIndex={0}>
      <table className="w-full border-collapse text-left text-[13.5px]" style={{ minWidth }}>
        <thead className="bg-[color:var(--theme-surface-3)] text-[11px] uppercase tracking-wide text-[color:var(--theme-text-3)]">{head}</thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

function Bars({ rows: items, label, value, max, display }: { rows: Row[]; label: (row: Row) => string; value: (row: Row) => number; max?: number; display?: (value: number) => string }) {
  const high = Math.max(1, max ?? Math.max(...items.map(value)));
  return (
    <div className="space-y-1.5">
      {items.map((row, index) => (
        <div key={`${label(row)}-${index}`} className="grid grid-cols-[minmax(90px,32%)_minmax(0,1fr)] items-center gap-2 text-[12.5px]">
          <span className="truncate text-[color:var(--theme-text-2)]">{label(row)}</span>
          <span className="flex items-center gap-2">
            <span className="h-2.5 rounded-full bg-[color:var(--theme-chart-explorer)] tracker-bar-grow" style={{ width: `${Math.max(2, (value(row) / high) * 100)}%` }} />
            <span className="shrink-0 tabular-nums text-[color:var(--theme-text-3)]">{display ? display(value(row)) : pct(value(row))}</span>
          </span>
        </div>
      ))}
    </div>
  );
}

function PartyHead({ party }: { party: string }) {
  return <span className="inline-flex items-center gap-1.5"><PartyBadge party={party} size={16} />{partyLabel(party)}</span>;
}

function DataSummary({ tracker }: { tracker: Tracker }) {
  const ads = record(tracker.ads);
  const profile = record(tracker.profile);
  const balanced = record(tracker.balanced);
  const full = record(balanced.full);
  const vok = record(balanced.vok);
  const overall = record(tracker.overall);
  const weighted = record(tracker.overall_w);
  const casteComp = rows(tracker.caste_comp);
  const segments = rows(tracker.segments);
  const ages = segments.filter((row) => text(row.type) === "age" && text(row.within) === "all");
  const castes = segments.filter((row) => text(row.type) === "caste" && text(row.within) === "all");
  const cmw = rows(tracker.cm_w);
  const trans = rows(tracker.trans);
  const issues = rows(tracker.issues);
  const points = rows(tracker.points);
  const boxstats = rows(tracker.boxstats);
  const units = [...new Set(points.map((row) => text(row.unit)).filter((unit) => !unit.includes("|")))];
  const [unit, setUnit] = useState(units.includes("50") ? "50" : units[0] ?? "day");
  const [selectedSegment, setSelectedSegment] = useState("");
  const [openAge, setOpenAge] = useState<string>("18–25");
  const strat = record(tracker.strat);
  const stratCells = rows(strat.cells);
  const stratAges = Array.isArray(strat.ages) ? strat.ages.map(text) : [...new Set(stratCells.map((row) => text(row.a)))];
  const ageShare = record(strat.age_share);
  const casteShare = record(strat.caste_share);
  const notGiven = record(strat.notgiven);
  const cmCandidates = ["H. D. Kumaraswamy", "B. Y. Vijayendra", "D.K. Shivakumar", "Siddaramaiah", "R. Ashoka"];
  const issueNames = ["Price rise", "Unemployment", "Corruption", "Farmer issues", "Roads/Infrastructure", "Law & order", "Bengaluru traffic", "Drinking water"];
  const selectedParties = selectedSegment ? segments.filter((row) => `${text(row.type)}:${text(row.name)}` === selectedSegment) : [];
  const issueRows = issues.filter((row) => ["all", "p:BJP", "p:INC", "p:JDS", "p:Others"].includes(text(row.group)));

  return (
    <>
      <div className="grid gap-2 sm:grid-cols-3">
        <Stat label="Reach" value={int(ads.reach)} note="Campaign funnel" />
        <Stat label="Impressions" value={int(ads.impressions)} note="Campaign funnel" />
        <Stat label="Clicks" value={int(ads.clicks)} note="Campaign funnel" />
      </div>

      <Section title="Data summary" note="Unique responses after duplicate removal. Age and current vote are optional questions.">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          <Stat label="Responses" value={int(profile.responses)} />
          <Stat label="2028 vote" value={int(profile.answered_2028)} />
          <Stat label="2023 recall" value={int(profile.answered_2023)} />
          <Stat label="Both votes" value={int(profile.both)} />
          <Stat label="CM answered" value={int(profile.cm_answered)} />
        </div>
      </Section>

      <Section title="Random balanced sample: over-sample reduced to population" note="Respondents are dropped at random so each community matches its Karnataka population share. The table shows the average result and the 5th to 95th percentile range across draws.">
        <Table minWidth={640} head={<tr><th className="px-3 py-2">Party</th><th className="px-3 py-2 text-right">Projected 2028</th><th className="px-3 py-2 text-right">5th to 95th</th><th className="px-3 py-2 text-right">Raw sample</th></tr>}>
          {PARTIES.map((party) => <tr key={party} className="border-t border-[color:var(--theme-border)]"><th scope="row" className="px-3 py-2"><PartyHead party={party} /></th><td className="px-3 py-2 text-right tabular-nums">{pct(full[party])}</td><td className="px-3 py-2 text-right tabular-nums text-[color:var(--theme-text-3)]">{pct(full[`${party}_lo`])} to {pct(full[`${party}_hi`])}</td><td className="px-3 py-2 text-right tabular-nums">{pct(full[`raw_${party}`])}</td></tr>)}
        </Table>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-[color:var(--theme-border)] p-3">
            <p className="text-[12px] font-semibold text-[color:var(--theme-text-2)]">Sample composition</p>
            <div className="mt-2 space-y-1 text-[12px]">{Object.entries(record(full.composition)).slice(0, 9).map(([name, value]) => <p key={name} className="flex justify-between gap-3"><span className="text-[color:var(--theme-text-3)]">{name}</span><span className="tabular-nums">{int(value)}</span></p>)}</div>
          </div>
          <div className="rounded-xl border border-[color:var(--theme-border)] p-3">
            <p className="text-[12px] font-semibold text-[color:var(--theme-text-2)]">Effect of community weighting</p>
            <div className="mt-2 space-y-1 text-[12px]">{PARTIES.map((party) => <p key={party} className="flex justify-between gap-3"><span className="text-[color:var(--theme-text-3)]">{partyLabel(party)}</span><span className="tabular-nums">sample {pct(overall[`raw_${party}`])} · weighted {pct(weighted[party])} · balanced {pct(vok[party] ?? full[party])}</span></p>)}</div>
          </div>
        </div>
      </Section>

      <Section title="Survey samples by age group" note="Age was optional and is missing for most responses.">
        <Bars rows={ages} label={(row) => text(row.name)} value={(row) => num(row.samples)} display={(value) => int(value)} />
      </Section>

      <Section title="Community-wise and age-wise vote split and swing" note="Click a row to filter the dashboard. Projected 2028 = 2023 result + (2028 intent − 2023 recall) within each group.">
        <Table head={<tr><th className="px-3 py-2">Group</th><th className="px-3 py-2">Type</th><th className="px-3 py-2 text-right">Answers</th>{PARTIES.map((party) => <th key={party} className="px-3 py-2 text-right">{partyLabel(party)}</th>)}<th className="px-3 py-2 text-right">Lead</th></tr>}>
          {[...castes, ...ages].slice(0, 22).map((row, index) => {
            const key = `${text(row.type)}:${text(row.name)}`;
            return <tr key={`${key}-${index}`} onClick={() => setSelectedSegment(selectedSegment === key ? "" : key)} className={cn("cursor-pointer border-t border-[color:var(--theme-border)] transition-colors hover:bg-[color:var(--theme-surface-3)]", selectedSegment === key && "bg-[color:var(--theme-surface-3)] tracker-row-flash")} style={{ "--flash-color": `var(--ka-party-${text(row.lead).toLowerCase()})` } as React.CSSProperties}><th scope="row" className="px-3 py-2 text-left font-semibold">{text(row.name)}</th><td className="px-3 py-2 text-[color:var(--theme-text-3)]">{text(row.type)}</td><td className="px-3 py-2 text-right tabular-nums">{int(row.answered_2028)}</td>{PARTIES.map((party) => <td key={party} className="px-3 py-2 text-right tabular-nums">{pct(row[party])}</td>)}<td className="px-3 py-2 text-right font-semibold">{partyLabel(text(row.lead))}</td></tr>;
          })}
        </Table>
        {selectedParties.length > 0 && <p className="mt-2 text-[12px] text-[color:var(--theme-text-3)]">Showing {text(selectedParties[0].name)}: {PARTIES.map((party) => `${partyLabel(party)} ${pct(selectedParties[0][party])}`).join(" · ")}</p>}
      </Section>

      <Section title="Age groups & communities: sample vs population" note="Total to age group to community. Each box shows its share and the number of answers. Left: our respondents. Right: Karnataka voters.">
        <div className="grid gap-3 lg:grid-cols-2">
          <div className="rounded-xl border border-[color:var(--theme-border)] p-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[color:var(--theme-text-3)]">Respondents</p>
            <div className="mt-2 space-y-1.5">{stratAges.map((age) => {
              const open = openAge === age;
              const cells = stratCells.filter((row) => text(row.a) === age);
              const n = cells.reduce((sum, row) => sum + num(row.n), 0);
              return <div key={age}><button type="button" onClick={() => setOpenAge(open ? "" : age)} className="flex w-full items-center gap-2 rounded-lg bg-[color:var(--theme-surface-3)] px-2 py-1.5 text-left text-[12.5px]"><ChevronDown className={cn("size-3.5 transition-transform", !open && "-rotate-90")} /><span className="flex-1 font-semibold">{age}</span><span className="tabular-nums text-[color:var(--theme-text-3)]">{int(n)}</span><span className="w-12 text-right tabular-nums">{pct(ageShare[age])}</span></button>{open && <div className="ml-5 mt-1 space-y-1">{cells.filter((row) => num(row.n) > 0).map((row) => <div key={`${age}-${text(row.c)}`} className="flex items-center gap-2 text-[12px]"><span className="flex-1 truncate text-[color:var(--theme-text-3)]">{text(row.c)}</span><span className="tabular-nums">{int(row.n)}</span><span className="w-12 text-right tabular-nums">{pct(row.s)}</span></div>)}</div>}</div>;
            })}</div>
          </div>
          <div className="rounded-xl border border-[color:var(--theme-border)] p-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[color:var(--theme-text-3)]">Population</p>
            <div className="mt-2 space-y-1.5">{stratAges.map((age) => <div key={age} className="flex items-center gap-2 text-[12.5px]"><span className="flex-1 font-semibold">{age}</span><span className="w-14 text-right tabular-nums">{pct(ageShare[age])}</span></div>)}</div>
            <div className="mt-3 border-t border-[color:var(--theme-border)] pt-2">{Object.entries(casteShare).map(([name, value]) => <div key={name} className="flex items-center gap-2 text-[12px]"><span className="flex-1 truncate text-[color:var(--theme-text-3)]">{name}</span><span className="w-14 text-right tabular-nums">{pct(value)}</span></div>)}</div>
            <p className="mt-2 text-[11.5px] text-[color:var(--theme-text-3)]">Age not given: {int(strat.pns_aged)}</p>
          </div>
        </div>
      </Section>

      <Section title="Population-weighted 2028 CM preference" note="Who will be the next Chief Minister in 2028? Weighted to Karnataka population shares.">
        <Table minWidth={620} head={<tr><th className="px-3 py-2">Candidate</th><th className="px-3 py-2 text-right">Weighted</th><th className="px-3 py-2 text-right">Sample</th><th className="px-3 py-2 text-right">Answers</th></tr>}>
          {cmw.filter((row) => text(row.group) === "all").flatMap((row) => cmCandidates.filter((candidate) => row[candidate] != null).map((candidate) => <tr key={candidate} className="border-t border-[color:var(--theme-border)]"><th scope="row" className="px-3 py-2 text-left font-semibold">{candidate}</th><td className="px-3 py-2 text-right tabular-nums">{pct(row[candidate])}</td><td className="px-3 py-2 text-right tabular-nums text-[color:var(--theme-text-3)]">{pct(rows(tracker.cm).find((item) => text(item.group) === "all")?.[candidate])}</td><td className="px-3 py-2 text-right tabular-nums">{int(row[`n_${candidate}`])}</td></tr>))}
        </Table>
      </Section>

      <Section title="Vote transfer 2023 to 2028" note="Each row is a 2023 vote recall. The diagonal is party loyalty.">
        <Table minWidth={560} head={<tr><th className="px-3 py-2">2023 vote</th>{PARTIES.map((party) => <th key={party} className="px-3 py-2 text-right">{partyLabel(party)}</th>)}<th className="px-3 py-2 text-right">Answers</th></tr>}>
          {trans.map((row) => <tr key={text(row.from)} className="border-t border-[color:var(--theme-border)]"><th scope="row" className="px-3 py-2"><PartyHead party={text(row.from)} /></th>{PARTIES.map((party) => <td key={party} className="px-3 py-2 text-right tabular-nums">{pct(row[party])}</td>)}<td className="px-3 py-2 text-right tabular-nums">{int(row.n)}</td></tr>)}
        </Table>
      </Section>

      <Section title="Biggest issue in the state" note="Share of all responses, overall and by 2028 vote.">
        <Table minWidth={980} head={<tr><th className="px-3 py-2">Group</th>{issueNames.map((issue) => <th key={issue} className="px-3 py-2 text-right">{issue}</th>)}</tr>}>
          {issueRows.map((row) => <tr key={text(row.group)} className="border-t border-[color:var(--theme-border)]"><th scope="row" className="px-3 py-2 text-left font-semibold">{text(row.name)}</th>{issueNames.map((issue) => <td key={issue} className="px-3 py-2 text-right tabular-nums">{pct(row[issue])}</td>)}</tr>)}
        </Table>
      </Section>

      <Section title="Swing distribution" note="Per-period distribution of projected 2028 vote share. Click Daily or Every 50 responses.">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Swing distribution unit">
          {units.map((value) => <button key={value} type="button" aria-pressed={unit === value} onClick={() => setUnit(value)} className={cn("min-h-9 rounded-full border px-3 text-[12px] font-semibold", unit === value ? "border-[color:var(--theme-text)] bg-[color:var(--theme-text)] text-[color:var(--theme-surface)]" : "border-[color:var(--theme-border)] text-[color:var(--theme-text-2)]")}>{value === "day" ? "Daily" : `Every ${value} responses`}</button>)}
        </div>
        <Table minWidth={620} head={<tr><th className="px-3 py-2">Party</th><th className="px-3 py-2 text-right">Min</th><th className="px-3 py-2 text-right">Median</th><th className="px-3 py-2 text-right">Max</th><th className="px-3 py-2 text-right">Outliers</th></tr>}>
          {boxstats.filter((row) => text(row.unit) === unit).map((row) => <tr key={text(row.party)} className="border-t border-[color:var(--theme-border)]"><th scope="row" className="px-3 py-2"><PartyHead party={text(row.party)} /></th><td className="px-3 py-2 text-right tabular-nums">{pct(row.min)}</td><td className="px-3 py-2 text-right tabular-nums">{pct(row.median)}</td><td className="px-3 py-2 text-right tabular-nums">{pct(row.max)}</td><td className="px-3 py-2 text-right tabular-nums">{int(row.outliers)}</td></tr>)}
        </Table>
      </Section>
    </>
  );
}

function LiveDashboard({ tracker }: { tracker: Tracker }) {
  const rounds = rows(tracker.rounds);
  const series = rows(tracker.series);
  const strip = rows(tracker.strip);
  const history = rows(tracker.history);
  const overall = record(tracker.overall);
  const [sample, setSample] = useState(388);
  const [metric, setMetric] = useState<"vote" | "swing">("vote");
  const [smoothing, setSmoothing] = useState("raw");
  const [period, setPeriod] = useState("all");
  const [newVoter, setNewVoter] = useState("8");
  const [weighting, setWeighting] = useState("weighted");
  const [tableValues, setTableValues] = useState("share");
  const weightingCode = weighting === "weighted" ? 2 : weighting === "balanced" ? 1 : 0;
  const wantedCut = `${sample}@${newVoter}@${weightingCode}`;
  const cut = rounds.some((row) => text(row.cut) === wantedCut)
    ? wantedCut
    : rounds.find((row) => text(row.cut).startsWith(`${sample}@`))?.cut ?? rounds[0]?.cut;
  const activeRounds = rounds.filter((row) => text(row.cut) === text(cut));
  const activeSeries = series.filter((row) => text(row.cut) === text(cut));
  const months = [...new Set(activeRounds.map((row) => text(row.to_dt).slice(0, 7)).filter(Boolean))];
  const visibleRounds = period === "all" ? activeRounds : activeRounds.filter((row) => text(row.to_dt).startsWith(period));
  const visibleRoundKeys = new Set(visibleRounds.map((row) => String(row.round)));
  const visibleSeries = activeSeries.filter((row) => visibleRoundKeys.has(String(row.round)));
  const latest = [...strip].reverse().find((row) => text(row.cut) === text(cut)) ?? {};
  const key = smoothing === "raw" ? "" : smoothing === "quarterly" ? "_91" : `_${smoothing}`;
  const valueOf = (row: Row) => num(row[metric === "vote" ? `value${key}` : `swing${key}`]);
  const parties = PARTIES;
  const byParty = useMemo(() => Object.fromEntries(parties.map((party) => [party, visibleSeries.filter((row) => text(row.party) === party).sort((a, b) => num(a.round) - num(b.round))])), [visibleSeries, parties]);
  const chartValues = visibleSeries.map(valueOf).filter((value) => Number.isFinite(value));
  const minY = metric === "swing" ? Math.min(-10, Math.floor((Math.min(0, ...chartValues)) / 5) * 5) : 0;
  const maxY = metric === "swing" ? Math.max(10, Math.ceil((Math.max(0, ...chartValues)) / 5) * 5) : 60;
  const gridValues = metric === "swing" ? [-10, -5, 0, 5, 10].filter((value) => value >= minY && value <= maxY) : [20, 30, 40, 50];
  const width = 860;
  const height = 230;
  const totalRounds = Math.max(1, ...parties.map((party) => byParty[party].length));
  const historyX = [44, 102, 160];
  const roundStart = 186;
  const roundGap = Math.max(15, (width - 40 - roundStart) / Math.max(1, totalRounds - 1));
  const xFor = (index: number) => index < 3 ? historyX[index] : roundStart + (index - 3) * roundGap;
  const yFor = (value: number) => height - 28 - ((value - minY) / (maxY - minY)) * (height - 52);
  const colors: Record<string, string> = { BJP: "var(--ka-party-bjp)", INC: "var(--ka-party-inc)", JDS: "var(--ka-party-jds)", Others: "var(--ka-party-others)" };
  const labels = ["2013", "2018", "2023", ...visibleRounds.map((row) => `R${int(row.round)}`)];

  return (
    <>
      <Section title="KA Live Tracker controls" note="Rounds are blocks of 388 or 688 unique respondents in entry order. The 2023 result and Round 1 join directly on the chart.">
        <div className="flex flex-wrap gap-2">
          <div className="flex items-center gap-1.5 rounded-full border border-[color:var(--theme-border)] p-1" role="group" aria-label="Sample size">
            {[388, 688].map((value) => <button key={value} type="button" aria-pressed={sample === value} onClick={() => setSample(value)} className={cn("min-h-8 rounded-full px-3 text-[12px] font-semibold", sample === value ? "bg-[color:var(--theme-text)] text-[color:var(--theme-surface)]" : "text-[color:var(--theme-text-2)]")}>{value}</button>)}
          </div>
          <Select label="Metric" value={metric} onChange={(value) => setMetric(value as "vote" | "swing")} options={[["vote", "Vote share"], ["swing", "Swing"]]} />
          <Select label="Period" value={period} onChange={setPeriod} options={([["all", "All rounds"], ...months.map((value) => [value, new Date(`${value}-01T00:00:00`).toLocaleString("en", { month: "short", year: "numeric" })] as [string, string])] as Array<[string, string]>)} />
          <Select label="New-voter weight" value={newVoter} onChange={setNewVoter} options={[["0", "0%"], ["5", "5%"], ["8", "8%"], ["10", "10%"]]} />
          <Select label="Community weighting" value={weighting} onChange={setWeighting} options={[["weighted", "Weighted"], ["balanced", "Random balanced"], ["sample", "Sample as is"]]} />
          <Select label="Smoothing" value={smoothing} onChange={setSmoothing} options={[["raw", "Raw"], ["7", "7-day"], ["14", "14-day"], ["30", "30-day"], ["quarterly", "Quarterly"]]} />
          <Select label="Table values" value={tableValues} onChange={setTableValues} options={[["share", "Share"], ["count", "Counts"]]} />
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Rounds" value={int(latest.latest_rounds_cum ?? visibleRounds.length)} />
          <Stat label="Cumulative" value={int(latest.latest_n_cum ?? overall.answered_2028)} />
          <Stat label="Margin of error" value={pct(latest.moe_latest_cum ?? overall.moe, 2)} />
          <Stat label="Last updated" value={text(visibleRounds.at(-1)?.to_dt ?? latest.to_dt ?? "n/a")} />
        </div>
      </Section>

      <Section title="History plus rounds" note="Projected 2028 vote share by round. Actual results are ECI statewide Assembly vote share. Outlier and extreme points are labelled.">
        <div className="overflow-x-auto rounded-xl border border-[color:var(--theme-border)] bg-[color:var(--theme-surface)] p-2" role="region" tabIndex={0} aria-label="History plus rounds chart">
          <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full min-w-[640px]" role="img" aria-label="History and round vote share line chart">
            {gridValues.map((value) => <g key={value}><line x1={40} x2={width - 20} y1={yFor(value)} y2={yFor(value)} stroke="var(--theme-grid)" strokeWidth="1" /><text x={4} y={yFor(value) + 4} fontSize="10" fill="var(--theme-text-3)">{value}%</text></g>)}
            {labels.map((label, index) => (index < 4 || (index - 3) % 2 === 0) && <text key={`${label}-${index}`} x={xFor(index)} y={height - 6} textAnchor="middle" fontSize="10" fill="var(--theme-text-3)">{label}</text>)}
            {parties.map((party) => {
              const points: Array<{ x: number; y: number; row?: Row }> = [
                { x: xFor(0), y: yFor(metric === "swing" ? 0 : num(history.find((row) => text(row.party) === party)?.share_2013)) },
                { x: xFor(1), y: yFor(metric === "swing" ? 0 : num(history.find((row) => text(row.party) === party)?.share_2018)) },
                { x: xFor(2), y: yFor(metric === "swing" ? 0 : num(history.find((row) => text(row.party) === party)?.share_2023)) },
                ...byParty[party].map((row, index) => ({ x: xFor(3 + index), y: yFor(valueOf(row)), row })),
              ];
              return <g key={party}><polyline points={points.map((point) => `${point.x},${point.y}`).join(" ")} fill="none" stroke={colors[party]} strokeWidth="2.4" className="tracker-line-draw" />{points.map((point, index) => point.row?.flag ? <g key={index}><circle cx={point.x} cy={point.y} r="8" fill={colors[party]} opacity="0.18" className="tracker-outlier-halo" /><circle cx={point.x} cy={point.y} r="4" fill={colors[party]} className="tracker-outlier" /><text x={point.x + 7} y={point.y - 7} fontSize="10" fontWeight="700" fill={colors[party]}>{pct(valueOf(point.row))}</text><title>{`Round ${int(point.row.round)} · ${text(point.row.to_dt)}`}</title></g> : <circle key={index} cx={point.x} cy={point.y} r="3" fill={colors[party]}><title>{point.row ? `Round ${int(point.row.round)} · ${text(point.row.to_dt)}` : labelForHistory(labels[index])}</title></circle>)}</g>;
            })}
          </svg>
        </div>
        <p className="mt-1 text-[11.5px] text-[color:var(--theme-text-3)]">Projected 2028 vote share by round. New-voter weight {newVoter}%, community weighting {weighting}, smoothing {smoothing}.</p>
      </Section>

      <Section title="Round-wise detail" note="Projected 2028 = (1 − w) × (2023 result + matched swing) + w × 2028 choice of those who skipped the 2023 question, scaled to 100%.">
        <Table head={<tr><th className="px-3 py-2">Round</th><th className="px-3 py-2">Dates</th><th className="px-3 py-2 text-right">Answers</th>{parties.map((party) => <th key={party} className="px-3 py-2 text-right">{partyLabel(party)}</th>)}<th className="px-3 py-2 text-right">MoE</th></tr>}>
          {visibleRounds.slice(-12).reverse().map((row) => <tr key={text(row.cut) + row.round} className="border-t border-[color:var(--theme-border)]"><th scope="row" className="px-3 py-2">R{int(row.round)}</th><td className="px-3 py-2 text-[12px] text-[color:var(--theme-text-3)]">{text(row.to_dt)}</td><td className="px-3 py-2 text-right tabular-nums">{int(row.neff)}</td>{parties.map((party) => <td key={party} className="px-3 py-2 text-right tabular-nums">{tableValues === "count" ? int(row[`n_${party}`]) : pct(row[party])}</td>)}<td className="px-3 py-2 text-right tabular-nums">{pct(row.moe, 2)}</td></tr>)}
        </Table>
      </Section>
    </>
  );
}

function labelForHistory(label: string) {
  return label === "2013" ? "2013 Assembly" : label === "2018" ? "2018 Assembly" : label === "2023" ? "2023 Assembly" : label;
}

function Stratified({ tracker }: { tracker: Tracker }) {
  const strat = record(tracker.strat);
  const cells = rows(strat.cells);
  const ages = Array.isArray(strat.ages) ? strat.ages.map(text) : [...new Set(cells.map((row) => text(row.a)))];
  const castes = Array.isArray(strat.castes) ? strat.castes.map(text) : [...new Set(cells.map((row) => text(row.c)))];
  const [age, setAge] = useState("all");
  const [community, setCommunity] = useState("all");
  const visible = cells.filter((row) => (age === "all" || text(row.a) === age) && (community === "all" || text(row.c) === community));
  const parties = PARTIES;
  return (
    <>
      <Section title="Stratified" note="Every voter belongs to one age group and one community. Each stratum's share of Karnataka voters is the age share times the community share. Small strata are blended with their community average.">
        <div className="flex flex-wrap gap-2">
          <Select label="Age group" value={age} onChange={setAge} options={([["all", "All ages"], ...ages.map((value) => [value, value])] as Array<[string, string]>)} />
          <Select label="Community" value={community} onChange={setCommunity} options={([["all", "All communities"], ...castes.map((value) => [value, value])] as Array<[string, string]>)} />
        </div>
      </Section>
      <Section title="Strata table :  population % vs our answers" note="Population share, sample share and projected 2028 vote within each age and community. Faded rows have fewer than 5 answers.">
        <Table head={<tr><th className="px-3 py-2">Age</th><th className="px-3 py-2">Community</th><th className="px-3 py-2 text-right">Answers</th><th className="px-3 py-2 text-right">Population</th>{parties.map((party) => <th key={party} className="px-3 py-2 text-right">{partyLabel(party)}</th>)}</tr>}>
          {visible.slice(0, 120).map((row) => <tr key={`${text(row.a)}-${text(row.c)}`} className={cn("border-t border-[color:var(--theme-border)]", num(row.n) < 5 && "opacity-45")}><th scope="row" className="px-3 py-2 text-left font-semibold">{text(row.a)}</th><td className="px-3 py-2">{text(row.c)}</td><td className="px-3 py-2 text-right tabular-nums">{int(row.n)}</td><td className="px-3 py-2 text-right tabular-nums">{pct(row.pop)}</td>{parties.map((party) => <td key={party} className="px-3 py-2 text-right tabular-nums">{pct(row[`m28_${party}`] ?? row[`pool_${party}`] ?? row[`rec_${party}`])}</td>)}</tr>)}
        </Table>
      </Section>
      <Section title="Population shares" note="Age share, community share and the not-given response counts.">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-[color:var(--theme-border)] p-3">
            <p className="text-[12px] font-semibold text-[color:var(--theme-text-2)]">Age group</p>
            <div className="mt-2 space-y-1 text-[12px]">{ages.map((value) => <p key={value} className="flex justify-between gap-3"><span className="text-[color:var(--theme-text-3)]">{value}</span><span className="tabular-nums">{pct(record(strat.age_share)[value])}</span></p>)}</div>
          </div>
          <div className="rounded-xl border border-[color:var(--theme-border)] p-3">
            <p className="text-[12px] font-semibold text-[color:var(--theme-text-2)]">Community</p>
            <div className="mt-2 space-y-1 text-[12px]">{castes.map((value) => <p key={value} className="flex justify-between gap-3"><span className="text-[color:var(--theme-text-3)]">{value}</span><span className="tabular-nums">{pct(record(strat.caste_share)[value])}</span></p>)}</div>
          </div>
        </div>
      </Section>
    </>
  );
}

function Select({ label, value, onChange, options }: { label: string; value: string; onChange: (value: string) => void; options: Array<[string, string]> }) {
  return (
    <label className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-[color:var(--theme-text-3)]">{label}
      <select value={value} onChange={(event) => onChange(event.target.value)} className="mt-1 block min-h-9 rounded-full border border-[color:var(--theme-border)] bg-[color:var(--theme-surface)] px-3 text-[12px] font-semibold normal-case tracking-normal text-[color:var(--theme-text)]">
        {options.map(([key, textValue]) => <option key={key} value={key}>{textValue}</option>)}
      </select>
    </label>
  );
}

export default function KaLiveTracker({ owner = false }: { owner?: boolean }) {
  const [tab, setTab] = useState<Tab>("summary");
  const [cache, setCache] = useState<Record<Tab, Tracker | null>>({ summary: null, live: null, strat: null });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (cache[tab]) return;
    let cancelled = false;
    setLoading(true); setError("");
    void fetch(`/api/survey/ka/tracker?tab=${tab}`, { cache: "no-store" })
      .then(async (response) => {
        const payload = await response.json().catch(() => ({}));
        if (!response.ok || !payload.ok) throw new Error(typeof payload.error === "string" ? payload.error : "The Live Tracker data could not be loaded.");
        if (!cancelled) setCache((current) => ({ ...current, [tab]: payload.tracker as Tracker }));
      })
      .catch((cause) => { if (!cancelled) { setError(cause instanceof Error ? cause.message : "The Live Tracker data could not be loaded."); if (/does not include/i.test(String(cause))) setFailed(true); } })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [cache, tab]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      for (const other of ["live", "strat"] as Tab[]) {
        if (cache[other]) continue;
        void fetch(`/api/survey/ka/tracker?tab=${other}`, { cache: "no-store" }).then(async (response) => {
          const payload = await response.json().catch(() => ({}));
          if (response.ok && payload.ok) setCache((current) => ({ ...current, [other]: payload.tracker as Tracker }));
        }).catch(() => {});
      }
    }, 700);
    return () => window.clearTimeout(timer);
  }, [cache]);

  const tracker = cache[tab];
  return (
    <div className="mt-4" aria-label="KA Live Tracker">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="KA Live Tracker tabs">
          {([["summary", "Data summary"], ["live", "Live dashboard"], ["strat", "Stratified"]] as Array<[Tab, string]>).map(([key, label]) => <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)} className={cn("min-h-10 rounded-full border px-3.5 text-[12.5px] font-semibold transition-colors", tab === key ? "border-[color:var(--theme-text)] bg-[color:var(--theme-text)] text-[color:var(--theme-surface)]" : "border-[color:var(--theme-border)] text-[color:var(--theme-text-2)] hover:border-[color:var(--theme-text)]")}>{label}</button>)}
        </div>
        <p className="text-[11.5px] text-[color:var(--theme-text-3)]">KA Live Tracker · aggregates only{owner ? " · owner view" : ""}</p>
      </div>
      {error && <div role="alert" className="mt-3 rounded-xl border border-[color:var(--theme-negative)]/30 bg-[color:var(--theme-negative-soft)] px-3 py-2 text-[12.5px] text-[color:var(--theme-negative)]">{error}{failed ? " Upload the new Karnataka dashboard from the owner dashboard." : ""}</div>}
      {loading && !tracker && <div className="mt-3 flex items-center gap-2 rounded-2xl border border-[color:var(--theme-border)] bg-[color:var(--theme-surface)] p-6 text-[13px] text-[color:var(--theme-text-3)]"><Loader2 className="size-4 animate-spin" /> Loading the Live Tracker...</div>}
      {tracker && tab === "summary" && <DataSummary tracker={tracker} />}
      {tracker && tab === "live" && <LiveDashboard tracker={tracker} />}
      {tracker && tab === "strat" && <Stratified tracker={tracker} />}
    </div>
  );
}
