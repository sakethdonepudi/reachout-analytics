"use client";

import { useState } from "react";
import type { TnSocialOverview } from "@/lib/survey/social-types";
import { cn } from "@/lib/utils";

const integer = (value: number) => new Intl.NumberFormat("en-IN").format(Math.round(value));
const compact = (value: number) => value >= 10000000 ? `${(value / 10000000).toFixed(2)} Cr` : value >= 100000 ? `${(value / 100000).toFixed(2)} L` : value >= 1000 ? `${(value / 1000).toFixed(1)} K` : integer(value);

type Metric = "reach" | "impressions" | "views" | "clicks" | "engagements";
const METRICS: Array<{ key: Metric; label: string }> = [
  { key: "reach", label: "Reach" },
  { key: "impressions", label: "Impressions" },
  { key: "views", label: "Views" },
  { key: "clicks", label: "Clicks" },
  { key: "engagements", label: "Engagements" },
];

export default function KaSocialMedia({ overview }: { overview: TnSocialOverview }) {
  const [metric, setMetric] = useState<Metric>("reach");
  const accounts = overview.accounts;
  const totals = overview.totals;
  const max = Math.max(1, ...accounts.map((account) => Number(account[metric] ?? 0)));
  const period = overview.periods[0];

  return (
    <section className="ka-social mt-4" aria-label="Social Media Dissemination">
      <div className="ka-social-head">
        <div>
          <h2>Social Media Dissemination</h2>
          <p>{period?.name ?? "Live tracking"}{overview.range ? ` · ${overview.range}` : ""}</p>
        </div>
        <label className="ka-social-period">
          <span>Period</span>
          <select aria-label="Period" defaultValue="life">
            <option value="life">Lifetime</option>
          </select>
        </label>
      </div>

      <div className="ka-social-subhead">
        <b>All campaigns (total)</b>
        <span>{overview.asOf ? `Snapshot as of ${overview.asOf}` : overview.range}</span>
      </div>
      <div className="ka-social-kpis">
        <div><em>Reach (summed)</em><b>{compact(totals.reach)}</b><small>{integer(totals.reach)}</small></div>
        <div><em>Impressions</em><b>{compact(totals.impressions)}</b><small>{integer(totals.impressions)}</small></div>
        <div><em>Views</em><b>{compact(totals.views)}</b><small>{integer(totals.views)}</small></div>
        <div><em>Clicks (all)</em><b>{compact(totals.clicks)}</b><small>{integer(totals.clicks)}{totals.impressions ? ` · CTR ${((totals.clicks / totals.impressions) * 100).toFixed(2)}%` : ""}</small></div>
        <div><em>Post engagements</em><b>{compact(totals.engagements)}</b><small>{integer(totals.engagements)}</small></div>
        <div><em>Ad accounts</em><b>{integer(totals.accounts)}</b><small>all accounts · {integer(totals.campaigns)}</small></div>
      </div>

      <div className="ka-social-grid">
        <div className="ka-social-table-wrap" role="region" tabIndex={0} aria-label="Ad account table">
          <table className="ka-social-table">
            <thead><tr><th>Ad account</th><th>Reach</th><th>Impressions</th><th>Views</th><th>Clicks</th><th>Engagements</th></tr></thead>
            <tbody>
              {accounts.map((account, index) => (
                <tr key={account.key}>
                  <th scope="row"><i>{index + 1}</i><span>{account.name}</span><small>{account.campaignCount} campaign{account.campaignCount === 1 ? "" : "s"}</small></th>
                  <td>{integer(account.reach)}</td><td>{integer(account.impressions)}</td><td>{integer(account.views)}</td><td>{integer(account.clicks)}</td><td>{integer(account.engagements)}</td>
                </tr>
              ))}
              <tr className="ka-social-total"><th scope="row">Total · {accounts.length} account{accounts.length === 1 ? "" : "s"}</th><td>{integer(totals.reach)}</td><td>{integer(totals.impressions)}</td><td>{integer(totals.views)}</td><td>{integer(totals.clicks)}</td><td>{integer(totals.engagements)}</td></tr>
            </tbody>
          </table>
        </div>

        <div className="ka-social-chart">
          <h3>Ad accounts by</h3>
          <div className="ka-social-metrics" role="group" aria-label="Ad account metric">
            {METRICS.map((item) => <button key={item.key} type="button" aria-pressed={metric === item.key} onClick={() => setMetric(item.key)}>{item.label}</button>)}
          </div>
          <div className="ka-social-bars">
            {accounts.map((account) => (
              <div key={account.key} className="ka-social-bar">
                <span>{account.name}</span>
                <span className="ka-social-track"><span style={{ width: `${Math.max(1, (Number(account[metric] ?? 0) / max) * 100)}%` }} /></span>
                <b>{compact(Number(account[metric] ?? 0))}</b>
              </div>
            ))}
            {!accounts.length && <p className="ka-social-empty">No ad accounts in this upload.</p>}
          </div>
        </div>
      </div>
    </section>
  );
}
