// localStorage persistence. All data lives in the browser — no backend, no accounts.
import { Trade, WheelhouseData } from "./types";

const KEY = "wheelhouse:v1";

const EMPTY: WheelhouseData = { version: 1, trades: [], prices: {} };

export function loadData(): WheelhouseData {
  if (typeof window === "undefined") return EMPTY;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return EMPTY;
    const parsed = JSON.parse(raw) as WheelhouseData;
    if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.trades)) return EMPTY;
    return { version: 1, trades: parsed.trades, prices: parsed.prices ?? {} };
  } catch {
    return EMPTY;
  }
}

export function saveData(data: WheelhouseData): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(KEY, JSON.stringify(data));
}

export function exportJSON(data: WheelhouseData): string {
  return JSON.stringify(data, null, 2);
}

export function importJSON(text: string): WheelhouseData | null {
  try {
    const parsed = JSON.parse(text) as WheelhouseData;
    if (!parsed || !Array.isArray(parsed.trades)) return null;
    return { version: 1, trades: parsed.trades, prices: parsed.prices ?? {} };
  } catch {
    return null;
  }
}

// CSV export of every trade — handy for spreadsheets / taxes.
export function tradesToCSV(trades: Trade[]): string {
  const head = [
    "id","type","kind/side","ticker","contracts/shares","strike/price",
    "openDate/date","expiry","premium","fees","outcome","closeDate","closeCost","delta","cycleId","notes",
  ];
  const rows = trades.map((t) => {
    if (t.type === "option") {
      return [t.id,"option",t.kind,t.ticker,t.contracts,t.strike,t.openDate,t.expiry,t.premium,t.fees,t.outcome,t.closeDate ?? "",t.closeCost ?? "",t.delta ?? "",t.cycleId ?? "",csvSafe(t.notes)];
    }
    return [t.id,"stock",t.side,t.ticker,t.shares,t.price,t.date,"",(t.side==="sell"?t.price*t.shares:-(t.price*t.shares)),t.fees,"","","","",t.cycleId ?? "",csvSafe(t.notes)];
  });
  return [head, ...rows].map((r) => r.map(cell).join(",")).join("\n");
}

function csvSafe(s?: string): string {
  return (s ?? "").replace(/\n/g, " ");
}
function cell(v: unknown): string {
  const s = String(v ?? "");
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function uid(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID();
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}
