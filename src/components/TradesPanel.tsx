"use client";
import { useMemo, useState } from "react";
import { useWheelhouse } from "@/lib/store";
import { NewTrade, OptionTrade, Trade } from "@/lib/types";
import { fmtDate, fmtMoney, fmtNum } from "@/lib/format";
import { legNetPremium } from "@/lib/engine";
import { Badge, Button, Empty, Modal, Money } from "./ui";
import { TradeForm } from "./TradeForm";

export function TradesPanel() {
  const { trades, addTrade, updateTrade, removeTrade } = useWheelhouse();
  const [editing, setEditing] = useState<Trade | null>(null);
  const [adding, setAdding] = useState(false);
  const [filter, setFilter] = useState("");

  const sorted = useMemo(() => {
    const key = (t: Trade) => (t.type === "option" ? t.openDate : t.date);
    return [...trades].sort((a, b) => key(b).localeCompare(key(a)));
  }, [trades]);

  const shown = sorted.filter((t) => !filter || t.ticker.toLowerCase().includes(filter.toLowerCase()));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <input className="max-w-56" placeholder="Filter by ticker…" value={filter} onChange={(e) => setFilter(e.target.value)} />
        <Button variant="primary" onClick={() => setAdding(true)}>+ Add trade</Button>
      </div>

      {shown.length === 0 ? (
        <Empty>No trades. Add your first cash-secured put or covered call to get rolling.</Empty>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase tracking-wide text-muted">
              <tr className="border-b border-border">
                <th className="px-4 py-3 font-medium">Date</th>
                <th className="px-4 py-3 font-medium">Ticker</th>
                <th className="px-4 py-3 font-medium">Position</th>
                <th className="px-4 py-3 font-medium">Detail</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 text-right font-medium">P&L / Credit</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {shown.map((t) => (
                <Row key={t.id} trade={t} onEdit={() => setEditing(t)} onDelete={() => removeTrade(t.id)} />
              ))}
            </tbody>
          </table>
        </div>
      )}

      {(adding || editing) && (
        <Modal title={editing ? "Edit trade" : "Add trade"} onClose={() => { setAdding(false); setEditing(null); }} wide>
          <TradeForm
            initial={editing ?? undefined}
            onCancel={() => { setAdding(false); setEditing(null); }}
            onSubmit={(t) => {
              if (editing) updateTrade(t as Trade);
              else addTrade(t as NewTrade);
              setAdding(false); setEditing(null);
            }}
          />
        </Modal>
      )}
    </div>
  );
}

function Row({ trade, onEdit, onDelete }: { trade: Trade; onEdit: () => void; onDelete: () => void }) {
  if (trade.type === "stock") {
    const flow = (trade.side === "sell" ? 1 : -1) * (trade.price * trade.shares) - trade.fees;
    return (
      <tr className="border-b border-border/50 last:border-0 hover:bg-white/[0.02]">
        <td className="px-4 py-3 text-muted nums">{fmtDate(trade.date)}</td>
        <td className="px-4 py-3 font-medium">{trade.ticker}</td>
        <td className="px-4 py-3"><Badge kind="stock" />{" "}<Badge kind={trade.side} /></td>
        <td className="px-4 py-3 text-muted nums">{fmtNum(trade.shares)} sh @ {fmtMoney(trade.price)}</td>
        <td className="px-4 py-3 text-muted">—</td>
        <td className="px-4 py-3 text-right"><Money value={flow} sign /></td>
        <Actions onEdit={onEdit} onDelete={onDelete} />
      </tr>
    );
  }
  const o = trade as OptionTrade;
  return (
    <tr className="border-b border-border/50 last:border-0 hover:bg-white/[0.02]">
      <td className="px-4 py-3 text-muted nums">{fmtDate(o.openDate)}</td>
      <td className="px-4 py-3 font-medium">{o.ticker}</td>
      <td className="px-4 py-3"><Badge kind={o.kind} /></td>
      <td className="px-4 py-3 text-muted nums">{o.contracts}× ${o.strike} · exp {fmtDate(o.expiry)}</td>
      <td className="px-4 py-3"><Badge kind={o.outcome} /></td>
      <td className="px-4 py-3 text-right"><Money value={legNetPremium(o)} sign /></td>
      <Actions onEdit={onEdit} onDelete={onDelete} />
    </tr>
  );
}

function Actions({ onEdit, onDelete }: { onEdit: () => void; onDelete: () => void }) {
  return (
    <td className="px-4 py-3 text-right whitespace-nowrap">
      <button onClick={onEdit} className="rounded px-2 py-1 text-xs text-muted hover:bg-white/10 hover:text-foreground">Edit</button>
      <button onClick={() => { if (confirm("Delete this trade?")) onDelete(); }} className="rounded px-2 py-1 text-xs text-muted hover:bg-rose-500/20 hover:text-rose-300">Delete</button>
    </td>
  );
}
