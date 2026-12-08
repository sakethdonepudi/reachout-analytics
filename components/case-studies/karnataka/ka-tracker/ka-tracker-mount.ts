// @ts-nocheck
/* eslint-disable */
// Exact rendering core for the Karnataka Live Tracker, adapted from the owner's uploaded dashboard.
// It runs as a normal module function with bundled dependencies.
import * as d3 from "d3";

type TrackerInput = Record<string, unknown>;

export function mountKaTracker(input: TrackerInput) {
  const DATA = input;
  const DEF = { cut: "388", era: "2328", metric: "share", parties: [], seg: null, smooth: "14", cmw: "w", view: "data", unit: "block50", tmode: "raw", nw: "8", cw: "1" };
  const subscribers: Array<() => void> = [];
  let params = JSON.parse(JSON.stringify(DEF));
  let timer: ReturnType<typeof setTimeout> | null = null;
  const run = () => subscribers.forEach((fn) => { try { fn(); } catch (error) { console.error(error); } });
  const later = () => { if (timer) clearTimeout(timer); timer = setTimeout(run, 0); };
  window.addEventListener("resize", later);
  const dash = {
    data(id: string) {
      const value = DATA[id];
      if (value === undefined) return { status: "loading", data: [], rows: [], columns: [], refreshing: false, meta: [] };
      const columns = Array.isArray(value) && value.length && typeof value[0] === "object" ? Object.keys(value[0] as object) : [];
      return { status: "ok", data: value, rows: value, columns, refreshing: false, meta: [], value };
    },
    calc() {},
    loader() {},
    refresh() { later(); },
    onData(fn: () => void) { subscribers.push(fn); try { fn(); } catch (error) { console.error(error); } },
    params() { return params; },
    setParams(next: Record<string, unknown>) { params = Object.assign({}, params, next); later(); },
    resetParams() { params = JSON.parse(JSON.stringify(DEF)); later(); },
    setLink() {},
    colors: ["var(--ka-chart-5)", "#4BE3A0", "#FF9D3D", "var(--ka-chart-2)", "var(--ka-chart-4)", "var(--ka-chart-5)", "var(--ka-chart-2)", "var(--theme-text)"],
  };
  (window as unknown as { dash: unknown }).dash = dash;

window.ST = {
  parties: ['BJP', 'INC', 'JDS', 'Others'],
  main: ['BJP', 'INC', 'JDS'],
  names: { BJP: 'BJP', INC: 'Congress', JDS: 'JD(S)', Others: 'Others/NOTA' },
  color: { BJP: '#FF9D3D', INC: '#4BE3A0', JDS: '#5BC0FF', Others: 'var(--theme-text-3)' },
  cmColor: { 'H. D. Kumaraswamy': '#5BC0FF', 'B. Y. Vijayendra': '#FF9D3D', 'D.K. Shivakumar': '#4BE3A0', 'Siddaramaiah': 'var(--theme-positive)', 'R. Ashoka': 'var(--theme-warning)', 'Basavaraj Bommai': 'var(--theme-warning)' },
  pct: (v) => (v == null || isNaN(v) ? 'n/a' : v.toFixed(2) + '%'),
  sc: (v) => (v > 0.005 ? 'st-up' : v < -0.005 ? 'st-down' : 'st-flat'),
  richTake: (el, parts) => {
    el.replaceChildren(...parts.filter((p) => p !== '').map((p) => {
      if (typeof p === 'string') return document.createTextNode(p);
      const s = document.createElement('span'); s.textContent = p[0]; s.style.color = window.ST.color[p[1]] || 'var(--theme-text)'; s.style.fontWeight = '800'; return s;
    }));
  },
  pp: (v) => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(2),
  rng: (a, b) => `#${a}–${b}`,
  pdt: d3.utcParse('%Y-%m-%d %H:%M'),
  span: (r, long) => {
    if (!r.from_dt) return `#${r.from}–${r.to}`;
    const f = window.ST.pdt(r.from_dt), t = window.ST.pdt(r.to_dt);
    if (long) return `${d3.utcFormat('%-d %b %H:%M')(f)} – ${d3.utcFormat('%-d %b %H:%M')(t)}`;
    const a = d3.utcFormat('%-d %b')(f), b = d3.utcFormat('%-d %b')(t);
    return a === b ? a : `${a}–${b}`;
  },
  segLabel: (seg) => (seg.startsWith('c:') ? seg.slice(2) : seg.slice(2) + ' age group'),
};


(() => {
  const S = window.ST;
  const fmtN = d3.format(',');
  const tabs = [...document.querySelectorAll('.st-tab[data-cut]')];
  tabs.forEach((t) => t.addEventListener('click', () => { dash.setParams({ cut: t.dataset.cut }); dash.setLink(t.id); }));

  const cardsEl = document.getElementById('cards');
  S.parties.forEach((p) => {
    const c = document.createElement('article');
    c.className = 'st-card'; c.id = 'card-' + p; c.style.setProperty('--pc', S.color[p]);
    c.innerHTML = '<div class="st-card-top"><span class="st-pname"></span><span class="st-badge" hidden>LEAD</span></div>' +
      '<div class="st-big dash-skeleton" data-source="series" data-field="value">n/a</div>' +
      '<div class="st-sub">swing <span class="sw dash-skeleton" data-source="series" data-field="swing">n/a</span> vs 2023</div>';
    c.querySelector('.st-pname').textContent = S.names[p];
    cardsEl.appendChild(c);
  });

  const pf = document.getElementById('pfilter');
  const allBtn = document.createElement('button'); allBtn.className = 'pf-btn pf-all'; allBtn.id = 'pf-all'; allBtn.textContent = 'All parties';
  allBtn.addEventListener('click', () => dash.setParams({ parties: [] }));
  pf.appendChild(allBtn);
  const pBtns = S.parties.map((p) => {
    const b = document.createElement('button'); b.className = 'pf-btn'; b.dataset.p = p; b.id = 'pf-' + p; b.style.setProperty('--pc', S.color[p]);
    b.appendChild(document.createElement('i')); b.appendChild(document.createTextNode(S.names[p]));
    b.addEventListener('click', () => {
      const cur = dash.params().parties;
      const on = Array.isArray(cur) && cur.length ? cur.slice() : [];
      const i = on.indexOf(p);
      if (i >= 0) on.splice(i, 1); else on.push(p);
      dash.setParams({ parties: on.length === S.parties.length ? [] : on });
    });
    pf.appendChild(b); return b;
  });
  const syncPf = () => {
    const cur = dash.params().parties; const any = Array.isArray(cur) && cur.length;
    allBtn.setAttribute('aria-pressed', String(!any));
    pBtns.forEach((b) => b.setAttribute('aria-pressed', String(!!any && cur.includes(b.dataset.p))));
  };
  const tip = document.createElement('div'); tip.className = 'st-tip';
  const chartEl = document.getElementById('chart');
  chartEl.appendChild(tip);

  // ---------- distribution ----------
  const units = [...document.querySelectorAll('.sd-unit')];
  units.forEach((b) => b.addEventListener('click', () => { dash.setParams({ unit: b.dataset.unit }); dash.setLink(b.id); }));
  const grid = document.getElementById('sd-grid');
  S.parties.forEach((p) => {
    const c = document.createElement('article');
    c.className = 'sd-card'; c.id = 'dist-' + p; c.style.setProperty('--pc', S.color[p]);
    c.innerHTML = '<div class="sd-top"><span class="sd-name"></span><span class="sd-stats dash-skeleton" data-source="boxstats">n/a</span></div><div class="sd-svg" data-source="points"></div>';
    c.querySelector('.sd-name').textContent = S.names[p];
    const t = document.createElement('div'); t.className = 'st-tip'; c.appendChild(t);
    grid.appendChild(c);
  });
  const f2 = (v) => v.toFixed(2);

  function drawDist() {
    const unitBase = String(dash.params().unit || 'block50');
    const segP = String(dash.params().seg || '');
    const unit = unitBase + (segP ? '|' + segP : '');
    const size = 50; const isDay = unitBase === 'day';
    units.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.unit === unitBase)));
    const P = dash.data('points'), B = dash.data('boxstats');
    const meta = document.getElementById('sd-meta');
    S.parties.forEach((p, pi) => {
      const card = document.getElementById('dist-' + p);
      const holder = card.querySelector('.sd-svg');
      const stats = card.querySelector('.sd-stats');
      const tip = card.querySelector('.st-tip');
      holder.replaceChildren();
      if (P.status !== 'ok' || B.status !== 'ok') return;
      const rows = P.data.filter((r) => r.unit === unit);
      const vals = rows.map((r) => Number(r[p]));
      const st = B.data.find((b) => b.unit === unit && b.party === p);
      stats.classList.remove('dash-skeleton');
      if (!st || rows.length < 3) {
        stats.textContent = `n=${rows.length} · too few ${isDay ? 'days' : 'blocks'} for a distribution`;
        if (pi === 0) meta.textContent = 'Not enough data for this filter. Try the other period or a larger group.';
        return;
      }
      stats.setAttribute('data-where', `unit=${unit}&party=${p}`);
      stats.textContent = `n=${st.n} · med ${f2(st.median)}% · IQR ${st.iqr.toFixed(1)} · ${st.outliers} out`;
      if (pi === 0) meta.textContent = `Vote share · 4 parties · ${rows.length * 4} points (${rows.length} ${isDay ? 'days with ≥20 answers' : 'blocks of ' + size})`;

      const W = Math.max(280, holder.clientWidth), H = 250;
      const m = { l: 14, r: 14 };
      const lo = Math.min(st.min, st.q1 - 0.5), hi = Math.max(st.max, st.q3 + 0.5);
      const pad = (hi - lo) * 0.04 || 1;
      const x = d3.scaleLinear([lo - pad, hi + pad], [m.l, W - m.r]).nice();
      const svg = d3.select(holder).append('svg').attr('width', '100%').attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img').attr('aria-label', `${S.names[p]} distribution`);
      const col = S.color[p];
      const by = 30;
      const g = svg.append('g');
      g.append('line').attr('x1', x(st.wlo)).attr('x2', x(st.q1)).attr('y1', by).attr('y2', by).attr('stroke', col).attr('stroke-width', 1.5);
      g.append('line').attr('x1', x(st.q3)).attr('x2', x(st.whi)).attr('y1', by).attr('y2', by).attr('stroke', col).attr('stroke-width', 1.5);
      [st.wlo, st.whi].forEach((v) => g.append('line').attr('x1', x(v)).attr('x2', x(v)).attr('y1', by - 7).attr('y2', by + 7).attr('stroke', col).attr('stroke-width', 1.5));
      g.append('rect').attr('x', x(st.q1)).attr('y', by - 12).attr('width', Math.max(2, x(st.q3) - x(st.q1))).attr('height', 24).attr('rx', 2)
        .attr('fill', col).attr('fill-opacity', .22).attr('stroke', col).attr('stroke-width', 1.5);
      g.append('line').attr('x1', x(st.median)).attr('x2', x(st.median)).attr('y1', by - 12).attr('y2', by + 12).attr('stroke', col).attr('stroke-width', 2.5);
      g.selectAll('circle').data(vals.filter((v) => v < st.wlo || v > st.whi)).join('circle').attr('cx', x).attr('cy', by).attr('r', 3.5).attr('fill', 'none').attr('stroke', col).attr('stroke-width', 1.5);
      const labs = [['min', st.min], ['Q1', st.q1], ['Q2', st.median], ['Q3', st.q3], ['max', st.max]].map(([k, v]) => ({ t: `${k} ${f2(v)}`, cx: x(v) }));
      const lt = svg.append('g').selectAll('text').data(labs).join('text').attr('y', by + 30).attr('fill', 'var(--color-fg-muted)').attr('font-size', 'var(--cds-font-size-caption)').attr('text-anchor', 'middle').text((d) => d.t);
      const wds = lt.nodes().map((n) => n.getComputedTextLength());
      labs.forEach((l, i) => { l.w = wds[i]; l.x = Math.min(W - l.w / 2, Math.max(l.w / 2, l.cx)); });
      for (let i = 1; i < labs.length; i++) { const need = labs[i - 1].x + labs[i - 1].w / 2 + 6 + labs[i].w / 2; if (labs[i].x < need) labs[i].x = need; }
      const overR = labs[labs.length - 1].x + labs[labs.length - 1].w / 2 - W;
      const keep = overR > 0 ? labs.map((l, i) => !(i === 1 || i === 3) || overR < 40) : labs.map(() => true);
      lt.attr('x', (d) => Math.min(W - d.w / 2, d.x)).attr('display', (d, i) => (keep[i] ? null : 'none'));
      const top = 98, base = H - 26;
      const bins = d3.bin().domain(x.domain()).thresholds(x.ticks(Math.min(24, Math.max(8, Math.round(vals.length / 3)))))(vals);
      const mu = d3.mean(vals), sd = d3.deviation(vals) || 0;
      const bw = d3.median(bins, (b) => b.x1 - b.x0) || 1;
      const pdf = (v) => (sd > 0 ? Math.exp(-0.5 * ((v - mu) / sd) ** 2) / (sd * Math.sqrt(2 * Math.PI)) : 0);
      const [d0, d1] = x.domain();
      const curve = sd > 0 ? d3.range(0, 121).map((i) => { const v = d0 + (d1 - d0) * i / 120; return [v, vals.length * bw * pdf(v)]; }) : [];
      const y = d3.scaleLinear([0, Math.max(d3.max(bins, (b) => b.length) || 1, d3.max(curve, (c) => c[1]) || 0)], [base, top]);
      const xt = x.ticks(Math.max(3, Math.floor(W / 70)));
      svg.append('g').selectAll('line').data(xt).join('line').attr('x1', x).attr('x2', x).attr('y1', top).attr('y2', base).attr('stroke', 'var(--cds-chart-grid)');
      svg.append('g').selectAll('rect').data(bins).join('rect')
        .attr('x', (b) => x(b.x0) + 1).attr('width', (b) => Math.max(1, x(b.x1) - x(b.x0) - 1))
        .attr('y', (b) => y(b.length)).attr('height', (b) => base - y(b.length)).attr('rx', 2)
        .attr('fill', col).attr('fill-opacity', .55).attr('stroke', col).attr('stroke-opacity', .9)
        .on('mousemove', (ev, b) => {
          const items = rows.filter((r) => Number(r[p]) >= b.x0 && Number(r[p]) < b.x1 + (b.x1 === x.domain()[1] ? 1e-9 : 0));
          tip.replaceChildren();
          const h = document.createElement('div'); h.className = 'h'; h.textContent = `${f2(b.x0)}–${f2(b.x1)}% · ${b.length} ${isDay ? 'days' : 'blocks'}`; tip.appendChild(h);
          items.slice(0, 8).forEach((r) => { const d = document.createElement('div'); d.className = 'r'; const s = document.createElement('span'); s.textContent = `${r.label} (n=${r.n})`; const v = document.createElement('b'); v.textContent = f2(Number(r[p])) + '%'; d.append(s, v); tip.appendChild(d); });
          if (items.length > 8) { const d = document.createElement('div'); d.className = 'h'; d.textContent = `+${items.length - 8} more`; tip.appendChild(d); }
          const [mx, my] = d3.pointer(ev, card);
          tip.style.display = 'block';
          tip.style.left = Math.max(0, Math.min(mx + 12, card.clientWidth - 200)) + 'px'; tip.style.top = Math.max(0, my - 40) + 'px';
        })
        .on('mouseleave', () => { tip.style.display = 'none'; });
      if (curve.length) {
        svg.append('rect').attr('x', x(Math.max(d0, mu - sd))).attr('width', Math.max(0, x(Math.min(d1, mu + sd)) - x(Math.max(d0, mu - sd)))).attr('y', top).attr('height', base - top)
          .attr('fill', 'var(--theme-text)').attr('fill-opacity', .04).attr('pointer-events', 'none');
        svg.append('path').datum(curve).attr('d', d3.line().x((c) => x(c[0])).y((c) => y(c[1])).curve(d3.curveBasis))
          .attr('fill', 'none').attr('stroke', 'var(--theme-text)').attr('stroke-width', 2.2).attr('stroke-opacity', .95).attr('pointer-events', 'none');
        svg.append('line').attr('x1', x(mu)).attr('x2', x(mu)).attr('y1', top - 4).attr('y2', base).attr('stroke', 'var(--theme-text)').attr('stroke-dasharray', '4 3').attr('stroke-opacity', .8).attr('pointer-events', 'none');
        svg.append('text').attr('x', W - m.r).attr('y', top - 6).attr('text-anchor', 'end').attr('fill', 'var(--theme-text)').attr('font-size', 'var(--cds-font-size-caption)').attr('font-weight', 600)
          .text(`Normal fit · mean ${f2(mu)} · SD ${f2(sd)}`);
      }
      svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', base).attr('y2', base).attr('stroke', 'var(--cds-chart-axis)');
      svg.append('g').selectAll('text').data(xt).join('text').attr('x', x).attr('y', H - 6).attr('text-anchor', 'middle').attr('fill', 'var(--color-fg-muted)').attr('font-size', 'var(--cds-font-size-caption)').text((v) => v);
    });
  }

  // ---------- era menu ----------
  const eras = [...document.querySelectorAll('.era-btn')];
  eras.forEach((b) => b.addEventListener('click', () => { dash.setParams({ era: b.dataset.era }); dash.setLink(b.id); }));
  const hcards = document.getElementById('hcards');
  S.parties.forEach((p) => {
    const c = document.createElement('article');
    c.className = 'st-card'; c.id = 'hcard-' + p; c.style.setProperty('--pc', S.color[p]);
    c.innerHTML = '<div class="st-card-top"><span class="st-pname"></span><span class="st-badge" hidden>WON</span></div>' +
      '<div class="st-big dash-skeleton" data-source="history" data-field="share_2023">n/a</div>' +
      '<div class="st-sub">2023 result · 2018: <span class="h18 dash-skeleton" data-source="history" data-field="share_2018">n/a</span></div>' +
      '<div class="st-sub">real swing <span class="hsw dash-skeleton" data-source="history" data-field="real_swing">n/a</span> vs 2018</div>';
    c.querySelector('.st-pname').textContent = S.names[p];
    hcards.appendChild(c);
  });
  function drawHistory() {
    const HI = dash.data('history');
    const sc = document.getElementById('slope-chart'), wc = document.getElementById('swing-chart');
    sc.replaceChildren(); wc.replaceChildren();
    if (HI.status !== 'ok') return;
    const rows = HI.data;
    const win = d3.greatest(rows.filter((r) => r.party !== 'Others'), (r) => r.share_2023).party;
    {
      const ranked = d3.sort(rows.filter((r) => r.party !== 'Others'), (r) => -r.share_2023);
      const w = ranked[0], s2 = ranked[1];
      const take = document.getElementById('takeaway');
      take.classList.remove('dash-skeleton');
      take.style.color = 'var(--theme-text)';
      S.richTake(take, [[S.names[w.party], w.party], ' won 2023 with ', [w.share_2023.toFixed(2) + '%', w.party], `, ${(w.share_2023 - s2.share_2023).toFixed(2)} points ahead of `, [S.names[s2.party], s2.party], `: a real swing of ${S.pp(w.real_swing)} pp since 2018, while ${S.names[s2.party]} swung ${S.pp(s2.real_swing)} pp.`]);
    }
    rows.forEach((r) => {
      const c = document.getElementById('hcard-' + r.party);
      c.querySelectorAll('[data-source="history"]').forEach((m) => { m.setAttribute('data-where', 'party=' + r.party); m.classList.remove('dash-skeleton'); });
      c.querySelector('.st-big').textContent = r.share_2023.toFixed(2) + '%';
      c.querySelector('.h18').textContent = r.share_2018.toFixed(2) + '%';
      const sw = c.querySelector('.hsw'); sw.textContent = S.pp(r.real_swing); sw.className = 'hsw ' + S.sc(r.real_swing);
      c.querySelector('.st-badge').hidden = r.party !== win;
    });
    {
      const W = Math.max(300, sc.clientWidth), H = 380, m = { t: 20, r: 120, b: 36, l: 120 };
      const x = d3.scalePoint(['2018', '2023'], [m.l, W - m.r]);
      const y = d3.scaleLinear([0, Math.ceil((d3.max(rows, (r) => Math.max(r.share_2018, r.share_2023)) + 5) / 5) * 5], [H - m.b, m.t]);
      const svg = d3.select(sc).append('svg').attr('width', '100%').attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img').attr('aria-label', 'Vote share 2018 to 2023');
      y.ticks(5).forEach((t) => svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(t)).attr('y2', y(t)).attr('stroke', 'var(--cds-chart-grid)'));
      ['2018', '2023'].forEach((yr) => svg.append('text').attr('x', x(yr)).attr('y', H - 10).attr('text-anchor', 'middle').attr('fill', 'var(--color-fg)').attr('font-size', 'var(--cds-font-size-caption)').text(yr + ' result'));
      const place = (side) => {
        const f = side === 'l' ? 'share_2018' : 'share_2023';
        const L = d3.sort(rows, (r) => -r[f]).map((r) => ({ p: r.party, v: r[f], yy: y(r[f]) }));
        for (let i = 1; i < L.length; i++) if (L[i].yy - L[i - 1].yy < 14) L[i].yy = L[i - 1].yy + 14;
        const over = L[L.length - 1].yy - (H - m.b); if (over > 0) L.forEach((l) => (l.yy -= over));
        return L;
      };
      rows.forEach((r) => {
        svg.append('line').attr('x1', x('2018')).attr('x2', x('2023')).attr('y1', y(r.share_2018)).attr('y2', y(r.share_2023)).attr('stroke', S.color[r.party]).attr('stroke-width', 2.5).attr('stroke-linecap', 'round');
        [['2018', r.share_2018], ['2023', r.share_2023]].forEach(([yr, v]) => svg.append('circle').attr('cx', x(yr)).attr('cy', y(v)).attr('r', 4.5).attr('fill', S.color[r.party]));
      });
      place('l').forEach((l) => svg.append('text').attr('x', x('2018') - 10).attr('y', l.yy + 4).attr('text-anchor', 'end').attr('fill', S.color[l.p]).attr('font-size', 'var(--cds-font-size-caption)').attr('font-weight', 600).text(`${l.p === 'Others' ? 'Others' : S.names[l.p]} ${l.v.toFixed(1)}%`));
      place('r').forEach((l) => svg.append('text').attr('x', x('2023') + 10).attr('y', l.yy + 4).attr('fill', S.color[l.p]).attr('font-size', 'var(--cds-font-size-caption)').attr('font-weight', 600).text(`${l.v.toFixed(1)}% ${l.p === 'Others' ? 'Others' : S.names[l.p]}`));
    }
    {
      const data = d3.sort(rows, (r) => -r.real_swing);
      const W = Math.max(300, wc.clientWidth), H = 380, m = { t: 12, r: 56, b: 28, l: 100 };
      const yb = d3.scaleBand(data.map((r) => r.party), [m.t, H - m.b]).padding(0.3);
      const ext = d3.max(data, (r) => Math.abs(r.real_swing));
      const x = d3.scaleLinear([-ext - 2, ext + 2], [m.l, W - m.r]).nice();
      const svg = d3.select(wc).append('svg').attr('width', '100%').attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img').attr('aria-label', 'Real swing 2018 to 2023');
      x.ticks(6).forEach((t) => { svg.append('line').attr('x1', x(t)).attr('x2', x(t)).attr('y1', m.t).attr('y2', H - m.b).attr('stroke', 'var(--cds-chart-grid)'); svg.append('text').attr('x', x(t)).attr('y', H - 8).attr('text-anchor', 'middle').attr('fill', 'var(--color-fg-muted)').attr('font-size', 'var(--cds-font-size-caption)').text((t > 0 ? '+' : '') + t); });
      svg.append('line').attr('x1', x(0)).attr('x2', x(0)).attr('y1', m.t).attr('y2', H - m.b).attr('stroke', 'var(--cds-chart-axis)');
      data.forEach((r) => {
        const bh = Math.min(28, yb.bandwidth()), yy = yb(r.party) + (yb.bandwidth() - bh) / 2;
        svg.append('rect').attr('x', Math.min(x(0), x(r.real_swing))).attr('width', Math.max(2, Math.abs(x(r.real_swing) - x(0)))).attr('y', yy).attr('height', bh).attr('rx', 4).attr('fill', S.color[r.party]).attr('fill-opacity', .85);
        svg.append('text').attr('x', m.l - 10).attr('y', yy + bh / 2 + 4).attr('text-anchor', 'end').attr('fill', S.color[r.party]).attr('font-size', 'var(--cds-font-size-caption)').attr('font-weight', 600).text(S.names[r.party]);
        svg.append('text').attr('x', r.real_swing >= 0 ? x(r.real_swing) + 6 : x(r.real_swing) - 6).attr('y', yy + bh / 2 + 4).attr('text-anchor', r.real_swing >= 0 ? 'start' : 'end').attr('fill', r.real_swing > 0 ? 'var(--color-ok)' : r.real_swing < 0 ? 'var(--color-bad)' : 'var(--color-fg)').attr('font-weight', 600).attr('font-size', 'var(--cds-font-size-caption)').text(S.pp(r.real_swing));
      });
    }
  }

  // ---------- community / age filters ----------
  const chipWrap = document.getElementById('seg-chip-wrap'), chip = document.getElementById('seg-chip');
  chip.addEventListener('click', () => dash.setParams({ seg: null }));
  const tBtns = [...document.querySelectorAll('[data-tmode]')];
  tBtns.forEach((b) => b.addEventListener('click', () => dash.setParams({ tmode: b.dataset.tmode })));
  function drawSegments(seg) {
    const G = dash.data('segments');
    if (G.status !== 'ok') return;
    const tmode = String(dash.params().tmode || 'raw');
    tBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tmode === tmode)));
    document.querySelectorAll('.tm-raw').forEach((e) => { e.hidden = tmode !== 'raw'; });
    document.querySelectorAll('.tm-proj').forEach((e) => { e.hidden = tmode !== 'proj'; });
    const within = (r) => String(r.within || 'all');
    const cWithin = seg.startsWith('a:') ? seg : 'all', aWithin = seg.startsWith('c:') ? seg : 'all';
    const castes = G.data.filter((r) => r.type === 'caste' && within(r) === cWithin);
    const ages = G.data.filter((r) => r.type === 'age' && within(r) === aWithin);
    document.getElementById('caste-within').textContent = cWithin === 'all' ? '' : ` · age ${cWithin.slice(2)}`;
    document.getElementById('age-within').textContent = aWithin === 'all' ? '' : ` · ${aWithin.slice(2)}`;
    chipWrap.hidden = !seg;
    chip.textContent = seg ? `${seg.startsWith('c:') ? 'Community' : 'Age'}: ${seg.slice(2)}  ×` : '';
    const CCd = dash.data('caste_comp');
    const popOf = (name) => (CCd.status === 'ok' ? (CCd.data.find((c) => c.caste === name) || {}).pop_share : null);
    const fill = (tid, rows, prefix) => {
      const tb = document.querySelector('#' + tid + ' tbody');
      const totS = d3.sum(rows, (q) => q.samples) || 1;
      tb.replaceChildren(...rows.map((r) => {
        const tr = document.createElement('tr'); tr.dataset.key = [r.type, r.name, within(r)].map(encodeURIComponent).join(',');
        if (seg === prefix + r.name) tr.className = 'seg-on';
        const td = (t, c) => { const e = document.createElement('td'); if (c) e.className = c; e.textContent = t; tr.appendChild(e); return e; };
        td(r.name, 'seg-name').title = r.name; td(fmtN(r.samples));
        td((100 * r.samples / totS).toFixed(1) + '%', 'ka-sp');
        if (prefix === 'c:') { const pv = popOf(r.name); td(pv == null ? 'n/a' : pv.toFixed(1) + '%', 'ka-pp'); }
        td(fmtN(r.answered_2028));
        S.parties.forEach((p) => {
          const e = td(''); e.className = 'seg-pc';
          const v = document.createElement('div'); v.className = 'seg-v'; v.style.color = S.color[p];
          const val = tmode === 'raw' ? r['raw_' + p] : r[p];
          v.textContent = r.answered_2028 ? Number(val).toFixed(1) + '%' : 'n/a';
          e.appendChild(v);
        });
        const lp = tmode === 'raw' ? r.rawlead : r.lead;
        const l = td(lp ? S.names[lp] : 'n/a', 'seg-lead'); if (lp) l.style.color = S.color[lp];
        td(r.moe == null ? 'n/a' : '±' + Number(r.moe).toFixed(1));
        if (r.name !== 'Not given') tr.addEventListener('click', () => dash.setParams({ seg: seg === prefix + r.name ? null : prefix + r.name }));
        return tr;
      }));
      const swb = document.querySelector('#' + tid + '-sw tbody');
      swb.replaceChildren(...rows.map((r) => {
        const tr = document.createElement('tr'); tr.dataset.key = [r.type, r.name, within(r)].map(encodeURIComponent).join(',');
        if (seg === prefix + r.name) tr.className = 'seg-on';
        const n = document.createElement('td'); n.className = 'seg-name'; n.textContent = r.name; tr.appendChild(n);
        const nn = document.createElement('td'); nn.textContent = fmtN(r.answered_2023); tr.appendChild(nn);
        S.parties.forEach((p) => { const e = document.createElement('td'); const v = Number(r['rawsw_' + p]); const ok = r.answered_2028 && r.answered_2023; e.className = 'seg-pc ' + (ok ? S.sc(v) : 'st-flat'); e.textContent = ok ? S.pp(v) : 'n/a'; tr.appendChild(e); });
        if (r.name !== 'Not given') tr.addEventListener('click', () => dash.setParams({ seg: seg === prefix + r.name ? null : prefix + r.name }));
        return tr;
      }));
    };
    fill('tbl-caste', d3.sort(castes, (r) => -r.samples), 'c:');
    fill('tbl-age', ages, 'a:');
  }

  // ---------- CM / issues / transfer ----------
  function bars(el, row, keys, colorOf) {
    el.replaceChildren();
    if (!row || !row.n) { const e = document.createElement('p'); e.className = 'st-note'; e.textContent = 'No answers for this filter.'; el.appendChild(e); return; }
    const max = d3.max(keys, (k) => row[k]) || 1;
    keys.forEach((k) => {
      const r = document.createElement('div'); r.className = 'kb-row';
      const l = document.createElement('span'); l.className = 'kb-lab'; l.textContent = k;
      const w = document.createElement('div'); w.className = 'kb-wrap';
      const b = document.createElement('div'); b.className = 'kb-bar'; b.style.width = Math.max(1, 100 * row[k] / max * 0.82) + '%'; b.style.background = colorOf(k);
      const v = document.createElement('span'); v.className = 'kb-val'; v.textContent = row[k].toFixed(1) + '%';
      const c = document.createElement('span'); c.className = 'kb-n'; c.textContent = `(${fmtN(row['n_' + k])})`;
      w.append(b, v, c); r.append(l, w); el.appendChild(r);
    });
    const f = document.createElement('p'); f.className = 'st-note'; f.textContent = `n = ${fmtN(row.n)} answered`; el.appendChild(f);
  }
  function xtable(tid, rows, keys, groups, colorOf, short) {
    const t = document.getElementById(tid);
    const th = t.querySelector('thead'), tb = t.querySelector('tbody');
    const hr = document.createElement('tr');
    const h0 = document.createElement('th'); h0.textContent = 'Group'; h0.dataset.field = 'name'; hr.appendChild(h0);
    const h1 = document.createElement('th'); h1.textContent = 'n'; h1.dataset.field = 'n'; hr.appendChild(h1);
    keys.forEach((k) => { const h = document.createElement('th'); h.textContent = short ? short(k) : k; h.dataset.field = k; h.style.color = colorOf(k); hr.appendChild(h); });
    th.replaceChildren(hr);
    const pick = rows.filter((r) => groups(r.group));
    tb.replaceChildren(...pick.map((r) => {
      const tr = document.createElement('tr'); tr.dataset.key = r.group;
      if (r.group === 'all') tr.className = 'ag-total';
      const kind = r.group === 'all' ? '' : r.group.startsWith('c:') ? '' : r.group.startsWith('a:') ? 'Age ' : '2028 vote: ';
      const n0 = document.createElement('td'); n0.className = 'seg-name'; n0.textContent = kind + (r.group.startsWith('p:') ? S.names[r.name] : r.name); tr.appendChild(n0);
      const n1 = document.createElement('td'); n1.textContent = fmtN(r.n); tr.appendChild(n1);
      const best = r.n ? d3.greatest(keys, (k) => r[k]) : null;
      keys.forEach((k) => { const e = document.createElement('td'); e.className = 'seg-pc' + (k === best ? ' kx-best' : ''); e.textContent = r.n ? r[k].toFixed(1) + '%' : 'n/a'; if (k === best) e.style.color = colorOf(k); tr.appendChild(e); });
      return tr;
    }));
  }
  document.querySelectorAll('[data-cmw]').forEach((b) => b.addEventListener('click', () => dash.setParams({ cmw: b.dataset.cmw })));
  const cmShort = (k) => ({ 'H. D. Kumaraswamy': 'HDK', 'B. Y. Vijayendra': 'BYV', 'D.K. Shivakumar': 'DKS', 'Siddaramaiah': 'Siddu', 'R. Ashoka': 'Ashoka', 'Basavaraj Bommai': 'Bommai' }[k] || k);
  const issueShort = (k) => k.replace('Roads/Infrastructure', 'Roads/Infra').replace('Bengaluru traffic', 'BLR traffic');
  function drawCross(seg) {
    const cmw = String(dash.params().cmw || 'w'); document.querySelectorAll('[data-cmw]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.cmw === cmw)));
    document.getElementById('cm-wnote').textContent = cmw === 'w' ? 'Weighted: every answer counts by its community\u2019s Karnataka population share (Vokkaliga answers count about ×0.15; SC, Muslim and other OBC answers count about ×4), so the All, age and party rows reflect the state\u2019s real community mix. Within one community the weight is the same, so community rows do not change. Counts in brackets are actual answers.' : 'Sample as is: every answer counts once. About 70% of answers are Vokkaliga, so the All row leans towards their choice.';
    const CM = dash.data(cmw === 'w' ? 'cm_w' : 'cm'), CMS = dash.data('cms'), IS = dash.data('issues'), IL = dash.data('issue_list'), TR = dash.data('trans');
    const g = seg || 'all';
    const lab = seg ? ` · ${seg.startsWith('c:') ? seg.slice(2) : 'age ' + seg.slice(2)}` : '';
    document.getElementById('cm-within').textContent = lab;
    document.getElementById('issue-within').textContent = lab;
    if (CM.status === 'ok' && CMS.status === 'ok') {
      const cmColor = (k) => S.cmColor[k] || 'var(--theme-text-3)';
      bars(document.getElementById('cm-bars'), CM.data.find((r) => r.group === g), CMS.data, cmColor);
      xtable('tbl-cm', CM.data, CMS.data, (gr) => gr === 'all' || gr.startsWith('c:') || gr.startsWith('a:') || gr.startsWith('p:'), cmColor, cmShort);
    }
    if (IS.status === 'ok' && IL.status === 'ok') {
      const pal = ['var(--theme-negative)', 'var(--theme-warning)', 'var(--theme-positive)', 'var(--theme-accent)', 'var(--theme-link)', '#FF9D3D', 'var(--theme-link)', 'var(--theme-text-3)'];
      const ic = (k) => pal[IL.data.indexOf(k) % pal.length];
      bars(document.getElementById('issue-bars'), IS.data.find((r) => r.group === g), IL.data, ic);
      xtable('tbl-issue', IS.data, IL.data, (gr) => gr === 'all' || gr.startsWith('p:'), ic, issueShort);
    }
    if (TR.status === 'ok') {
      const tb = document.querySelector('#tbl-trans tbody');
      tb.replaceChildren(...TR.data.map((r) => {
        const tr = document.createElement('tr'); tr.dataset.key = r.from;
        const n0 = document.createElement('td'); n0.className = 'seg-name'; n0.textContent = S.names[r.from]; n0.style.color = S.color[r.from]; tr.appendChild(n0);
        const n1 = document.createElement('td'); n1.textContent = fmtN(r.n); tr.appendChild(n1);
        S.parties.forEach((p) => { const e = document.createElement('td'); e.className = 'seg-pc' + (p === r.from ? ' kx-diag' : ''); e.textContent = r[p].toFixed(1) + '% (' + fmtN(r['c_' + p] ?? 0) + ')'; if (p === r.from) e.style.color = S.color[p]; tr.appendChild(e); });
        return tr;
      }));
    }
  }

  // ---------- presentation mode ----------
  const root = document.getElementById('st-root');
  const SLIDES = [
    { n: 1, title: 'Headline: latest projected vote share', era: '2328' },
    { n: 2, title: 'Trend: vote share by round', era: '2328' },
    { n: 3, title: '2018 → 2023: actual results & real swing', era: '1823' },
    { n: 4, title: 'Sample funnel & community mix', era: '2328' },
    { n: 5, title: 'Community & age group vote split', era: '2328' },
    { n: 8, title: '2028 Chief Minister preference', era: '2328' },
    { n: 9, title: 'Vote transfer 2023 → 2028', era: '2328' },
    { n: 10, title: 'Biggest issue', era: '2328' },
    { n: 6, title: 'Swing distribution', era: '2328' },
    { n: 7, title: 'Round-wise detail', era: '2328' },
  ];
  let psIdx = -1;
  const psBar = document.getElementById('ps-bar'), psCount = document.getElementById('ps-count'), psTitle = document.getElementById('ps-slidetitle');
  const hideables = () => [...root.querySelectorAll('[data-ps], #cut-tabs, .sx-controls, #sec-1823 > *, #sec-2328 > *')];
  function psApply() {
    const on = psIdx >= 0;
    root.classList.toggle('present', on);
    psBar.hidden = !on; psTitle.hidden = !on;
    hideables().forEach((el) => el.classList.remove('ps-off'));
    if (!on) return;
    const s = SLIDES[psIdx];
    root.querySelectorAll('#cut-tabs, .sx-controls').forEach((el) => el.classList.add('ps-off'));
    root.querySelectorAll('#sec-2328 > *').forEach((el) => { if (el.dataset.ps !== String(s.n)) el.classList.add('ps-off'); });
    psCount.textContent = `${psIdx + 1} / ${SLIDES.length}`;
    psTitle.textContent = s.title;
    document.getElementById('ps-prev').disabled = psIdx === 0;
    document.getElementById('ps-next').disabled = psIdx === SLIDES.length - 1;
    if (String(dash.params().era || '2328') !== s.era) dash.setParams({ era: s.era }); else dash.setParams({});
    root.scrollIntoView({ block: 'start' });
  }
  const psGo = (i) => { psIdx = Math.max(0, Math.min(SLIDES.length - 1, i)); psApply(); };
  document.getElementById('ps-start').addEventListener('click', () => psGo(0));
  document.getElementById('ps-prev').addEventListener('click', () => psGo(psIdx - 1));
  document.getElementById('ps-next').addEventListener('click', () => psGo(psIdx + 1));
  document.getElementById('ps-exit').addEventListener('click', () => {
    psIdx = -1; psApply(); dash.setParams({ era: '2328' });
    try { if (document.fullscreenElement) document.exitFullscreen(); } catch (e) { /* not available */ }
  });
  document.getElementById('ps-fs').addEventListener('click', () => {
    try { if (document.fullscreenElement) document.exitFullscreen(); else root.requestFullscreen && root.requestFullscreen().catch(() => {}); } catch (e) { /* not available */ }
  });
  document.addEventListener('keydown', (e) => {
    if (psIdx < 0) return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); psGo(psIdx + 1); }
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); psGo(psIdx - 1); }
  });

  const cwBtns = [...document.querySelectorAll('[data-cw]')];
  cwBtns.forEach((b) => b.addEventListener('click', () => dash.setParams({ cw: b.dataset.cw })));
  const nwBtns = [...document.querySelectorAll('[data-nw]')];
  nwBtns.forEach((b) => b.addEventListener('click', () => dash.setParams({ nw: b.dataset.nw })));
  const mBtns = [...document.querySelectorAll('[data-metric]')], sBtns = [...document.querySelectorAll('[data-smooth]')];
  mBtns.forEach((b) => b.addEventListener('click', () => dash.setParams({ metric: b.dataset.metric })));
  sBtns.forEach((b) => b.addEventListener('click', () => dash.setParams({ smooth: b.dataset.smooth })));
  const inr = new Intl.NumberFormat('en-IN');
  const smName = (sm) => (sm === 'raw' ? '' : sm === '91' ? 'quarterly avg' : sm + '-day avg');

  dash.onData(() => {
    const era = String(dash.params().era || '2328');
    eras.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.era === era)));
    document.getElementById('sec-1823').hidden = era !== '1823';
    document.getElementById('sec-2328').hidden = era !== '2328';
    document.getElementById('cut-tabs').hidden = era !== '2328';
    if (era === '1823') { drawHistory(); return; }
    const cutBase = String(dash.params().cut || '388');
    const seg = String(dash.params().seg || '');
    const nw = String(dash.params().nw ?? '8');
    nwBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.nw === nw)));
    const cwSel = String(dash.params().cw ?? '1');
    const cw = cwSel === '2' && seg ? '1' : cwSel;
    cwBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.cw === cwSel)));
    const cut = cutBase + '@' + nw + '@' + cw + (seg ? '|' + seg : '');
    const segName = seg ? S.segLabel(seg) : '';
    drawSegments(seg);
    drawCross(seg);
    mBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.metric === (dash.params().metric || 'share'))));
    const smv = String(dash.params().smooth || '14'), sfx = smv === 'raw' ? '' : '_' + smv;
    sBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.smooth === smv)));
    const STp = dash.data('strip');
    if (STp.status === 'ok') {
      const s = STp.data.find((x) => x.cut === cut);
      const set = (id, t) => { const el = document.getElementById(id); el.textContent = t; el.classList.remove('dash-skeleton'); el.setAttribute('data-where', 'cut=' + cut); };
      if (s) {
        set('sx-range', S.span(s, true));
        set('sx-rounds', smv === 'raw' ? String(s.rounds) : `${s.rounds} (${s['latest_rounds' + sfx]} in ${smName(smv)})`);
        set('sx-cum', `${inr.format(s.cumulative)} (${inr.format(s.answered)} answered 2028)`);
        const effN = (v) => (cw === '1' ? `eff. n≈${inr.format(Math.round(v))}` : cw === '2' ? `kept n≈${inr.format(Math.round(v))}` : `n=${inr.format(Math.round(v))}`);
        set('sx-moe1', `±${s['moe_latest' + sfx].toFixed(2)}% latest${smv === 'raw' ? '' : ' ' + smName(smv)} ${effN(cw !== '0' ? s['neff_latest' + sfx] : s['latest_n' + sfx])}`);
        set('sx-moe2', `±${s.moe_cumulative.toFixed(2)}% cum ${effN(cw !== '0' ? s.neff : s.answered)}`);
      }
    }
    tabs.forEach((t) => t.setAttribute('aria-selected', String(t.dataset.cut === cutBase)));
    const R = dash.data('rounds'), SE = dash.data('series'), OV = dash.data('segments');

    const range = document.getElementById('range');
    const take = document.getElementById('takeaway');
    let rs = [];
    if (R.status === 'ok') {
      rs = R.data.filter((r) => String(r.cut) === cut).sort((a, b) => a.round - b.round);
      const tot = d3.sum(rs, (r) => r.samples);
      range.classList.remove('dash-skeleton');
      range.textContent = rs.length ? `${rs.length} rounds · ${fmtN(tot)} samples${seg ? ' · ' + segName : ''}` : 'No responses for this filter';
    }

    if (SE.status === 'ok' && rs.length) {
      const wnm = smv === 'raw' ? 'latest round' : `latest ${smv === '91' ? 'quarterly' : smv + '-day'} average`;
      const lastRound = rs[rs.length - 1].round;
      const rows = SE.data.filter((r) => r.cut === cut && r.round === lastRound).map((r) => ({ party: r.party, latest: Number(r['value' + sfx]), swing: Number(r['swing' + sfx]) }));
      const lead = d3.greatest(rows.filter((r) => r.party !== 'Others'), (r) => r.latest);
      const second = d3.sort(rows.filter((r) => r.party !== 'Others'), (r) => -r.latest)[1];
      take.classList.remove('dash-skeleton');
      take.style.color = 'var(--theme-text)';
      S.richTake(take, [segName ? segName + ': ' : '', [S.names[lead.party], lead.party], ` leads the ${wnm} at `, [lead.latest.toFixed(1) + '%', lead.party], ', ahead of ', [S.names[second.party], second.party], ` (${second.latest.toFixed(1)}%). Matched swing on the 2023 result, new voters at ${nw}%, ${cw === '1' ? 'communities weighted to population' : cw === '2' ? `random balanced sample (over-sample dropped at random, average of 60 draws)` : 'sample not weighted'}${cwSel === '2' && seg ? ' (balanced sample needs all communities, so weighting is used with this filter)' : ''}.`]);
      // raw intent for the same filter, all responses
      const tot = R.data.filter((r) => String(r.cut) === cut);
      const n28 = d3.sum(tot, (r) => r.answered_2028);
      rows.forEach((r) => {
        const c = document.getElementById('card-' + r.party);
        const big = c.querySelector('.st-big'), swEl = c.querySelector('.sw'), rw = c.querySelector('.rw');
        [big, swEl].forEach((m) => { m.setAttribute('data-where', `cut=${cut}&round=${lastRound}&party=${r.party}`); m.classList.remove('dash-skeleton'); });
        big.setAttribute('data-field', 'value' + sfx); swEl.setAttribute('data-field', 'swing' + sfx);
        big.textContent = r.latest.toFixed(2) + '%';
        swEl.textContent = S.pp(r.swing); swEl.className = 'sw ' + S.sc(r.swing);
        const rawAll = n28 ? d3.sum(tot, (q) => q['raw_' + r.party] * q.answered_2028) / n28 : NaN;
        if (rw) rw.textContent = isNaN(rawAll) ? 'n/a' : rawAll.toFixed(1) + '%';
        c.querySelector('.st-badge').hidden = r.party !== lead.party;
      });
    } else if (R.status === 'ok') {
      take.textContent = 'No responses for this filter.';
    }

    // campaign funnel
    {
      const PR = dash.data('profile');
      const stepsEl = document.getElementById('fn-steps');
      if (PR.status === 'ok') {
        const p = PR.data;
        const A = dash.data('ads'); const a = A.status === 'ok' ? A.data : null;
        const lastEl = document.getElementById('sx-last'); if (p.last_dt) { lastEl.textContent = d3.utcFormat('%-d %b %Y, %H:%M')(S.pdt(p.last_dt)); }
        const steps = a ? [['Impressions', a.impressions], ['People reached', a.reach], ['Link clicks', a.link_clicks], ['Completed responses', p.responses]] : [['Form entries', p.raw_entries], ['Completed responses', p.responses]];
        const maxLog = Math.log10(d3.max(steps, (q) => q[1]));
        stepsEl.replaceChildren(...steps.map(([label, value], i) => {
          const row = document.createElement('div'); row.className = 'fn-row' + (i === steps.length - 1 ? ' last' : '');
          const l = document.createElement('span'); l.className = 'fn-lab'; l.textContent = label;
          const w = document.createElement('div'); w.className = 'fn-barwrap';
          const b = document.createElement('div'); b.className = 'fn-bar'; b.style.width = Math.max(2, 100 * Math.log10(value) / maxLog * 0.75) + '%';
          const v = document.createElement('span'); v.className = 'fn-val'; v.textContent = inr.format(value);
          w.append(b, v); row.append(l, w); return row;
        }));
        document.getElementById('fn-note').textContent = a ? `Campaign "${a.campaign}" (${a.status.toLowerCase()} since ${a.start}; Figures as of ${a.as_of}). Completed responses = respondents after removing same-time repeats (same device or IP, same minute, same party votes; repeats at a different time or with a different vote count as separate voters) (latest export, to ${d3.utcFormat('%-d %b %Y')(S.pdt(p.last_dt))}).` : 'Completed responses = respondents after removing same-time repeats from one device or IP.';
        const fr = document.getElementById('fn-rate'); fr.replaceChildren();
        const add = (k, v) => { const b = document.createElement('b'); b.textContent = v; fr.append(k + ' ', b, '   ·   '); };
        if (a) { add('CTR', (100 * a.link_clicks / a.impressions).toFixed(2) + '%'); add('Completion', (100 * p.responses / a.link_clicks).toFixed(1) + '% of clicks'); }
        add('Form entries', inr.format(p.raw_entries)); add('Answered 2028', inr.format(p.answered_2028)); fr.append('Answered both ', Object.assign(document.createElement('b'), { textContent: inr.format(p.both) }));
      }
      // survey samples by age group (+ Reach / clicks by age when the ad data has an age breakdown)
      {
        const SG = dash.data('segments'), A2 = dash.data('ads');
        const ag = A2.status === 'ok' && Array.isArray(A2.data.age) ? A2.data.age : null;
        const tb = document.querySelector('#ag-table tbody'), th = document.querySelector('#ag-table thead tr');
        if (SG.status === 'ok') {
          const segA = String(dash.params().seg || '');
          const rowsS = SG.data.filter((q) => q.type === 'age' && String(q.within || 'all') === 'all');
          const map = { '18–24': '18–25', '25–34': '26–35', '35–44': '36–45', '45–54': '46–60', '55–64': '46–60', '65+': '60+' };
          const metaOf = (g) => (ag ? ag.filter((r) => map[r.age] === g) : []);
          const heads = ['Age group', ...(ag ? ['People reached', 'Link clicks', 'Clicks ÷ reach'] : []), 'Survey samples', '±MoE', 'BJP raw', 'Congress raw', 'JD(S) raw'];
          th.replaceChildren(...heads.map((h, i) => { const e = document.createElement('th'); e.textContent = h; if (i >= heads.length - 3) e.className = 'ag-raw'; return e; }));
          const nAll = d3.sum(rowsS, (q) => q.samples), n28 = d3.sum(rowsS, (q) => q.answered_2028);
          const tot = { name: 'Total', samples: nAll, answered_2028: n28 }; ['BJP', 'INC', 'JDS'].forEach((pp) => { tot['raw_' + pp] = d3.sum(rowsS, (q) => q['raw_' + pp] * q.answered_2028) / n28; });
          const list = [...rowsS, tot];
          tb.replaceChildren(...list.map((r) => {
            const tr = document.createElement('tr'); tr.dataset.key = r.name;
            const td = (t, c, col) => { const e = document.createElement('td'); e.textContent = t; if (c) e.className = c; if (col) { e.style.color = col; e.style.fontWeight = '700'; } tr.appendChild(e); };
            if (r.name === 'Total') tr.className = 'ag-total';
            if (segA.startsWith('a:')) tr.classList.add(r.name === segA.slice(2) ? 'ag-sel' : 'ag-dim');
            td(r.name === 'Not given' ? 'Age not given' : r.name, 'ag-age');
            if (ag) {
              const ms = r.name === 'Total' ? ag : metaOf(r.name); const rc = d3.sum(ms, (q) => q.reach), lc = d3.sum(ms, (q) => q.link_clicks);
              td(ms.length ? inr.format(rc) : 'n/a', 'ag-reach'); td(ms.length ? inr.format(lc) : 'n/a', 'ag-clicks'); td(ms.length && rc ? (100 * lc / rc).toFixed(2) + '%' : 'n/a');
            }
            td(inr.format(r.samples), 'ag-n'); td(r.samples ? '±' + (196 * Math.sqrt(0.25 / r.samples)).toFixed(1) + '%' : 'n/a', 'ag-moe');
            ['BJP', 'INC', 'JDS'].forEach((pp) => td(r['raw_' + pp] == null || isNaN(r['raw_' + pp]) ? 'n/a' : Number(r['raw_' + pp]).toFixed(1) + '%', 'ag-raw', S.color[pp]));
            if (r.name !== 'Total') { tr.style.cursor = 'pointer'; tr.addEventListener('click', () => dash.setParams({ seg: segA === 'a:' + r.name ? null : 'a:' + r.name })); }
            return tr;
          }));
          document.getElementById('ag-src').textContent = ag ? 'Survey' : 'survey';
          document.getElementById('ag-note').textContent = (ag ? 'Reach and clicks by age are read from the age chart age chart, so they are approximate (rounded to the nearest 100). Age bands are joined to the nearest survey age group (45–54 and 55–64 → 46–60). ' : 'Reach and link clicks by age will appear here once the age chart age breakdown is added. ') + 'Raw = share of the group’s 2028 answers, no weighting. Age was optional. Click a row to filter the dashboard.';
        }
      }
      const CC = dash.data('caste_comp');
      const tb = document.querySelector('#cc-table tbody');
      if (CC.status === 'ok' && tb) {
        tb.replaceChildren(...CC.data.map((r) => {
          const tr = document.createElement('tr'); tr.dataset.key = r.caste;
          if (seg === 'c:' + r.caste) tr.classList.add('ag-sel'); else if (seg.startsWith('c:')) tr.classList.add('ag-dim');
          const td = (t, c, col) => { const e = document.createElement('td'); e.textContent = t; if (c) e.className = c; if (col) e.style.color = col; tr.appendChild(e); };
          td(r.caste, 'ag-age');
          td(r.pop == null ? 'n/a' : (r.pop / 1e5).toFixed(2) + ' lakh', 'ag-sg');
          td(r.pop_share == null ? 'n/a' : r.pop_share.toFixed(2) + '%', 'ka-pp');
          td(inr.format(r.samples), 'ag-n'); td(r.share.toFixed(1) + '%', 'ka-sp');
          td('× ' + r.weight.toFixed(2), r.weight > 1.05 ? 'st-up' : r.weight < 0.95 ? 'st-down' : 'st-flat');
          td(r.raw_BJP.toFixed(1) + '%', '', S.color.BJP); td(r.raw_INC.toFixed(1) + '%', '', S.color.INC); td(r.raw_JDS.toFixed(1) + '%', '', S.color.JDS);
          td('±' + r.moe.toFixed(1) + '%', 'ag-moe');
          tr.style.cursor = 'pointer';
          tr.addEventListener('click', () => dash.setParams({ seg: seg === 'c:' + r.caste ? null : 'c:' + r.caste }));
          return tr;
        }));
      }
      const bars = document.getElementById('cc-bars');
      if (CC.status === 'ok' && bars) {
        const rowsB = CC.data.filter((r) => r.pop_share != null);
        const mx = d3.max(rowsB, (r) => Math.max(r.share, r.pop_share)) || 1;
        bars.replaceChildren(...rowsB.map((r) => {
          const row = document.createElement('div'); row.className = 'kc-row';
          const l = document.createElement('span'); l.className = 'kc-lab'; l.textContent = r.caste;
          const w = document.createElement('div'); w.className = 'kc-bars';
          [['kc-s', r.share], ['kc-p', r.pop_share]].forEach(([c, v]) => {
            const line = document.createElement('div'); line.className = 'kc-line';
            const b = document.createElement('div'); b.className = 'kc-bar ' + c; b.style.width = Math.max(0.5, 78 * v / mx) + '%';
            const t = document.createElement('span'); t.className = 'kc-v ' + c; t.textContent = v.toFixed(1) + '%';
            line.append(b, t); w.appendChild(line);
          });
          const g = document.createElement('span'); const gap = r.share - r.pop_share;
          g.className = 'kc-gap ' + (gap > 0 ? 'st-down' : 'st-up'); g.textContent = (gap > 0 ? 'over by ' : 'under by ') + Math.abs(gap).toFixed(1) + ' pts';
          row.append(l, w, g); return row;
        }));
      }
      const BL = dash.data('balanced');
      if (BL.status === 'ok' && CC.status === 'ok') {
        const b = BL.data, mt = b.meta;
        const ctb = document.querySelector('#bal-comp tbody');
        const order = CC.data.map((r) => r.caste);
        const tot = { c: 0, f: 0, v: 0 };
        const rowsC = order.map((c) => {
          const col = (CC.data.find((r) => r.caste === c) || {}).samples || 0, f = b.full.composition[c] || 0, v = b.vok.composition[c] || 0;
          tot.c += col; tot.f += f; tot.v += v;
          const tr = document.createElement('tr'); tr.dataset.key = c;
          const td = (t, cl) => { const e = document.createElement('td'); e.textContent = t; if (cl) e.className = cl; tr.appendChild(e); };
          td(c, 'seg-name'); td(fmtN(col)); td(f ? fmtN(f) : 'n/a', c === mt.binding ? 'kx-best' : ''); td(v ? fmtN(v) : 'n/a', c === 'Vokkaliga' ? 'st-down' : '');
          return tr;
        });
        const trT = document.createElement('tr'); trT.className = 'ag-total';
        [['Total', 'seg-name'], [fmtN(tot.c)], [fmtN(tot.f)], [fmtN(tot.v)]].forEach(([t, cl]) => { const e = document.createElement('td'); e.textContent = t; if (cl) e.className = cl; trT.appendChild(e); });
        ctb.replaceChildren(trT, ...rowsC);
        const Oa = dash.data('overall'), Ow = dash.data('overall_w');
        const rtb = document.querySelector('#bal-res tbody');
        if (Oa.status === 'ok' && Ow.status === 'ok') {
          rtb.replaceChildren(...S.parties.map((p) => {
            const tr = document.createElement('tr'); tr.dataset.key = p;
            const td = (t, cl, col) => { const e = document.createElement('td'); e.textContent = t; if (cl) e.className = cl; if (col) e.style.color = col; tr.appendChild(e); };
            const rng = (o) => `${o[p].toFixed(1)}% (${o[p + '_lo'].toFixed(1)}–${o[p + '_hi'].toFixed(1)})`;
            td(S.names[p], 'seg-name', S.color[p]); td(Oa.data[p].toFixed(1) + '%'); td(Ow.data[p].toFixed(1) + '%'); td(rng(b.full), 'kx-best'); td(rng(b.vok));
            return tr;
          }));
        }
        const ls = (o) => Object.entries(o.lead_share).sort((a, c) => c[1] - a[1]).map(([p, v]) => `${S.names[p]} ${v.toFixed(0)}%`).join(', ');
        document.getElementById('bal-lead').textContent = `Who leads across ${mt.draws} random draws. Full balance: ${ls(b.full)}. Vokkaliga trimmed: ${ls(b.vok)}. Full balance keeps ${fmtN(b.full.n)} respondents (${fmtN(b.full.answered_2028)} answered 2028, ±${b.full.moe.toFixed(1)}%); Vokkaliga trimmed keeps ${fmtN(b.vok.n)} (±${b.vok.moe.toFixed(1)}%).`;
        document.getElementById('bal-note').textContent = `Respondents are dropped at random so each community matches its Karnataka population share (SEES 2015). Full balance: every community is cut to its exact population share; ${mt.binding} (${mt.binding_n} respondents, all kept) is the smallest group relative to its share, which caps the balanced sample at ${fmtN(b.full.n)}. Vokkaliga trimmed: only Vokkaligas are reduced at random, from ${fmtN(mt.v_total)} to ${fmtN(mt.v_keep)}, so they are ${'10.3'}% of the rest; other communities stay as collected. Each method is drawn ${mt.draws} times (fixed seed ${mt.seed}); results show the average and the 5th–95th percentile range.`;
      }
      const O = dash.data('overall'), OW = dash.data('overall_w');
      const wtb = document.querySelector('#wfx-table tbody');
      if (O.status === 'ok' && OW.status === 'ok') {
        const o = O.data, ow = OW.data;
        wtb.replaceChildren(...S.parties.map((p) => {
          const tr = document.createElement('tr'); tr.dataset.key = p;
          const td = (t, c, col) => { const e = document.createElement('td'); e.textContent = t; if (c) e.className = c; if (col) e.style.color = col; tr.appendChild(e); };
          td(S.names[p], 'ag-age', S.color[p]); td(o['raw_' + p].toFixed(1) + '%'); td(ow['raw_' + p].toFixed(1) + '%'); td(o[p].toFixed(2) + '%'); td(ow[p].toFixed(2) + '%', 'ag-n');
          return tr;
        }));
        document.getElementById('wfx-neff').textContent = `Weighting lowers the effective sample from ${inr.format(o.answered_2028)} to about ${inr.format(Math.round(ow.neff))}, so the margin of error rises from ±${o.moe.toFixed(1)}% to ±${ow.moe.toFixed(1)}%.`;
      }
    }

    // chart
    syncPf();
    chartEl.querySelectorAll('svg, .st-fail, .ol-callout').forEach((n) => n.remove());
    const HI = dash.data('history');
    if (SE.status === 'ok' && HI.status === 'ok' && rs.length) {
      const metric = dash.params().metric || 'share';
      const key = (metric === 'swing' ? 'swing' : 'value') + sfx;
      const selP = dash.params().parties;
      const shown = S.parties.filter((p) => !Array.isArray(selP) || !selP.length || selP.includes(p));
      const pts = SE.data.filter((r) => r.cut === cut && shown.includes(r.party)).map((d) => ({ ...d, k: 'r' + d.round, value: Number(d[key]), flag: smv === 'raw' && d.flag }));
      const hist = HI.data.filter((r) => shown.includes(r.party));
      const hx = metric === 'swing' ? [{ k: 'real', a: '2018→23', b: 'Real swing', f: 'real_swing' }] : [{ k: 'y2013', a: '2013', b: 'Result', f: 'share_2013' }, { k: 'y2018', a: '2018', b: 'Result', f: 'share_2018' }, { k: 'y2023', a: '2023', b: 'Result', f: 'share_2023' }];
      const hpts = hx.flatMap((h) => hist.map((r) => ({ k: h.k, party: r.party, value: Number(r[h.f]) })));
      const keys = [...hx.map((h) => h.k), ...rs.map((r) => 'r' + r.round)];
      const containerW = Math.max(320, document.getElementById('trend')?.clientWidth || chartEl.clientWidth);
      const mobile = window.innerWidth < 640;
      const W = mobile ? 760 : containerW, H = mobile ? 360 : 480;
      const m = { t: 42, r: 78, b: 58, l: 44 };
      const hk = hx.map((h) => h.k);
      const histStart = m.l + 16;
      const histEnd = histStart + Math.max(hk.length * 72, 120);
      const sepX = histEnd + 16;
      const roundStart = sepX + 88;
      const roundEnd = W - m.r;
      const histX = new Map(hk.map((k, i) => [k, hk.length === 1 ? (histStart + histEnd) / 2 : histStart + (i * (histEnd - histStart)) / (hk.length - 1)]));
      const roundIndex = new Map(rs.map((r, i) => ['r' + r.round, i]));
      const roundStep = rs.length > 1 ? (roundEnd - roundStart) / (rs.length - 1) : 0;
      const x = (k) => (histX.has(k) ? histX.get(k) : roundStart + (roundIndex.get(k) ?? 0) * roundStep);
      const all = [...pts, ...hpts].map((d) => d.value);
      const maxV = d3.max(all), minV = d3.min(all);
      const y = d3.scaleLinear([metric === 'swing' ? Math.floor((minV - 2) / 5) * 5 : 0, Math.ceil((maxV + 5) / 5) * 5], [H - m.b, m.t]);
      const svg = d3.select(chartEl).append('svg').attr('width', mobile ? W : '100%').attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img').attr('aria-label', metric === 'swing' ? 'Swing by round with 2018 to 2023 real swing' : 'Vote share: 2013, 2018 and 2023 results, then survey rounds');
      svg.append('rect').attr('x', m.l).attr('y', m.t - 24).attr('width', sepX - m.l).attr('height', H - m.b - m.t + 24).attr('fill', 'var(--color-fg)').attr('fill-opacity', 0.035);
      svg.append('line').attr('x1', sepX).attr('x2', sepX).attr('y1', m.t - 24).attr('y2', H - m.b).attr('stroke', 'var(--cds-chart-reference)').attr('stroke-dasharray', '3 4');
      const ph = svg.append('g').attr('font-size', 12).attr('font-weight', 500).attr('fill', 'var(--color-fg-muted)');
      ph.append('text').attr('x', (m.l + sepX) / 2).attr('y', m.t - 10).attr('text-anchor', 'middle').text('Actual results');
      ph.append('text').attr('x', (roundStart + roundEnd) / 2).attr('y', m.t - 10).attr('text-anchor', 'middle').text(`Survey rounds 2026 (${rs.length} rounds × ${parseInt(cut, 10)})`);
      const yt = y.ticks(Math.max(4, Math.floor(H / 60)));
      svg.append('g').selectAll('line').data(yt).join('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y).attr('y2', y).attr('stroke', 'var(--cds-chart-grid)');
      svg.append('g').selectAll('text').data(yt).join('text').attr('x', m.l - 8).attr('y', (d) => y(d) + 4).attr('text-anchor', 'end').attr('fill', 'var(--color-fg-muted)').attr('font-size', 'var(--cds-font-size-caption)').text((d) => d + '%');
      const historyLabels = hx.map((h) => ({ k: h.k, a: h.a, b: h.b }));
      const roundLabels = [];
      const labelWidth = (item) => Math.max(String(item.a).length, String(item.b).length) * 6.6 + 8;
      const lastIndex = rs.length - 1;
      const makeRound = (index) => { const r = rs[index]; const f = (t) => d3.utcFormat('%-d %b')(S.pdt(t)); const a = f(r.from_dt), b = f(r.to_dt); return { k: 'r' + r.round, a: 'R' + r.round, b: a === b ? a : `${a}–${b}` }; };
      const chosen: number[] = [0];
      for (let index = 1; index < lastIndex; index += 1) {
        const cx = roundStart + index * roundStep;
        const prev = chosen[chosen.length - 1];
        const prevLabel = makeRound(prev);
        const currentLabel = makeRound(index);
        const gap = (labelWidth(prevLabel) + labelWidth(currentLabel)) / 2 + 16;
        const nearHistory = historyLabels.some((h) => Math.abs(x(h.k) - cx) < labelWidth(h) / 2 + labelWidth(currentLabel) / 2 + 8);
        const lastCx = roundStart + lastIndex * roundStep;
        if (!nearHistory && cx - (roundStart + prev * roundStep) >= gap && lastCx - cx >= gap) chosen.push(index);
      }
      if (lastIndex > 0) {
        const lastCx = roundStart + lastIndex * roundStep;
        const prev = chosen[chosen.length - 1];
        if (lastIndex !== prev) {
          const prevLabel = makeRound(prev), lastLabel = makeRound(lastIndex);
          const gap = (labelWidth(prevLabel) + labelWidth(lastLabel)) / 2 + 16;
          if (lastCx - (roundStart + prev * roundStep) < gap) chosen.pop();
        }
        chosen.push(lastIndex);
      }
      chosen.sort((a, b) => a - b);
      chosen.forEach((index) => { roundLabels.push(makeRound(index)); });
      const xlab = [...historyLabels, ...roundLabels];
      const xl = svg.append('g').selectAll('g').data(xlab).join('g').attr('transform', (d) => `translate(${x(d.k)},${H - m.b + 18})`);
      xl.append('text').attr('class', 'ka-x-label').attr('text-anchor', 'middle').attr('fill', 'var(--color-fg)').attr('font-size', 12).attr('font-weight', 600).text((d) => d.a);
      xl.append('text').attr('class', 'ka-x-label').attr('y', 22).attr('text-anchor', 'middle').attr('fill', 'var(--color-fg-muted)').attr('font-size', 12).text((d) => d.b);
      svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', H - m.b).attr('y2', H - m.b).attr('stroke', 'var(--cds-chart-axis)');
      if (metric === 'swing') svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(0)).attr('y2', y(0)).attr('stroke', 'var(--cds-chart-reference)').attr('stroke-dasharray', '4 4');
      const byP = d3.group(pts, (d) => d.party), hByP = d3.group(hpts, (d) => d.party);
      const line = d3.line().x((d) => x(d.k)).y((d) => y(d.value));
      shown.forEach((p) => {
        const s = (byP.get(p) || []).sort((a, b) => a.round - b.round);
        const h = hByP.get(p) || [];
        if (metric === 'share' && h.length) {
          svg.append('path').datum(h).attr('d', line).attr('fill', 'none').attr('stroke', S.color[p]).attr('stroke-width', 2).attr('stroke-dasharray', '6 4').attr('stroke-linecap', 'butt');
          svg.append('path').attr('class', 'ka-line').datum([h[h.length - 1], s[0]]).attr('d', line).attr('fill', 'none').attr('stroke', S.color[p]).attr('stroke-width', 2).attr('stroke-linecap', 'round');
        }
        svg.append('g').selectAll('path').data(h).join('path').attr('transform', (d) => `translate(${x(d.k)},${y(d.value)})`).attr('d', d3.symbol(d3.symbolDiamond, 64)).attr('fill', S.color[p]).attr('stroke', 'var(--color-bg)').attr('stroke-width', 1);
        svg.append('path').attr('class', 'ka-line').datum(s).attr('d', line).attr('fill', 'none').attr('stroke', S.color[p]).attr('stroke-width', 2).attr('stroke-linecap', 'round').attr('stroke-linejoin', 'round');
        svg.append('g').selectAll('circle').data(s).join('circle').attr('cx', (d) => x(d.k)).attr('cy', (d) => y(d.value)).attr('r', 3).attr('fill', S.color[p]);
        const ol = svg.append('g').selectAll('g').data(s.filter((d) => d.flag)).join('g').attr('transform', (d) => `translate(${x(d.k)},${y(d.value)})`).attr('class', 'ol-pt');
        const zg = ol.append('g');
        zg.append('circle').attr('r', 11).attr('class', 'ol-halo');
        zg.append('circle').attr('r', 5).attr('fill', 'var(--theme-negative)').attr('stroke', 'var(--theme-text)').attr('stroke-width', 2);
        zg.append('animateTransform').attr('attributeName', 'transform').attr('type', 'scale').attr('values', '1;1.5;1').attr('dur', '1.2s').attr('repeatCount', 'indefinite').attr('additive', 'sum');
      });
      if (rs.length) {
        const lastRound = rs[rs.length - 1];
        const lastK = 'r' + lastRound.round;
        const leader = S.parties.map((p) => ({ p, v: pts.find((d) => d.k === lastK && d.party === p)?.value ?? 0 })).sort((a, b) => b.v - a.v)[0];
        const lx = x(lastK), ly = y(leader.v);
        const ping = svg.append('g').attr('class', 'ka-latest-marker').attr('transform', `translate(${lx},${ly})`);
        ping.append('circle').attr('r', 9).attr('class', 'ka-latest-ping').attr('stroke', S.color[leader.p]);
        ping.append('circle').attr('r', 3.5).attr('fill', S.color[leader.p]);
      }
      const picked = Array.isArray(selP) && selP.length > 0;
      {
        const fmtV = (v) => (metric === 'swing' ? S.pp(v) : v.toFixed(1) + '%');
        const allPts = [...hpts, ...pts];
        const fs = 13;
        const lastKey = keys[keys.length - 1];
        (picked ? keys : [...hx.map((h) => h.k), lastKey]).forEach((k) => {
          const side = k === lastKey;
          const L = allPts.filter((d) => d.k === k).map((d) => ({ p: d.party, v: d.value, yy: side ? y(d.value) + 4 : y(d.value) - 9 })).sort((a, b) => a.yy - b.yy);
          for (let i = 1; i < L.length; i++) if (L[i].yy - L[i - 1].yy < fs + 2) L[i].yy = L[i - 1].yy + fs + 2;
          const ov = L.length ? L[L.length - 1].yy - (H - m.b - 4) : 0;
          if (ov > 0) L.forEach((e) => (e.yy -= ov));
          const isHist = !k.startsWith('r');
          const lg = svg.append('g').selectAll('g').data(L).join('g').attr('transform', (e) => `translate(${side ? x(k) + 9 : x(k)},${e.yy})`);
          lg.append('text').attr('text-anchor', side ? 'start' : 'middle').attr('fill', (e) => S.color[e.p]).attr('font-size', isHist || side ? fs + 1 : fs).attr('font-weight', isHist || side ? 700 : 600)
            .attr('paint-order', 'stroke').attr('stroke', 'var(--theme-surface)').attr('stroke-width', 3).attr('stroke-linejoin', 'round')
            .text((e) => fmtV(e.v));
          if (isHist) lg.append('animateTransform').attr('attributeName', 'transform').attr('type', 'scale').attr('values', '1;1.25;1').attr('dur', '1.6s').attr('repeatCount', 'indefinite').attr('additive', 'sum');
        });
      }
      document.getElementById('trend-title').textContent = (metric === 'swing' ? 'Swing vs 2023 result (pp): with real 2018→2023 swing' : 'Vote share: 2013, 2018 & 2023 results, then projected 2028 by round') + (smv === 'raw' ? '' : ` · ${smName(smv)}`) + (seg ? ` · ${segName}` : '');
      const rule = svg.append('line').attr('y1', m.t).attr('y2', H - m.b).attr('stroke', 'var(--cds-chart-reference)').attr('opacity', 0);
      svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', H - m.t - m.b).attr('fill', 'transparent')
        .on('mousemove', (ev) => {
          const [mx] = d3.pointer(ev);
          const k = d3.least(keys, (kk) => Math.abs(x(kk) - mx));
          rule.attr('x1', x(k)).attr('x2', x(k)).attr('opacity', 1);
          tip.replaceChildren();
          const h = document.createElement('div'); h.className = 'h';
          const r = rs.find((q) => 'r' + q.round === k);
          h.textContent = r ? `Round ${r.round} · ${S.span(r, true)} · n=${r.answered_2028} answered` : k === 'real' ? 'Real swing 2018 → 2023 (actual results)' : `${k.slice(1)} Assembly result (actual)`;
          tip.appendChild(h);
          const src = r ? pts : hpts;
          d3.sort(shown, (p) => -(src.find((d) => d.k === k && d.party === p)?.value ?? -999)).forEach((p) => {
            const pt = src.find((d) => d.k === k && d.party === p);
            if (!pt) return;
            const row = document.createElement('div'); row.className = 'r';
            const i = document.createElement('i'); i.style.background = S.color[p];
            const n = document.createElement('span'); n.textContent = S.names[p];
            const b = document.createElement('b'); b.textContent = (metric === 'swing' ? S.pp(pt.value) + ' pp' : pt.value.toFixed(2) + '%') + (pt.flag ? ' ●' : '');
            if (metric === 'swing' || k === 'real') b.className = S.sc(pt.value);
            row.append(i, n, b); tip.appendChild(row);
          });
          tip.style.display = 'block';
          const box = chartEl.getBoundingClientRect(), sx = box.width / W;
          let left = x(k) * sx + 14; if (left + 230 > box.width) left = x(k) * sx - 240;
          tip.style.left = Math.max(0, left) + 'px'; tip.style.top = '8px';
        })
        .on('mouseleave', () => { tip.style.display = 'none'; rule.attr('opacity', 0); });
      const callout = document.createElement('div'); callout.className = 'ol-callout'; callout.hidden = true; chartEl.appendChild(callout);
      const showCallout = (d) => {
        callout.replaceChildren();
        const series = pts.filter((q) => q.party === d.party);
        const mean = d3.mean(series, (q) => q.value);
        const high = d.value >= mean;
        const fmt = metric === 'swing' ? S.pp(d.value) + ' pp' : d.value.toFixed(1) + '%';
        const h = document.createElement('b'); h.textContent = `Outlier · ${S.names[d.party]} ${fmt}`;
        const sk = document.createElement('span'); sk.className = high ? 'sk-pos' : 'sk-neg';
        sk.textContent = high ? `+ Positive skewed data (higher than the ${S.names[d.party]} average of ${mean.toFixed(1)})` : `− Negative skewed data (lower than the ${S.names[d.party]} average of ${mean.toFixed(1)})`;
        callout.append(h, sk);
        callout.hidden = false;
        const box = chartEl.getBoundingClientRect(), sxx = box.width / W;
        let left = x(d.k) * sxx + 16; if (left + 260 > box.width) left = x(d.k) * sxx - 276;
        callout.style.left = Math.max(0, left) + 'px'; callout.style.top = Math.max(0, y(d.value) * sxx - 30) + 'px';
      };
      svg.selectAll('g.ol-pt').raise().style('cursor', 'pointer').attr('tabindex', 0).attr('role', 'button')
        .attr('aria-label', (d) => `${S.names[d.party]} outlier ${d.value.toFixed(1)}`)
        .on('click', (ev, d) => { ev.stopPropagation(); showCallout(d); })
        .on('mouseenter', (ev, d) => showCallout(d))
        .on('focus', (ev, d) => showCallout(d))
        .on('mouseleave', () => { callout.hidden = true; })
        .on('blur', () => { callout.hidden = true; });
    }

    drawDist();

    const tb = document.querySelector('#rtable tbody');
    if (R.status === 'ok') {
      const flags = SE.status === 'ok' ? SE.data.filter((d) => d.cut === cut && d.flag) : [];
      tb.replaceChildren(...rs.map((r) => {
        const tr = document.createElement('tr'); tr.dataset.key = `${cut},${r.round}`;
        const lead = d3.greatest(S.main, (p) => Number(r[p]));
        const cells = [
          'R' + r.round,
          S.span(r, true),
          (r.bal_n != null ? `${fmtN(r.samples)} → kept ${fmtN(Math.round(r.bal_n))}` : fmtN(r.samples) + ` (${r.answered_2028} ans.)`) + (r.samples < parseInt(cut, 10) ? ' (partial)' : ''),
          ...S.parties.map((p) => Number(r[p]).toFixed(1) + '%'),
          S.pp(Number(r.swing_BJP)), S.pp(Number(r.swing_INC)), S.pp(Number(r.swing_JDS)),
        ];
        cells.forEach((t, i) => {
          const td = document.createElement('td'); td.textContent = t;
          if (i >= 7) td.className = S.sc(Number(r[['swing_BJP', 'swing_INC', 'swing_JDS'][i - 7]]));
          const p = i >= 3 && i <= 6 ? S.parties[i - 3] : null;
          if (p) { if (p === lead) td.className = 'lead'; if (flags.some((f) => f.round === r.round && f.party === p)) td.classList.add('st-flagcell'); }
          tr.appendChild(td);
        });
        return tr;
      }));
    } else tb.replaceChildren();
  });
})();


(() => {
  const S = window.ST;
  const P = ['BJP', 'INC', 'JDS', 'Others'];
  const fmtN = d3.format(',');
  const pc = (v) => (v == null ? 'n/a' : v.toFixed(1) + '%');
  const fmtDT = (s) => d3.utcFormat('%-d %b %H:%M')(S.pdt(s));
  const fmtD = (s) => d3.utcFormat('%-d %b')(S.pdt(s));
  const span = (r) => { const a = fmtD(r.from_dt), b = fmtD(r.to_dt); return a === b ? a : `${a}–${b}`; };
  const leadTxt = (l) => (l.by < 0.5 ? 'Tie' : `${S.names[l.party]} +${Math.round(l.by)}`);
  const st = { view: 'data', cut: '388', head: 'res', mode: 'round', rsel: 0, basis: 'm' };
  const root = document.getElementById('rs-root'), swing = document.getElementById('st-root');
  const swBtns = [...document.querySelectorAll('[data-sw]')];

  // ---------- top switch ----------
  const setTop = (which) => {
    const rs = which === 'rs';
    const strat = document.getElementById('strat-root');
    root.hidden = !rs; swing.hidden = which !== 'swing'; if (strat) strat.hidden = which !== 'strat';
    swBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.sw === (which === 'strat' ? 'swing' : which))));
    try { history.replaceState(null, '', '#' + (rs ? 'rescaled' : which)); } catch (e) { /* ignore */ }
    if (rs) render();
    if (which === 'strat' && window.STRAT) window.STRAT.render();
  };
  window.setTop = setTop;
  swBtns.forEach((b) => b.addEventListener('click', () => setTop(b.dataset.sw)));

  const bind = (sel, key) => document.querySelectorAll(sel).forEach((b) => b.addEventListener('click', () => { st[key] = b.dataset[Object.keys(b.dataset)[0]]; if (key === 'cut') st.rsel = 0; render(); }));
  bind('[data-rview]', 'view'); bind('[data-rbasis]', 'basis'); bind('[data-rcut]', 'cut'); bind('[data-rhead]', 'head'); bind('[data-rmode]', 'mode');

  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  // ---------- line chart ----------
  function lineChart(holder, rows, val, opts = {}) {
    holder.replaceChildren();
    const W = Math.max(320, holder.clientWidth), H = 400, m = { t: 26, r: 24, b: 58, l: 44 };
    const svg = d3.select(holder).append('svg').attr('width', '100%').attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img');
    const x = d3.scalePoint(rows.map((r) => r.round), [m.l + 30, W - m.r - 30]);
    const maxV = d3.max(rows, (r) => d3.max(P, (p) => val(r, p))) || 50;
    const y = d3.scaleLinear([0, Math.ceil((maxV + 6) / 10) * 10], [H - m.b, m.t]);
    y.ticks(6).forEach((t) => {
      svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(t)).attr('y2', y(t)).attr('stroke', 'var(--cds-chart-grid)');
      svg.append('text').attr('x', m.l - 8).attr('y', y(t) + 4).attr('text-anchor', 'end').attr('fill', 'var(--color-fg-muted)').attr('font-size', 12).text(t);
    });
    if (opts.ref) Object.entries(opts.ref).forEach(([p, v]) => {
      svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(v)).attr('y2', y(v)).attr('stroke', S.color[p]).attr('stroke-dasharray', '4 4').attr('stroke-opacity', .5);
    });
    svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', H - m.b).attr('y2', H - m.b).attr('stroke', 'var(--cds-chart-axis)');
    const stepX = rows.length > 1 ? x(rows[1].round) - x(rows[0].round) : W;
    rows.forEach((r) => {
      const g = svg.append('g').attr('transform', `translate(${x(r.round)},${H - m.b + 18})`);
      g.append('text').attr('text-anchor', 'middle').attr('fill', 'var(--color-fg)').attr('font-size', 12).attr('font-weight', 700).text('R' + r.round);
      if (stepX > 62) g.append('text').attr('y', 15).attr('text-anchor', 'middle').attr('fill', 'var(--color-fg-muted)').attr('font-size', 11).text(span(r));
      if (stepX > 62) g.append('text').attr('y', 29).attr('text-anchor', 'middle').attr('fill', 'var(--color-fg-muted)').attr('font-size', 11).text(`${fmtN(opts.nOf ? opts.nOf(r) : r.n)} votes`);
    });
    P.forEach((p) => {
      const pts = rows.map((r) => ({ r, v: val(r, p) }));
      const big = p !== 'Others';
      svg.append('path').datum(pts).attr('d', d3.line().x((d) => x(d.r.round)).y((d) => y(d.v))).attr('fill', 'none').attr('stroke', S.color[p]).attr('stroke-width', big ? 3 : 2).attr('stroke-linejoin', 'round').attr('stroke-linecap', 'round').attr('stroke-opacity', big ? 1 : .7);
      svg.append('g').selectAll('circle').data(pts).join('circle').attr('cx', (d) => x(d.r.round)).attr('cy', (d) => y(d.v)).attr('r', big ? 5 : 3.5).attr('fill', S.color[p]);
    });
    // value labels: stack per round, top label above, others below, nudged apart
    if (stepX > 34) rows.forEach((r) => {
      const L = P.map((p) => ({ p, v: val(r, p), yy: y(val(r, p)) })).sort((a, b) => a.yy - b.yy);
      L.forEach((l, i) => { l.ty = i === 0 ? l.yy - 11 : l.yy + 18; });
      for (let i = 1; i < L.length; i++) if (L[i].ty - L[i - 1].ty < 15) L[i].ty = L[i - 1].ty + 15;
      L.forEach((l) => svg.append('text').attr('x', x(r.round)).attr('y', Math.min(l.ty, H - m.b - 4)).attr('text-anchor', 'middle').attr('fill', S.color[l.p])
        .attr('font-size', l.p === 'Others' ? 11 : 13).attr('font-weight', 700).attr('paint-order', 'stroke').attr('stroke', 'var(--theme-surface)').attr('stroke-width', 3).text(l.v.toFixed(1) + '%'));
    });
  }

  // ---------- stacked horizontal bars ----------
  function hbars(holder, rows) {
    holder.replaceChildren(...rows.map((r) => {
      const row = el('div', 'rs-hrow');
      const lab = el('div', 'rs-hlab'); lab.append(el('span', '', r.g), el('small', '', `(${fmtN(r.n)} votes)`));
      const bar = el('div', 'rs-hbar');
      P.forEach((p) => {
        const s = el('div', 'rs-seg'); s.style.width = r[p] + '%'; s.style.background = S.color[p];
        if (r[p] >= 7) s.textContent = Math.round(r[p]) + '%';
        if (p === 'Others') s.style.color = 'var(--theme-text)';
        bar.appendChild(s);
      });
      const ld = el('div', 'rs-hlead', r.n < 20 ? leadTxt(r.lead) + ' *' : leadTxt(r.lead)); ld.style.color = r.lead.by < 0.5 ? 'var(--theme-text-3)' : S.color[r.lead.party];
      row.append(lab, bar, ld); return row;
    }));
  }
  const legend = (holder) => holder.replaceChildren(...P.map((p) => { const s = el('span'); const i = el('i'); i.style.background = S.color[p]; s.append(i, S.names[p]); return s; }));

  function render() {
    if (root.hidden) return;
    const D = dash.data('rs');
    if (D.status !== 'ok') return;
    const R = D.data, rows = R.cuts[st.cut], O = R.overall;
    root.dataset.view = st.view;
    document.querySelectorAll('[data-rview]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.rview === st.view)));
    document.querySelectorAll('[data-rcut]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.rcut === st.cut)));
    document.querySelectorAll('[data-rhead]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.rhead === st.head)));
    document.querySelectorAll('[data-rmode]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.rmode === st.mode)));
    const PK = st.basis === 'm' ? 'proj_' : 'proja_', LPK = st.basis === 'm' ? 'lead_proj' : 'lead_proja', SWK = st.basis === 'm' ? 'sw_' : 'swa_';
    document.querySelectorAll('[data-rbasis]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.rbasis === st.basis)));
    const hk = st.head === 'res' ? 'res_' : PK;
    const hl = st.head === 'res' ? O.lead_res : O[LPK];

    // takeaway
    const lr = O.lead_res, lp = O[LPK];
    S.richTake(document.getElementById('rs-take'), [
      'Rescaled 2028 share: ', [S.names[lr.party], lr.party], ` ${O['res_' + lr.party].toFixed(1)}%`, ' vs ', [S.names[lr.second], lr.second], ` ${O['res_' + lr.second].toFixed(1)}% (+${lr.by.toFixed(1)}). `,
      `Projected (2023 result + rescaled swing, ${st.basis === 'm' ? 'matched' : 'all answers'}): `, [S.names[lp.party], lp.party], ` ${O[PK + lp.party].toFixed(1)}%`, ' vs ', [S.names[lp.second], lp.second], ` ${O[PK + lp.second].toFixed(1)}% (+${lp.by.toFixed(1)}). `,
      `${fmtN(O.n)} votes, ±${O.moe.toFixed(1)}%.`,
    ]);
    document.getElementById('rs-range').textContent = `${rows.length} rounds · ${fmtN(R.unique)} unique of ${fmtN(R.raw_entries)} entries`;
    document.getElementById('rs-s-entries').textContent = `${fmtN(R.raw_entries)} entries · ${fmtN(R.unique)} unique · ${fmtN(O.n)} answered 2028`;
    document.getElementById('rs-s-rounds').textContent = `${rows.length} × ${st.cut}`;
    document.getElementById('rs-s-moe').textContent = `±${O.moe.toFixed(2)}% rescaled (eff. n≈${fmtN(Math.round(O.neff))}) · ±${O.moe_raw.toFixed(2)}% raw`;
    document.getElementById('rs-s-last').textContent = d3.utcFormat('%-d %b %Y, %H:%M')(S.pdt(R.last_dt));

    // ---------- LIVE ----------
    if (st.view === 'live') {
      const cards = document.getElementById('rs-cards');
      cards.replaceChildren(...P.map((p) => {
        const c = el('article', 'st-card'); c.style.setProperty('--pc', S.color[p]);
        const top = el('div', 'st-card-top'); top.append(el('span', 'st-pname', S.names[p]));
        if (p === hl.party) top.append(el('span', 'st-badge', 'LEAD'));
        c.append(top, el('div', 'st-big', O[hk + p].toFixed(2) + '%'));
        c.append(el('div', 'st-sub', `raw ${pc(O['raw_' + p])} → rescaled ${pc(O['res_' + p])}`));
        c.append(el('div', 'st-sub ka-raw', `projected ${pc(O[PK + p])} · swing ${S.pp(O[SWK + p])}`));
        return c;
      }));
      const grid = document.getElementById('rs-rounds');
      const devs = (r) => Object.entries(r.caste_mix).filter(([c, v]) => v.p != null).sort((a, b) => Math.abs(b[1].s - b[1].p) - Math.abs(a[1].s - a[1].p)).slice(0, 4);
      grid.replaceChildren(...rows.map((r) => {
        const c = el('article', 'rs-rcard');
        const lr = st.head === 'res' ? r.lead_res : r[LPK];
        c.append(el('div', 'rs-rh', `ROUND ${r.round}${r.partial ? ' (partial)' : ''}`), el('div', 'rs-rs', `${fmtDT(r.from_dt)} – ${fmtDT(r.to_dt)} · ${fmtN(r.n)} votes`));
        const box = el('div', 'rs-mixbox');
        const hd = el('div', 'rs-mxr rs-mxh'); hd.append(el('span', '', ''), el('span', '', 'Survey'), el('span', '', 'Voters')); box.append(hd);
        devs(r).forEach(([cst, v]) => { const m = el('div', 'rs-mxr'); m.append(el('span', '', cst), el('span', v.s > v.p ? 'rs-over-t' : 'rs-under-t', Math.round(v.s) + '%'), el('span', '', Math.round(v.p) + '%')); box.append(m); });
        c.append(box);
        P.forEach((p) => {
          const line = el('div', 'rs-pl'); const nm = el('span', 'rs-pn', S.names[p]); nm.style.color = S.color[p];
          const big = el('span', 'rs-pv', pc(r[hk + p])); big.style.color = S.color[p];
          const raw = el('span', 'rs-praw', `raw ${pc(r['raw_' + p])}`);
          const tr = el('div', 'rs-track'); const b = el('div', 'rs-fill'); b.style.width = Math.min(100, r[hk + p]) + '%'; b.style.background = S.color[p]; tr.append(b);
          line.append(nm, raw, big, tr); c.append(line);
        });
        const lead = el('div', 'rs-rlead', leadTxt(lr)); lead.style.color = lr.by < 0.5 ? 'var(--theme-text)' : S.color[lr.party];
        c.append(lead, el('div', 'rs-rraw', `raw sample: ${leadTxt(r.lead_raw)}`));
        return c;
      }));
      const cum = st.mode === 'cum';
      const pick = (pre) => (r, p) => r[(cum ? 'cum_' : '') + pre + p];
      document.getElementById('rs-c1-title').textContent = `Chart 1: Raw sample vote share ${cum ? '(cumulative)' : 'by round'}`;
      document.getElementById('rs-c2-title').textContent = `Chart 2: Rescaled vote share ${cum ? '(cumulative)' : 'by round'} (population %)`;
      document.getElementById('rs-c3-title').textContent = `Chart 3: Projected 2028 ${cum ? '(cumulative)' : 'by round'} (2023 result + rescaled swing)`;
      const nOf = cum ? (r) => r.cum_n : null;
      lineChart(document.getElementById('rs-chart-raw'), rows, pick('raw_'), { nOf });
      lineChart(document.getElementById('rs-chart-res'), rows, pick('res_'), { nOf });
      lineChart(document.getElementById('rs-chart-proj'), rows, pick(PK), { nOf, ref: { BJP: 36.0, INC: 42.88, JDS: 13.3 } });
      const vt = document.querySelector('#rs-vt tbody');
      const all = [...rows.map((r) => ({ ...r, lbl: 'R' + r.round, dates: `${fmtDT(r.from_dt)} – ${fmtDT(r.to_dt)}` })), { ...O, lbl: 'ALL', dates: 'All rounds' }];
      vt.replaceChildren(...all.flatMap((r) => [['Sample', 'raw_', r.lead_raw], ['Rescaled', 'res_', r.lead_res], ['Projected', PK, r[LPK]]].map(([k, pre, ld], i) => {
        const tr = el('tr', i === 1 ? 'rs-hl' : i === 2 ? 'rs-proj' : '');
        tr.append(el('td', 'seg-name', i === 0 ? r.lbl : ''), el('td', '', i === 0 ? r.dates : ''), el('td', '', i === 0 ? fmtN(r.n) : ''), el('td', '', k));
        P.forEach((p) => { const t = el('td', 'seg-pc', pc(r[pre + p])); if (i) t.style.color = S.color[p]; tr.append(t); });
        const l = el('td', 'seg-lead', leadTxt(ld)); l.style.color = ld.by < 0.5 ? 'var(--theme-text)' : S.color[ld.party]; tr.append(l);
        return tr;
      })));
    }

    // ---------- SWING (live) ----------
    if (st.view === 'live') {
      const M = st.basis === 'm';
      const base = { BJP: 36.0, INC: 42.88, JDS: 13.3, Others: 7.82 };
      const s28 = (p) => (M ? O['m28_' + p] : O['res_' + p]), s23 = (p) => (M ? O['m23_' + p] : O['recres_' + p]);
      document.getElementById('rs-sw-note').textContent = M
        ? `Matched only: the ${fmtN(O.matched)} respondents who answered both the 2023 and 2028 questions, rescaled to Karnataka's community and age mix. Each swing is a change of vote by the same people.`
        : `All answers: everyone who answered the 2028 question (${fmtN(O.n)}) vs everyone who answered the 2023 question (${fmtN(O.n23)}), each rescaled to Karnataka's community and age mix.`;
      const cr = (lab, f, cls, sw) => { const tr = el('tr', cls || ''); tr.append(el('td', 'seg-name', lab)); P.forEach((p) => { const v = f(p); const t = el('td', 'seg-pc' + (sw ? ' ' + S.sc(v) : ''), sw ? S.pp(v) : pc(v)); if (!sw) t.style.color = S.color[p]; tr.append(t); }); return tr; };
      document.querySelector('#rs-swcalc tbody').replaceChildren(
        cr('1. 2028 vote, rescaled', s28), cr('2. 2023 recall, rescaled', s23),
        cr('3. Swing = 1 − 2', (p) => O[SWK + p], 'rs-hl', true),
        cr('4. 2023 actual result (ECI)', (p) => base[p]),
        cr('5. Projected 2028 = 4 + 3 (scaled to 100%)', (p) => O[PK + p], 'rs-proj'));
      const cum = st.mode === 'cum';
      const rt = document.querySelector('#rs-swround tbody');
      rt.replaceChildren(...rows.map((r) => {
        const tr = el('tr'); tr.append(el('td', 'seg-name', 'R' + r.round), el('td', '', span(r)), el('td', '', fmtN(cum ? r.cum_n : r.n)));
        P.forEach((p) => { const v = cum ? r['cum_' + SWK + p] : r[SWK + p]; tr.append(el('td', 'seg-pc ' + S.sc(v), S.pp(v))); });
        const l = cum ? (() => { const o = ['BJP', 'INC', 'JDS'].sort((x, y) => r['cum_' + PK + y] - r['cum_' + PK + x]); return { party: o[0], by: r['cum_' + PK + o[0]] - r['cum_' + PK + o[1]] }; })() : r[LPK]; const ld = el('td', 'seg-lead', l ? leadTxt(l) : ''); if (l) ld.style.color = l.by < 0.5 ? 'var(--theme-text)' : S.color[l.party]; tr.append(ld);
        return tr;
      }));
      document.getElementById('rs-swround-h').textContent = cum ? 'Swing by round: cumulative (pts)' : 'Swing by round (pts)';
      const gk = M ? 'swm_' : 'swa_', nk = M ? 'nmg' : 'n23g';
      const gr = (tid, list) => document.querySelector('#' + tid + ' tbody').replaceChildren(...list.map((x) => {
        const n = x[nk]; const tr = el('tr'); tr.append(el('td', 'seg-name', x.g + (n < 40 ? ' *' : '')), el('td', '', fmtN(n)));
        P.forEach((p) => { const v = x[gk + p]; tr.append(el('td', 'seg-pc ' + (v == null ? 'st-flat' : S.sc(v)), v == null ? 'n/a' : S.pp(v))); });
        return tr;
      }));
      gr('rs-swcaste', O.by_caste.slice().sort((a, b) => b[nk] - a[nk])); gr('rs-swage', O.by_age);
    }

    // ---------- DATA ----------
    if (st.view === 'data') {
      const allRows = [...rows.map((r) => ({ ...r, lbl: 'R' + r.round })), { ...O, lbl: 'All' }];
      const mixBars = (holder, items) => {
        const mx = d3.max(items, (it) => Math.max(it.s, it.p)) || 1;
        holder.replaceChildren(...items.map((it) => {
          const row = el('div', 'kc-row');
          row.append(el('span', 'kc-lab', it.g));
          const w = el('div', 'kc-bars');
          [['kc-s', it.s, 'survey'], ['kc-p', it.p, 'voters']].forEach(([c, v]) => {
            const line = el('div', 'kc-line'); const bb = el('div', 'kc-bar ' + c); bb.style.width = Math.max(0.5, 78 * v / mx) + '%';
            line.append(bb, el('span', 'kc-v ' + c, pc(v))); w.append(line);
          });
          const wt = it.p / (it.s || 1e-9);
          const tag = el('span', 'kc-gap ' + (wt < 0.95 ? 'rs-down' : wt > 1.05 ? 'rs-up' : 'st-flat'), it.s ? `each vote counts as ×${wt < 1 ? wt.toFixed(2) : wt.toFixed(1)}` : 'no answers');
          row.append(w, tag); return row;
        }));
      };
      const castes = Object.keys(R.caste_share);
      const sTot = (r) => castes.reduce((s, c) => s + (r.caste_mix[c] ? r.caste_mix[c].n : 0), 0) || 1;
      const known = sTot(O);
      mixBars(document.getElementById('rs-cbars'), castes.map((c) => ({ g: c, s: 100 * (O.caste_mix[c] ? O.caste_mix[c].n : 0) / known, p: R.caste_share[c] })).sort((a, b) => b.p - a.p));
      // community table: rows = communities, columns = rounds (share of answers)
      (() => {
        const t = document.getElementById('rs-cmix');
        const hr = el('tr'); hr.append(el('th', '', 'Community'), el('th', 'rs-pcol', 'Karnataka voters'));
        allRows.forEach((r) => hr.append(el('th', '', r.lbl))); hr.append(el('th', '', 'Each vote counts as'));
        t.querySelector('thead').replaceChildren(hr);
        const body = castes.slice().sort((a, b) => R.caste_share[b] - R.caste_share[a]).map((c) => {
          const tr = el('tr'); tr.append(el('td', 'seg-name', c), el('td', 'ka-pp rs-pcol', pc(R.caste_share[c])));
          allRows.forEach((r) => {
            const n = r.caste_mix[c] ? r.caste_mix[c].n : 0; const s = 100 * n / sTot(r);
            const td = el('td', s > R.caste_share[c] * 1.05 ? 'rs-over' : s < R.caste_share[c] * 0.95 ? 'rs-under' : '', `${pc(s)}`);
            td.title = `${n} answers`; tr.append(td);
          });
          const s0 = 100 * (O.caste_mix[c] ? O.caste_mix[c].n : 0) / known; const wt = R.caste_share[c] / (s0 || 1e-9);
          tr.append(el('td', wt < 1 ? 'rs-down' : 'rs-up', `×${wt < 1 ? wt.toFixed(2) : wt.toFixed(1)}`));
          return tr;
        });
        const nr = el('tr', 'ag-total'); nr.append(el('td', 'seg-name', 'Answers (community given)'), el('td', 'rs-pcol', '5.98 crore people'));
        allRows.forEach((r) => nr.append(el('td', '', fmtN(sTot(r))))); nr.append(el('td', '', ''));
        t.querySelector('tbody').replaceChildren(...body, nr);
      })();
      // age
      const ages = Object.keys(R.age_share);
      const aTot = (r) => ages.reduce((s, a) => s + (r.age_mix[a] ? r.age_mix[a].n : 0), 0) || 1;
      mixBars(document.getElementById('rs-abars'), ages.map((a) => ({ g: a, s: 100 * (O.age_mix[a] ? O.age_mix[a].n : 0) / aTot(O), p: R.age_share[a] })));
      (() => {
        const t = document.getElementById('rs-amix');
        const hr = el('tr'); hr.append(el('th', '', 'Age'), el('th', 'rs-pcol', 'Karnataka voters'));
        allRows.forEach((r) => hr.append(el('th', '', r.lbl))); hr.append(el('th', '', 'Each vote counts as'));
        t.querySelector('thead').replaceChildren(hr);
        const body = ages.map((a) => {
          const tr = el('tr'); tr.append(el('td', 'seg-name', a), el('td', 'ka-pp rs-pcol', pc(R.age_share[a])));
          allRows.forEach((r) => { const n = r.age_mix[a] ? r.age_mix[a].n : 0; const s = 100 * n / aTot(r); const td = el('td', s > R.age_share[a] * 1.05 ? 'rs-over' : s < R.age_share[a] * 0.95 ? 'rs-under' : '', pc(s)); td.title = `${n} answers`; tr.append(td); });
          const s0 = 100 * (O.age_mix[a] ? O.age_mix[a].n : 0) / aTot(O); const wt = R.age_share[a] / (s0 || 1e-9);
          tr.append(el('td', wt < 1 ? 'rs-down' : 'rs-up', `×${wt < 1 ? wt.toFixed(2) : wt.toFixed(1)}`));
          return tr;
        });
        const g = el('tr', 'ag-total'); g.append(el('td', 'seg-name', 'Gave age'), el('td', 'rs-pcol', '4.55 crore electors'));
        allRows.forEach((r) => g.append(el('td', '', `${fmtN(aTot(r))} of ${fmtN(r.n)}`))); g.append(el('td', '', ''));
        t.querySelector('tbody').replaceChildren(...body, g);
      })();
      legend(document.getElementById('rs-leg1'));
      hbars(document.getElementById('rs-bycaste'), O.by_caste.slice().sort((a, b) => b.n - a.n));
      hbars(document.getElementById('rs-byage'), O.by_age);
      const sel = document.getElementById('rs-rsel');
      if (st.rsel < 1 || st.rsel > rows.length) st.rsel = rows.length;
      sel.replaceChildren(...rows.map((r) => {
        const b = el('button', 'pf-btn', `R${r.round} · ${span(r)}`); b.setAttribute('aria-pressed', String(r.round === st.rsel)); b.style.setProperty('--pc', 'var(--theme-accent)');
        b.addEventListener('click', () => { st.rsel = r.round; render(); }); return b;
      }));
      const r = rows[st.rsel - 1];
      const box = document.getElementById('rs-rdetail');
      const left = el('div', 'rs-rcard rs-big');
      left.append(el('div', 'rs-rh', 'VOTE SHARE'), el('div', 'rs-rs', `Round ${r.round} · ${fmtDT(r.from_dt)} – ${fmtDT(r.to_dt)} · ${fmtN(r.n)} votes`));
      P.forEach((p) => {
        const line = el('div', 'rs-pl'); const nm = el('span', 'rs-pn', S.names[p]); nm.style.color = S.color[p];
        const big = el('span', 'rs-pv', pc(r['res_' + p])); big.style.color = S.color[p];
        const raw = el('span', 'rs-praw', `raw ${pc(r['raw_' + p])}`);
        const tr = el('div', 'rs-track'); const b = el('div', 'rs-fill'); b.style.width = r['res_' + p] + '%'; b.style.background = S.color[p]; tr.append(b);
        line.append(nm, raw, big, tr); left.append(line);
      });
      const ld = el('div', 'rs-rlead', leadTxt(r.lead_res)); ld.style.color = S.color[r.lead_res.party]; left.append(ld, el('div', 'rs-rraw', `projected: ${leadTxt(r[LPK])} · raw: ${leadTxt(r.lead_raw)}`));
      const right = el('div', 'rs-rright');
      const hb1 = el('div', 'rs-hbars'), hb2 = el('div', 'rs-hbars');
      hbars(hb1, r.by_caste.slice().sort((a, b) => b.n - a.n)); hbars(hb2, r.by_age);
      right.append(el('h3', 'ag2-h', 'By community'), hb1, el('h3', 'ag2-h rs-gap', 'By age'), hb2, el('p', 'st-note', '* under 20 votes: indicative only'));
      box.replaceChildren(left, right);
    }

    // ---------- STATS ----------
    if (st.view === 'data') {
      const moe = O.moe;
      const projLead = O[LPK], resLead = O.lead_res;
      const v = document.getElementById('rs-verdict');
      const close = projLead.by < moe;
      v.replaceChildren(el('div', 'rs-vh', close ? 'TOO CLOSE TO CALL' : `${S.names[projLead.party].toUpperCase()} AHEAD`),
        el('div', 'rs-vs', close ? `${S.names[projLead.party]} slightly ahead on the projection, but within the margin of error (±${moe.toFixed(1)} pts)` : `${S.names[projLead.party]} leads the projection by ${projLead.by.toFixed(1)} pts, outside the ±${moe.toFixed(1)} pt margin of error`));
      const won = (key) => { const c = {}; rows.forEach((r) => { const l = r[key]; if (l.by >= 0.5) c[l.party] = (c[l.party] || 0) + 1; }); return c; };
      const wr = won('lead_res'), wp = won(LPK);
      const tb = document.querySelector('#rs-vtable tbody');
      const line = (lab, o, pre, ld) => { const tr = el('tr'); tr.append(el('td', 'seg-name', lab)); ['BJP', 'INC', 'JDS'].forEach((p) => { const t = el('td', 'seg-pc', typeof o === 'function' ? o(p) : pc(o[pre + p])); t.style.color = S.color[p]; tr.append(t); }); const l = el('td', 'seg-lead', ld); tr.append(l); return tr; };
      tb.replaceChildren(
        line(`All votes, raw sample (${fmtN(O.n)})`, O, 'raw_', leadTxt(O.lead_raw)),
        line(`All votes, rescaled (${fmtN(O.n)})`, O, 'res_', leadTxt(resLead)),
        line(`Projected: 2023 result + rescaled swing (${st.basis === 'm' ? 'matched' : 'all answers'})`, O, PK, leadTxt(projLead)),
        line(`Rounds won, rescaled (${rows.length})`, (p) => String(wr[p] || 0), '', 'n/a'),
        line(`Rounds won, projected (${rows.length})`, (p) => String(wp[p] || 0), '', 'n/a'),
      );
      const recGap = O.recres_BJP - 36.0;
      const pts = [
        `Rescaled 2028 share: ${S.names[resLead.party]} ${O['res_' + resLead.party].toFixed(1)}% vs ${S.names[resLead.second]} ${O['res_' + resLead.second].toFixed(1)}%. Rescaling lifts Congress from ${pc(O.raw_INC)} to ${pc(O.res_INC)} and cuts JD(S) from ${pc(O.raw_JDS)} to ${pc(O.res_JDS)}.`,
        `But the same rescaled sample recalls BJP at ${pc(O.recres_BJP)} in 2023, against the real ${pc(36.0)}: about ${recGap.toFixed(0)} points too high. The online sample still leans BJP after rescaling, so the rescaled share overstates BJP.`,
        `The projection corrects for that lean by measuring only the change since 2023: ${S.names[projLead.party]} ${O[PK + projLead.party].toFixed(1)}% vs ${S.names[projLead.second]} ${O[PK + projLead.second].toFixed(1)}% (${leadTxt(projLead)}).`,
        `Community divides the vote: Lingayats strongly BJP, Muslims and SCs strongly Congress, Vokkaligas split BJP / JD(S).`,
        `Limits: online Ad survey, not a random sample; ${fmtN(R.raw_entries - R.unique)} repeat entries removed; ages mostly not given; the newest entries arrived without device or IP fields, so their repeats could not be removed.`,
      ];
      document.getElementById('rs-points').replaceChildren(...pts.map((t) => el('li', '', t)));
      const ck = document.querySelector('#rs-check tbody');
      const actual = { BJP: 36.0, INC: 42.88, JDS: 13.3, Others: 7.82 };
      const crow = (lab, f, cls) => { const tr = el('tr', cls || ''); tr.append(el('td', 'seg-name', lab)); P.forEach((p) => { const t = el('td', 'seg-pc', f(p)); t.style.color = S.color[p]; tr.append(t); }); return tr; };
      ck.replaceChildren(
        crow('Actual 2023 result (ECI)', (p) => pc(actual[p]), 'ag-total'),
        crow(`Sample recall, raw (${fmtN(O.n23)})`, (p) => pc(O['recraw_' + p])),
        crow('Sample recall, rescaled', (p) => pc(O['recres_' + p]), 'rs-hl'),
        crow('Gap after rescaling', (p) => S.pp(O['recres_' + p] - actual[p]) + ' pts'),
      );
      document.getElementById('rs-check-note').textContent = `Rescaling to community and age fixes most of the JD(S) over-count but leaves BJP ${S.pp(O.recres_BJP - 36)} pts and Congress ${S.pp(O.recres_INC - 42.88)} pts off the real 2023 result. That is why the projection (Chart 3) is the safer headline for Karnataka.`;
      const pt = document.querySelector('#rs-pop tbody');
      pt.replaceChildren(
        ...Object.entries(R.caste_share).map(([c, v]) => { const tr = el('tr'); tr.append(el('td', 'seg-name', c), el('td', 'ka-pp', pc(v)), el('td', '', c === 'Other OBC' ? 'Remainder of SEES 2015' : 'SEES 2015 (Kantharaj report)')); return tr; }),
        ...Object.entries(R.age_share).map(([a, v]) => { const tr = el('tr'); tr.append(el('td', 'seg-name', 'Age ' + a), el('td', 'ka-pp', pc(v)), el('td', '', `${R.age_pop_lakh[a].toFixed(1)} lakh electors · 2026 roll + Census 2011 shape`)); return tr; }),
      );
    }
  }

  dash.onData(() => render());
})();


(() => {
  const S = window.ST;
  const P = ['BJP', 'INC', 'JDS', 'Others'];
  const fmtN = d3.format(',');
  const pc = (v) => (v == null ? 'n/a' : v.toFixed(1) + '%');
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const root = document.getElementById('strat-root');
  const CC = { 'Other OBC': 'var(--ka-comm-other-obc)', SC: 'var(--ka-comm-sc)', ST: 'var(--ka-comm-st)', Muslim: 'var(--ka-comm-muslim)', Lingayat: 'var(--ka-comm-lingayat)', Vokkaliga: 'var(--ka-comm-vokkaliga)', Kuruba: 'var(--ka-comm-kuruba)', Brahmin: 'var(--ka-comm-brahmin)', 'Christian/Others': 'var(--ka-comm-christian)', 'Prefer not to say': 'var(--ka-comm-prefer)' };
  const AC = { '18–25': 'var(--ka-age-1)', '26–35': 'var(--ka-age-2)', '36–45': 'var(--ka-age-3)', '46–60': 'var(--ka-age-4)', '60+': 'var(--ka-age-5)' };
  const AI = { '18–25': 'var(--ka-age-ink-1)', '26–35': 'var(--ka-age-ink-2)', '36–45': 'var(--ka-age-ink-3)', '46–60': 'var(--ka-age-ink-4)', '60+': 'var(--ka-age-ink-5)' };
  let mode = 'tree';
  let basis = 'all';
  let meth = 'cs';
  document.querySelectorAll('[data-sfm]').forEach((b) => b.addEventListener('click', () => { meth = b.dataset.sfm; render(); }));
  document.querySelectorAll('[data-sfb]').forEach((b) => b.addEventListener('click', () => { basis = b.dataset.sfb; render(); }));
  const folded = new Set();
  let openNG = false;
  document.querySelectorAll('[data-sfh]').forEach((b) => b.addEventListener('click', () => { mode = b.dataset.sfh; render(); }));
  const leadOf = (o) => { const s = ['BJP', 'INC', 'JDS'].sort((a, b) => o[b] - o[a]); return { party: s[0], by: o[s[0]] - o[s[1]], second: s[1] }; };
  const leadTxt = (l) => (l.by < 0.5 ? 'Tie' : `${S.names[l.party]} +${Math.round(l.by)}`);

  function tipFor(holder) {
    let t = holder.querySelector('.st-tip');
    if (!t) { t = el('div', 'st-tip'); holder.appendChild(t); }
    return {
      show(ev, lines) {
        t.replaceChildren(...lines.map((l, i) => el('div', i ? 'r' : 'h', l)));
        t.style.display = 'block';
        const [mx, my] = d3.pointer(ev, holder);
        t.style.left = Math.max(0, Math.min(mx + 12, holder.clientWidth - 230)) + 'px'; t.style.top = Math.max(0, my - 10) + 'px';
      },
      hide() { t.style.display = 'none'; },
    };
  }

  function buildTree(D, key) {
    return { name: 'Karnataka', children: D.ages.map((a) => ({ name: a, children: D.castes.map((c) => { const x = D.cells.find((q) => q.a === a && q.c === c); return { name: c, value: Math.max(0, x[key] || 0), cell: x }; }) })) };
  }


  function treeChart(holder, D, key, title, totalLabel) {
    const wrap = el('div', 'sf-tree'); wrap.append(el('h3', 'ag2-h', title)); const box = el('div', 'sf-box'); wrap.append(box); holder.append(wrap);
    const pop = key === 'pop';
    const tot = D.cells.reduce((s, x) => s + (x[key] || 0), 0) || 1;
    const totS = pop ? tot : D.n_all;
    const ageNodes = D.ages.map((a) => {
      const cs = D.cells.filter((x) => x.a === a); const n = cs.reduce((s, x) => s + x.n, 0);
      const share = pop ? 100 * cs.reduce((s, x) => s + (x[key] || 0), 0) / tot : 100 * n / totS;
      const leaves = cs.slice().sort((p, q) => (q[key] || 0) - (p[key] || 0)).filter((x) => (pop ? (x[key] || 0) > 0 : x.n > 0)).map((x) => {
        const sh = pop ? 100 * (x[key] || 0) / tot : 100 * x.n / totS;
        return { name: x.c, kind: 'leaf', share: sh, inAge: share ? 100 * sh / share : 0, n: x.n, cell: x };
      });
      const open = !folded.has(a) && leaves.length > 0;
      return { name: a, kind: 'age', share, n, folded: !open, leaves: open ? leaves : [] };
    });
    if (!pop) {
      const ngN = D.n_notgiven;
      const ngKids = Object.entries(D.notgiven).filter(([, v]) => v > 0).sort((p, q) => q[1] - p[1]).map(([c, v]) => ({ name: c, kind: 'leaf', share: 100 * v / totS, inAge: 100 * v / (ngN || 1), n: v, ng: true }));
      const open = openNG && ngKids.length > 0;
      ageNodes.push({ name: 'Age not given', kind: 'age', ng: true, share: 100 * ngN / totS, n: ngN, folded: !open, leaves: open ? ngKids : [] });
    }

    const ROW = 20, AGE_H = 34, FOLD_PAD = 16, GAP = 16, PAD = 12;
    const blocks = ageNodes.map((node) => {
      const open = node.leaves.length > 0;
      return { node, open, height: open ? node.leaves.length * ROW : AGE_H + FOLD_PAD };
    });
    const totalH = PAD * 2 + blocks.reduce((sum, block) => sum + block.height, 0) + GAP * Math.max(0, blocks.length - 1);
    let cursor = PAD;
    blocks.forEach((block) => {
      block.top = cursor;
      block.leafTop = cursor + (block.open ? (block.height - block.node.leaves.length * ROW) / 2 : 0);
      block.center = block.open ? block.leafTop + (block.node.leaves.length * ROW) / 2 : cursor + block.height / 2;
      cursor += block.height + GAP;
    });

    const W = Math.max(300, box.clientWidth || holder.clientWidth || 320);
    const rootW = Math.min(94, Math.max(62, W * 0.17));
    const colRoot = 4;
    const colAge = colRoot + rootW + 14;
    const ageW = Math.min(114, Math.max(72, W * 0.20));
    const colLeaf = colAge + ageW + 16;
    const leafW = Math.max(120, W - colLeaf - 6);
    const rootCenter = totalH / 2;
    const previousHeight = Number(holder.dataset['tree' + key] || totalH);
    holder.dataset['tree' + key] = String(totalH);
    const svg = d3.select(box).append('svg').attr('width', '100%').attr('height', totalH).attr('viewBox', `0 0 ${W} ${totalH}`).attr('role', 'img').attr('aria-label', title);
    if (previousHeight !== totalH && !window.matchMedia('(prefers-reduced-motion: reduce)').matches && typeof svg.node().animate === 'function') {
      svg.node().style.height = previousHeight + 'px';
      const motion = svg.node().animate([{ height: previousHeight + 'px' }, { height: totalH + 'px' }], { duration: 300, easing: 'ease-out' });
      motion.onfinish = () => { svg.node().style.height = totalH + 'px'; };
    }
    const g = svg.append('g');
    const tip = tipFor(box);
    const curve = (sx, sy, tx, ty) => { const mx = (sx + tx) / 2; return `M${sx},${sy}C${mx},${sy} ${mx},${ty} ${tx},${ty}`; };
    const links = g.append('g').attr('class', 'ka-tree-links');

    blocks.forEach((block) => {
      links.append('path').attr('class', 'ka-tree-link')
        .attr('d', curve(colRoot + rootW, rootCenter, colAge, block.center))
        .attr('fill', 'none')
        .attr('stroke', block.node.ng ? 'var(--theme-text-3)' : (AC[block.node.name] || 'var(--theme-text-3)'))
        .attr('stroke-opacity', 0.88)
        .attr('stroke-width', Math.max(1, Math.min(9, block.node.share / 4)));
      if (!block.open) return;
      block.node.leaves.forEach((leaf, index) => {
        const y = block.leafTop + index * ROW + ROW / 2;
        links.append('path').attr('class', 'ka-tree-link')
          .attr('d', curve(colAge + ageW, block.center, colLeaf, y))
          .attr('fill', 'none')
          .attr('stroke', CC[leaf.name] || 'var(--theme-text-3)')
          .attr('stroke-opacity', 0.55)
          .attr('stroke-width', Math.max(1, Math.min(8, leaf.share / 1.5)));
      });
    });

    const root = g.append('g').attr('class', 'ka-tree-root').attr('transform', `translate(${colRoot},${rootCenter})`);
    root.append('rect').attr('x', 0).attr('y', -22).attr('width', rootW).attr('height', 44).attr('rx', 22).attr('fill', 'var(--theme-surface-2)').attr('stroke', 'var(--theme-text-3)').attr('stroke-width', 1.5);
    root.append('text').attr('x', rootW / 2).attr('y', -3).attr('text-anchor', 'middle').attr('font-size', 11).attr('font-weight', 800).attr('fill', 'var(--theme-text)').text(pop ? 'Total voters' : 'Total sample');
    root.append('text').attr('x', rootW / 2).attr('y', 12).attr('text-anchor', 'middle').attr('font-size', 10).attr('fill', 'var(--theme-text-3)').text(pop ? '4.55 crore' : `${fmtN(D.n_all)} answers`);

    const ages = g.selectAll('g.ka-age').data(blocks).join('g').attr('class', 'ka-age').attr('transform', (block) => `translate(${colAge},${block.center})`).style('cursor', 'pointer')
      .on('click', (ev, block) => { if (block.node.ng) openNG = !openNG; else if (folded.has(block.node.name)) folded.delete(block.node.name); else folded.add(block.node.name); render(); })
      .on('mousemove', (ev, block) => tip.show(ev, [block.node.ng ? 'Age not given' : `Age ${block.node.name}`, `${block.node.share.toFixed(1)}% of ${pop ? 'voters' : 'all our answers'}`, pop ? `${pc(D.age_share[block.node.name])} of electors` : `${block.node.n} answers`, block.open ? 'Click to fold communities' : 'Click to open communities']))
      .on('mouseleave', () => tip.hide());
    ages.append('rect').attr('x', 0).attr('y', -17).attr('width', ageW).attr('height', 34).attr('rx', 17)
      .attr('fill', (block) => (block.node.ng ? 'var(--theme-surface-3)' : (AC[block.node.name] || 'var(--theme-surface-3)')))
      .attr('stroke', 'var(--theme-text)').attr('stroke-opacity', 0.38)
      .attr('stroke-dasharray', (block) => (block.node.ng ? '4 3' : null));
    ages.append('text').attr('x', ageW / 2).attr('y', -2).attr('text-anchor', 'middle').attr('font-size', 12).attr('font-weight', 800)
      .attr('fill', (block) => (block.node.ng ? 'var(--theme-text)' : (AI[block.node.name] || 'var(--theme-text)'))).text((block) => `${block.node.ng ? 'Not given' : block.node.name}${block.node.folded ? ' ▸' : ''}`);
    ages.append('text').attr('x', ageW / 2).attr('y', 12).attr('text-anchor', 'middle').attr('font-size', 11).attr('font-weight', 700)
      .attr('fill', (block) => (block.node.ng ? 'var(--theme-text)' : (AI[block.node.name] || 'var(--theme-text)'))).text((block) => (pop ? `${block.node.share.toFixed(1)}%` : `${block.node.share.toFixed(1)}% · ${block.node.n}`));

    const leafRows = blocks.flatMap((block) => block.open ? block.node.leaves.map((leaf, index) => ({ leaf, y: block.leafTop + index * ROW + ROW / 2 })) : []);
    const maxName = Math.max(8, Math.floor((leafW - 18) / 6.4));
    const leaves = g.selectAll('g.ka-leaf').data(leafRows).join('g').attr('class', 'ka-leaf').attr('transform', (row) => `translate(${colLeaf},${row.y})`)
      .attr('opacity', (row) => (row.leaf.n > 0 && row.leaf.n < 5 ? 0.58 : 1))
      .on('mousemove', (ev, row) => {
        const leaf = row.leaf;
        if (leaf.ng) { tip.show(ev, [`Age not given · ${leaf.name}`, `${leaf.n} answers (${leaf.share.toFixed(1)}% of all)`, 'Not placed in an age stratum; counts in the community average only', ...(leaf.n < 5 ? ['Fewer than 5 answers: rough signal'] : [])]); return; }
        const x = leaf.cell;
        tip.show(ev, [`${x.a} · ${x.c}`, `Population ${pc(x.pop)} · our answers ${pc(x.s)} (${x.n})`, `${leaf.inAge.toFixed(0)}% of this age group in ${pop ? 'population' : 'our answers'}`, `Vote: BJP ${pc(x.pool_BJP)} · Congress ${pc(x.pool_INC)} · JD(S) ${pc(x.pool_JDS)}`, ...(leaf.n < 5 ? ['Fewer than 5 answers: rough signal'] : [])]);
      })
      .on('mouseleave', () => tip.hide());
    leaves.append('circle').attr('cx', 6).attr('r', (row) => Math.max(3, Math.min(8, 2.5 + row.leaf.share / 1.2))).attr('fill', (row) => CC[row.leaf.name] || 'var(--theme-text-3)');
    leaves.append('text').attr('x', 18).attr('y', 4).attr('font-size', 12)
      .each(function (row) { const name = row.leaf.name; const shown = name.length > maxName ? name.slice(0, Math.max(1, maxName - 1)) + '…' : name; const text = d3.select(this); text.append('tspan').attr('fill', 'var(--theme-text)').attr('font-weight', 600).text(shown); text.append('tspan').attr('fill', 'var(--theme-text-2)').attr('font-weight', 500).text(` ${row.leaf.inAge.toFixed(1)}% · ${row.leaf.n}`); });
    if (totalLabel) wrap.append(el('p', 'st-note', totalLabel));
  }

  function icicle(holder, D, key, title, total) {
    const wrap = el('div', 'sf-tree'); wrap.append(el('h3', 'ag2-h', title)); const box = el('div', 'sf-box'); wrap.append(box); holder.append(wrap);
    const W = Math.max(300, holder.clientWidth), H = 150;
    const h = d3.hierarchy(buildTree(D, key)).sum((d) => d.value || 0);
    d3.partition().size([W, H * 1.5])(h);
    const svg = d3.select(box).append('svg').attr('width', '100%').attr('viewBox', `0 0 ${W} ${H}`);
    const tip = tipFor(box);
    const nodes = h.descendants().filter((d) => d.depth > 0);
    const g = svg.selectAll('g').data(nodes).join('g').attr('transform', (d) => `translate(${d.x0},${d.y0 - H / 2})`);
    g.append('rect').attr('width', (d) => Math.max(0, d.x1 - d.x0 - 1)).attr('height', (d) => d.y1 - d.y0 - 2).attr('rx', 3)
      .attr('fill', (d) => (d.depth === 1 ? AC[d.data.name] : CC[d.data.name])).attr('fill-opacity', (d) => (d.depth === 2 && d.data.cell && d.data.cell.n < 5 && key === 's' ? 0.45 : 1))
      .on('mousemove', (ev, d) => {
        const share = (100 * d.value / h.value);
        if (d.depth === 1) tip.show(ev, [`Age ${d.data.name}`, `${share.toFixed(1)}% of ${title.toLowerCase()}`]);
        else { const x = d.data.cell; tip.show(ev, [`${x.a} · ${x.c}`, `Population ${pc(x.pop)}`, `Our answers ${pc(x.s)} (${x.n})`, x.wt ? `Each answer counts as ×${x.wt < 1 ? x.wt.toFixed(2) : x.wt.toFixed(1)}` : 'No answers: community average used', `Vote: BJP ${pc(x.pool_BJP)} · Congress ${pc(x.pool_INC)} · JD(S) ${pc(x.pool_JDS)}`]); }
      })
      .on('mouseleave', () => tip.hide());
    g.filter((d) => d.x1 - d.x0 > (d.depth === 1 ? 46 : 30)).append('text').attr('x', 4).attr('y', (d) => (d.depth === 1 ? 18 : 16)).attr('font-size', (d) => (d.depth === 1 ? 13 : 11)).attr('font-weight', 700)
      .attr('fill', (d) => (d.depth === 1 ? 'var(--theme-text)' : 'var(--theme-surface)')).attr('pointer-events', 'none')
      .text((d) => { const w = d.x1 - d.x0; const s = (100 * d.value / h.value).toFixed(1) + '%'; if (d.depth === 1) return w > 110 ? `${d.data.name} · ${s}` : d.data.name; const nm = { 'Other OBC': 'OBC', 'Christian/Others': 'Chr', Vokkaliga: 'Vok', Lingayat: 'Lin', Muslim: 'Mus', Kuruba: 'Kur', Brahmin: 'Bra' }[d.data.name] || d.data.name; return w > 70 ? `${nm} ${s}` : nm; });
    g.filter((d) => d.depth === 2 && d.x1 - d.x0 > 30 && d.y1 - d.y0 > 40).append('text').attr('x', 4).attr('y', 32).attr('font-size', 11).attr('fill', 'var(--theme-surface)').attr('pointer-events', 'none')
      .text((d) => (100 * d.value / h.value).toFixed(1) + '%');
    if (total) wrap.append(el('p', 'st-note', total));
  }

  function sunburst(holder, D, key, title, total) {
    const wrap = el('div', 'sf-tree sf-sun'); wrap.append(el('h3', 'ag2-h', title)); const box = el('div', 'sf-box'); wrap.append(box); holder.append(wrap);
    const W = Math.min(420, Math.max(260, (holder.clientWidth - 20) / 2)), R = W / 2;
    const h = d3.hierarchy(buildTree(D, key)).sum((d) => d.value || 0);
    d3.partition().size([2 * Math.PI, R])(h);
    const arc = d3.arc().startAngle((d) => d.x0).endAngle((d) => d.x1).innerRadius((d) => (d.depth === 1 ? R * 0.28 : R * 0.6)).outerRadius((d) => (d.depth === 1 ? R * 0.58 : R * 0.98)).padAngle(0.004);
    const svg = d3.select(box).append('svg').attr('width', '100%').attr('viewBox', `${-R} ${-R} ${W} ${W}`);
    const tip = tipFor(box);
    svg.selectAll('path').data(h.descendants().filter((d) => d.depth > 0)).join('path').attr('d', arc)
      .attr('fill', (d) => (d.depth === 1 ? AC[d.data.name] : CC[d.data.name])).attr('stroke', 'var(--theme-surface)').attr('stroke-width', 0.5)
      .on('mousemove', (ev, d) => {
        const share = (100 * d.value / h.value);
        if (d.depth === 1) tip.show(ev, [`Age ${d.data.name}`, `${share.toFixed(1)}%`]);
        else { const x = d.data.cell; tip.show(ev, [`${x.a} · ${x.c}`, `Population ${pc(x.pop)}`, `Our answers ${pc(x.s)} (${x.n})`]); }
      })
      .on('mouseleave', () => tip.hide());
    svg.selectAll('text.al').data(h.children.filter((d) => d.x1 - d.x0 > 0.22)).join('text').attr('class', 'al')
      .attr('transform', (d) => { const a = (d.x0 + d.x1) / 2, r = R * 0.43; return `translate(${Math.sin(a) * r},${-Math.cos(a) * r})`; })
      .attr('text-anchor', 'middle').attr('font-size', 11).attr('font-weight', 700).attr('fill', 'var(--theme-text)').attr('pointer-events', 'none')
      .text((d) => `${d.data.name} ${(100 * d.value / h.value).toFixed(0)}%`);
    svg.append('text').attr('text-anchor', 'middle').attr('y', 5).attr('font-size', 13).attr('font-weight', 800).attr('fill', 'var(--theme-text)').text(title.split(' ')[0]);
    if (total) wrap.append(el('p', 'st-note', total));
  }

  function hbars(holder, rows, labFn) {
    holder.replaceChildren(...rows.map((r) => {
      const row = el('div', 'rs-hrow');
      const lab = el('div', 'rs-hlab'); lab.append(el('span', '', r.g), el('small', '', labFn(r)));
      const bar = el('div', 'rs-hbar');
      P.forEach((p) => { const s = el('div', 'rs-seg'); s.style.width = r[p] + '%'; s.style.background = S.color[p]; if (r[p] >= 7) s.textContent = Math.round(r[p]) + '%'; bar.append(s); });
      const l = leadOf(r); const ld = el('div', 'rs-hlead', leadTxt(l)); ld.style.color = l.by < 0.5 ? 'var(--theme-text)' : S.color[l.party];
      row.append(lab, bar, ld); return row;
    }));
  }
  const legend = (holder, items) => holder.replaceChildren(...items.map(([n, c]) => { const s = el('span'); const i = el('i'); i.style.background = c; s.append(i, n); return s; }));
  const legendGroups = (holder, groups) => holder.replaceChildren(...groups.map(([label, items]) => {
    const g = el('span', 'ka-legend-group'); g.append(el('strong', 'ka-legend-title', label));
    items.forEach(([n, c]) => { const item = el('span', 'ka-legend-item'); const i = el('i'); i.style.background = c; item.append(i, n); g.append(item); });
    return g;
  }));

  function render() {
    if (root.hidden) return;
    const DD = dash.data('rs'); const X = dash.data('strat');
    if (X.status !== 'ok') return;
    const D = X.data;
    document.getElementById('sf-naged').textContent = `${fmtN(D.n_aged)} of ${fmtN(D.n_all)} respondents`;
    document.getElementById('sf-k').textContent = String(D.K);
    document.querySelectorAll('[data-sfb]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.sfb === basis)));
    const M = basis === 'm';
    document.querySelectorAll('[data-sfm]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.sfm === meth)));
    const CS = meth === 'cs'; const R = CS ? D.resample_c : D.resample, RB = R ? R[M ? 'm' : 'all'] : null, RS_ = meth !== 'pool' && RB;
    const PROJ = RS_ ? RB.proj : M ? D.projm : D.proj, SW = RS_ ? RB.sw : M ? D.swm : D.sw, swk = M ? 'swm_' : 'sw_';
    const SH = RS_ ? RB.s28 : D.strat;
    const ls = leadOf(SH), lp = leadOf(PROJ);
    const rng = (p) => RS_ ? ` (range ${pc(RB.proj_lo[p])}–${pc(RB.proj_hi[p])})` : '';
    S.richTake(document.getElementById('sf-take'), [RS_ ? (CS ? `Community re-sample (${fmtN(R.N)} answers at population %): ` : 'Age × community re-sample: ') : 'Stratified projection: ', `2023 result + ${M ? 'matched ' : ''}swing → `, [S.names[lp.party], lp.party], ` ${pc(PROJ[lp.party])}${rng(lp.party)}`, ' vs ', [S.names[lp.second], lp.second], ` ${pc(PROJ[lp.second])}${rng(lp.second)}`, `: ${lp.by < 1 ? 'a tie' : leadTxt(lp)}` + (RS_ ? `; ${S.names[lp.party]} leads in ${Math.round(RB.lead_share[lp.party] || 0)}% of ${R.draws} re-samples.` : `, ±${D.moe.toFixed(1)}%.`)]);
    document.getElementById('sf-cards').replaceChildren(...P.map((p) => {
      const c = el('article', 'st-card'); c.style.setProperty('--pc', S.color[p]);
      const top = el('div', 'st-card-top'); top.append(el('span', 'st-pname', S.names[p])); if (p === lp.party) top.append(el('span', 'st-badge', 'LEAD'));
      c.append(top, el('div', 'st-big', pc(PROJ[p])), el('div', 'st-sub', `projected · swing ${S.pp(SW[p])}`), el('div', 'st-sub ka-raw', RS_ ? `range ${pc(RB.proj_lo[p])}–${pc(RB.proj_hi[p])} · re-sample share ${pc(SH[p])}` : `stratified share ${pc(D.strat[p])} · raw ${pc(D.raw_all[p])}`));
      return c;
    }));
    // re-sample section
    document.getElementById('sf-rs-sec').hidden = !RS_;
    if (R && CS) {
      document.querySelector('#sf-rs-sec h2').textContent = 'Community re-sample to population %: then swing';
      document.getElementById('sf-rs-note').textContent = `Every community is taken at its real voter %. Our sample is ${pc(R.plan.find((q) => q.c === 'Vokkaliga').samp)} Vokkaliga but Vokkaligas are only ${pc(R.plan.find((q) => q.c === 'Vokkaliga').pop)} of voters, so we keep a random ${R.plan.find((q) => q.c === 'Vokkaliga').take} of the ${fmtN(R.plan.find((q) => q.c === 'Vokkaliga').have)} Vokkaliga answers. Size is set by the scarcest community (${R.bind}: all ${R.plan.find((q) => q.c === R.bind).have} answers used), giving ${fmtN(R.N)} answers. Uses all ${fmtN(R.ncs)} 2028 answers with community given (age not needed); no answer is used twice. Repeated ${R.draws} times with a fresh random pick; figures are the average, range = middle 90% of draws. Swing basis: ${M ? 'matched only (answered both 2023 and 2028, ≈' + fmtN(R.nm) + ' per draw)' : 'all answers'}.`;
      const qt = document.getElementById('sf-quota');
      const qh = el('tr'); ['Community', 'Voter population %', 'Our sample %', 'Answers received', 'Taken (at population %)', 'Share of answers used'].forEach((h) => qh.append(el('th', '', h)));
      qt.querySelector('thead').replaceChildren(qh);
      const rows = R.plan.map((q) => { const tr = el('tr'); tr.append(el('td', 'seg-name', q.c), el('td', 'ka-pp', pc(q.pop)), el('td', 'ka-sp' + (q.samp > q.pop * 1.5 ? ' neg' : q.samp < q.pop / 1.5 ? ' pos' : ''), pc(q.samp)), el('td', '', fmtN(q.have)), el('td', 'seg-pc', fmtN(q.take)), el('td', '', pc(q.pct_used))); return tr; });
      const ftr = el('tr', 'rs-hl'); ftr.append(el('td', 'seg-name', 'Total'), el('td', '', '100%'), el('td', '', '100%'), el('td', '', fmtN(R.ncs)), el('td', 'seg-pc', fmtN(R.plan.reduce((s, q) => s + q.take, 0))), el('td', '', pc(100 * R.N / R.ncs)));
      qt.querySelector('tbody').replaceChildren(...rows, ftr);
      document.getElementById('sf-qnote').textContent = 'Over-represented communities are cut down at random to their population %; the scarcest community is used in full. Totals can differ by 1 from rounding.';
    } else if (R) {
      document.querySelector('#sf-rs-sec h2').textContent = 'Re-sample to population % (age × community): then swing';
      document.getElementById('sf-qnote').innerHTML = 'Each cell: <b class="ka-pp">respondents drawn</b> of 1,000 (= population %) · <b class="ka-sp">our answers available</b>. Faded = fewer than 5 answers of its own, so that stratum draws from the whole community instead.';
      const own = R.plan.filter((q) => q.source === 'own').length;
      document.getElementById('sf-rs-note').textContent = `We build a new sample of ${fmtN(R.N)} respondents whose age × community mix is exactly the Karnataka voter mix: each stratum gets 1,000 × its population % seats, filled by drawing our real respondents of that stratum at random (with replacement). ${own} of ${R.plan.length} strata have 5+ answers of their own; the other ${R.plan.length - own} draw from the whole community. The draw is repeated ${R.draws} times; figures are the average, the range is the middle 90% of draws. Swing basis: ${M ? 'matched only (people who answered both 2023 and 2028)' : 'all answers'}.`;
      const qt = document.getElementById('sf-quota');
      const qh = el('tr'); qh.append(el('th', '', 'Community ↓ / Age →'), el('th', 'rs-pcol', 'Total')); D.ages.forEach((a) => qh.append(el('th', '', a)));
      qt.querySelector('thead').replaceChildren(qh);
      const tot = (f) => R.plan.filter(f).reduce((s, q) => s + q.need, 0);
      const rows = D.castes.map((c) => {
        const tr = el('tr'); tr.append(el('td', 'seg-name', c));
        const t = el('td', 'rs-pcol sf-cell'); t.append(el('span', 'ka-pp', String(tot((q) => q.c === c))), el('span', 'ka-sp', ` · ${R.plan.filter((q) => q.c === c).reduce((s, q) => s + q.have, 0)}`)); tr.append(t);
        D.ages.forEach((a) => {
          const q = R.plan.find((x) => x.a === a && x.c === c);
          const td = el('td', 'sf-cell' + (q.source === 'own' ? '' : ' sf-thin'));
          td.append(el('span', 'ka-pp', String(q.need)), el('span', 'ka-sp', ` · ${q.have}`));
          td.title = `${a} · ${c}: draw ${q.need} of 1,000; ${q.have} of our answers` + (q.source === 'own' ? ` (each reused ≈${q.reuse}×)` : ': too few, drawn from all ' + c + ' respondents');
          tr.append(td);
        });
        return tr;
      });
      const ftr = el('tr', 'rs-hl'); ftr.append(el('td', 'seg-name', 'Total'), el('td', 'rs-pcol', String(tot(() => true))));
      D.ages.forEach((a) => ftr.append(el('td', '', String(tot((q) => q.a === a)))));
      qt.querySelector('tbody').replaceChildren(...rows, ftr);
    }
    if (R) {
      const base = { BJP: 36.0, INC: 42.88, JDS: 13.3, Others: 7.82 };
      const cr = (lab, f, cls, sc) => { const tr = el('tr', cls || ''); tr.append(el('td', 'seg-name', lab)); P.forEach((p) => { const t = el('td', 'seg-pc' + (sc ? ' ' + S.sc(RB.sw[p]) : ''), f(p)); if (!sc) t.style.color = S.color[p]; tr.append(t); }); return tr; };
      document.querySelector('#sf-rscalc tbody').replaceChildren(
        cr('1. 2028 vote in re-sample', (p) => pc(RB.s28[p])),
        cr('2. 2023 recall in re-sample', (p) => pc(RB.s23[p])),
        cr('3. Swing = 1 − 2', (p) => S.pp(RB.sw[p]), 'rs-hl', true),
        cr('   range (90% of draws)', (p) => `${S.pp(RB.sw_lo[p])} to ${S.pp(RB.sw_hi[p])}`),
        cr('4. 2023 actual result (ECI)', (p) => pc(base[p])),
        cr('5. Projected 2028 = 4 + 3 (scaled to 100%)', (p) => pc(RB.proj[p]), 'rs-proj'),
        cr('   range (90% of draws)', (p) => `${pc(RB.proj_lo[p])}–${pc(RB.proj_hi[p])}`),
      );
      const shares = Object.entries(RB.lead_share).sort((a, b) => b[1] - a[1]).map(([p, v]) => `${S.names[p]} ${Math.round(v)}%`).join(', ');
      document.getElementById('sf-rs-lead').textContent = `Who leads across ${R.draws} re-samples: ${shares}. 2023 recall in the re-sample: BJP ${pc(RB.s23.BJP)}, Congress ${pc(RB.s23.INC)} vs the real 36.0 / 42.9: the projection adds only the swing to the real 2023 result.`;
    }

    // CM adjusted
    if (D.cm_cs) {
      const C = D.cm_cs, K = C.cms.filter((k) => C.rawc[k] > 1), col = (k) => S.cmColor[k] || 'var(--theme-text-3)';
      const top = K.slice().sort((a, b) => C.rs[b] - C.rs[a]);
      const v = C.byc.find((r) => r.g === 'Vokkaliga');
      document.getElementById('sf-cm-note').textContent = `Raw survey: ${fmtN(C.n_cm)} answers, but ${pc(100 * v.n / C.ncs)} of them are Vokkaliga (real voter share ${pc(v.pop)}), so the raw figure leans to Kumaraswamy. Here every community is taken at its real voter %: ${fmtN(C.N)} answers per draw (all ${C.take[C.bind]} ${C.bind} answers used, others picked at random), repeated ${C.draws} times. ${top[0]} stays first at ${pc(C.rs[top[0]])} (first in ${Math.round(C.lead_share[top[0]] || 0)}% of draws), then ${top[1]} ${pc(C.rs[top[1]])}, ${top[2]} ${pc(C.rs[top[2]])}, ${top[3]} ${pc(C.rs[top[3]])}.`;
      document.querySelector('#sf-cmt tbody').replaceChildren(...top.map((k) => {
        const tr = el('tr'); const nm = el('td', 'seg-name', k); nm.style.color = col(k);
        const ch = C.rs[k] - C.raw[k];
        tr.append(nm, el('td', 'seg-pc', pc(C.raw[k])), el('td', '', fmtN(C.rawc[k])), el('td', 'seg-pc', pc(C.rs[k])), el('td', '', `${pc(C.lo[k])}–${pc(C.hi[k])}`), el('td', 'seg-pc ' + S.sc(ch), S.pp(ch)));
        return tr;
      }));
      document.getElementById('sf-cmbars').replaceChildren(...[['Raw survey', C.raw, `${fmtN(C.n_cm)} answers`], ['At population %', C.rs, `${fmtN(C.N)} per draw`]].map(([g, o, sub]) => {
        const row = el('div', 'rs-hrow'); const lab = el('div', 'rs-hlab'); lab.append(el('span', '', g), el('small', '', sub));
        const bar = el('div', 'rs-hbar');
        top.forEach((k) => { const s = el('div', 'rs-seg'); s.style.width = o[k] + '%'; s.style.background = col(k); s.style.color = 'var(--theme-text)'; if (o[k] >= 7) s.textContent = Math.round(o[k]) + '%'; s.title = `${k} ${pc(o[k])}`; bar.append(s); });
        const ld = el('div', 'rs-hlead', top[0].split(' ').pop()); ld.style.color = col(top[0]);
        row.append(lab, bar, ld); return row;
      }));
      const short = { 'H. D. Kumaraswamy': 'HDK', 'B. Y. Vijayendra': 'BYV', 'D.K. Shivakumar': 'DKS', 'Siddaramaiah': 'Siddu', 'R. Ashoka': 'Ashoka' };
      const hr = el('tr'); hr.append(el('th', '', 'Community'), el('th', '', 'Voter %'), el('th', '', 'Answers')); top.forEach((k) => { const th = el('th', '', short[k] || k); th.style.color = col(k); hr.append(th); });
      document.querySelector('#sf-cmc thead').replaceChildren(hr);
      document.querySelector('#sf-cmc tbody').replaceChildren(...C.byc.map((r) => {
        const tr = el('tr'); tr.append(el('td', 'seg-name', r.g + (r.n < 40 ? ' *' : '')), el('td', 'ka-pp', pc(r.pop)), el('td', '', fmtN(r.n)));
        const best = top.reduce((a, b) => (r[b] > r[a] ? b : a));
        top.forEach((k) => { const td = el('td', 'seg-pc', pc(r[k])); if (k === best) { td.style.color = col(k); td.style.fontWeight = '700'; } tr.append(td); });
        return tr;
      }));
    }
    // hierarchy
    const castesSorted = D.castes;
    legendGroups(document.getElementById('sf-leg'), [['Age', Object.entries(AC)], ['Community', [...castesSorted, ...Object.keys(D.notgiven || {}).filter((c) => !castesSorted.includes(c))].map((c) => [c, CC[c] || 'var(--theme-text-3)'])]]);
    document.querySelectorAll('[data-sfh]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.sfh === mode)));
    const trees = document.getElementById('sf-trees'); trees.replaceChildren(); trees.className = 'sf-trees' + (mode === 'sun' || mode === 'tree' ? ' sf-two' : '');
    const draw = mode === 'sun' ? sunburst : mode === 'tree' ? treeChart : icicle;
    document.getElementById('sf-hnote').textContent = mode === 'tree' ? 'Total → age group → community. Age box = share of the total and number of answers. Community = share within that age group, answers in brackets. Line thickness = share. Tap an age group to fold or open it.' : mode === 'sun' ? 'Inner ring = age group, outer ring = community inside that age group. Hover or tap for figures.' : 'Width = share. Top band = age group, lower band = community inside that age group. Hover or tap a block for figures.';
    draw(trees, D, 's', 'Sample: our answers', mode === 'tree' ? `${fmtN(D.n_all)} unique respondents: ${fmtN(D.n_aged)} gave age (used for the strata), ${fmtN(D.n_notgiven)} did not. Tap "Not given" to see their communities.` : `${fmtN(D.n_aged)} respondents who gave age and community`);
    draw(trees, D, 'pop', 'Population: Karnataka voters', '4.55 crore electors · age × community share');
    // grid
    const t = document.getElementById('sf-grid');
    const hr = el('tr'); hr.append(el('th', '', 'Community ↓ / Age →'), el('th', 'rs-pcol', 'All ages')); D.ages.forEach((a) => hr.append(el('th', '', `${a} (${pc(D.age_share[a])})`)));
    t.querySelector('thead').replaceChildren(hr);
    t.querySelector('tbody').replaceChildren(...D.castes.map((c) => {
      const tr = el('tr'); tr.append(el('td', 'seg-name', c));
      const bc = D.by_caste.find((q) => q.g === c); const bl = leadOf(bc);
      const all = el('td', 'rs-pcol sf-cell'); all.append(el('span', 'ka-pp', pc(D.caste_share[c])), el('span', 'ka-sp', ` · ${bc.n}`)); const al = el('span', 'sf-ld', leadTxt(bl)); al.style.color = S.color[bl.party]; all.append(el('br'), al); tr.append(all);
      D.ages.forEach((a) => {
        const x = D.cells.find((q) => q.a === a && q.c === c);
        const td = el('td', 'sf-cell' + (x.n < 5 ? ' sf-thin' : ''));
        const l = leadOf({ BJP: x.pool_BJP, INC: x.pool_INC, JDS: x.pool_JDS });
        td.style.background = `color-mix(in srgb, ${S.color[l.party]} ${Math.min(40, 8 + l.by)}%, transparent)`;
        td.append(el('span', 'ka-pp', pc(x.pop)), el('span', 'ka-sp', ` · ${x.n}`)); const ld = el('span', 'sf-ld', leadTxt(l)); ld.style.color = S.color[l.party]; td.append(el('br'), ld);
        td.title = `${a} · ${c}: population ${pc(x.pop)}, our answers ${x.n} (${pc(x.s)}); BJP ${pc(x.pool_BJP)}, Congress ${pc(x.pool_INC)}, JD(S) ${pc(x.pool_JDS)}`;
        tr.append(td);
      });
      return tr;
    }));
    // final
    legend(document.getElementById('sf-leg2'), P.map((p) => [S.names[p], S.color[p]]));
    const RS = DD.status === 'ok' ? DD.data.overall : null;
    const finals = [
      { g: 'Raw sample', ...D.raw_all, n: D.n_all28, sub: `${fmtN(D.n_all28)} answers` },
      { g: 'Raw, age given', ...D.raw_aged, n: D.n_aged28, sub: `${fmtN(D.n_aged28)} answers` },
      ...(RS ? [{ g: 'Rescaled (caste + age)', BJP: RS.res_BJP, INC: RS.res_INC, JDS: RS.res_JDS, Others: RS.res_Others, sub: 'previous tab' }] : []),
      { g: 'Stratified share', ...D.strat, sub: '45 strata' },
      { g: 'Stratified projection', ...D.proj, sub: '2023 + swing, all answers' },
      { g: 'Stratified projection (matched)', ...D.projm, sub: '2023 + swing, matched' },
      ...(D.resample_c ? [{ g: 'Community re-sample projection', ...D.resample_c.all.proj, sub: '2023 + swing, all answers' }, { g: 'Community re-sample projection (matched)', ...D.resample_c.m.proj, sub: '2023 + swing, matched' }] : []),
      ...(D.resample ? [{ g: 'Age × community re-sample projection', ...D.resample.all.proj, sub: '2023 + swing, all answers' }, { g: 'Age × community re-sample projection (matched)', ...D.resample.m.proj, sub: '2023 + swing, matched' }] : []),
    ];
    const hiG = (RS_ ? (CS ? 'Community re-sample projection' : 'Age × community re-sample projection') : 'Stratified projection') + (M ? ' (matched)' : '');
    hbars(document.getElementById('sf-final'), finals, (r) => r.sub);
    const ft = document.querySelector('#sf-ftable tbody');
    ft.replaceChildren(...finals.map((r, i) => {
      const tr = el('tr', r.g === hiG ? 'rs-proj' : r.g === 'Stratified share' ? 'rs-hl' : '');
      tr.append(el('td', 'seg-name', r.g), el('td', '', r.sub));
      P.forEach((p) => { const td = el('td', 'seg-pc', pc(r[p])); td.style.color = S.color[p]; tr.append(td); });
      const l = leadOf(r); const ld = el('td', 'seg-lead', leadTxt(l)); ld.style.color = l.by < 0.5 ? 'var(--theme-text)' : S.color[l.party]; tr.append(ld);
      return tr;
    }));
    document.getElementById('sf-note').textContent = `Stratified recall of the 2023 vote: BJP ${pc(D.strat23.BJP)}, Congress ${pc(D.strat23.INC)}, JD(S) ${pc(D.strat23.JDS)}: against the real 36.0 / 42.9 / 13.3. The sample still leans BJP inside each stratum, so the stratified share overstates BJP; the projection uses only the change since 2023. ${D.filled} of ${D.cells_total} strata have answers (${D.thin} with fewer than 5). Effective sample ≈ ${fmtN(Math.round(D.neff))}, margin of error ±${D.moe.toFixed(1)}%.`;
    {
      const base = { BJP: 36.0, INC: 42.88, JDS: 13.3, Others: 7.82 };
      const s28 = RS_ ? RB.s28 : M ? D.sm28 : D.strat, s23 = RS_ ? RB.s23 : M ? D.sm23 : D.strat23;
      document.querySelector('#sf-sw-sec h2').textContent = RS_ ? (CS ? 'Swing 2023 → 2028 (community re-sample)' : 'Swing 2023 → 2028 (age × community re-sample)') : 'Swing 2023 → 2028 (pooled strata)';
      document.getElementById('sf-sw-note').textContent = (RS_ ? (CS ? `Community re-sample: ${fmtN(R.N)} answers with every community at its population %, averaged over ${R.draws} draws. ` : `Re-sampled: each age group / community counted at its population share of the ${fmtN(R.N)}-person re-sample, averaged over ${R.draws} draws. `) : '') + (M
        ? `Matched only: just the ${RS_ && CS ? '≈' + fmtN(R.nm) + ' re-sampled respondents per draw' : fmtN(D.n_matched_aged) + ' respondents (who gave age)'} that answered both the 2023 and 2028 questions, so every swing is a real change of vote by the same people.`
        : `All answers: everyone who answered the 2028 question vs everyone who answered the 2023 question (${RS_ && CS ? '≈' + fmtN(R.N) + ' re-sampled answers per draw' : fmtN(D.n_aged) + ' respondents who gave age'}). People who skipped the 2023 question still count in the 2028 side.`);
      const cr = (lab, f, cls) => { const tr = el('tr', cls || ''); tr.append(el('td', 'seg-name', lab)); P.forEach((p) => { const t = el('td', 'seg-pc', f(p)); t.style.color = S.color[p]; tr.append(t); }); return tr; };
      const swc = (v) => { return S.pp(v); };
      const sr = cr('3. Swing = 1 − 2', (p) => swc(SW[p]), 'rs-hl');
      sr.querySelectorAll('td.seg-pc').forEach((t, i) => { t.className = 'seg-pc ' + S.sc(SW[P[i]]); t.style.color = ''; });
      document.querySelector('#sf-swcalc tbody').replaceChildren(
        cr(RS_ ? '1. 2028 vote, re-sample' : '1. 2028 vote, stratified', (p) => pc(s28[p])),
        cr(RS_ ? '2. 2023 recall, re-sample' : '2. 2023 recall, stratified', (p) => pc(s23[p])),
        sr,
        cr('4. 2023 actual result (ECI)', (p) => pc(base[p])),
        cr('5. Projected 2028 = 4 + 3 (scaled to 100%)', (p) => pc(PROJ[p]), 'rs-proj'),
      );
      const swRows = (tid, rows) => document.querySelector('#' + tid + ' tbody').replaceChildren(...rows.map((r) => {
        const n = RS_ ? r.need : M ? r.nm : r.n; const tr = el('tr'); tr.append(el('td', 'seg-name', r.g + (n < 40 ? ' *' : '')), el('td', '', fmtN(n)));
        P.forEach((p) => { const v = RS_ ? r[p] : r[swk + p]; tr.append(el('td', 'seg-pc ' + S.sc(v), S.pp(v))); });
        return tr;
      }));
      swRows('sf-swage', RS_ ? RB.by_age : D.by_age); swRows('sf-swcaste', RS_ ? RB.by_caste : D.by_caste);
      document.querySelectorAll('#sf-swage thead th:nth-child(2), #sf-swcaste thead th:nth-child(2)').forEach((th) => { th.textContent = RS_ ? 'In re-sample' : 'Answers'; });
    }
    hbars(document.getElementById('sf-byage'), D.by_age, (r) => `${pc(r.pop)} of voters · ${r.n} answers`);
    hbars(document.getElementById('sf-bycaste'), D.by_caste, (r) => `${pc(r.pop)} of voters · ${r.n} with age`);
  }
  window.STRAT = { render };
  dash.onData(() => render());
  // same age → community tree, drawn again under the Swing tracker's Data summary
  window.__kaAgeTree = () => {
    const holder = document.getElementById('ds-age-trees'); if (!holder || !holder.offsetParent) return false;
    const X = dash.data('strat'); if (!X || X.status !== 'ok') return false;
    const D = X.data;
    legendGroups(document.getElementById('ds-age-leg'), [['Age', Object.entries(AC)], ['Community', [...D.castes, ...Object.keys(D.notgiven || {}).filter((c) => !D.castes.includes(c))].map((c) => [c, CC[c] || 'var(--theme-text-3)'])]]);
    holder.replaceChildren();
    treeChart(holder, D, 's', 'Sample: our answers', `${fmtN(D.n_all)} unique respondents: ${fmtN(D.n_aged)} gave age, ${fmtN(D.n_notgiven)} did not`);
    treeChart(holder, D, 'pop', 'Population: Karnataka voters', '4.55 crore electors · age × community share');
    return true;
  };
  {
    let lastW = 0;
    const tryAge = () => { const h = document.getElementById('ds-age-trees'); if (!h) return; const w = h.clientWidth; if (w && w !== lastW && window.__kaAgeTree()) lastW = w; };
    const iv = setInterval(() => { tryAge(); if (lastW) clearInterval(iv); }, 400);
    window.addEventListener('resize', () => { lastW = 0; tryAge(); });
    document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('[data-view], #ds-age-trees')) setTimeout(() => { lastW = 0; tryAge(); }, 60); });
  }
})();


(() => {
  const root = document.getElementById('st-root');
  const tabs = [...document.querySelectorAll('.vw-tab')];
  tabs.forEach((t) => t.addEventListener('click', () => {
    const v = t.dataset.view;
    const p = { view: v };
    if (v !== 'live' && String(dash.params().era || '2328') !== '2328') p.era = '2328';
    root.dataset.view = v; // show the page first so its charts measure their real width when redrawn
    dash.setParams(p); dash.setLink(t.id);
  }));
  dash.onData(() => {
    const v = String(dash.params().view || 'data');
    root.dataset.view = v;
    tabs.forEach((t) => t.setAttribute('aria-selected', String(t.dataset.view === v)));
  });
})();


(() => {
  const C = window.ST.color;
  const dots = [...document.querySelectorAll('.lv-dots i')];
  dots.forEach((d) => d.style.setProperty('--lc', C[d.dataset.p]));
  // each light blinks on its own random rhythm, re-shuffled after every cycle so they appear and vanish unpredictably
  const place = (d) => { d.style.left = (4 + Math.random() * 92).toFixed(1) + '%'; d.style.top = (12 + Math.random() * 76).toFixed(1) + '%'; };
  const shuffle = (d) => { d.style.animationDuration = (1.0 + Math.random() * 2.0).toFixed(2) + 's'; d.style.animationDelay = (Math.random() * 1.5).toFixed(2) + 's'; place(d); };
  // each light pops up at a random spot in the tab, fades, and comes back somewhere else
  dots.forEach((d) => { shuffle(d); d.addEventListener('animationiteration', () => { place(d); if (Math.random() < 0.4) { d.style.animation = 'none'; void d.offsetWidth; d.style.animation = ''; shuffle(d); } }); });
})();


{
  // Stratified page sits under the Swing tracker: a third page tab, added after the view-tab handlers are bound
  const nav = document.getElementById('view-tabs');
  if (nav && !document.getElementById('view-strat')) {
    const b = document.createElement('button'); b.className = 'vw-tab'; b.type = 'button'; b.id = 'view-strat'; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', 'false'); b.textContent = 'Stratified';
    b.addEventListener('click', (e) => { e.stopPropagation(); if (window.setTop) window.setTop('strat'); window.scrollTo(0, 0); });
    nav.appendChild(b);
  }
  document.querySelectorAll('.sf-go').forEach((b) => b.addEventListener('click', () => { if (window.setTop) window.setTop('swing'); try { dash.setParams({ view: b.dataset.go }); } catch (e) {} const t = document.getElementById('view-' + b.dataset.go); if (t) t.click(); window.scrollTo(0, 0); }));
}

}
