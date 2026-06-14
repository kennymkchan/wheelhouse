"use client";
import { useWheelhouse } from "@/lib/store";
import { fmtDate, fmtMoney, fmtPct, fmtSignedPct } from "@/lib/format";
import { Badge, Card, Empty, SectionTitle } from "./ui";

export function RiskPanel() {
  const { risks, prices, setPrice, tickers, trades } = useWheelhouse();
  const openTickers = [...new Set(trades.filter((t) => t.type === "option" && t.outcome === "open").map((t) => t.ticker))];

  return (
    <div className="space-y-6">
      <Card>
        <SectionTitle hint="used for moneyness & unrealized P&L">Current prices</SectionTitle>
        {tickers.length === 0 ? (
          <Empty>Add some trades first.</Empty>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            {tickers.map((tk) => (
              <div key={tk}>
                <label>{tk}{openTickers.includes(tk) && <span className="ml-1 text-amber-400">•</span>}</label>
                <input type="number" step="any" placeholder="—" value={prices[tk] ?? ""}
                  onChange={(e) => setPrice(tk, e.target.value === "" ? null : parseFloat(e.target.value))} />
              </div>
            ))}
          </div>
        )}
        <p className="mt-3 text-xs text-muted">Local-first means no live quotes — punch in the last price to light up the risk model. <span className="text-amber-400">•</span> = has an open option.</p>
      </Card>

      <Card>
        <SectionTitle hint="open short options, most at-risk first">Assignment risk</SectionTitle>
        {risks.length === 0 ? (
          <Empty>No open option positions. Nothing at risk of assignment right now.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase tracking-wide text-muted">
                <tr className="border-b border-border">
                  <th className="px-3 py-2 font-medium">Position</th>
                  <th className="px-3 py-2 font-medium">Expiry</th>
                  <th className="px-3 py-2 text-right font-medium">DTE</th>
                  <th className="px-3 py-2 text-right font-medium">Strike</th>
                  <th className="px-3 py-2 text-right font-medium">Price</th>
                  <th className="px-3 py-2 text-right font-medium">Moneyness</th>
                  <th className="px-3 py-2 text-right font-medium">P(assign)</th>
                  <th className="px-3 py-2 text-right font-medium">Risk</th>
                </tr>
              </thead>
              <tbody>
                {risks.map((r) => (
                  <tr key={r.trade.id} className="border-b border-border/50 last:border-0">
                    <td className="px-3 py-2 whitespace-nowrap">
                      <span className="font-medium">{r.trade.ticker}</span>{" "}
                      <Badge kind={r.trade.kind} />{" "}
                      <span className="text-muted nums">{r.trade.contracts}×</span>
                    </td>
                    <td className="px-3 py-2 text-muted">{fmtDate(r.trade.expiry)}</td>
                    <td className={`px-3 py-2 text-right nums ${r.dte < 0 ? "text-rose-400" : r.dte <= 2 ? "text-amber-400" : ""}`}>{r.dte}</td>
                    <td className="px-3 py-2 text-right nums">{fmtMoney(r.trade.strike)}</td>
                    <td className="px-3 py-2 text-right nums text-muted">{r.currentPrice != null ? fmtMoney(r.currentPrice) : "—"}</td>
                    <td className={`px-3 py-2 text-right nums ${r.inTheMoney ? "text-rose-400" : r.moneyness != null ? "text-emerald-400" : "text-muted"}`}>
                      {r.moneyness != null ? `${r.inTheMoney ? "ITM " : "OTM "}${fmtSignedPct(r.moneyness)}` : "—"}
                    </td>
                    <td className="px-3 py-2 text-right nums">{r.probability != null ? fmtPct(r.probability, 0) : "—"}</td>
                    <td className="px-3 py-2 text-right"><Badge kind={r.level} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
