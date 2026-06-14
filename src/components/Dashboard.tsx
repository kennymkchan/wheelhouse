"use client";
import { useWheelhouse } from "@/lib/store";
import { fmtMoney, fmtPct, fmtNum, monthLabel } from "@/lib/format";
import { Card, Money, Pct, SectionTitle, Empty } from "./ui";

function Tile({ label, value, sub, accent }: { label: string; value: React.ReactNode; sub?: React.ReactNode; accent?: boolean }) {
  return (
    <Card className={accent ? "ring-1 ring-accent/30" : ""}>
      <div className="text-xs uppercase tracking-wide text-muted">{label}</div>
      <div className="mt-2 text-2xl font-semibold nums">{value}</div>
      {sub && <div className="mt-1 text-xs text-muted">{sub}</div>}
    </Card>
  );
}

export function Dashboard() {
  const { kpis, monthlyPremium, cycles, edge } = useWheelhouse();
  const maxMonth = Math.max(1, ...monthlyPremium.map((m) => Math.abs(m.premium)));
  const recent = monthlyPremium.slice(-12);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Tile accent label="Premium collected" value={<Money value={kpis.premiumCollected} />}
          sub={<>This month <Money value={kpis.premiumThisMonth} sign /></>} />
        <Tile label="Realized P&L" value={<Money value={kpis.realizedPnL} sign />}
          sub={<>Unrealized <Money value={kpis.unrealizedPnL} sign /></>} />
        <Tile label="Annualized return" value={<Pct value={kpis.annualizedReturn} />}
          sub="on capital, closed cycles" />
        <Tile label="Capital at risk" value={fmtMoney(kpis.capitalDeployed, { cents: false })}
          sub={`${kpis.activeCycles} active · ${kpis.closedCycles} closed`} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <SectionTitle hint="net of buy-to-close & fees">Premium income by month</SectionTitle>
          {recent.length === 0 ? (
            <Empty>No trades yet. Add one or load the sample portfolio to see your premium build up.</Empty>
          ) : (
            <div className="flex h-44 items-end gap-2">
              {recent.map((m) => {
                const h = Math.max(4, (Math.abs(m.premium) / maxMonth) * 100);
                const pos = m.premium >= 0;
                return (
                  <div key={m.key} className="group flex h-full flex-1 flex-col items-center justify-end gap-1">
                    <div className="text-[10px] text-muted opacity-0 transition group-hover:opacity-100 nums">{fmtMoney(m.premium, { cents: false })}</div>
                    <div className={`w-full rounded-t ${pos ? "bg-emerald-400/80" : "bg-rose-400/80"}`} style={{ height: `${h}%` }} />
                    <div className="text-[10px] text-muted">{monthLabel(m.key).split(" ")[0]}</div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        <Card>
          <SectionTitle>Track record</SectionTitle>
          <dl className="space-y-3 text-sm">
            <Row label="Win rate (resolved legs)" value={fmtPct(kpis.winRate, 0)} />
            <Row label="Cycles completed" value={fmtNum(kpis.closedCycles)} />
            <Row label="Cycles in progress" value={fmtNum(kpis.activeCycles)} />
            <Row label="Best closed cycle" value={<BestCycle cycles={cycles} />} />
            <Row label={`Edge vs. buy & hold (${edge.counted})`} value={edge.counted ? <Money value={edge.edge} sign /> : <span className="text-muted">add prices</span>} />
          </dl>
        </Card>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between border-b border-border/60 pb-2 last:border-0">
      <dt className="text-muted">{label}</dt>
      <dd className="nums font-medium">{value}</dd>
    </div>
  );
}

function BestCycle({ cycles }: { cycles: ReturnType<typeof useWheelhouse>["cycles"] }) {
  const closed = cycles.filter((c) => c.status === "closed");
  if (!closed.length) return <span className="text-muted">—</span>;
  const best = closed.reduce((a, b) => (b.annualizedReturn > a.annualizedReturn ? b : a));
  return <span>{best.ticker} <Pct value={best.annualizedReturn} /></span>;
}
