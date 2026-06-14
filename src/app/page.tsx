"use client";
import { useState } from "react";
import { useWheelhouse } from "@/lib/store";
import { SAMPLE_DATA } from "@/lib/sample";
import { Dashboard } from "@/components/Dashboard";
import { TradesPanel } from "@/components/TradesPanel";
import { CyclesPanel } from "@/components/CyclesPanel";
import { CalendarPanel } from "@/components/CalendarPanel";
import { RiskPanel } from "@/components/RiskPanel";
import { DataModal } from "@/components/DataModal";
import { WrappedModal } from "@/components/WrappedModal";
import { Button } from "@/components/ui";

const TABS = [
  { id: "dashboard", label: "Dashboard" },
  { id: "cycles", label: "Wheel cycles" },
  { id: "calendar", label: "Premium" },
  { id: "risk", label: "Assignment risk" },
  { id: "trades", label: "Trades" },
] as const;
type TabId = (typeof TABS)[number]["id"];

export default function Home() {
  const { loaded, trades, replaceAll, clearAll, risks } = useWheelhouse();
  const [tab, setTab] = useState<TabId>("dashboard");
  const [dataOpen, setDataOpen] = useState(false);
  const [wrappedOpen, setWrappedOpen] = useState(false);
  const atRisk = risks.filter((r) => r.level === "high").length;

  return (
    <div className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-4 py-6">
        <div className="flex items-center gap-3">
          <Logo />
          <div>
            <h1 className="text-lg font-semibold leading-tight">Wheelhouse</h1>
            <p className="text-xs text-muted">Options wheel tracker · your data stays in this browser</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {trades.length > 0 && <Button onClick={() => setWrappedOpen(true)}>✨ Wrapped</Button>}
          <Button onClick={() => setDataOpen(true)}>Import / Export</Button>
          {trades.length > 0 && (
            <Button variant="danger" onClick={() => { if (confirm("Erase all trades from this browser? Export a backup first if you want to keep them.")) clearAll(); }}>
              Clear
            </Button>
          )}
        </div>
      </header>

      <nav className="sticky top-0 z-30 -mx-4 mb-6 flex gap-1 overflow-x-auto border-b border-border bg-background/80 px-4 backdrop-blur sm:mx-0 sm:px-0">
        {TABS.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={`relative whitespace-nowrap px-3 py-3 text-sm transition ${tab === t.id ? "text-foreground" : "text-muted hover:text-foreground"}`}>
            {t.label}
            {t.id === "risk" && atRisk > 0 && (
              <span className="ml-1.5 rounded-full bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-rose-300">{atRisk}</span>
            )}
            {tab === t.id && <span className="absolute inset-x-2 -bottom-px h-0.5 rounded bg-accent" />}
          </button>
        ))}
      </nav>

      {!loaded ? (
        <div className="py-20 text-center text-sm text-muted">Loading…</div>
      ) : trades.length === 0 && tab === "dashboard" ? (
        <FirstRun onSample={() => replaceAll(SAMPLE_DATA)} onAdd={() => setTab("trades")} />
      ) : (
        <main>
          {tab === "dashboard" && <Dashboard />}
          {tab === "cycles" && <CyclesPanel />}
          {tab === "calendar" && <CalendarPanel />}
          {tab === "risk" && <RiskPanel />}
          {tab === "trades" && <TradesPanel />}
        </main>
      )}

      <footer className="mt-16 border-t border-border pt-6 text-center text-xs text-muted">
        Wheelhouse is a tracker, not advice. No quotes are fetched; nothing is uploaded. Open source · MIT.
      </footer>

      {dataOpen && <DataModal onClose={() => setDataOpen(false)} />}
      {wrappedOpen && <WrappedModal onClose={() => setWrappedOpen(false)} />}
    </div>
  );
}

function FirstRun({ onSample, onAdd }: { onSample: () => void; onAdd: () => void }) {
  return (
    <div className="card mx-auto max-w-xl p-8 text-center">
      <Logo big />
      <h2 className="mt-4 text-xl font-semibold">Track the wheel, properly.</h2>
      <p className="mx-auto mt-2 max-w-md text-sm text-muted">
        Log your cash-secured puts and covered calls. Wheelhouse links them into full cycles and shows your real
        annualized return on capital, premium income, and what&apos;s at risk of assignment — all in your browser.
      </p>
      <div className="mt-6 flex justify-center gap-3">
        <Button variant="primary" onClick={onAdd}>Add your first trade</Button>
        <Button onClick={onSample}>Load sample portfolio</Button>
      </div>
    </div>
  );
}

function Logo({ big = false }: { big?: boolean }) {
  const s = big ? 44 : 30;
  return (
    <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={big ? "mx-auto" : ""}>
      <circle cx="24" cy="24" r="21" stroke="var(--accent)" strokeWidth="2.5" />
      <circle cx="24" cy="24" r="5" fill="var(--accent)" />
      {[0, 60, 120, 180, 240, 300].map((deg) => (
        <line key={deg} x1="24" y1="24"
          x2={24 + 19 * Math.cos((deg * Math.PI) / 180)}
          y2={24 + 19 * Math.sin((deg * Math.PI) / 180)}
          stroke="var(--accent)" strokeWidth="2" strokeOpacity="0.55" />
      ))}
    </svg>
  );
}
