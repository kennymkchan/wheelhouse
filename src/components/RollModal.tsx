"use client";
import { useState } from "react";
import { OptionTrade } from "@/lib/types";
import { useWheelhouse } from "@/lib/store";
import { todayISO } from "@/lib/format";
import { Badge, Button, Modal } from "./ui";

// Roll an open short option: buy it back and sell a new one further out (and/or
// at a new strike), kept as one continuous position in the cycle.
export function RollModal({ option, onClose }: { option: OptionTrade; onClose: () => void }) {
  const { rollOption } = useWheelhouse();
  const [closeCost, setCloseCost] = useState("");
  const [closeDate, setCloseDate] = useState(todayISO());
  const [strike, setStrike] = useState(String(option.strike));
  const [expiry, setExpiry] = useState("");
  const [premium, setPremium] = useState("");
  const [contracts, setContracts] = useState(String(option.contracts));
  const [fees, setFees] = useState(String(option.fees));
  const [delta, setDelta] = useState(option.delta != null ? String(option.delta) : "");

  const n = (s: string) => parseFloat(s) || 0;
  const net = n(premium) - n(closeCost);

  function submit() {
    if (!expiry || !premium || !strike) return;
    rollOption(option.id, Math.abs(n(closeCost)), closeDate, {
      type: "option",
      kind: option.kind,
      ticker: option.ticker,
      contracts: Math.max(1, Math.round(n(contracts))),
      strike: n(strike),
      openDate: closeDate,
      expiry,
      premium: Math.abs(n(premium)),
      fees: Math.abs(n(fees)),
      outcome: "open",
      delta: delta ? Math.abs(n(delta)) : undefined,
      notes: `Rolled from $${option.strike} exp ${option.expiry}`,
    });
    onClose();
  }

  return (
    <Modal title={`Roll ${option.ticker} ${option.kind}`} onClose={onClose}>
      <div className="mb-4 flex items-center gap-2 text-sm text-muted">
        <Badge kind={option.kind} /> {option.contracts}× ${option.strike} · exp {option.expiry}
        <span className="mx-1">→</span> new leg below
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label>Cost to close ($ total debit)</label>
          <input type="number" step="any" value={closeCost} onChange={(e) => setCloseCost(e.target.value)} placeholder="120" autoFocus />
        </div>
        <div>
          <label>Roll date</label>
          <input type="date" value={closeDate} onChange={(e) => setCloseDate(e.target.value)} />
        </div>
        <div className="col-span-2 mt-1 border-t border-border pt-3 text-xs uppercase tracking-wide text-muted">New leg</div>
        <div>
          <label>New strike</label>
          <input type="number" step="any" value={strike} onChange={(e) => setStrike(e.target.value)} />
        </div>
        <div>
          <label>New expiry</label>
          <input type="date" value={expiry} onChange={(e) => setExpiry(e.target.value)} />
        </div>
        <div>
          <label>New premium ($ total credit)</label>
          <input type="number" step="any" value={premium} onChange={(e) => setPremium(e.target.value)} placeholder="180" />
        </div>
        <div>
          <label>Contracts</label>
          <input type="number" min={1} value={contracts} onChange={(e) => setContracts(e.target.value)} />
        </div>
        <div>
          <label>Fees ($)</label>
          <input type="number" step="any" value={fees} onChange={(e) => setFees(e.target.value)} />
        </div>
        <div>
          <label>|Delta| (optional)</label>
          <input type="number" step="any" min={0} max={1} value={delta} onChange={(e) => setDelta(e.target.value)} />
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between rounded-lg bg-white/[0.03] px-3 py-2 text-sm">
        <span className="text-muted">Net credit on the roll</span>
        <span className={`nums font-semibold ${net >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
          {net >= 0 ? "+" : "−"}${Math.abs(net).toFixed(2)}
        </span>
      </div>

      <div className="mt-5 flex justify-end gap-2">
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="primary" onClick={submit}>Roll position</Button>
      </div>
    </Modal>
  );
}
