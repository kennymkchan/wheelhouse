"use client";
import { useMemo, useState } from "react";
import { useWheelhouse } from "@/lib/store";
import { fmtMoney, monthLabel, parseISO } from "@/lib/format";
import { Card, Empty, Money, SectionTitle } from "./ui";

export function CalendarPanel() {
  const { dailyPremium, monthlyPremium } = useWheelhouse();
  const years = useMemo(() => {
    const ys = new Set<number>();
    for (const k of dailyPremium.keys()) ys.add(Number(k.slice(0, 4)));
    return [...ys].sort((a, b) => b - a);
  }, [dailyPremium]);
  const [year, setYear] = useState<number | null>(null);
  const activeYear = year ?? years[0] ?? new Date().getFullYear();

  const total = monthlyPremium.reduce((a, m) => a + m.premium, 0);
  const yearTotal = monthlyPremium.filter((m) => m.key.startsWith(String(activeYear))).reduce((a, m) => a + m.premium, 0);

  if (dailyPremium.size === 0)
    return <Empty>No premium recorded yet. Sell a put or call and it&apos;ll show up here, day by day.</Empty>;

  const maxDay = Math.max(1, ...[...dailyPremium.values()].map(Math.abs));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          {years.map((y) => (
            <button key={y} onClick={() => setYear(y)}
              className={`rounded-lg px-3 py-1.5 text-sm ${y === activeYear ? "bg-accent text-[#06281c] font-semibold" : "bg-white/5 text-muted ring-1 ring-inset ring-border hover:text-foreground"}`}>
              {y}
            </button>
          ))}
        </div>
        <div className="text-sm text-muted">
          {activeYear} premium <Money value={yearTotal} className="ml-1 text-base font-semibold" /> · all-time <Money value={total} className="ml-1 font-semibold" />
        </div>
      </div>

      <Card>
        <SectionTitle hint="darker green = bigger credit day">Premium heatmap</SectionTitle>
        <div className="space-y-3">
          {Array.from({ length: 12 }, (_, m) => (
            <MonthRow key={m} year={activeYear} month={m} daily={dailyPremium} max={maxDay} />
          ))}
        </div>
      </Card>

      <Card>
        <SectionTitle>Monthly totals</SectionTitle>
        <div className="space-y-2">
          {monthlyPremium.filter((m) => m.key.startsWith(String(activeYear))).reverse().map((m) => (
            <div key={m.key} className="flex items-center gap-3">
              <div className="w-20 shrink-0 text-sm text-muted">{monthLabel(m.key)}</div>
              <div className="h-5 flex-1 overflow-hidden rounded bg-white/5">
                <div className={`h-full ${m.premium >= 0 ? "bg-emerald-400/70" : "bg-rose-400/70"}`}
                  style={{ width: `${Math.min(100, (Math.abs(m.premium) / Math.max(1, ...monthlyPremium.map((x) => Math.abs(x.premium)))) * 100)}%` }} />
              </div>
              <div className="w-24 shrink-0 text-right"><Money value={m.premium} /></div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

function MonthRow({ year, month, daily, max }: { year: number; month: number; daily: Map<string, number>; max: number }) {
  const first = new Date(year, month, 1);
  const days = new Date(year, month + 1, 0).getDate();
  const lead = first.getDay();
  const cells: (string | null)[] = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => {
    const d = `${year}-${String(month + 1).padStart(2, "0")}-${String(i + 1).padStart(2, "0")}`;
    return d;
  })];

  return (
    <div className="flex items-center gap-3">
      <div className="w-9 shrink-0 text-xs text-muted">{first.toLocaleDateString("en-US", { month: "short" })}</div>
      <div className="flex flex-wrap gap-1">
        {cells.map((d, i) => {
          if (!d) return <div key={i} className="h-4 w-4" />;
          const v = daily.get(d) ?? 0;
          const intensity = v === 0 ? 0 : 0.2 + (Math.abs(v) / max) * 0.8;
          const bg = v > 0 ? `rgba(52,211,153,${intensity})` : v < 0 ? `rgba(248,113,113,${intensity})` : "rgba(255,255,255,0.05)";
          return (
            <div key={i} title={v ? `${fmtMoney(v)} on ${parseISO(d).toLocaleDateString("en-US", { month: "short", day: "numeric" })}` : parseISO(d).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
              className="h-4 w-4 rounded-[3px]" style={{ background: bg }} />
          );
        })}
      </div>
    </div>
  );
}
