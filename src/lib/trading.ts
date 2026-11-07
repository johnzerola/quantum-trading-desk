// Pure trading rules: P&L, agent scoreboard, risk gate and paper account. No I/O — fully testable.
import type { Operation } from "./agents";

export type Marks = Record<string, number>;

/** P&L in USDT from entry, exit/mark, quantity and side. */
export function pnlOf(op: Pick<Operation, "entry" | "exit" | "quantity" | "side">, mark?: number): number | null {
  const px = op.exit ?? mark;
  if (px === undefined || !Number.isFinite(px)) return null;
  return (px - op.entry) * op.quantity * (op.side === "LONG" ? 1 : -1);
}

export interface AgentScore { agentId: string; closed: number; open: number; wins: number; winRate: number | null; realized: number; unrealized: number; total: number; maxDrawdown: number }

/** Per-agent score: win rate on closed trades, cumulative P&L and max drawdown of the realized equity curve. */
export function scoreAgents(ops: Operation[], marks: Marks): AgentScore[] {
  const by = new Map<string, Operation[]>();
  for (const o of ops) by.set(o.agentId, [...(by.get(o.agentId) ?? []), o]);
  return [...by.entries()].map(([agentId, list]) => {
    const closed = list.filter((o) => o.status === "closed" && o.exit !== undefined).sort((a, b) => (a.closedAt ?? 0) - (b.closedAt ?? 0));
    let equity = 0, peak = 0, maxDrawdown = 0, wins = 0;
    for (const o of closed) {
      const p = pnlOf(o) ?? 0;
      if (p > 0) wins++;
      equity += p; peak = Math.max(peak, equity); maxDrawdown = Math.max(maxDrawdown, peak - equity);
    }
    const unrealized = list.filter((o) => o.status === "open").reduce((s, o) => s + (pnlOf(o, marks[o.symbol]) ?? 0), 0);
    return { agentId, closed: closed.length, open: list.length - closed.length, wins, winRate: closed.length ? wins / closed.length : null, realized: equity, unrealized, total: equity + unrealized, maxDrawdown };
  }).sort((a, b) => b.total - a.total);
}

export interface RiskLimits { maxOrderUsd: number; maxDailyLossUsd: number; killSwitch: boolean }
export const DEFAULT_LIMITS: RiskLimits = { maxOrderUsd: 1000, maxDailyLossUsd: 200, killSwitch: false };

const startOfDay = (now: number) => { const d = new Date(now); d.setHours(0, 0, 0, 0); return d.getTime(); };

/** Today's P&L: trades closed today plus open positions marked to market. */
export function dailyPnl(ops: Operation[], marks: Marks, now: number): number {
  const sod = startOfDay(now);
  return ops.reduce((s, o) => {
    if (o.status === "closed") return (o.closedAt ?? 0) >= sod ? s + (pnlOf(o) ?? 0) : s;
    return s + (pnlOf(o, marks[o.symbol]) ?? 0);
  }, 0);
}

export interface RiskCheck { ok: boolean; reasons: string[] }

/** Mandatory gate before any order (paper or backend). */
export function checkOrder(input: { notionalUsd: number; dailyPnlUsd: number; limits: RiskLimits; cashUsd?: number | undefined }): RiskCheck {
  const { notionalUsd, dailyPnlUsd, limits, cashUsd } = input;
  const reasons: string[] = [];
  if (limits.killSwitch) reasons.push("Trava de emergência ativada: nenhuma ordem pode sair.");
  if (!(notionalUsd > 0)) reasons.push("Informe um tamanho de ordem maior que zero.");
  if (notionalUsd > limits.maxOrderUsd) reasons.push(`Ordem de ${notionalUsd.toFixed(2)} USDT acima do máximo de ${limits.maxOrderUsd.toFixed(2)} USDT.`);
  if (-dailyPnlUsd >= limits.maxDailyLossUsd) reasons.push(`Perda do dia (${dailyPnlUsd.toFixed(2)} USDT) atingiu o limite de -${limits.maxDailyLossUsd.toFixed(2)} USDT.`);
  if (cashUsd !== undefined && notionalUsd > cashUsd) reasons.push(`Saldo virtual insuficiente (${cashUsd.toFixed(2)} USDT).`);
  return { ok: reasons.length === 0, reasons };
}

export const PAPER_START_USD = 10_000;

/** Paper account: cash reserves the notional of open positions; equity adds unrealized P&L. */
export function paperAccount(ops: Operation[], marks: Marks, start = PAPER_START_USD) {
  const paper = ops.filter((o) => o.simulated);
  const realized = paper.filter((o) => o.status === "closed").reduce((s, o) => s + (pnlOf(o) ?? 0), 0);
  const open = paper.filter((o) => o.status === "open");
  const reserved = open.reduce((s, o) => s + o.entry * o.quantity, 0);
  const unrealized = open.reduce((s, o) => s + (pnlOf(o, marks[o.symbol]) ?? 0), 0);
  return { start, realized, unrealized, reserved, cash: start + realized - reserved, equity: start + realized + unrealized };
}
