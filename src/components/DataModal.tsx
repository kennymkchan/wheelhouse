"use client";
import { useState } from "react";
import { useWheelhouse } from "@/lib/store";
import { NewTrade } from "@/lib/types";
import { GENERIC_CSV_TEMPLATE, parseGenericCSV, parseWealthsimpleCSV, ParseResult } from "@/lib/csv";
import { exportJSON, importJSON, tradesToCSV } from "@/lib/storage";
import { fmtDate } from "@/lib/format";
import { Badge, Button, Modal } from "./ui";

type Mode = "generic" | "wealthsimple";

export function DataModal({ onClose }: { onClose: () => void }) {
  const { trades, prices, importTrades, replaceAll } = useWheelhouse();
  const [mode, setMode] = useState<Mode>("generic");
  const [text, setText] = useState("");
  const [preview, setPreview] = useState<ParseResult | null>(null);

  function runParse(raw: string) {
    if (!raw.trim()) { setPreview(null); return; }
    setPreview(mode === "generic" ? parseGenericCSV(raw) : parseWealthsimpleCSV(raw));
  }

  function onFile(file: File) {
    const reader = new FileReader();
    reader.onload = () => {
      const raw = String(reader.result ?? "");
      if (file.name.endsWith(".json")) {
        const data = importJSON(raw);
        if (data) { replaceAll(data); onClose(); }
        else alert("Couldn't read that JSON backup.");
        return;
      }
      setText(raw);
      runParse(raw);
    };
    reader.readAsText(file);
  }

  function commit() {
    if (!preview) return;
    const n = importTrades(preview.trades);
    alert(`Imported ${n} trade${n === 1 ? "" : "s"}.`);
    onClose();
  }

  function download(name: string, content: string, type: string) {
    const url = URL.createObjectURL(new Blob([content], { type }));
    const a = document.createElement("a");
    a.href = url; a.download = name; a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <Modal title="Import / export data" onClose={onClose} wide>
      <div className="space-y-5">
        <section>
          <div className="mb-2 text-sm font-medium">Export</div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => download("wheelhouse-backup.json", exportJSON({ version: 1, trades, prices }), "application/json")}>Backup (.json)</Button>
            <Button onClick={() => download("wheelhouse-trades.csv", tradesToCSV(trades), "text/csv")}>Trades (.csv)</Button>
          </div>
        </section>

        <hr className="border-border" />

        <section>
          <div className="mb-2 text-sm font-medium">Import</div>
          <div className="mb-3 inline-flex rounded-lg bg-white/5 p-1 ring-1 ring-inset ring-border">
            {(["generic", "wealthsimple"] as const).map((m) => (
              <button key={m} onClick={() => { setMode(m); if (text) setPreview(m === "generic" ? parseGenericCSV(text) : parseWealthsimpleCSV(text)); }}
                className={`rounded-md px-3 py-1 text-sm ${mode === m ? "bg-accent text-[#06281c] font-semibold" : "text-muted hover:text-foreground"}`}>
                {m === "generic" ? "Generic CSV" : "Wealthsimple (beta)"}
              </button>
            ))}
          </div>

          <div className="mb-3 flex flex-wrap items-center gap-3 text-xs text-muted">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-white/5 px-3 py-1.5 text-foreground ring-1 ring-inset ring-border hover:bg-white/10">
              Choose file (.csv / .json)
              <input type="file" accept=".csv,.json" className="hidden" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
            </label>
            {mode === "generic" && (
              <button className="underline hover:text-foreground" onClick={() => { setText(GENERIC_CSV_TEMPLATE); runParse(GENERIC_CSV_TEMPLATE); }}>
                load template
              </button>
            )}
          </div>

          <textarea rows={6} className="font-mono text-xs" placeholder="…or paste CSV here"
            value={text} onChange={(e) => { setText(e.target.value); runParse(e.target.value); }} />

          {mode === "wealthsimple" && (
            <p className="mt-2 text-xs text-muted">Beta — Wealthsimple&apos;s activity export doesn&apos;t cleanly mark option outcomes. Review the preview, then fix any leg in the Trades tab.</p>
          )}

          {preview && (
            <div className="mt-4 rounded-lg border border-border bg-black/20 p-3">
              <div className="mb-2 flex items-center gap-3 text-xs text-muted">
                <span className="text-foreground">{preview.trades.length} parsed</span>
                {preview.skipped > 0 && <span>· {preview.skipped} skipped</span>}
                {preview.errors.length > 0 && <span className="text-rose-400">· {preview.errors.length} errors</span>}
              </div>
              {preview.errors.length > 0 && (
                <ul className="mb-2 max-h-20 overflow-y-auto text-xs text-rose-300">
                  {preview.errors.slice(0, 8).map((e, i) => <li key={i}>{e}</li>)}
                </ul>
              )}
              <div className="max-h-44 overflow-y-auto">
                <table className="w-full text-xs">
                  <tbody>
                    {preview.trades.slice(0, 30).map((t, i) => <PreviewRow key={i} t={t} />)}
                  </tbody>
                </table>
              </div>
              <div className="mt-3 flex justify-end">
                <Button variant="primary" onClick={commit} disabled={preview.trades.length === 0}>Import {preview.trades.length} trades</Button>
              </div>
            </div>
          )}
        </section>
      </div>
    </Modal>
  );
}

function PreviewRow({ t }: { t: NewTrade }) {
  if (t.type === "stock")
    return (
      <tr className="border-b border-border/40 last:border-0">
        <td className="py-1 pr-2 font-medium">{t.ticker}</td>
        <td className="py-1 pr-2"><Badge kind="stock" /> <Badge kind={t.side} /></td>
        <td className="py-1 pr-2 text-muted nums">{t.shares} @ ${t.price}</td>
        <td className="py-1 text-right text-muted nums">{fmtDate(t.date)}</td>
      </tr>
    );
  return (
    <tr className="border-b border-border/40 last:border-0">
      <td className="py-1 pr-2 font-medium">{t.ticker}</td>
      <td className="py-1 pr-2"><Badge kind={t.kind} /> <Badge kind={t.outcome} /></td>
      <td className="py-1 pr-2 text-muted nums">{t.contracts}× ${t.strike} · ${t.premium}</td>
      <td className="py-1 text-right text-muted nums">{fmtDate(t.openDate)}</td>
    </tr>
  );
}
