// The wheel engine. Pure functions over Trade[] → cycles, KPIs, risk, calendar.
//
// A "cycle" is one full turn of the wheel on a ticker: it starts when you open a
// position from flat (sell a put, or buy stock) and ends when you're flat again
// (no shares, no open options). Cycles are derived by walking each ticker's
// timeline of events — spreadsheets can't do this, which is the whole point.

import {
  AssignmentRisk,
  Cycle,
  Kpis,
  OptionTrade,
  PriceMap,
  RiskLevel,
  StockTrade,
  Trade,
} from "./types";
import { daysBetween, monthKey, todayISO } from "./format";

const EPS = 1e-6;

export function isOption(t: Trade): t is OptionTrade {
  return t.type === "option";
}
export function isStock(t: Trade): t is StockTrade {
  return t.type === "stock";
}

// Net premium kept on an option leg (credit − buyback debit − fees).
export function legNetPremium(o: OptionTrade): number {
  const btc = o.outcome === "closed" ? o.closeCost ?? 0 : 0;
  return o.premium - btc - o.fees;
}

// ---- timeline events -----------------------------------------------------

type Ev = {
  date: string;
  seq: number; // stable tiebreak so opens precede their own closes
  tradeId: string;
  apply: (s: WalkState) => void;
  opens: boolean; // can start a new cycle from flat
};

interface WalkState {
  shares: number;
  shareCost: number; // total cost basis of held shares
  openContracts: number;
  putCollateral: number; // cash securing live short puts
  premium: number; // running net premium for the cycle
  stockPnL: number; // running realized share P&L for the cycle
  peakCapital: number;
}

function pushOption(events: Ev[], o: OptionTrade, seq0: number) {
  const collateral = o.kind === "put" ? o.strike * 100 * o.contracts : 0;
  // open
  events.push({
    date: o.openDate,
    seq: seq0,
    tradeId: o.id,
    opens: true,
    apply: (s) => {
      s.openContracts += o.contracts;
      s.putCollateral += collateral;
      s.premium += o.premium - o.fees;
    },
  });
  // resolution
  if (o.outcome !== "open") {
    const date = o.closeDate || o.expiry;
    events.push({
      date,
      seq: seq0 + 0.5,
      tradeId: o.id,
      opens: false,
      apply: (s) => {
        s.openContracts -= o.contracts;
        s.putCollateral -= collateral;
        if (o.outcome === "closed") {
          s.premium -= o.closeCost ?? 0;
        } else if (o.outcome === "assigned" && o.kind === "put") {
          // Put assigned: you buy 100×contracts shares at the strike.
          const sh = 100 * o.contracts;
          s.shares += sh;
          s.shareCost += o.strike * sh;
        } else if (o.outcome === "assigned" && o.kind === "call") {
          // Call assigned: 100×contracts shares are called away at the strike.
          const sh = Math.min(100 * o.contracts, s.shares);
          realizeSale(s, sh, o.strike, 0);
        }
        // expired: nothing — premium already kept.
      },
    });
  }
}

function pushStock(events: Ev[], st: StockTrade, seq0: number) {
  events.push({
    date: st.date,
    seq: seq0,
    tradeId: st.id,
    opens: st.side === "buy",
    apply: (s) => {
      if (st.side === "buy") {
        s.shares += st.shares;
        s.shareCost += st.price * st.shares + st.fees;
      } else {
        realizeSale(s, Math.min(st.shares, s.shares), st.price, st.fees);
      }
    },
  });
}

// Sell `sh` shares at `price`: realize P&L against proportional cost basis.
function realizeSale(s: WalkState, sh: number, price: number, fees: number) {
  if (sh <= 0 || s.shares <= 0) return;
  const costRemoved = s.shareCost * (sh / s.shares);
  s.stockPnL += price * sh - costRemoved - fees;
  s.shares -= sh;
  s.shareCost -= costRemoved;
}

function freshState(): WalkState {
  return {
    shares: 0,
    shareCost: 0,
    openContracts: 0,
    putCollateral: 0,
    premium: 0,
    stockPnL: 0,
    peakCapital: 0,
  };
}

// ---- cycle construction --------------------------------------------------

export function buildCycles(trades: Trade[], prices: PriceMap = {}): Cycle[] {
  const byTicker = new Map<string, Trade[]>();
  for (const t of trades) {
    const arr = byTicker.get(t.ticker) ?? [];
    arr.push(t);
    byTicker.set(t.ticker, arr);
  }

  const cycles: Cycle[] = [];

  for (const [ticker, list] of byTicker) {
    const events: Ev[] = [];
    list.forEach((t, i) => {
      if (isOption(t)) pushOption(events, t, i * 10);
      else pushStock(events, t, i * 10);
    });
    events.sort((a, b) => (a.date === b.date ? a.seq - b.seq : a.date < b.date ? -1 : 1));

    let state = freshState();
    let cycleTrades = new Set<string>();
    let startDate = "";
    let n = 0;

    const flush = (endDate?: string) => {
      if (cycleTrades.size === 0) return;
      cycles.push(
        finalizeCycle(ticker, n++, [...cycleTrades], state, startDate, endDate, prices[ticker])
      );
      state = freshState();
      cycleTrades = new Set();
      startDate = "";
    };

    for (const ev of events) {
      const wasFlat = cycleTrades.size === 0;
      if (wasFlat && ev.opens) startDate = ev.date;
      cycleTrades.add(ev.tradeId);
      ev.apply(state);
      state.peakCapital = Math.max(state.peakCapital, state.putCollateral + state.shareCost);
      const flat = Math.abs(state.shares) < EPS && state.openContracts <= 0;
      if (flat) flush(ev.date);
    }
    flush(); // trailing active cycle
  }

  // newest first
  cycles.sort((a, b) => (b.endDate ?? "9999").localeCompare(a.endDate ?? "9999") || b.startDate.localeCompare(a.startDate));
  return cycles;
}

function finalizeCycle(
  ticker: string,
  idx: number,
  tradeIds: string[],
  s: WalkState,
  startDate: string,
  endDate: string | undefined,
  price?: number
): Cycle {
  const active = Math.abs(s.shares) > EPS || s.openContracts > 0;
  const status = active ? "active" : "closed";
  const realizedPnL = s.premium + s.stockPnL;
  const capital = Math.max(s.peakCapital, EPS);
  const end = active ? undefined : endDate;
  const days = Math.max(daysBetween(startDate, end ?? todayISO()), 1);
  const annualized = capital > EPS ? (realizedPnL / capital) * (365 / days) : 0;

  const sharesHeld = Math.max(s.shares, 0);
  let adjustedCostBasis: number | undefined;
  let unrealizedPnL: number | undefined;
  if (sharesHeld > EPS) {
    adjustedCostBasis = (s.shareCost - s.premium) / sharesHeld;
    if (price != null) unrealizedPnL = sharesHeld * price - s.shareCost;
  }

  return {
    id: `${ticker}-${idx}`,
    ticker,
    tradeIds,
    status,
    startDate,
    endDate: end,
    daysHeld: days,
    premiumCollected: round2(s.premium),
    stockPnL: round2(s.stockPnL),
    realizedPnL: round2(realizedPnL),
    capitalDeployed: round2(s.peakCapital),
    sharesHeld,
    shareCostHeld: round2(s.shareCost),
    adjustedCostBasis: adjustedCostBasis != null ? round2(adjustedCostBasis) : undefined,
    annualizedReturn: annualized,
    unrealizedPnL: unrealizedPnL != null ? round2(unrealizedPnL) : undefined,
  };
}

// ---- KPIs ----------------------------------------------------------------

export function computeKpis(trades: Trade[], cycles: Cycle[]): Kpis {
  const opts = trades.filter(isOption);
  const thisMonth = todayISO().slice(0, 7);

  let premium = 0;
  let premiumThisMonth = 0;
  for (const o of opts) {
    premium += legNetPremium(o);
    if (monthKey(o.openDate) === thisMonth) premiumThisMonth += legNetPremium(o);
  }

  const resolved = opts.filter((o) => o.outcome !== "open");
  const kept = resolved.filter((o) => legNetPremium(o) > 0).length;
  const winRate = resolved.length ? kept / resolved.length : 0;

  const closed = cycles.filter((c) => c.status === "closed");
  const active = cycles.filter((c) => c.status === "active");

  const realizedPnL = closed.reduce((a, c) => a + c.realizedPnL, 0)
    + active.reduce((a, c) => a + c.realizedPnL, 0);
  const unrealizedPnL = active.reduce((a, c) => a + (c.unrealizedPnL ?? 0), 0);
  const capitalDeployed = active.reduce((a, c) => a + c.capitalDeployed, 0);

  // capital-weighted annualized return across closed cycles
  const capSum = closed.reduce((a, c) => a + c.capitalDeployed, 0);
  const annualizedReturn = capSum > 0
    ? closed.reduce((a, c) => a + c.annualizedReturn * c.capitalDeployed, 0) / capSum
    : 0;

  return {
    premiumCollected: round2(premium),
    premiumThisMonth: round2(premiumThisMonth),
    realizedPnL: round2(realizedPnL),
    unrealizedPnL: round2(unrealizedPnL),
    capitalDeployed: round2(capitalDeployed),
    activeCycles: active.length,
    closedCycles: closed.length,
    winRate,
    annualizedReturn,
  };
}

// ---- assignment risk -----------------------------------------------------

export function assignmentRisks(trades: Trade[], prices: PriceMap): AssignmentRisk[] {
  const today = todayISO();
  const open = trades.filter(isOption).filter((o) => o.outcome === "open");

  const risks = open.map<AssignmentRisk>((o) => {
    const dte = daysBetween(today, o.expiry);
    const price = prices[o.ticker];
    let moneyness: number | undefined;
    let inTheMoney: boolean | undefined;
    if (price != null && o.strike > 0) {
      // + = in the money (bad for the seller)
      moneyness = o.kind === "put" ? (o.strike - price) / o.strike : (price - o.strike) / o.strike;
      inTheMoney = moneyness > 0;
    }
    const probability = estimateProbability(o.delta, moneyness, dte);
    return { trade: o, dte, currentPrice: price, moneyness, inTheMoney, probability, level: riskLevel(probability, inTheMoney, dte) };
  });

  // Highest risk first.
  const rank: Record<RiskLevel, number> = { high: 0, medium: 1, low: 2, safe: 3 };
  risks.sort((a, b) => rank[a.level] - rank[b.level] || a.dte - b.dte);
  return risks;
}

// Rough probability of assignment. Prefer delta (≈ P(ITM)); otherwise infer from
// moneyness softened by time to expiry; fall back to a neutral guess.
function estimateProbability(delta?: number, moneyness?: number, dte?: number): number | undefined {
  if (delta != null) return clamp(Math.abs(delta), 0, 1);
  if (moneyness == null) return undefined;
  const d = Math.max(dte ?? 0, 0);
  // Deeper ITM and fewer days => closer to certain. Scale by a soft time factor.
  const timeSoftener = 1 + d / 21;
  const z = (moneyness * 6) / timeSoftener;
  return clamp(1 / (1 + Math.exp(-z)), 0, 1);
}

function riskLevel(prob?: number, itm?: boolean, dte?: number): RiskLevel {
  const past = (dte ?? 99) < 0;
  if (itm && past) return "high";
  if (prob == null) {
    // No price/delta: judge purely on time + ITM unknown.
    if ((dte ?? 99) <= 2) return "medium";
    return "low";
  }
  if (prob >= 0.6) return "high";
  if (prob >= 0.35) return "medium";
  if (prob >= 0.15) return "low";
  return "safe";
}

// ---- premium calendar ----------------------------------------------------

export interface MonthPremium {
  key: string; // yyyy-mm
  premium: number;
}

export function premiumByMonth(trades: Trade[]): MonthPremium[] {
  const map = new Map<string, number>();
  for (const o of trades.filter(isOption)) {
    const k = monthKey(o.openDate);
    map.set(k, (map.get(k) ?? 0) + legNetPremium(o));
  }
  return [...map.entries()].map(([key, premium]) => ({ key, premium: round2(premium) })).sort((a, b) => a.key.localeCompare(b.key));
}

// premium per calendar day, keyed yyyy-mm-dd (for the heatmap)
export function premiumByDay(trades: Trade[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const o of trades.filter(isOption)) {
    map.set(o.openDate, (map.get(o.openDate) ?? 0) + legNetPremium(o));
  }
  return map;
}

// ---- misc helpers --------------------------------------------------------

function clamp(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, n));
}
function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
