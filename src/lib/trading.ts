// Pure trading rules: P&L, agent scoreboard, risk gate and paper account. No I/O — fully testable.
import type { Operation } from "./agents";

export type Marks = Record<string, number>;

/** P&L in USDT from entry, exit/mark, quantity and side. */
export function pnlOf(op: Pick<Operation, "entry" | "exit" | "quantity" | "side">, mark?: number): number | null {
  const px = op.exit ?? mark;
  if (px === undefined || !Number.isFinite(px)) return null;
  return (px - op.entry) * op.quantity * (op.side === "LONG" ? 1 : -1);
}

// ---- Paper trading costs (fees + slippage) ----
export interface Costs { feePct: number; slippagePct: number }
/** Fill price after slippage: buying (LONG open / SHORT close) pays more, selling receives less. */
export function fillPrice(market: number, side: "LONG" | "SHORT", action: "open" | "close", slippagePct: number): number {
  const buying = (side === "LONG") === (action === "open");
  return market * (1 + (buying ? 1 : -1) * slippagePct / 100);
}
export const feeOf = (price: number, qty: number, feePct: number) => price * qty * feePct / 100;

/** Net P&L = gross price move between fills minus entry fee and exit fee (estimated at the mark while open). */
export function netPnlOf(op: Operation, mark?: number): number | null {
  // While open, value the exit at the slipped price you would actually get now.
  const px = op.exit ?? (mark === undefined ? undefined : fillPrice(mark, op.side, "close", op.slippagePct ?? 0));
  if (px === undefined) return null;
  const gross = pnlOf(op, px);
  if (gross === null) return null;
  const out = op.feeOut ?? feeOf(px, op.quantity, op.feePct ?? 0);
  return gross - (op.feeIn ?? 0) - out;
}

export interface AgentScore { agentId: string; closed: number; open: number; wins: number; winRate: number | null; realized: number; unrealized: number; total: number; maxDrawdown: number }

/** Per-agent score: win rate on closed trades, cumulative P&L and max drawdown of the realized equity curve. */
export function scoreAgents(ops: Operation[], marks: Marks): AgentScore[] {
  const by = new Map<string, Operation[]>();
  for (const o of ops) {
    const list = by.get(o.agentId);
    if (list) list.push(o);
    else by.set(o.agentId, [o]);
  }
  return [...by.entries()].map(([agentId, list]) => {
    const closed = list.filter((o) => o.status === "closed" && o.exit !== undefined).sort((a, b) => (a.closedAt ?? 0) - (b.closedAt ?? 0));
    let equity = 0, peak = 0, maxDrawdown = 0, wins = 0;
    for (const o of closed) {
      const p = netPnlOf(o) ?? 0;
      if (p > 0) wins++;
      equity += p; peak = Math.max(peak, equity); maxDrawdown = Math.max(maxDrawdown, peak - equity);
    }
    const unrealized = list.filter((o) => o.status === "open").reduce((s, o) => s + (netPnlOf(o, marks[o.symbol]) ?? 0), 0);
    return { agentId, closed: closed.length, open: list.length - closed.length, wins, winRate: closed.length ? wins / closed.length : null, realized: equity, unrealized, total: equity + unrealized, maxDrawdown };
  }).sort((a, b) => b.total - a.total);
}

export interface RiskLimits extends Costs { maxOrderUsd: number; maxDailyLossUsd: number; killSwitch: boolean }
export const DEFAULT_LIMITS: RiskLimits = { maxOrderUsd: 1000, maxDailyLossUsd: 200, killSwitch: false, feePct: 0.1, slippagePct: 0.05 };

const startOfDay = (now: number) => { const d = new Date(now); d.setHours(0, 0, 0, 0); return d.getTime(); };

/** Today's P&L: trades closed today plus open positions marked to market. */
export function dailyPnl(ops: Operation[], marks: Marks, now: number): number {
  const sod = startOfDay(now);
  return ops.reduce((s, o) => {
    if (o.status === "closed") return (o.closedAt ?? 0) >= sod ? s + (netPnlOf(o) ?? 0) : s;
    return s + (netPnlOf(o, marks[o.symbol]) ?? 0);
  }, 0);
}

export interface RiskCheck { ok: boolean; reasons: string[] }

/** Mandatory gate before any order (paper or backend). */
export function checkOrder(input: { notionalUsd: number; dailyPnlUsd: number; limits: RiskLimits; cashUsd?: number | undefined }): RiskCheck {
  const { notionalUsd, dailyPnlUsd, limits, cashUsd } = input;
  const reasons: string[] = [];
  if (![notionalUsd, dailyPnlUsd, limits.maxOrderUsd, limits.maxDailyLossUsd, limits.feePct, limits.slippagePct].every(Number.isFinite) || limits.maxOrderUsd <= 0 || limits.maxDailyLossUsd <= 0 || limits.feePct < 0 || limits.feePct > 5 || limits.slippagePct < 0 || limits.slippagePct > 5 || (cashUsd !== undefined && !Number.isFinite(cashUsd))) reasons.push('Valores ou limites de risco inválidos: ordem bloqueada.');
  if (limits.killSwitch) reasons.push("Trava de emergência ativada: nenhuma ordem pode sair.");
  if (!(notionalUsd > 0)) reasons.push("Informe um tamanho de ordem maior que zero.");
  if (notionalUsd > limits.maxOrderUsd) reasons.push(`Ordem de ${notionalUsd.toFixed(2)} USDT acima do máximo de ${limits.maxOrderUsd.toFixed(2)} USDT.`);
  if (-dailyPnlUsd >= limits.maxDailyLossUsd) reasons.push(`Perda do dia (${dailyPnlUsd.toFixed(2)} USDT) atingiu o limite de -${limits.maxDailyLossUsd.toFixed(2)} USDT.`);
  if (cashUsd !== undefined && notionalUsd > cashUsd) reasons.push(`Saldo virtual insuficiente (${cashUsd.toFixed(2)} USDT).`);
  return { ok: reasons.length === 0, reasons };
}

export const PAPER_START_USD = 10_000;

/** Build a paper fill (open) from a real market price. */
export function openPaper(market: number, side: "LONG" | "SHORT", notionalUsd: number, costs: Costs) {
  const entry = fillPrice(market, side, "open", costs.slippagePct);
  const quantity = notionalUsd / entry;
  return { entry, entryMarket: market, quantity, feePct: costs.feePct, slippagePct: costs.slippagePct, feeIn: feeOf(entry, quantity, costs.feePct) };
}
/** Close a paper fill at a real market price, applying the position's own cost settings. */
export function closePaper(op: Operation, market: number) {
  const exit = fillPrice(market, op.side, "close", op.slippagePct ?? 0);
  return { exit, exitMarket: market, feeOut: feeOf(exit, op.quantity, op.feePct ?? 0) };
}

/** Paper account (net of fees): cash reserves open notional and pays entry fees; equity marks open positions net of the exit fee. */
export function paperAccount(ops: Operation[], marks: Marks, start = PAPER_START_USD) {
  const paper = ops.filter((o) => o.simulated);
  const closed = paper.filter((o) => o.status === "closed");
  const realized = closed.reduce((s, o) => s + (netPnlOf(o) ?? 0), 0);
  const realizedGross = closed.reduce((s, o) => s + (pnlOf(o) ?? 0), 0);
  const open = paper.filter((o) => o.status === "open");
  const reserved = open.reduce((s, o) => s + o.entry * o.quantity, 0);
  const openFeesIn = open.reduce((s, o) => s + (o.feeIn ?? 0), 0);
  const unrealized = open.reduce((s, o) => s + (netPnlOf(o, marks[o.symbol]) ?? -(o.feeIn ?? 0)), 0);
  const fees = paper.reduce((s, o) => s + (o.feeIn ?? 0) + (o.feeOut ?? 0), 0);
  return { start, realized, realizedGross, unrealized, reserved, fees, cash: start + realized - reserved - openFeesIn, equity: start + realized + unrealized };
}
