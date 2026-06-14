"use client";
// React context that owns all app state and persists it to localStorage.
// Derived data (cycles, KPIs, risk) is memoized off the raw trades.

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { NewTrade, OptionTrade, PriceMap, Trade, WheelhouseData } from "./types";
import { loadData, saveData, uid } from "./storage";
import { assignmentRisks, buildCycles, computeKpis, premiumByDay, premiumByMonth, totalEdge } from "./engine";

interface Ctx {
  loaded: boolean;
  trades: Trade[];
  prices: PriceMap;
  addTrade: (t: NewTrade) => void;
  updateTrade: (t: Trade) => void;
  removeTrade: (id: string) => void;
  rollOption: (oldId: string, closeCost: number, closeDate: string, newOption: Omit<OptionTrade, "id">) => void;
  setPrice: (ticker: string, price: number | null) => void;
  replaceAll: (data: WheelhouseData) => void;
  importTrades: (rows: NewTrade[]) => number;
  clearAll: () => void;
  // derived
  cycles: ReturnType<typeof buildCycles>;
  kpis: ReturnType<typeof computeKpis>;
  risks: ReturnType<typeof assignmentRisks>;
  monthlyPremium: ReturnType<typeof premiumByMonth>;
  dailyPremium: ReturnType<typeof premiumByDay>;
  edge: ReturnType<typeof totalEdge>;
  tickers: string[];
}

const WheelhouseContext = createContext<Ctx | null>(null);

export function WheelhouseProvider({ children }: { children: React.ReactNode }) {
  const [trades, setTrades] = useState<Trade[]>([]);
  const [prices, setPrices] = useState<PriceMap>({});
  const [loaded, setLoaded] = useState(false);

  // Hydrate from localStorage once, after mount. This must happen in an effect
  // (not a lazy initializer): the app is statically prerendered with no `window`,
  // so the first client render has to match the empty server HTML, then fill in.
  useEffect(() => {
    const d = loadData();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- syncing from an external store (localStorage) on mount
    setTrades(d.trades);
    setPrices(d.prices);
    setLoaded(true);
  }, []);

  // persist on every change (after hydration)
  useEffect(() => {
    if (loaded) saveData({ version: 1, trades, prices });
  }, [trades, prices, loaded]);

  const addTrade = useCallback((t: NewTrade) => {
    setTrades((prev) => [...prev, { ...t, id: uid() } as Trade]);
  }, []);

  const updateTrade = useCallback((t: Trade) => {
    setTrades((prev) => prev.map((x) => (x.id === t.id ? t : x)));
  }, []);

  const removeTrade = useCallback((id: string) => {
    setTrades((prev) => prev.filter((x) => x.id !== id));
  }, []);

  // Roll: close the old leg (buy-to-close) and open the new one, linked both ways
  // so the engine keeps them in a single continuous cycle.
  const rollOption = useCallback(
    (oldId: string, closeCost: number, closeDate: string, newOption: Omit<OptionTrade, "id">) => {
      setTrades((prev) => {
        const newId = uid();
        const updated = prev.map((t) =>
          t.id === oldId && t.type === "option"
            ? { ...t, outcome: "closed" as const, closeDate, closeCost, rolledToId: newId }
            : t
        );
        return [...updated, { ...newOption, id: newId, rolledFromId: oldId } as Trade];
      });
    },
    []
  );

  const setPrice = useCallback((ticker: string, price: number | null) => {
    setPrices((prev) => {
      const next = { ...prev };
      if (price == null || !isFinite(price)) delete next[ticker];
      else next[ticker] = price;
      return next;
    });
  }, []);

  const replaceAll = useCallback((data: WheelhouseData) => {
    setTrades(data.trades);
    setPrices(data.prices);
  }, []);

  const importTrades = useCallback((rows: NewTrade[]) => {
    setTrades((prev) => [...prev, ...rows.map((r) => ({ ...r, id: uid() } as Trade))]);
    return rows.length;
  }, []);

  const clearAll = useCallback(() => {
    setTrades([]);
    setPrices({});
  }, []);

  const cycles = useMemo(() => buildCycles(trades, prices), [trades, prices]);
  const kpis = useMemo(() => computeKpis(trades, cycles), [trades, cycles]);
  const risks = useMemo(() => assignmentRisks(trades, prices), [trades, prices]);
  const monthlyPremium = useMemo(() => premiumByMonth(trades), [trades]);
  const dailyPremium = useMemo(() => premiumByDay(trades), [trades]);
  const edge = useMemo(() => totalEdge(cycles, trades, prices), [cycles, trades, prices]);
  const tickers = useMemo(
    () => [...new Set(trades.map((t) => t.ticker))].sort(),
    [trades]
  );

  const value: Ctx = {
    loaded, trades, prices,
    addTrade, updateTrade, removeTrade, rollOption, setPrice, replaceAll, importTrades, clearAll,
    cycles, kpis, risks, monthlyPremium, dailyPremium, edge, tickers,
  };

  return <WheelhouseContext.Provider value={value}>{children}</WheelhouseContext.Provider>;
}

export function useWheelhouse(): Ctx {
  const ctx = useContext(WheelhouseContext);
  if (!ctx) throw new Error("useWheelhouse must be used within WheelhouseProvider");
  return ctx;
}
