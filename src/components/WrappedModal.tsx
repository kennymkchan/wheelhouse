"use client";
import { useMemo, useState } from "react";
import { useWheelhouse } from "@/lib/store";
import { wrappedStats, wrappedYears, WrappedStats } from "@/lib/engine";
import { fmtMoney, fmtPct, fmtSignedPct, monthLabel } from "@/lib/format";
import { Button, Empty, Modal } from "./ui";

// A 1200×630 (OG-sized) year-in-review card, rendered as an SVG so it doubles as
// the on-screen preview and the downloadable PNG — no image library needed.
export function WrappedModal({ onClose }: { onClose: () => void }) {
  const { trades, cycles } = useWheelhouse();
  const years = useMemo(() => wrappedYears(trades), [trades]);
  const [year, setYear] = useState<number | null>(null);
  const activeYear = year ?? years[0];
  const stats = useMemo(
    () => (activeYear ? wrappedStats(trades, cycles, activeYear) : null),
    [trades, cycles, activeYear]
  );

  const svg = stats ? buildSVG(stats) : "";

  function downloadPNG() {
    const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = 1200;
      canvas.height = 630;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(img, 0, 0);
        canvas.toBlob((b) => {
          if (!b) return;
          const u = URL.createObjectURL(b);
          const a = document.createElement("a");
          a.href = u;
          a.download = `wheelhouse-wrapped-${activeYear}.png`;
          a.click();
          URL.revokeObjectURL(u);
        }, "image/png");
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  }

  return (
    <Modal title="Wheel Wrapped" onClose={onClose} wide>
      {!stats ? (
        <Empty>No trades yet — there&apos;s nothing to wrap. Log a few and come back in December.</Empty>
      ) : (
        <div className="space-y-4">
          {years.length > 1 && (
            <div className="flex gap-2">
              {years.map((y) => (
                <button key={y} onClick={() => setYear(y)}
                  className={`rounded-lg px-3 py-1.5 text-sm ${y === activeYear ? "bg-accent text-[#06281c] font-semibold" : "bg-white/5 text-muted ring-1 ring-inset ring-border hover:text-foreground"}`}>
                  {y}
                </button>
              ))}
            </div>
          )}
          <div className="overflow-hidden rounded-xl ring-1 ring-border [&>svg]:block [&>svg]:h-auto [&>svg]:w-full"
            dangerouslySetInnerHTML={{ __html: svg }} />
          <div className="flex justify-end gap-2">
            <Button onClick={onClose}>Close</Button>
            <Button variant="primary" onClick={downloadPNG}>Download PNG</Button>
          </div>
          <p className="text-center text-xs text-muted">Built for posting. Numbers come straight from your tracked trades.</p>
        </div>
      )}
    </Modal>
  );
}

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function buildSVG(s: WrappedStats): string {
  const FONT = "ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, sans-serif";
  const best = s.bestCycle ? `${s.bestCycle.ticker}  ${fmtSignedPct(s.bestCycle.annualized)}` : "—";
  const top = s.topTicker ? `${s.topTicker.ticker}  ${fmtMoney(s.topTicker.premium, { cents: false })}` : "—";
  const busy = s.busiestMonth ? monthLabel(s.busiestMonth) : "—";

  const cell = (x: number, y: number, label: string, value: string, color = "#e7ecf5") => `
    <text x="${x}" y="${y}" font-family="${FONT}" font-size="20" fill="#8b97ad" letter-spacing="1.5">${esc(label.toUpperCase())}</text>
    <text x="${x}" y="${y + 42}" font-family="${FONT}" font-size="38" font-weight="700" fill="${color}">${esc(value)}</text>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#0f1626"/><stop offset="1" stop-color="#0a0e16"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.85" cy="0.1" r="0.6">
      <stop offset="0" stop-color="#34d399" stop-opacity="0.18"/><stop offset="1" stop-color="#34d399" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <rect width="1200" height="630" fill="url(#glow)"/>
  <rect x="1" y="1" width="1198" height="628" rx="0" fill="none" stroke="#243049" stroke-width="2"/>

  <g transform="translate(70,70)">
    <circle cx="22" cy="22" r="20" fill="none" stroke="#34d399" stroke-width="3"/>
    <circle cx="22" cy="22" r="5" fill="#34d399"/>
    ${[0, 60, 120, 180, 240, 300].map((d) => {
      const r = (d * Math.PI) / 180;
      return `<line x1="22" y1="22" x2="${22 + 18 * Math.cos(r)}" y2="${22 + 18 * Math.sin(r)}" stroke="#34d399" stroke-width="2.5" stroke-opacity="0.5"/>`;
    }).join("")}
    <text x="60" y="20" font-family="${FONT}" font-size="22" font-weight="700" fill="#e7ecf5" letter-spacing="2">WHEELHOUSE</text>
    <text x="60" y="46" font-family="${FONT}" font-size="20" fill="#8b97ad">${s.year} Wheel Wrapped</text>
  </g>

  <text x="70" y="250" font-family="${FONT}" font-size="24" fill="#8b97ad" letter-spacing="1.5">PREMIUM COLLECTED</text>
  <text x="70" y="330" font-family="${FONT}" font-size="96" font-weight="800" fill="#34d399">${esc(fmtMoney(s.premium, { cents: false }))}</text>

  <g>
    ${cell(70, 410, "Realized P&L", fmtMoney(s.realizedPnL, { sign: true, cents: false }), s.realizedPnL >= 0 ? "#34d399" : "#f87171")}
    ${cell(370, 410, "Win rate", fmtPct(s.winRate, 0))}
    ${cell(620, 410, "Cycles closed", String(s.cyclesClosed))}
    ${cell(870, 410, "Avg days in trade", `${s.avgDaysInTrade}d`)}
    ${cell(70, 510, "Best cycle", best)}
    ${cell(620, 510, "Top ticker", top)}
  </g>

  <text x="70" y="600" font-family="${FONT}" font-size="18" fill="#5c6780">Tracked with Wheelhouse · local-first options wheel tracker · busiest month ${esc(busy)}</text>
</svg>`;
}
