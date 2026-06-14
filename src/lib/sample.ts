// Demo portfolio — loaded with one click so the app is never an empty shell.
// Shows: a closed full wheel (CSP → assigned → covered calls → called away),
// a closed put-only cycle, an active hold with an open covered call, and an
// open cash-secured put that's gone in-the-money (for the assignment-risk panel).
import { WheelhouseData } from "./types";

export const SAMPLE_DATA: WheelhouseData = {
  version: 1,
  prices: { AAPL: 191, NVDA: 118 },
  trades: [
    // --- MSFT: a full wheel, closed -------------------------------------
    {
      id: "s-msft-1", type: "option", kind: "put", ticker: "MSFT",
      contracts: 1, strike: 400, openDate: "2026-02-02", expiry: "2026-02-20",
      premium: 320, fees: 1.05, outcome: "assigned", closeDate: "2026-02-20",
      delta: 0.34, notes: "Sold CSP, got assigned 100 shares at 400",
    },
    {
      id: "s-msft-2", type: "option", kind: "call", ticker: "MSFT",
      contracts: 1, strike: 410, openDate: "2026-02-23", expiry: "2026-03-13",
      premium: 280, fees: 1.05, outcome: "expired", closeDate: "2026-03-13",
      delta: 0.28, notes: "Covered call expired worthless",
    },
    {
      id: "s-msft-3", type: "option", kind: "call", ticker: "MSFT",
      contracts: 1, strike: 415, openDate: "2026-03-16", expiry: "2026-04-02",
      premium: 300, fees: 1.05, outcome: "assigned", closeDate: "2026-04-02",
      delta: 0.46, notes: "Shares called away at 415",
    },

    // --- F: a put-only cycle, closed ------------------------------------
    {
      id: "s-f-1", type: "option", kind: "put", ticker: "F",
      contracts: 2, strike: 11, openDate: "2026-04-06", expiry: "2026-04-24",
      premium: 58, fees: 1.30, outcome: "expired", closeDate: "2026-04-24",
      delta: 0.19, notes: "Two CSPs, expired worthless",
    },

    // --- AAPL: active wheel, holding shares + open covered call ----------
    {
      id: "s-aapl-1", type: "option", kind: "put", ticker: "AAPL",
      contracts: 1, strike: 185, openDate: "2026-05-12", expiry: "2026-05-29",
      premium: 210, fees: 1.05, outcome: "assigned", closeDate: "2026-05-29",
      delta: 0.41, notes: "Assigned 100 shares at 185",
    },
    {
      id: "s-aapl-2", type: "option", kind: "call", ticker: "AAPL",
      contracts: 1, strike: 195, openDate: "2026-06-01", expiry: "2026-06-19",
      premium: 175, fees: 1.05, outcome: "open",
      delta: 0.38, notes: "Covered call, currently open",
    },

    // --- NVDA: open CSP that went in-the-money (assignment risk) ---------
    {
      id: "s-nvda-1", type: "option", kind: "put", ticker: "NVDA",
      contracts: 1, strike: 120, openDate: "2026-06-02", expiry: "2026-06-20",
      premium: 260, fees: 1.05, outcome: "open",
      delta: 0.55, notes: "CSP, stock dipped below strike",
    },
  ],
};
