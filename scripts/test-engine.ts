// Quick correctness checks for the wheel engine. Run: npx tsx scripts/test-engine.ts
import { buildCycles } from "../src/lib/engine";
import { Trade } from "../src/lib/types";

let failures = 0;
function assert(name: string, cond: boolean, extra?: unknown) {
  if (cond) console.log(`  ✓ ${name}`);
  else { console.log(`  ✗ ${name}`, extra ?? ""); failures++; }
}

// --- A rolled cash-secured put must stay ONE cycle, not split in two ----------
const rolled: Trade[] = [
  { id: "A", type: "option", kind: "put", ticker: "XYZ", contracts: 1, strike: 30,
    openDate: "2026-01-05", expiry: "2026-01-20", premium: 100, fees: 1,
    outcome: "closed", closeDate: "2026-01-15", closeCost: 40, rolledToId: "B" },
  { id: "B", type: "option", kind: "put", ticker: "XYZ", contracts: 1, strike: 29,
    openDate: "2026-01-15", expiry: "2026-02-05", premium: 120, fees: 1,
    outcome: "expired", closeDate: "2026-02-05", rolledFromId: "A" },
];
const rc = buildCycles(rolled);
console.log("Rolled CSP:");
assert("stays a single cycle", rc.length === 1, `got ${rc.length}`);
assert("cycle has both legs", rc[0]?.tradeIds.length === 2);
assert("cycle is closed", rc[0]?.status === "closed");
assert("premium = 99 - 40 + 119 = 178", rc[0]?.premiumCollected === 178, rc[0]?.premiumCollected);

// --- A NON-rolled BTC then a fresh sell should be TWO cycles -----------------
const separate: Trade[] = [
  { id: "A", type: "option", kind: "put", ticker: "XYZ", contracts: 1, strike: 30,
    openDate: "2026-01-05", expiry: "2026-01-20", premium: 100, fees: 1,
    outcome: "closed", closeDate: "2026-01-15", closeCost: 40 },
  { id: "B", type: "option", kind: "put", ticker: "XYZ", contracts: 1, strike: 29,
    openDate: "2026-02-01", expiry: "2026-02-20", premium: 120, fees: 1, outcome: "expired", closeDate: "2026-02-20" },
];
const sc = buildCycles(separate);
console.log("Separate puts (no roll):");
assert("splits into two cycles", sc.length === 2, `got ${sc.length}`);

// --- Full wheel: CSP assigned -> covered call called away = one closed cycle --
const wheel: Trade[] = [
  { id: "P", type: "option", kind: "put", ticker: "ABC", contracts: 1, strike: 50,
    openDate: "2026-03-01", expiry: "2026-03-20", premium: 150, fees: 1, outcome: "assigned", closeDate: "2026-03-20" },
  { id: "C", type: "option", kind: "call", ticker: "ABC", contracts: 1, strike: 55,
    openDate: "2026-03-23", expiry: "2026-04-10", premium: 130, fees: 1, outcome: "assigned", closeDate: "2026-04-10" },
];
const wc = buildCycles(wheel);
console.log("Full wheel:");
assert("one closed cycle", wc.length === 1 && wc[0].status === "closed");
// premium 149+129=278 ; stock 55*100 - 50*100 = 500 ; net 778
assert("net P&L = 278 premium + 500 stock = 778", wc[0]?.realizedPnL === 778, wc[0]?.realizedPnL);
assert("capital deployed = 5000 (strike*100)", wc[0]?.capitalDeployed === 5000, wc[0]?.capitalDeployed);

console.log(failures === 0 ? "\nALL PASSED" : `\n${failures} FAILURE(S)`);
process.exit(failures === 0 ? 0 : 1);
