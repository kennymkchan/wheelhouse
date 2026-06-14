// Core domain types for Wheelhouse — a local-first options "wheel" tracker.
// Everything is stored in the browser; these types are the on-disk schema too.

export type OptionKind = "put" | "call";

// What ultimately happened to a short option position.
//  - open     : still live, no outcome yet
//  - expired  : expired worthless, full premium kept
//  - assigned : exercised against you (put -> you buy shares, call -> shares called away)
//  - closed   : bought to close before expiry
export type OptionOutcome = "open" | "expired" | "assigned" | "closed";

// A single short option position in the wheel.
// `put`  sold against cash  = cash-secured put (CSP)
// `call` sold against stock = covered call (CC)
export interface OptionTrade {
  id: string;
  type: "option";
  kind: OptionKind;
  ticker: string;
  contracts: number; // each contract = 100 shares
  strike: number;
  openDate: string; // ISO yyyy-mm-dd, when the credit was received
  expiry: string; // ISO yyyy-mm-dd
  premium: number; // total credit received, in dollars (positive)
  fees: number; // total fees in dollars (positive)
  outcome: OptionOutcome;
  closeDate?: string; // when expired / assigned / bought-to-close
  closeCost?: number; // debit paid to buy-to-close (positive); 0 for expired/assigned
  delta?: number; // |delta| at open, 0..1 — optional, powers assignment risk
  cycleId?: string; // manual cycle override (otherwise auto-derived)
  rolledToId?: string; // set on the closed leg of a roll → the new leg it became
  rolledFromId?: string; // set on the new leg → the leg it was rolled from
  notes?: string;
}

// An outright share transaction. Assignments move shares automatically, so this
// is only for shares you buy/sell directly (e.g. starting a wheel by buying stock).
export interface StockTrade {
  id: string;
  type: "stock";
  side: "buy" | "sell";
  ticker: string;
  shares: number; // positive count
  price: number; // per share
  date: string; // ISO yyyy-mm-dd
  fees: number;
  cycleId?: string;
  notes?: string;
}

export type Trade = OptionTrade | StockTrade;

// A trade without its id (what add/import produce). Kept as a *distributed*
// union so `.type` still narrows — `Omit<Trade, "id">` collapses the discriminant.
export type NewTrade = Omit<OptionTrade, "id"> | Omit<StockTrade, "id">;

// Current price per ticker — user-entered, drives assignment risk + unrealized P&L.
export type PriceMap = Record<string, number>;

export interface WheelhouseData {
  version: 1;
  trades: Trade[];
  prices: PriceMap;
}

// ---- Derived (computed) shapes -------------------------------------------

export interface Cycle {
  id: string;
  ticker: string;
  tradeIds: string[];
  status: "active" | "closed";
  startDate: string;
  endDate?: string;
  daysHeld: number;
  premiumCollected: number; // net option credits − buy-to-close debits − fees
  stockPnL: number; // realized share P&L within the cycle
  realizedPnL: number; // premiumCollected + stockPnL
  capitalDeployed: number; // peak capital at risk (put collateral + share cost)
  sharesHeld: number; // shares still open (active cycles)
  shareCostHeld: number; // cost basis of those shares
  adjustedCostBasis?: number; // per share after premium, when holding shares
  annualizedReturn: number; // realized return on capital, annualized
  unrealizedPnL?: number; // mark-to-market on held shares, if a price is known
}

// "What if you'd just bought the shares at the strike and held?" — per cycle.
export interface Benchmark {
  entryPrice: number;
  exitPrice: number;
  shares: number; // notional shares the cycle's capital would have bought
  buyHoldPnL: number;
  wheelPnL: number; // realized + unrealized
  edge: number; // wheelPnL − buyHoldPnL (positive = the wheel won)
  exitIsLive: boolean; // exit uses a current price (vs. a realized disposal)
}

export type RiskLevel = "high" | "medium" | "low" | "safe";

export interface AssignmentRisk {
  trade: OptionTrade;
  dte: number; // days to expiry (can be negative if past)
  currentPrice?: number;
  moneyness?: number; // % in/out of the money (+ = ITM)
  inTheMoney?: boolean;
  probability?: number; // rough P(assignment), 0..1
  level: RiskLevel;
}

export interface Kpis {
  premiumCollected: number; // net premium, all time
  premiumThisMonth: number;
  realizedPnL: number; // from closed cycles + closed legs
  unrealizedPnL: number;
  capitalDeployed: number; // currently at risk
  activeCycles: number;
  closedCycles: number;
  winRate: number; // share of resolved option legs that kept premium
  annualizedReturn: number; // capital-weighted, closed cycles
}
