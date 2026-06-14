"use client";
// Small shared UI primitives so the panels stay terse and consistent.
import { ReactNode } from "react";
import { fmtMoney, fmtSignedPct } from "@/lib/format";

export function Money({ value, sign = false, className = "" }: { value: number; sign?: boolean; className?: string }) {
  const tone = value > 0 ? "text-emerald-400" : value < 0 ? "text-rose-400" : "text-foreground";
  return <span className={`nums ${sign ? tone : ""} ${className}`}>{fmtMoney(value, { sign })}</span>;
}

export function Pct({ value }: { value: number }) {
  if (!isFinite(value)) return <span className="text-muted">—</span>;
  const tone = value > 0 ? "text-emerald-400" : value < 0 ? "text-rose-400" : "text-muted";
  return <span className={`nums ${tone}`}>{fmtSignedPct(value)}</span>;
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`card p-5 ${className}`}>{children}</div>;
}

export function SectionTitle({ children, hint }: { children: ReactNode; hint?: string }) {
  return (
    <div className="mb-4 flex items-baseline justify-between gap-3">
      <h2 className="text-sm font-semibold tracking-wide text-foreground uppercase">{children}</h2>
      {hint && <span className="text-xs text-muted">{hint}</span>}
    </div>
  );
}

const TONES: Record<string, string> = {
  put: "bg-sky-500/15 text-sky-300 ring-sky-500/30",
  call: "bg-violet-500/15 text-violet-300 ring-violet-500/30",
  open: "bg-amber-500/15 text-amber-300 ring-amber-500/30",
  expired: "bg-emerald-500/15 text-emerald-300 ring-emerald-500/30",
  assigned: "bg-sky-500/15 text-sky-300 ring-sky-500/30",
  closed: "bg-slate-500/15 text-slate-300 ring-slate-500/30",
  active: "bg-amber-500/15 text-amber-300 ring-amber-500/30",
  high: "bg-rose-500/20 text-rose-300 ring-rose-500/40",
  medium: "bg-amber-500/15 text-amber-300 ring-amber-500/30",
  low: "bg-sky-500/15 text-sky-300 ring-sky-500/30",
  safe: "bg-emerald-500/15 text-emerald-300 ring-emerald-500/30",
  buy: "bg-emerald-500/15 text-emerald-300 ring-emerald-500/30",
  sell: "bg-rose-500/15 text-rose-300 ring-rose-500/30",
  stock: "bg-slate-500/15 text-slate-300 ring-slate-500/30",
};

export function Badge({ kind, children }: { kind: string; children?: ReactNode }) {
  const tone = TONES[kind] ?? "bg-slate-500/15 text-slate-300 ring-slate-500/30";
  return (
    <span className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[11px] font-medium uppercase tracking-wide ring-1 ring-inset ${tone}`}>
      {children ?? kind}
    </span>
  );
}

export function Button({
  children, onClick, variant = "ghost", type = "button", disabled,
}: {
  children: ReactNode; onClick?: () => void; variant?: "primary" | "ghost" | "danger";
  type?: "button" | "submit"; disabled?: boolean;
}) {
  const styles = {
    primary: "bg-accent text-[#06281c] hover:brightness-110 font-semibold",
    ghost: "bg-white/5 text-foreground hover:bg-white/10 ring-1 ring-inset ring-border",
    danger: "bg-rose-500/15 text-rose-300 hover:bg-rose-500/25 ring-1 ring-inset ring-rose-500/30",
  }[variant];
  return (
    <button type={type} onClick={onClick} disabled={disabled}
      className={`rounded-lg px-3 py-1.5 text-sm transition disabled:opacity-40 disabled:cursor-not-allowed ${styles}`}>
      {children}
    </button>
  );
}

export function Modal({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className={`card my-8 w-full ${wide ? "max-w-3xl" : "max-w-lg"} p-6`} onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-base font-semibold">{title}</h3>
          <button onClick={onClose} className="rounded-md px-2 py-1 text-muted hover:bg-white/10 hover:text-foreground" aria-label="Close">✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted">{children}</div>;
}
