"use client";
import { useState } from "react";
import { NewTrade, OptionOutcome, OptionTrade, StockTrade, Trade } from "@/lib/types";
import { todayISO } from "@/lib/format";
import { Button } from "./ui";

type Draft = Record<string, string>;

function optionToDraft(t?: OptionTrade): Draft {
  return {
    kind: t?.kind ?? "put",
    ticker: t?.ticker ?? "",
    contracts: String(t?.contracts ?? 1),
    strike: t?.strike != null ? String(t.strike) : "",
    openDate: t?.openDate ?? todayISO(),
    expiry: t?.expiry ?? "",
    premium: t?.premium != null ? String(t.premium) : "",
    fees: String(t?.fees ?? 0),
    outcome: t?.outcome ?? "open",
    closeDate: t?.closeDate ?? "",
    closeCost: t?.closeCost != null ? String(t.closeCost) : "",
    delta: t?.delta != null ? String(t.delta) : "",
    notes: t?.notes ?? "",
  };
}

function stockToDraft(t?: StockTrade): Draft {
  return {
    side: t?.side ?? "buy",
    ticker: t?.ticker ?? "",
    shares: t?.shares != null ? String(t.shares) : "",
    price: t?.price != null ? String(t.price) : "",
    date: t?.date ?? todayISO(),
    fees: String(t?.fees ?? 0),
    notes: t?.notes ?? "",
  };
}

export function TradeForm({
  initial, onSubmit, onCancel,
}: {
  initial?: Trade;
  onSubmit: (t: NewTrade | Trade) => void;
  onCancel: () => void;
}) {
  const [tab, setTab] = useState<"option" | "stock">(initial?.type ?? "option");
  const [opt, setOpt] = useState<Draft>(optionToDraft(initial?.type === "option" ? initial : undefined));
  const [stk, setStk] = useState<Draft>(stockToDraft(initial?.type === "stock" ? initial : undefined));
  const editing = !!initial;

  const num = (s: string) => parseFloat(s) || 0;

  function submit() {
    if (tab === "option") {
      if (!opt.ticker || !opt.strike || !opt.openDate || !opt.expiry || !opt.premium) return;
      const outcome = opt.outcome as OptionOutcome;
      const t: Omit<OptionTrade, "id"> = {
        type: "option", kind: opt.kind as "put" | "call", ticker: opt.ticker.toUpperCase().trim(),
        contracts: Math.max(1, Math.round(num(opt.contracts))), strike: num(opt.strike),
        openDate: opt.openDate, expiry: opt.expiry, premium: Math.abs(num(opt.premium)), fees: Math.abs(num(opt.fees)),
        outcome,
        closeDate: outcome !== "open" ? opt.closeDate || opt.expiry : undefined,
        closeCost: outcome === "closed" ? Math.abs(num(opt.closeCost)) : undefined,
        delta: opt.delta ? Math.abs(num(opt.delta)) : undefined,
        notes: opt.notes || undefined,
      };
      onSubmit(editing ? { ...t, id: (initial as Trade).id } : t);
    } else {
      if (!stk.ticker || !stk.shares || !stk.price || !stk.date) return;
      const t: Omit<StockTrade, "id"> = {
        type: "stock", side: stk.side as "buy" | "sell", ticker: stk.ticker.toUpperCase().trim(),
        shares: Math.abs(num(stk.shares)), price: num(stk.price), date: stk.date, fees: Math.abs(num(stk.fees)),
        notes: stk.notes || undefined,
      };
      onSubmit(editing ? { ...t, id: (initial as Trade).id } : t);
    }
  }

  const oset = (k: string, v: string) => setOpt((p) => ({ ...p, [k]: v }));
  const sset = (k: string, v: string) => setStk((p) => ({ ...p, [k]: v }));

  return (
    <div>
      {!editing && (
        <div className="mb-4 inline-flex rounded-lg bg-white/5 p-1 ring-1 ring-inset ring-border">
          {(["option", "stock"] as const).map((t) => (
            <button key={t} onClick={() => setTab(t)}
              className={`rounded-md px-3 py-1 text-sm capitalize ${tab === t ? "bg-accent text-[#06281c] font-semibold" : "text-muted hover:text-foreground"}`}>
              {t === "option" ? "Option" : "Shares"}
            </button>
          ))}
        </div>
      )}

      {tab === "option" ? (
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label>Type</label>
            <select value={opt.kind} onChange={(e) => oset("kind", e.target.value)}>
              <option value="put">Cash-secured put</option>
              <option value="call">Covered call</option>
            </select>
          </div>
          <div>
            <label>Ticker</label>
            <input value={opt.ticker} onChange={(e) => oset("ticker", e.target.value)} placeholder="AAPL" autoFocus />
          </div>
          <div>
            <label>Contracts</label>
            <input type="number" min={1} value={opt.contracts} onChange={(e) => oset("contracts", e.target.value)} />
          </div>
          <div>
            <label>Strike</label>
            <input type="number" step="any" value={opt.strike} onChange={(e) => oset("strike", e.target.value)} placeholder="180" />
          </div>
          <div>
            <label>Date opened</label>
            <input type="date" value={opt.openDate} onChange={(e) => oset("openDate", e.target.value)} />
          </div>
          <div>
            <label>Expiry</label>
            <input type="date" value={opt.expiry} onChange={(e) => oset("expiry", e.target.value)} />
          </div>
          <div>
            <label>Premium received ($ total)</label>
            <input type="number" step="any" value={opt.premium} onChange={(e) => oset("premium", e.target.value)} placeholder="210" />
          </div>
          <div>
            <label>Fees ($)</label>
            <input type="number" step="any" value={opt.fees} onChange={(e) => oset("fees", e.target.value)} />
          </div>
          <div>
            <label>Outcome</label>
            <select value={opt.outcome} onChange={(e) => oset("outcome", e.target.value)}>
              <option value="open">Open</option>
              <option value="expired">Expired worthless</option>
              <option value="assigned">Assigned</option>
              <option value="closed">Bought to close</option>
            </select>
          </div>
          <div>
            <label>|Delta| at open (optional)</label>
            <input type="number" step="any" min={0} max={1} value={opt.delta} onChange={(e) => oset("delta", e.target.value)} placeholder="0.30" />
          </div>
          {opt.outcome !== "open" && (
            <div>
              <label>Close date</label>
              <input type="date" value={opt.closeDate} onChange={(e) => oset("closeDate", e.target.value)} />
            </div>
          )}
          {opt.outcome === "closed" && (
            <div>
              <label>Cost to close ($ total)</label>
              <input type="number" step="any" value={opt.closeCost} onChange={(e) => oset("closeCost", e.target.value)} placeholder="40" />
            </div>
          )}
          <div className="col-span-2">
            <label>Notes</label>
            <input value={opt.notes} onChange={(e) => oset("notes", e.target.value)} />
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label>Side</label>
            <select value={stk.side} onChange={(e) => sset("side", e.target.value)}>
              <option value="buy">Buy</option>
              <option value="sell">Sell</option>
            </select>
          </div>
          <div>
            <label>Ticker</label>
            <input value={stk.ticker} onChange={(e) => sset("ticker", e.target.value)} placeholder="AAPL" />
          </div>
          <div>
            <label>Shares</label>
            <input type="number" step="any" value={stk.shares} onChange={(e) => sset("shares", e.target.value)} placeholder="100" />
          </div>
          <div>
            <label>Price / share</label>
            <input type="number" step="any" value={stk.price} onChange={(e) => sset("price", e.target.value)} placeholder="185" />
          </div>
          <div>
            <label>Date</label>
            <input type="date" value={stk.date} onChange={(e) => sset("date", e.target.value)} />
          </div>
          <div>
            <label>Fees ($)</label>
            <input type="number" step="any" value={stk.fees} onChange={(e) => sset("fees", e.target.value)} />
          </div>
          <div className="col-span-2">
            <label>Notes</label>
            <input value={stk.notes} onChange={(e) => sset("notes", e.target.value)} />
          </div>
        </div>
      )}

      <div className="mt-5 flex justify-end gap-2">
        <Button onClick={onCancel}>Cancel</Button>
        <Button variant="primary" onClick={submit}>{editing ? "Save changes" : "Add trade"}</Button>
      </div>
    </div>
  );
}
