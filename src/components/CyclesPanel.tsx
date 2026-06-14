"use client";
import { useState } from "react";
import { useWheelhouse } from "@/lib/store";
import { Cycle, OptionTrade, Trade } from "@/lib/types";
import { cycleBenchmark, profitIfCalled } from "@/lib/engine";
import { fmtDate, fmtMoney, fmtNum } from "@/lib/format";
import { Badge, Card, Empty, Money, Pct } from "./ui";

export function CyclesPanel() {
  const { cycles } = useWheelhouse();
  if (cycles.length === 0)
    return <Empty>No wheel cycles yet. A cycle forms automatically once you sell a put or buy shares on a ticker.</Empty>;

  return (
    <div className="space-y-6">
      <p className="text-sm text-muted">
        A <span className="text-foreground">cycle</span> is one full turn of the wheel on a ticker — from the first put you
        sell (or shares you buy) until you&apos;re flat again. Wheelhouse links the legs for you.
      </p>
      {cycles.map((c) => <CycleCard key={c.id} cycle={c} />)}
    </div>
  );
}

function CycleCard({ cycle }: { cycle: Cycle }) {
  const { trades, prices } = useWheelhouse();
  const [open, setOpen] = useState(false);
  const legs = cycle.tradeIds.map((id) => trades.find((t) => t.id === id)).filter(Boolean) as Trade[];
  const total = cycle.realizedPnL + (cycle.unrealizedPnL ?? 0);
  const bench = cycleBenchmark(cycle, trades, prices);
  const ifCalled = profitIfCalled(cycle, trades);

  return (
    <Card className="p-0 overflow-hidden">
      <button onClick={() => setOpen((o) => !o)} className="flex w-full items-center gap-4 p-5 text-left hover:bg-white/[0.02]">
        <div className="flex w-28 shrink-0 items-center gap-2">
          <span className="text-lg font-semibold">{cycle.ticker}</span>
          <Badge kind={cycle.status}>{cycle.status}</Badge>
        </div>
        <div className="hidden flex-1 text-xs text-muted sm:block">
          {fmtDate(cycle.startDate)} → {cycle.endDate ? fmtDate(cycle.endDate) : "now"} · {fmtNum(cycle.daysHeld)}d · {legs.length} {legs.length === 1 ? "leg" : "legs"}
        </div>
        <div className="grid grid-cols-3 gap-6 text-right">
          <Metric label="Premium"><Money value={cycle.premiumCollected} /></Metric>
          <Metric label={cycle.status === "active" ? "P&L (incl. unreal.)" : "Net P&L"}><Money value={total} sign /></Metric>
          <Metric label="Annualized"><Pct value={cycle.annualizedReturn} /></Metric>
        </div>
        <span className={`ml-2 text-muted transition ${open ? "rotate-90" : ""}`}>›</span>
      </button>

      {open && (
        <div className="border-t border-border bg-black/20 px-5 py-4">
          <div className="mb-4 grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
            <Stat label="Capital deployed" value={fmtMoney(cycle.capitalDeployed, { cents: false })} />
            <Stat label="Option premium" value={<Money value={cycle.premiumCollected} />} />
            <Stat label="Share P&L" value={<Money value={cycle.stockPnL} sign />} />
            {cycle.sharesHeld > 0 ? (
              <Stat label={`Holding ${fmtNum(cycle.sharesHeld)} sh @`} value={fmtMoney(cycle.adjustedCostBasis ?? 0)} hint="adj. cost basis" />
            ) : (
              <Stat label="Unrealized" value={<Money value={cycle.unrealizedPnL ?? 0} sign />} />
            )}
          </div>

          {ifCalled && (
            <div className="mb-4 flex items-center justify-between rounded-lg bg-violet-500/10 px-3 py-2 text-sm ring-1 ring-inset ring-violet-500/20">
              <span className="text-muted">If shares are called away at ${ifCalled.strike}</span>
              <span className="nums font-semibold text-violet-200">cycle profit <Money value={ifCalled.pnl} sign /></span>
            </div>
          )}

          {bench && <BenchmarkBar bench={bench} ticker={cycle.ticker} />}

          <div className="overflow-hidden rounded-lg border border-border">
            <table className="w-full text-sm">
              <tbody>
                {legs.map((t) => <LegRow key={t.id} trade={t} />)}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </Card>
  );
}

function BenchmarkBar({ bench, ticker }: { bench: NonNullable<ReturnType<typeof cycleBenchmark>>; ticker: string }) {
  const won = bench.edge >= 0;
  return (
    <div className="mb-4 rounded-lg bg-white/[0.03] p-3">
      <div className="mb-2 flex items-center justify-between text-xs">
        <span className="uppercase tracking-wide text-muted">Wheel vs. buy &amp; hold</span>
        <span className="text-muted">
          buy {ticker} @ {fmtMoney(bench.entryPrice)} → {fmtMoney(bench.exitPrice)}{bench.exitIsLive ? " (live)" : ""}
        </span>
      </div>
      <div className="flex items-center gap-3 text-sm">
        <div className="flex-1">
          <div className="text-[10px] uppercase tracking-wide text-muted">Wheel</div>
          <Money value={bench.wheelPnL} sign className="font-semibold" />
        </div>
        <div className="flex-1">
          <div className="text-[10px] uppercase tracking-wide text-muted">Buy &amp; hold</div>
          <Money value={bench.buyHoldPnL} sign className="font-semibold" />
        </div>
        <div className={`rounded-md px-2 py-1 text-right ${won ? "bg-emerald-500/15 text-emerald-300" : "bg-rose-500/15 text-rose-300"}`}>
          <div className="text-[10px] uppercase tracking-wide opacity-80">Edge</div>
          <span className="nums font-semibold">{won ? "+" : "−"}{fmtMoney(Math.abs(bench.edge), { cents: false })}</span>
        </div>
      </div>
    </div>
  );
}

function LegRow({ trade }: { trade: Trade }) {
  if (trade.type === "stock") {
    return (
      <tr className="border-b border-border/60 last:border-0">
        <td className="px-3 py-2"><Badge kind={trade.side}>{trade.side}</Badge></td>
        <td className="px-3 py-2 text-muted">{fmtNum(trade.shares)} shares @ {fmtMoney(trade.price)}</td>
        <td className="px-3 py-2 text-muted">{fmtDate(trade.date)}</td>
        <td className="px-3 py-2 text-right text-muted">{trade.notes}</td>
      </tr>
    );
  }
  const o = trade as OptionTrade;
  return (
    <tr className="border-b border-border/60 last:border-0">
      <td className="px-3 py-2 whitespace-nowrap"><Badge kind={o.kind} /> <Badge kind={o.outcome} /></td>
      <td className="px-3 py-2 nums">{o.contracts}× ${o.strike} · exp {fmtDate(o.expiry)}</td>
      <td className="px-3 py-2 text-muted">{fmtDate(o.openDate)}</td>
      <td className="px-3 py-2 text-right"><Money value={o.premium - (o.outcome === "closed" ? o.closeCost ?? 0 : 0) - o.fees} sign /></td>
    </tr>
  );
}

function Metric({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="text-[10px] uppercase tracking-wide text-muted">{label}</div>
      <div className="text-sm font-semibold nums">{children}</div>
    </div>
  );
}

function Stat({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) {
  return (
    <div className="rounded-lg bg-white/[0.03] px-3 py-2">
      <div className="text-[10px] uppercase tracking-wide text-muted">{label}</div>
      <div className="mt-0.5 font-medium nums">{value}</div>
      {hint && <div className="text-[10px] text-muted">{hint}</div>}
    </div>
  );
}
