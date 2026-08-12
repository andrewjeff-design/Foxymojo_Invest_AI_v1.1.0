export type Market = "MY" | "US";
export type FeedStatus = "checking" | "connected" | "unconfigured" | "unavailable";
export type RiskLevel = "Lower" | "Moderate" | "Elevated";

export type HistoryPoint = {
  close: number;
  date: string;
  volume: number;
};

export type ResearchFactor = {
  label: string;
  max: number;
  score: number;
  source: string;
};

export type ResearchInstrument = {
  band: string;
  changePercent: number;
  changed: string;
  code: string;
  confidence: string;
  currency: "MYR" | "USD";
  dataCompleteness: "partial" | "synthetic";
  exchange: string;
  factors: ResearchFactor[];
  history: HistoryPoint[];
  invalidates: string;
  lastPrice: number;
  marketState: string;
  metrics: {
    annualisedVolatility: number;
    historySessions: number;
    maxDrawdown: number;
    return20: number;
    return60: number;
  };
  modelVersion: string;
  name: string;
  previousClose: number;
  risk: RiskLevel;
  risks: string[];
  score: number;
  sector: string;
  sourceTime: string | null;
  summary: string;
  ticker: string;
};

export type ResearchFeed = {
  dataCompleteness: string;
  instruments: ResearchInstrument[];
  market: Market;
  message: string;
  modelVersion: string;
  provider: string | null;
  receivedAt: string | null;
  status: FeedStatus;
  warnings: string[];
};

const COMPANY_DATA: Record<Market, Array<{
  ticker: string;
  code: string;
  name: string;
  exchange: string;
  sector: string;
  currency: "MYR" | "USD";
  price: number;
  previous: number;
  score: number;
  risk: RiskLevel;
  quality: number;
  catalysts: number;
  seed: number;
  risks: string[];
}>> = {
  MY: [
    { ticker: "TENAGA", code: "MY.5347", name: "Tenaga Nasional Berhad", exchange: "BURSA", sector: "Utilities", currency: "MYR", price: 14.28, previous: 14.08, score: 86, risk: "Moderate", quality: 22, catalysts: 16, seed: 3, risks: ["Regulatory changes", "Fuel-cost volatility", "Capital expenditure execution"] },
    { ticker: "MAYBANK", code: "MY.1155", name: "Malayan Banking Berhad", exchange: "BURSA", sector: "Financials", currency: "MYR", price: 10.16, previous: 10.10, score: 82, risk: "Lower", quality: 23, catalysts: 14, seed: 7, risks: ["Credit-cycle exposure", "Net interest margin pressure", "Regional currency effects"] },
    { ticker: "INARI", code: "MY.0166", name: "Inari Amertron Berhad", exchange: "BURSA", sector: "Technology", currency: "MYR", price: 2.78, previous: 2.72, score: 77, risk: "Elevated", quality: 17, catalysts: 15, seed: 11, risks: ["Customer concentration", "Semiconductor cycle", "Supply-chain exposure"] },
    { ticker: "SIMEPROP", code: "MY.5288", name: "Sime Darby Property Berhad", exchange: "BURSA", sector: "Real Estate", currency: "MYR", price: 1.62, previous: 1.63, score: 68, risk: "Moderate", quality: 19, catalysts: 12, seed: 17, risks: ["Property-cycle exposure", "Interest-rate sensitivity", "Execution timing"] },
  ],
  US: [
    { ticker: "MSFT", code: "US.MSFT", name: "Microsoft Corporation", exchange: "NASDAQ", sector: "Technology", currency: "USD", price: 421.72, previous: 417.96, score: 88, risk: "Moderate", quality: 24, catalysts: 17, seed: 5, risks: ["Valuation sensitivity", "Cloud competition", "Regulatory scrutiny"] },
    { ticker: "COST", code: "US.COST", name: "Costco Wholesale Corporation", exchange: "NASDAQ", sector: "Consumer Staples", currency: "USD", price: 912.45, previous: 908.82, score: 83, risk: "Lower", quality: 24, catalysts: 15, seed: 9, risks: ["Premium valuation", "Consumer spending shifts", "Margin pressure"] },
    { ticker: "NVDA", code: "US.NVDA", name: "NVIDIA Corporation", exchange: "NASDAQ", sector: "Technology", currency: "USD", price: 142.08, previous: 138.21, score: 79, risk: "Elevated", quality: 21, catalysts: 16, seed: 13, risks: ["High volatility", "Supply-chain concentration", "Competitive response"] },
    { ticker: "DIS", code: "US.DIS", name: "The Walt Disney Company", exchange: "NYSE", sector: "Communication Services", currency: "USD", price: 112.36, previous: 113.27, score: 66, risk: "Moderate", quality: 18, catalysts: 12, seed: 19, risks: ["Execution complexity", "Content economics", "Cyclical advertising"] },
  ],
};

function demoHistory(finalPrice: number, seed: number, rising: boolean): HistoryPoint[] {
  const result: HistoryPoint[] = [];
  const start = new Date("2026-04-01T00:00:00Z");
  const direction = rising ? 0.003 : -0.0012;
  const raw: number[] = [];
  let value = finalPrice * (rising ? 0.78 : 1.08);
  for (let index = 0; index < 90; index += 1) {
    const wave = Math.sin((index + seed) / 4.6) * 0.007 + Math.cos((index + seed) / 8.1) * 0.004;
    value *= 1 + direction + wave;
    raw.push(value);
  }
  const scale = finalPrice / raw[raw.length - 1];
  raw.forEach((price, index) => {
    const date = new Date(start);
    date.setUTCDate(start.getUTCDate() + index);
    result.push({
      date: date.toISOString().slice(0, 10),
      close: Number((price * scale).toFixed(4)),
      volume: Math.round(800_000 + Math.abs(Math.sin((index + seed) / 5)) * 1_100_000),
    });
  });
  return result;
}

function band(score: number) {
  if (score >= 80) return "Positive research signal";
  if (score >= 70) return "Watch and investigate";
  return "No clear opportunity";
}

function buildDemoInstrument(item: (typeof COMPANY_DATA)[Market][number]): ResearchInstrument {
  const history = demoHistory(item.price, item.seed, item.score >= 70);
  const momentum = Math.max(12, Math.min(27, item.score - item.quality - item.catalysts - 22));
  const participation = item.score >= 80 ? 14 : item.score >= 70 ? 12 : 9;
  const resilience = Math.max(2, item.score - momentum - item.quality - item.catalysts - participation);
  const move = ((item.price / item.previous) - 1) * 100;
  return {
    ...item,
    band: band(item.score),
    changePercent: move,
    changed: "Recent participation and medium-term price behaviour changed the market-data component of the research score.",
    confidence: item.score >= 80 ? "Medium-high" : item.score >= 70 ? "Medium" : "Low",
    dataCompleteness: "synthetic",
    factors: [
      { label: "Technical momentum", score: momentum, max: 30, source: "Synthetic demonstration history" },
      { label: "Fundamental quality", score: item.quality, max: 25, source: "Curated demonstration baseline" },
      { label: "Catalysts & sentiment", score: item.catalysts, max: 20, source: "Curated demonstration baseline" },
      { label: "Volume / participation", score: participation, max: 15, source: "Synthetic demonstration history" },
      { label: "Risk resilience", score: resilience, max: 10, source: "Synthetic demonstration history" },
    ],
    history,
    invalidates: "Review the evidence if the medium-term trend breaks, participation weakens, or verified company information contradicts the baseline.",
    lastPrice: item.price,
    marketState: "DEMO",
    metrics: { annualisedVolatility: item.risk === "Elevated" ? 42.4 : item.risk === "Moderate" ? 27.8 : 18.6, historySessions: 90, maxDrawdown: item.risk === "Elevated" ? 24.2 : 12.8, return20: item.score >= 70 ? 4.8 : -1.7, return60: item.score >= 70 ? 12.6 : -4.2 },
    modelVersion: "Synthetic baseline v1.0",
    previousClose: item.previous,
    sourceTime: null,
    summary: `This ${band(item.score).toLowerCase()} combines visible momentum, quality, participation and risk-resilience factors.`,
  };
}

export const DEMO_DATA: Record<Market, ResearchInstrument[]> = {
  MY: COMPANY_DATA.MY.map(buildDemoInstrument),
  US: COMPANY_DATA.US.map(buildDemoInstrument),
};

export function syntheticFeed(market: Market, status: FeedStatus = "unconfigured", message = "The secured OpenD host has not been connected yet."): ResearchFeed {
  return {
    dataCompleteness: "synthetic",
    instruments: DEMO_DATA[market],
    market,
    message,
    modelVersion: "Synthetic baseline v1.0",
    provider: null,
    receivedAt: null,
    status,
    warnings: [],
  };
}

export function formatPrice(instrument: ResearchInstrument) {
  return new Intl.NumberFormat("en-US", {
    currency: instrument.currency,
    currencyDisplay: "narrowSymbol",
    maximumFractionDigits: 2,
    minimumFractionDigits: 2,
    style: "currency",
  }).format(instrument.lastPrice);
}

export function formatMove(value: number) {
  return `${value < 0 ? "−" : "+"}${Math.abs(value).toFixed(2)}%`;
}
