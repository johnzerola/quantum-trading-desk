export type RoomId = "research" | "trading" | "risk" | "meeting" | "corridor" | "lounge";
export type AgentStatus = "idle" | "researching" | "analyzing" | "simulating" | "trading" | "meeting";

export const ROOMS: Record<RoomId, { label: string; x: [number, number]; y: [number, number] }> = {
  research: { label: "Pesquisa & Notícias", x: [12, 38], y: [14, 40] },
  trading: { label: "Mesa de Trade", x: [62, 88], y: [14, 40] },
  risk: { label: "Laboratório de Risco", x: [12, 38], y: [58, 86] },
  meeting: { label: "Sala de Decisão", x: [64, 86], y: [62, 86] },
  corridor: { label: "Corredor", x: [46, 54], y: [20, 80] },
  lounge: { label: "Descanso", x: [40, 60], y: [88, 96] },
};

export const STATUS_ROOM: Record<AgentStatus, RoomId> = {
  idle: "lounge",
  researching: "research",
  analyzing: "risk",
  simulating: "risk",
  trading: "trading",
  meeting: "meeting",
};

export const STATUS_LABEL: Record<AgentStatus, string> = {
  idle: "Ocioso",
  researching: "Pesquisando",
  analyzing: "Analisando",
  simulating: "Monte Carlo",
  trading: "Operando",
  meeting: "Em reunião",
};

export interface Agent {
  id: string;
  name: string;
  role: string;
  parentId?: string;
  emoji: string;
  status: AgentStatus;
  task: string;
  hits: number;
  misses: number;
  pos: { x: number; y: number };
}

export interface AgentEvent {
  id: string;
  ts: number;
  agentId: string;
  kind: "info" | "signal" | "trade" | "hit" | "miss";
  message: string;
  toAgentId?: string;
}

export interface Operation {
  id: string;
  symbol: string;
  side: "LONG" | "SHORT";
  status: "open" | "closed";
  entry: number;
  exit?: number;
  quantity: number;
  agentId: string;
  simulated: boolean;
  openedAt?: number;
  closedAt?: number;
  /** Paper costs: market prices before slippage, fee rate (%) and fees paid in USDT. */
  entryMarket?: number;
  exitMarket?: number;
  feePct?: number;
  slippagePct?: number;
  feeIn?: number;
  feeOut?: number;
}

export function operationPnl(op: Operation, mark: number) {
  return ((op.exit ?? mark) - op.entry) * op.quantity * (op.side === "LONG" ? 1 : -1);
}

export function walkingRoute(from: { x: number; y: number }, to: { x: number; y: number }) {
  const sameRoom = Object.values(ROOMS).some((r) => [from, to].every((p) => p.x >= r.x[0] && p.x <= r.x[1] && p.y >= r.y[0] && p.y <= r.y[1]));
  if (sameRoom) return [to];
  const doorY = (p: { x: number; y: number }) => p.y < 50 ? 26 : 74;
  const route: { x: number; y: number }[] = [];
  if (from.x < 40 || from.x > 60) route.push({ x: from.x, y: doorY(from) }, { x: 50, y: doorY(from) });
  else route.push({ x: 50, y: from.y });
  if (to.x < 40 || to.x > 60) route.push({ x: 50, y: doorY(to) }, { x: to.x, y: doorY(to) });
  else route.push({ x: 50, y: to.y });
  return [...route, to];
}

export const INITIAL_AGENTS: Omit<Agent, "pos">[] = [
  { id: "ceo", name: "Orquestrador", role: "Agente líder / decide entradas", emoji: "🧠", status: "meeting", task: "Aguardando consenso", hits: 0, misses: 0 },
  { id: "news", name: "Repórter", role: "Coleta notícias e sentimento", emoji: "📰", status: "researching", task: "Lendo manchetes", hits: 0, misses: 0 },
  { id: "web", name: "Pesquisador", parentId: "news", role: "Sub-agente: busca na web", emoji: "🔎", status: "researching", task: "Vasculhando fontes", hits: 0, misses: 0 },
  { id: "tech", name: "Técnico", role: "Análise técnica / indicadores", emoji: "📈", status: "analyzing", task: "RSI, MACD, volume", hits: 0, misses: 0 },
  { id: "quant", name: "Quant", role: "Simulações Monte Carlo", emoji: "🎲", status: "simulating", task: "10k caminhos", hits: 0, misses: 0 },
  { id: "risk", name: "Gestor de Risco", parentId: "quant", role: "Sub-agente: sizing e stop", emoji: "🛡️", status: "analyzing", task: "Calculando VaR", hits: 0, misses: 0 },
  { id: "exec", name: "Executor", role: "Envia ordens", emoji: "⚡", status: "trading", task: "Monitorando book", hits: 0, misses: 0 },
];

export function randomPosIn(room: RoomId) {
  const r = ROOMS[room];
  return {
    x: r.x[0] + Math.random() * (r.x[1] - r.x[0]),
    y: r.y[0] + Math.random() * (r.y[1] - r.y[0]),
  };
}
