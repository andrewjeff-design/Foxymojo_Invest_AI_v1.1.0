"use client";

import { useEffect, useMemo, useState } from "react";
import {
  DEMO_DATA,
  FeedStatus,
  formatMove,
  formatPrice,
  Market,
  ResearchFeed,
  ResearchInstrument,
  syntheticFeed,
} from "./research-data";

type View = "discover" | "watchlist" | "coach" | "lab" | "system";
type Modal = "scoring" | "connection" | "upgrade" | null;
type CoachPrompt = "score" | "change" | "risk" | "sources";
type TimeRange = "1M" | "3M" | "6M";

const WATCHLIST_KEY = "foxymojo-invest-ai-watchlist-v2";

const VIEW_META: Record<View, { label: string; icon: string }> = {
  discover: { label: "Discover", icon: "D" },
  watchlist: { label: "Watchlist", icon: "W" },
  coach: { label: "AI Coach", icon: "A" },
  lab: { label: "Model Lab", icon: "M" },
  system: { label: "System", icon: "S" },
};

function formatTime(value: string | null) {
  if (!value) return "No live timestamp";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Timestamp unavailable";
  return date.toLocaleString([], { day: "2-digit", hour: "2-digit", minute: "2-digit", month: "short" });
}

function StatusDot({ status }: { status: FeedStatus }) {
  return <span className={`status-dot status-${status}`} aria-hidden="true" />;
}

function MiniChart({ instrument }: { instrument: ResearchInstrument }) {
  const values = instrument.history.slice(-32).map((point) => point.close);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const points = values.map((value, index) => {
    const x = (index / Math.max(values.length - 1, 1)) * 108;
    const y = 34 - ((value - min) / Math.max(max - min, 0.0001)) * 27;
    return `${x},${y}`;
  }).join(" ");
  return (
    <svg className="mini-chart" viewBox="0 0 108 38" role="img" aria-label={`${instrument.ticker} recent research trend`}>
      <path d="M0 35H108" />
      <polyline className={instrument.changePercent < 0 ? "negative-line" : "positive-line"} points={points} />
    </svg>
  );
}

function ResearchChart({ instrument, range }: { instrument: ResearchInstrument; range: TimeRange }) {
  const sessions = range === "1M" ? 22 : range === "3M" ? 66 : 130;
  const data = instrument.history.slice(-sessions);
  const values = data.map((point) => point.close);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const points = values.map((value, index) => {
    const x = 10 + (index / Math.max(values.length - 1, 1)) * 480;
    const y = 150 - ((value - min) / Math.max(max - min, 0.0001)) * 115;
    return `${x},${y}`;
  }).join(" ");
  const first = values[0] ?? instrument.lastPrice;
  const periodMove = first > 0 ? ((instrument.lastPrice / first) - 1) * 100 : 0;
  return (
    <div className="research-chart-wrap">
      <div className="chart-summary">
        <div><span>{range} movement</span><strong className={periodMove < 0 ? "negative" : "positive"}>{formatMove(periodMove)}</strong></div>
        <div><span>Range</span><strong>{formatPrice({ ...instrument, lastPrice: min })} – {formatPrice({ ...instrument, lastPrice: max })}</strong></div>
      </div>
      <svg className="research-chart" viewBox="0 0 500 170" role="img" aria-label={`${instrument.ticker} ${range} adjusted daily closing-price chart`}>
        <defs>
          <linearGradient id="chart-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#05a9b8" stopOpacity=".24" />
            <stop offset="1" stopColor="#05a9b8" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path className="chart-grid" d="M10 35H490M10 92H490M10 150H490" />
        <polygon className="chart-area" points={`10,155 ${points} 490,155`} />
        <polyline className="chart-line" points={points} />
      </svg>
      <div className="chart-caption"><span>{data[0]?.date ?? "History unavailable"}</span><span>Forward-adjusted daily close</span><span>{data[data.length - 1]?.date ?? ""}</span></div>
    </div>
  );
}

function InfoModal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <section className="info-modal" role="dialog" aria-modal="true" aria-label={title} onMouseDown={(event) => event.stopPropagation()}>
        <header><div><span className="eyebrow">FOXYMOJO INVEST AI</span><h2>{title}</h2></div><button type="button" aria-label="Close" onClick={onClose}>×</button></header>
        <div className="modal-body">{children}</div>
      </section>
    </div>
  );
}

function ScoreRing({ score }: { score: number }) {
  return <div className="score-ring" style={{ "--score-angle": `${score * 3.6}deg` } as React.CSSProperties}><strong>{score}</strong><span>/100</span></div>;
}

export default function Home() {
  const [view, setView] = useState<View>("discover");
  const [market, setMarket] = useState<Market>("MY");
  const [selectedCode, setSelectedCode] = useState("MY.5347");
  const [feeds, setFeeds] = useState<Record<Market, ResearchFeed>>({
    MY: syntheticFeed("MY", "checking", "Checking the secured research bridge."),
    US: syntheticFeed("US", "checking", "Checking the secured research bridge."),
  });
  const [query, setQuery] = useState("");
  const [risk, setRisk] = useState("All risks");
  const [sector, setSector] = useState("All sectors");
  const [minimumScore, setMinimumScore] = useState(0);
  const [advanced, setAdvanced] = useState(false);
  const [watchlist, setWatchlist] = useState<string[]>(["MY.1155"]);
  const [watchlistReady, setWatchlistReady] = useState(false);
  const [watchlistMode, setWatchlistMode] = useState<"local" | "account">("local");
  const [entitlement, setEntitlement] = useState({ authenticated: false, plan: "explorer", pro: false });
  const [range, setRange] = useState<TimeRange>("3M");
  const [coachPrompt, setCoachPrompt] = useState<CoachPrompt>("score");
  const [modal, setModal] = useState<Modal>(null);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    let active = true;
    async function restoreMemberState() {
      try {
        const saved = window.localStorage.getItem(WATCHLIST_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.every((item) => typeof item === "string")) setWatchlist(parsed);
        }
      } catch {
        // Device-local persistence is optional.
      }
      try {
        const entitlementResponse = await fetch("/api/entitlement", { cache: "no-store" });
        if (entitlementResponse.ok && active) setEntitlement(await entitlementResponse.json());
        const watchlistResponse = await fetch("/api/watchlist", { cache: "no-store" });
        if (watchlistResponse.ok && active) {
          const payload = await watchlistResponse.json() as { symbols?: string[] };
          if (Array.isArray(payload.symbols)) setWatchlist(payload.symbols);
          setWatchlistMode("account");
        }
      } catch {
        // Anonymous and unconfigured deployments stay device-local.
      } finally {
        if (active) setWatchlistReady(true);
      }
    }
    restoreMemberState();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!watchlistReady) return;
    try { window.localStorage.setItem(WATCHLIST_KEY, JSON.stringify(watchlist)); } catch { /* keep the session usable */ }
    if (watchlistMode !== "account") return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      fetch("/api/watchlist", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ symbols: watchlist }), signal: controller.signal }).catch(() => undefined);
    }, 250);
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [watchlist, watchlistMode, watchlistReady]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    async function loadResearch() {
      setFeeds((current) => ({ ...current, [market]: { ...current[market], status: "checking", message: "Refreshing the secured research bridge." } }));
      try {
        const response = await fetch(`/api/research?market=${market}`, { cache: "no-store", signal: controller.signal });
        const payload = (await response.json()) as Partial<ResearchFeed> & { message?: string };
        if (!active) return;
        if (response.ok && payload.status === "connected" && Array.isArray(payload.instruments)) {
          const feed: ResearchFeed = {
            dataCompleteness: payload.dataCompleteness ?? "partial",
            instruments: payload.instruments,
            market,
            message: "Live quotes and adjusted daily history are connected through the secured Moomoo bridge.",
            modelVersion: payload.modelVersion ?? "Market-data baseline v1.0",
            provider: payload.provider ?? "Moomoo OpenAPI",
            receivedAt: payload.receivedAt ?? new Date().toISOString(),
            status: "connected",
            warnings: payload.warnings ?? [],
          };
          setFeeds((current) => ({ ...current, [market]: feed }));
          setSelectedCode((current) => current.startsWith(`${market}.`) ? current : feed.instruments[0].code);
          return;
        }
        const status: FeedStatus = payload.status === "unconfigured" ? "unconfigured" : "unavailable";
        setFeeds((current) => ({ ...current, [market]: syntheticFeed(market, status, payload.message ?? "The bridge is unavailable.") }));
      } catch (error) {
        if (!active || (error instanceof DOMException && error.name === "AbortError")) return;
        setFeeds((current) => ({ ...current, [market]: syntheticFeed(market, "unavailable", "The Moomoo research bridge could not be reached.") }));
      }
    }
    loadResearch();
    const timer = window.setInterval(loadResearch, 60_000);
    return () => { active = false; controller.abort(); window.clearInterval(timer); };
  }, [market, refresh]);

  const feed = feeds[market];
  const instruments = feed.instruments;
  const selected = instruments.find((item) => item.code === selectedCode) ?? instruments[0];
  const sectors = useMemo(() => Array.from(new Set(instruments.map((item) => item.sector))).sort(), [instruments]);
  const filtered = useMemo(() => instruments.filter((item) => {
    const needle = query.trim().toLowerCase();
    return (!needle || `${item.ticker} ${item.name} ${item.sector}`.toLowerCase().includes(needle)) &&
      (risk === "All risks" || item.risk === risk) &&
      (sector === "All sectors" || item.sector === sector) &&
      item.score >= minimumScore;
  }), [instruments, minimumScore, query, risk, sector]);
  const allInstruments = useMemo(() => ([...feeds.MY.instruments, ...feeds.US.instruments]), [feeds]);
  const watched = allInstruments.filter((item) => watchlist.includes(item.code));
  const positiveSignals = instruments.filter((item) => item.score >= 80).length;

  function switchMarket(next: Market) {
    setMarket(next);
    setSelectedCode(feeds[next].instruments[0]?.code ?? DEMO_DATA[next][0].code);
    setQuery(""); setRisk("All risks"); setSector("All sectors"); setMinimumScore(0); setRange("3M");
  }

  function toggleWatch(code: string) {
    setWatchlist((current) => current.includes(code) ? current.filter((item) => item !== code) : [...current, code]);
  }

  function openInstrument(instrument: ResearchInstrument) {
    const nextMarket = instrument.code.startsWith("MY.") ? "MY" : "US";
    setMarket(nextMarket); setSelectedCode(instrument.code); setView("discover");
  }

  function selectView(next: View) {
    if ((next === "coach" || next === "lab") && !entitlement.pro) {
      setModal("upgrade");
      return;
    }
    setView(next);
  }

  const coachAnswer = coachPrompt === "score"
    ? `${selected.ticker} is ranked ${selected.score}/100 (${selected.band.toLowerCase()}). ${selected.summary}`
    : coachPrompt === "change"
      ? selected.changed
      : coachPrompt === "risk"
        ? `${selected.risks.join("; ")}. These are review prompts, not forecasts.`
        : `Three factors use ${feed.status === "connected" ? "Moomoo adjusted history" : "synthetic demonstration history"}. Fundamental quality and catalyst inputs remain clearly labelled curated baselines until licensed feeds are connected.`;

  return (
    <div className="app-shell">
      <aside className="sidebar" aria-label="Primary navigation">
        <button className="brand" type="button" onClick={() => setView("discover")} aria-label="Foxymojo Invest AI home"><span>FOXYMOJO</span><strong>INVEST AI</strong><small>Research intelligence</small></button>
        <nav>
          {(Object.keys(VIEW_META) as View[]).map((key) => (
            <button className={`nav-item ${view === key ? "active" : ""}`} key={key} onClick={() => selectView(key)} type="button">
              <span className="nav-icon">{VIEW_META[key].icon}</span>{VIEW_META[key].label}
              {key === "watchlist" && <small>{watchlist.length}</small>}
              {(key === "coach" || key === "lab") && <em>{entitlement.pro ? "Pro" : "Locked"}</em>}
            </button>
          ))}
        </nav>
        <div className="scope-card"><span>RESEARCH SCOPE</span><strong>MY + U.S. equities</strong><p>Quotes, history and explainable ranking. Transaction features are excluded.</p><a href="/pricing">View plans →</a></div>
        <a className="profile-chip" href={entitlement.authenticated ? "/account" : "/login"}><span className="avatar">{entitlement.authenticated ? "ME" : "IN"}</span><span><strong>{entitlement.authenticated ? `${entitlement.plan.toUpperCase()} member` : "Member sign in"}</strong><small>{watchlistMode === "account" ? "Watchlist synced" : "Device-local watchlist"}</small></span><b>•••</b></a>
      </aside>

      <main className="workspace">
        <header className="topbar">
          <div className="market-switcher" aria-label="Select market">
            <button className={market === "MY" ? "active" : ""} type="button" onClick={() => switchMarket("MY")}><span>MY</span> Malaysia</button>
            <button className={market === "US" ? "active" : ""} type="button" onClick={() => switchMarket("US")}><span>US</span> United States</button>
          </div>
          <button className="connection-button" type="button" onClick={() => setModal("connection")}><StatusDot status={feed.status} /><span>{feed.status === "connected" ? "Moomoo connected" : feed.status === "checking" ? "Checking bridge" : "Research fallback"}<small>{feed.status === "connected" ? formatTime(feed.receivedAt) : "OpenD setup required"}</small></span></button>
          <button className="refresh-button" type="button" aria-label="Refresh research data" onClick={() => setRefresh((value) => value + 1)}>↻</button>
        </header>

        <div className="content-wrap">
          {view === "discover" && <>
            <section className="page-hero">
              <div><span className="eyebrow">LIVE-READY RESEARCH WORKSPACE</span><h1>Find the signal.<br />See the evidence.</h1><p>Ranked opportunities for Malaysia and U.S. markets, with every score separated into visible factors and data sources.</p></div>
              <button className="mode-pill" type="button" onClick={() => setModal("scoring")}><span /> Beginner mode <b>How it works →</b></button>
            </section>

            <section className="pulse-grid" aria-label="Research overview">
              <article className="pulse-main"><span>MARKET PULSE</span><strong>{market === "MY" ? "Bursa Malaysia" : "U.S. equities"}</strong><p>{feed.status === "connected" ? "Live Moomoo snapshots with partial-data scores" : "Verified synthetic fallback while OpenD is offline"}</p></article>
              <article><span>POSITIVE SIGNALS</span><strong>{positiveSignals}</strong><p>Scores at 80 or above</p></article>
              <article><span>RESEARCH UNIVERSE</span><strong>{instruments.length}</strong><p>Approved {market} instruments</p></article>
              <article><span>MODEL</span><strong>v1.0</strong><p>{feed.modelVersion}</p></article>
            </section>

            <section className="research-section">
              <header className="section-heading"><div><span className="eyebrow">RANKED RESEARCH</span><h2>Opportunity shortlist</h2><p>Research priority—not a return prediction or instruction.</p></div><button className="text-button" type="button" onClick={() => setModal("scoring")}>Review methodology →</button></header>
              <div className="filters">
                <label className="search-box"><span>⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search ticker, company or sector" /></label>
                <select value={risk} onChange={(event) => setRisk(event.target.value)} aria-label="Risk filter"><option>All risks</option><option>Lower</option><option>Moderate</option><option>Elevated</option></select>
                <button className="filter-button" type="button" onClick={() => setAdvanced((value) => !value)} aria-expanded={advanced}>More filters <span>{Number(sector !== "All sectors") + Number(minimumScore > 0)}</span></button>
              </div>
              {advanced && <div className="advanced-filters">
                <label><span>Sector</span><select value={sector} onChange={(event) => setSector(event.target.value)}><option>All sectors</option>{sectors.map((item) => <option key={item}>{item}</option>)}</select></label>
                <label><span>Minimum score</span><select value={minimumScore} onChange={(event) => setMinimumScore(Number(event.target.value))}><option value="0">Any score</option><option value="70">70+</option><option value="80">80+</option><option value="85">85+</option></select></label>
                <button type="button" onClick={() => { setRisk("All risks"); setSector("All sectors"); setMinimumScore(0); }}>Clear filters</button>
              </div>}

              <div className="research-layout">
                <div className="opportunity-list">
                  <div className="list-header"><span>Company</span><span>Price & trend</span><span>Risk</span><span>Score</span><span /></div>
                  {filtered.map((instrument) => {
                    const active = selected.code === instrument.code;
                    const saved = watchlist.includes(instrument.code);
                    return <article className={`opportunity-row ${active ? "selected" : ""}`} key={instrument.code} onClick={() => setSelectedCode(instrument.code)}>
                      <button className="company-cell" type="button" onClick={() => setSelectedCode(instrument.code)}><span className="ticker-mark">{instrument.ticker.slice(0, 2)}</span><span><strong>{instrument.ticker}</strong><small>{instrument.name}</small><em>{instrument.sector}</em></span></button>
                      <div className="trend-cell"><MiniChart instrument={instrument} /><span>{formatPrice(instrument)} <strong className={instrument.changePercent < 0 ? "negative" : "positive"}>{formatMove(instrument.changePercent)}</strong></span><small>{feed.status === "connected" ? "Moomoo snapshot" : "Synthetic price"}</small></div>
                      <span className={`risk-badge risk-${instrument.risk.toLowerCase()}`}>{instrument.risk}</span>
                      <div className="score-cell"><strong>{instrument.score}</strong><span>/100</span><small>{instrument.band}</small></div>
                      <button className={`watch-button ${saved ? "saved" : ""}`} type="button" aria-label={`${saved ? "Remove" : "Add"} ${instrument.ticker} ${saved ? "from" : "to"} watchlist`} onClick={(event) => { event.stopPropagation(); toggleWatch(instrument.code); }}>{saved ? "★" : "☆"}</button>
                    </article>;
                  })}
                  {filtered.length === 0 && <div className="empty-state"><strong>No matching research</strong><p>Clear a filter or try another company.</p></div>}
                </div>

                <aside className="detail-panel" aria-label={`${selected.ticker} research detail`}>
                  <div className="detail-title"><div><span className="eyebrow">TRANSPARENT RESEARCH</span><h2>{selected.ticker}</h2><p>{selected.name} · {selected.exchange}</p></div><ScoreRing score={selected.score} /></div>
                  <div className="price-line"><strong>{formatPrice(selected)}</strong><span className={selected.changePercent < 0 ? "negative" : "positive"}>{formatMove(selected.changePercent)}</span><small>{selected.marketState.replaceAll("_", " ")}</small></div>
                  <div className="range-tabs" aria-label="Chart range">{(["1M", "3M", "6M"] as TimeRange[]).map((item) => <button className={range === item ? "active" : ""} key={item} type="button" onClick={() => setRange(item)}>{item}</button>)}</div>
                  <ResearchChart instrument={selected} range={range} />
                  <p className="plain-summary">{selected.summary}</p>
                  <div className="factor-list">{selected.factors.map((factor) => <div className="factor" key={factor.label}><div><span>{factor.label}<small>{factor.source}</small></span><strong>{factor.score}/{factor.max}</strong></div><div><i style={{ width: `${(factor.score / factor.max) * 100}%` }} /></div></div>)}</div>
                  <details open><summary>What changed?</summary><p>{selected.changed}</p></details>
                  <details><summary>What could invalidate this?</summary><p>{selected.invalidates}</p></details>
                  <details><summary>Key review risks</summary><ul>{selected.risks.map((item) => <li key={item}>{item}</li>)}</ul></details>
                  <div className="detail-metrics"><div><span>20-session</span><strong className={selected.metrics.return20 < 0 ? "negative" : "positive"}>{formatMove(selected.metrics.return20)}</strong></div><div><span>Volatility</span><strong>{selected.metrics.annualisedVolatility.toFixed(1)}%</strong></div><div><span>Max drawdown</span><strong>−{selected.metrics.maxDrawdown.toFixed(1)}%</strong></div></div>
                  <button className="primary-button" type="button" onClick={() => toggleWatch(selected.code)}>{watchlist.includes(selected.code) ? "Remove from watchlist" : "Add to watchlist"} <span>→</span></button>
                </aside>
              </div>
            </section>
          </>}

          {view === "watchlist" && <section className="view-page">
            <header className="view-hero"><div><span className="eyebrow">WATCHLIST</span><h1>Your research library.</h1><p>Keep evidence you want to revisit across Malaysia and U.S. markets.</p></div><button className="secondary-button" type="button" onClick={() => setView("discover")}>Explore companies</button></header>
            {watched.length ? <div className="watch-grid">{watched.map((instrument) => <article className="watch-card" key={instrument.code}><header><span className="ticker-mark">{instrument.ticker.slice(0, 2)}</span><div><strong>{instrument.ticker}</strong><small>{instrument.exchange} · {instrument.sector}</small></div><button className="watch-button saved" type="button" onClick={() => toggleWatch(instrument.code)}>★</button></header><h2>{instrument.name}</h2><MiniChart instrument={instrument} /><div className="watch-stat"><div><span>Research score</span><strong>{instrument.score}<small>/100</small></strong></div><span className={`risk-badge risk-${instrument.risk.toLowerCase()}`}>{instrument.risk}</span></div><p>{instrument.summary}</p><button className="card-link" type="button" onClick={() => openInstrument(instrument)}>Open research →</button></article>)}</div> : <div className="empty-large"><span>☆</span><h2>No saved companies yet</h2><p>Add a company from Discover to create your cross-market research list.</p><button className="primary-button compact" type="button" onClick={() => setView("discover")}>Go to Discover</button></div>}
          </section>}

          {view === "coach" && <section className="view-page">
            <header className="view-hero"><div><span className="eyebrow">GUIDED AI COACH</span><h1>Turn factors into plain English.</h1><p>Structured explanations use the selected company’s visible evidence and source labels.</p></div><span className="source-pill">No buy or sell instructions</span></header>
            <div className="coach-layout">
              <article className="view-card coach-card"><label><span>Company to explain</span><select value={selected.code} onChange={(event) => { const match = allInstruments.find((item) => item.code === event.target.value); if (match) openInstrument(match); setView("coach"); }}>{allInstruments.map((item) => <option key={item.code} value={item.code}>{item.ticker} · {item.name}</option>)}</select></label><div className="prompt-row"><button className={coachPrompt === "score" ? "active" : ""} onClick={() => setCoachPrompt("score")} type="button">Explain the score</button><button className={coachPrompt === "change" ? "active" : ""} onClick={() => setCoachPrompt("change")} type="button">What changed?</button><button className={coachPrompt === "risk" ? "active" : ""} onClick={() => setCoachPrompt("risk")} type="button">Review the risks</button><button className={coachPrompt === "sources" ? "active" : ""} onClick={() => setCoachPrompt("sources")} type="button">Which data is live?</button></div><div className="coach-answer"><span className="coach-avatar">AI</span><div><span>Evidence-guided answer</span><p>{coachAnswer}</p></div></div><div className="coach-guardrail"><strong>Coach boundary</strong><p>Explains observable research evidence. It does not know personal finances, predict returns or instruct transactions.</p></div></article>
              <aside className="view-card coach-context"><div className="detail-title"><div><span className="eyebrow">SOURCE CONTEXT</span><h2>{selected.ticker}</h2><p>{selected.modelVersion}</p></div><ScoreRing score={selected.score} /></div><div className="factor-list compact-list">{selected.factors.map((factor) => <div className="factor" key={factor.label}><div><span>{factor.label}<small>{factor.source}</small></span><strong>{factor.score}/{factor.max}</strong></div><div><i style={{ width: `${(factor.score / factor.max) * 100}%` }} /></div></div>)}</div><button className="secondary-button full" type="button" onClick={() => setView("discover")}>Open full research</button></aside>
            </div>
          </section>}

          {view === "lab" && <section className="view-page">
            <header className="view-hero"><div><span className="eyebrow">MODEL LAB</span><h1>Challenge the model before trusting it.</h1><p>Inspect coverage, factor provenance and stability without presenting historical results as guaranteed outcomes.</p></div><button className="secondary-button" type="button" onClick={() => setModal("scoring")}>Open methodology</button></header>
            <div className="metric-grid"><article><span>Approved universe</span><strong>8</strong><small>4 MY · 4 U.S.</small></article><article><span>Live-derived factors</span><strong>3 / 5</strong><small>When Moomoo is connected</small></article><article><span>Lookback</span><strong>120</strong><small>Adjusted daily sessions</small></article><article><span>Order endpoints</span><strong>0</strong><small>Research-only boundary</small></article></div>
            <div className="lab-grid"><article className="view-card"><div className="section-heading"><div><h2>Factor provenance</h2><p>Every point has a declared source.</p></div><span className="source-pill">Baseline v1.0</span></div><div className="provenance-list"><div><span>Technical momentum</span><strong>Moomoo history</strong><i className="live" /></div><div><span>Volume / participation</span><strong>Moomoo history</strong><i className="live" /></div><div><span>Risk resilience</span><strong>Moomoo history</strong><i className="live" /></div><div><span>Fundamental quality</span><strong>Curated baseline</strong><i /></div><div><span>Catalysts & sentiment</span><strong>Curated baseline</strong><i /></div></div></article><article className="view-card"><div className="section-heading"><div><h2>Production gates</h2><p>What remains before public performance claims.</p></div></div><ul className="gate-list"><li className="done"><span>✓</span><div><strong>Deterministic scoring</strong><p>Same inputs produce the same output.</p></div></li><li className="done"><span>✓</span><div><strong>Source-level explainability</strong><p>Live and curated factors are separated.</p></div></li><li><span>3</span><div><strong>Licensed fundamentals and news</strong><p>Needed to replace curated baselines.</p></div></li><li><span>4</span><div><strong>Independent methodology review</strong><p>Required before publishing performance claims.</p></div></li></ul></article></div>
          </section>}

          {view === "system" && <section className="view-page">
            <header className="view-hero"><div><span className="eyebrow">SYSTEM STATUS</span><h1>Know exactly what is connected.</h1><p>The public website never talks directly to OpenD. All responses pass through a fixed, read-only research bridge.</p></div><button className="secondary-button" type="button" onClick={() => setRefresh((value) => value + 1)}>Refresh checks</button></header>
            <div className="system-layout"><article className="view-card"><div className="section-heading"><div><h2>Connection map</h2><p>Current status for the {market} research path.</p></div><span className={`source-pill pill-${feed.status}`}>{feed.status}</span></div><div className="system-list"><div><StatusDot status="connected" /><span><strong>Research interface</strong><small>Filters, charts, explanations and watchlist</small></span><em>Working</em></div><div><StatusDot status={feed.status} /><span><strong>Protected website route</strong><small>Validates market and approved instruments</small></span><em>{feed.status === "connected" ? "Connected" : "Fallback"}</em></div><div><StatusDot status={feed.status} /><span><strong>Moomoo Python bridge</strong><small>Quotes, market state and adjusted history only</small></span><em>{feed.status === "connected" ? "Connected" : "Awaiting OpenD"}</em></div><div><StatusDot status="unavailable" /><span><strong>Account and order access</strong><small>Not imported or exposed by the service</small></span><em>Disabled</em></div></div></article><aside className="view-card"><span className="eyebrow">CURRENT RESPONSE</span><h2>{feed.status === "connected" ? "Live research data" : "Synthetic research fallback"}</h2><p className="system-message">{feed.message}</p><dl><div><dt>Provider</dt><dd>{feed.provider ?? "None connected"}</dd></div><div><dt>Updated</dt><dd>{formatTime(feed.receivedAt)}</dd></div><div><dt>Model</dt><dd>{feed.modelVersion}</dd></div><div><dt>Completeness</dt><dd>{feed.dataCompleteness}</dd></div></dl>{feed.warnings.length > 0 && <div className="warning-box"><strong>Data warnings</strong>{feed.warnings.map((warning) => <p key={warning}>{warning}</p>)}</div>}</aside></div>
          </section>}

          <footer className="site-disclaimer"><strong>Research, not advice.</strong><span>{feed.status === "connected" ? "Prices and adjusted daily history are supplied through Moomoo account quotation rights. Some research factors remain labelled curated baselines." : "Visible data is synthetic while the secured OpenD bridge is offline."} Scores rank evidence for further investigation and do not predict returns.</span></footer>
        </div>
      </main>

      {modal === "scoring" && <InfoModal title="How the research score works" onClose={() => setModal(null)}><p>The 0–100 baseline is deterministic. It prioritises evidence for review; it does not estimate a future return.</p><div className="method-grid"><span>Technical momentum <strong>30</strong></span><span>Fundamental quality <strong>25</strong></span><span>Catalysts & sentiment <strong>20</strong></span><span>Volume / participation <strong>15</strong></span><span>Risk resilience <strong>10</strong></span></div><p>When Moomoo is connected, momentum, participation and risk resilience update from adjusted daily history. Fundamental and catalyst factors remain labelled curated baselines until separate licensed feeds are approved.</p><div className="modal-note"><strong>Score bands</strong><p>80–100: positive research signal · 70–79: watch and investigate · below 70: no clear opportunity.</p></div></InfoModal>}
      {modal === "connection" && <InfoModal title="Moomoo connection status" onClose={() => setModal(null)}><div className="connection-summary"><StatusDot status={feed.status} /><div><strong>{feed.status === "connected" ? "Research bridge connected" : feed.status === "checking" ? "Checking the bridge" : "Safe fallback active"}</strong><p>{feed.message}</p></div></div><div className="status-table"><div><span>Market</span><strong>{market}</strong></div><div><span>Provider</span><strong>{feed.provider ?? "Not connected"}</strong></div><div><span>Last update</span><strong>{formatTime(feed.receivedAt)}</strong></div><div><span>Trading capability</span><strong>Not available</strong></div></div><button className="secondary-button full" type="button" onClick={() => { setRefresh((value) => value + 1); setModal(null); }}>Refresh connection</button></InfoModal>}
      {modal === "upgrade" && <InfoModal title="Pro research feature" onClose={() => setModal(null)}><p>AI Coach and Model Lab are protected Pro features in the SaaS release. Sign in to verify an active trial or subscription.</p><div className="modal-note"><strong>Research-only boundary</strong><p>Upgrading does not enable brokerage access, transactions or personalised investment instructions.</p></div><div className="modal-actions"><a className="saas-secondary" href="/login">Sign in</a><a className="saas-primary" href="/pricing">View Pro plans</a></div></InfoModal>}
    </div>
  );
}
