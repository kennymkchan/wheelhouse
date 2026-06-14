// CSV import. Two paths:
//   1. Generic Wheelhouse CSV — one row per position, fully documented, round-trips
//      our own export. This is the reliable path.
//   2. Wealthsimple "activities" export (beta) — best-effort: groups option legs by
//      their OCC symbol and infers outcomes. Always review the preview before saving.

import { NewTrade, OptionOutcome, OptionTrade, StockTrade } from "./types";

export interface ParseResult {
  trades: NewTrade[];
  errors: string[];
  skipped: number;
}

// ---- low-level CSV parsing ----------------------------------------------

export function parseCSV(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  const s = text.replace(/\r\n?/g, "\n");
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (inQuotes) {
      if (c === '"') {
        if (s[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n") { row.push(field); rows.push(row); row = []; field = ""; }
    else field += c;
  }
  if (field.length || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

function toRecords(rows: string[][]): { header: string[]; records: Record<string, string>[] } {
  if (rows.length === 0) return { header: [], records: [] };
  const header = rows[0].map((h) => h.trim().toLowerCase());
  const records = rows.slice(1).map((r) => {
    const o: Record<string, string> = {};
    header.forEach((h, i) => (o[h] = (r[i] ?? "").trim()));
    return o;
  });
  return { header, records };
}

// ---- helpers -------------------------------------------------------------

function normDate(s: string): string | null {
  if (!s) return null;
  const t = s.trim().slice(0, 10);
  let m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t);
  if (m) return t;
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s.trim()); // m/d/yyyy
  if (m) return `${m[3]}-${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}`;
  const d = new Date(s);
  if (!isNaN(d.getTime())) return d.toISOString().slice(0, 10);
  return null;
}

function num(s: string): number {
  const n = parseFloat((s || "").replace(/[$,]/g, ""));
  return isFinite(n) ? n : 0;
}

const OPTION_RE = /^([A-Z][A-Z0-9.]*)\s+(\d{6})([CP])(\d{8})$/;

interface ParsedOption {
  underlying: string;
  expiry: string;
  kind: "put" | "call";
  strike: number;
}

export function parseOptionSymbol(sym: string): ParsedOption | null {
  const s = sym.trim().replace(/\s+/g, " ");
  const m = OPTION_RE.exec(s);
  if (!m) return null;
  const [, underlying, yymmdd, cp, strikeInt] = m;
  const yy = yymmdd.slice(0, 2), mm = yymmdd.slice(2, 4), dd = yymmdd.slice(4, 6);
  return {
    underlying,
    expiry: `20${yy}-${mm}-${dd}`,
    kind: cp === "P" ? "put" : "call",
    strike: parseInt(strikeInt, 10) / 1000,
  };
}

// ---- generic Wheelhouse CSV ---------------------------------------------

export function parseGenericCSV(text: string): ParseResult {
  const { records } = toRecords(parseCSV(text));
  const trades: NewTrade[] = [];
  const errors: string[] = [];
  let skipped = 0;

  records.forEach((r, i) => {
    const line = i + 2;
    const type = (r["type"] || "").toLowerCase();
    const ticker = (r["ticker"] || "").toUpperCase();
    if (!ticker) { skipped++; return; }

    if (type === "stock") {
      const date = normDate(r["date"] || r["opendate"] || r["opendate/date"] || "");
      const side = (r["side"] || r["kind/side"] || "").toLowerCase() === "sell" ? "sell" : "buy";
      if (!date) { errors.push(`Line ${line}: stock row missing a valid date`); return; }
      const st: Omit<StockTrade, "id"> = {
        type: "stock", side, ticker,
        shares: Math.abs(num(r["shares"] || r["contracts/shares"] || "0")),
        price: num(r["price"] || r["strike/price"] || "0"),
        date, fees: num(r["fees"] || "0"), notes: r["notes"] || undefined,
      };
      trades.push(st);
      return;
    }

    if (type === "option" || r["strike"] || r["expiry"]) {
      const kind = (r["kind"] || r["kind/side"] || "").toLowerCase() === "call" ? "call" : "put";
      const openDate = normDate(r["opendate"] || r["opendate/date"] || r["date"] || "");
      const expiry = normDate(r["expiry"] || "");
      if (!openDate || !expiry) { errors.push(`Line ${line}: option row missing openDate/expiry`); return; }
      const outcome = (r["outcome"] || "open").toLowerCase() as OptionOutcome;
      const ot: Omit<OptionTrade, "id"> = {
        type: "option", kind, ticker,
        contracts: Math.max(1, Math.round(num(r["contracts"] || r["contracts/shares"] || "1"))),
        strike: num(r["strike"] || r["strike/price"] || "0"),
        openDate, expiry,
        premium: Math.abs(num(r["premium"] || "0")),
        fees: num(r["fees"] || "0"),
        outcome: ["open", "expired", "assigned", "closed"].includes(outcome) ? outcome : "open",
        closeDate: normDate(r["closedate"] || "") || undefined,
        closeCost: r["closecost"] ? Math.abs(num(r["closecost"])) : undefined,
        delta: r["delta"] ? Math.abs(num(r["delta"])) : undefined,
        notes: r["notes"] || undefined,
      };
      trades.push(ot);
      return;
    }
    skipped++;
  });

  return { trades, errors, skipped };
}

// ---- Wealthsimple activities export (beta) ------------------------------

export function parseWealthsimpleCSV(text: string): ParseResult {
  const { header, records } = toRecords(parseCSV(text));
  const errors: string[] = [];
  let skipped = 0;

  // tolerate header naming variations
  const col = (...names: string[]) => names.find((n) => header.includes(n));
  const cDate = col("transaction_date", "date", "process_date") ?? "transaction_date";
  const cSym = col("symbol", "instrument_symbol") ?? "symbol";
  const cQty = col("quantity", "qty") ?? "quantity";
  const cPrice = col("unit_price", "price", "average_price") ?? "unit_price";
  const cComm = col("commission", "fees") ?? "commission";
  const cNet = col("net_cash_amount", "amount", "net_amount") ?? "net_cash_amount";
  const cType = col("activity_type", "transaction", "type") ?? "activity_type";
  const cSub = col("activity_sub_type", "sub_type", "description") ?? "activity_sub_type";
  const cDir = col("direction", "side", "action") ?? "direction";

  // chronological
  const rows = records
    .map((r) => ({ r, date: normDate(r[cDate]) }))
    .filter((x) => x.date)
    .sort((a, b) => (a.date! < b.date! ? -1 : 1));

  // group option legs by OCC symbol; net into positions
  const optionGroups = new Map<string, Omit<OptionTrade, "id">>();
  const stockTrades: Omit<StockTrade, "id">[] = [];

  for (const { r, date } of rows) {
    const sym = (r[cSym] || "").trim();
    const parsed = parseOptionSymbol(sym);
    const activity = `${r[cType]} ${r[cSub]} ${r[cDir]}`.toLowerCase();
    const qty = Math.abs(num(r[cQty]));
    const net = num(r[cNet]);
    const comm = Math.abs(num(r[cComm]));
    const price = Math.abs(num(r[cPrice]));

    if (parsed) {
      const key = sym;
      const isSell = /sell|short|write|open/.test(activity) || net > 0;
      const isExpire = /expir/.test(activity);
      const isAssign = /assign|exercis/.test(activity);
      let pos = optionGroups.get(key);

      if (isExpire && pos) { pos.outcome = "expired"; pos.closeDate = date!; continue; }
      if (isAssign && pos) { pos.outcome = "assigned"; pos.closeDate = date!; continue; }

      if (isSell && /open|sell|short|write/.test(activity)) {
        // sell-to-open (or first time we see this contract sold)
        if (!pos) {
          pos = {
            type: "option", kind: parsed.kind, ticker: parsed.underlying,
            contracts: Math.max(1, Math.round(qty)), strike: parsed.strike,
            openDate: date!, expiry: parsed.expiry,
            premium: Math.abs(net) || price * 100 * Math.max(1, Math.round(qty)),
            fees: comm, outcome: "open",
            notes: "Imported from Wealthsimple",
          };
          optionGroups.set(key, pos);
        } else {
          pos.contracts += Math.max(1, Math.round(qty));
          pos.premium += Math.abs(net);
          pos.fees += comm;
        }
        continue;
      }
      // buy-to-close
      if (/buy|close|cover/.test(activity) && pos && pos.outcome === "open") {
        pos.outcome = "closed";
        pos.closeDate = date!;
        pos.closeCost = (pos.closeCost ?? 0) + Math.abs(net);
        pos.fees += comm;
        continue;
      }
      skipped++;
      continue;
    }

    // non-option rows: only take plain stock trades; skip cash/dividends/fees/transfers
    const isTrade = /trade|buy|sell/.test(activity);
    const looksLikeAssignmentShares = /assign|exercis|option/.test(activity);
    if (isTrade && qty > 0 && price > 0 && !looksLikeAssignmentShares && /^[A-Z.]{1,6}$/.test(sym)) {
      stockTrades.push({
        type: "stock",
        side: /sell/.test(activity) || net > 0 ? "sell" : "buy",
        ticker: sym, shares: qty, price, date: date!, fees: comm,
        notes: "Imported from Wealthsimple",
      });
    } else {
      skipped++;
    }
  }

  const trades: NewTrade[] = [...optionGroups.values(), ...stockTrades];
  if (trades.length === 0)
    errors.push("No option or stock rows recognized. Is this a Wealthsimple activities export? Try the generic CSV instead.");
  return { trades, errors, skipped };
}

// Sample generic CSV the user can copy as a template.
export const GENERIC_CSV_TEMPLATE = `type,ticker,kind/side,contracts/shares,strike/price,opendate/date,expiry,premium,fees,outcome,closeDate,closeCost,delta,notes
option,AAPL,put,1,180,2026-05-01,2026-05-16,210,1.05,expired,,,0.22,Weekly CSP
option,AAPL,put,1,185,2026-05-20,2026-06-06,240,1.05,assigned,2026-06-06,,0.41,Got assigned
stock,AAPL,sell,100,192,2026-06-20,,,0,1.00,,,,Called away
option,F,put,2,11,2026-06-02,2026-06-20,46,1.30,open,,,0.18,Open CSP`;
