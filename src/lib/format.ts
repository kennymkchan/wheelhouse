// Formatting + small date helpers. No locale surprises: dates are plain ISO strings.

export function fmtMoney(n: number, opts: { sign?: boolean; cents?: boolean } = {}): string {
  const { sign = false, cents = true } = opts;
  const abs = Math.abs(n);
  const body = abs.toLocaleString("en-US", {
    minimumFractionDigits: cents ? 2 : 0,
    maximumFractionDigits: cents ? 2 : 0,
  });
  const s = n < 0 ? "−" : sign ? "+" : "";
  return `${s}$${body}`;
}

export function fmtPct(n: number, digits = 1): string {
  if (!isFinite(n)) return "—";
  return `${(n * 100).toFixed(digits)}%`;
}

export function fmtSignedPct(n: number, digits = 1): string {
  if (!isFinite(n)) return "—";
  const s = n > 0 ? "+" : "";
  return `${s}${(n * 100).toFixed(digits)}%`;
}

export function fmtNum(n: number, digits = 0): string {
  return n.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

// ---- dates ---------------------------------------------------------------

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export function parseISO(d: string): Date {
  // Treat as local midnight to avoid TZ drift on day math.
  const [y, m, day] = d.split("-").map(Number);
  return new Date(y, (m ?? 1) - 1, day ?? 1);
}

export function daysBetween(a: string, b: string): number {
  const ms = parseISO(b).getTime() - parseISO(a).getTime();
  return Math.round(ms / 86_400_000);
}

export function fmtDate(d?: string): string {
  if (!d) return "—";
  return parseISO(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export function fmtDateShort(d?: string): string {
  if (!d) return "—";
  return parseISO(d).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function monthKey(d: string): string {
  return d.slice(0, 7); // yyyy-mm
}

export function monthLabel(key: string): string {
  const [y, m] = key.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString("en-US", { month: "short", year: "numeric" });
}
