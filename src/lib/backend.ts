/**
 * Adaptador do backend de agentes.
 * Configure VITE_AGENTS_WS_URL (ex: ws://localhost:8000/ws) e VITE_AGENTS_API_URL (ex: http://localhost:8000).
 * Sem URL configurada, o app roda em modo simulação.
 *
 * Eventos esperados no WebSocket (JSON):
 *  { "type": "agent_status", "agentId": "tech", "status": "analyzing", "task": "RSI 4h" }
 *  { "type": "event", "agentId": "exec", "kind": "trade"|"hit"|"miss"|"signal"|"info", "message": "..." }
 *  { "type": "agent_upsert", "agent": { id, name, role, emoji, parentId?, status, task } }
 */
import { useEffect, useRef, useState } from "react";
import {
  INITIAL_AGENTS,
  STATUS_ROOM,
  randomPosIn,
  type Agent,
  type AgentEvent,
  type AgentStatus,
  type RoomId,
  type Operation,
} from "./agents";
import { createStore, STORE_KEYS } from "./persistence";
import { closePaper, DEFAULT_LIMITS, type RiskLimits } from "./trading";

export const WS_URL = import.meta.env['VITE_AGENTS_WS_URL'] as string | undefined;
export const API_URL = import.meta.env['VITE_AGENTS_API_URL'] as string | undefined;

const uid = () => Math.random().toString(36).slice(2, 10);

export async function submitEntry(payload: Record<string, unknown>) {
  if (!API_URL) {
    await new Promise((r) => setTimeout(r, 600));
    return { ok: true, simulated: true };
  }
  const res = await fetch(`${API_URL}/orders`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`Backend respondeu ${res.status}`);
  return res.json();
}

const SIM_MESSAGES: Record<string, string[]> = {
  news: ["Sentimento positivo em ETFs de BTC", "Notícia regulatória detectada (UE)", "Volume de menções ETH +32%"],
  web: ["Encontrou 14 fontes novas sobre SOL", "Thread viral no X sobre halving", "Relatório on-chain: baleias acumulando"],
  tech: ["BTC rompeu média de 200 no 1h", "RSI ETH em sobrevenda (28)", "Divergência MACD em SOL 4h"],
  quant: ["Monte Carlo: P(alta 24h)=61%", "10.000 caminhos simulados", "Volatilidade implícita subiu"],
  risk: ["Stop sugerido: -1.8%", "Exposição total 34% do capital", "VaR 95% = 2.1%"],
  exec: ["Ordem LONG BTC 0.05 enviada", "Take profit atingido ETH", "Stop acionado SOL"],
  ceo: ["Consenso formado: LONG BTC", "Aguardando confirmação do risco", "Reunião convocada"],
};
const STATUSES: AgentStatus[] = ["researching", "analyzing", "simulating", "trading", "meeting", "idle"];

export function useAgents() {
  const [agents, setAgents] = useState<Agent[]>(() =>
    INITIAL_AGENTS.map((a, i) => ({ ...a, pos: { x: a.status === "researching" ? 20 + i * 4 : a.status === "trading" || a.status === "meeting" ? 72 : 24 + i * 3, y: a.status === "researching" || a.status === "trading" ? 30 : 68 } })),
  );
  const [events, setEvents] = useState<AgentEvent[]>([]);
  const [operations, setOperations] = useState<Operation[]>([]);
  const [connected, setConnected] = useState<"live" | "sim" | "connecting">(WS_URL ? "connecting" : "sim");
  const wsRef = useRef<WebSocket | null>(null);

  const pushEvent = (e: Omit<AgentEvent, "id" | "ts">) => {
    setEvents((prev) => [{ ...e, id: uid(), ts: Date.now() }, ...prev].slice(0, 80));
    if (e.kind === "hit" || e.kind === "miss") {
      setAgents((prev) =>
        prev.map((a) =>
          a.id === e.agentId ? { ...a, hits: a.hits + (e.kind === "hit" ? 1 : 0), misses: a.misses + (e.kind === "miss" ? 1 : 0) } : a,
        ),
      );
    }
  };

  const setStatus = (agentId: string, status: AgentStatus, task?: string) =>
    setAgents((prev) =>
      prev.map((a) => (a.id === agentId ? { ...a, status, task: task ?? a.task, pos: randomPosIn(STATUS_ROOM[status]) } : a)),
    );

  const moveAgent = (agentId: string, pos: Agent["pos"], room?: RoomId) => {
    setAgents(prev => prev.map(a => a.id === agentId ? { ...a, pos, ...(room === "lounge" ? { status: "idle" as const, task: "Em descanso" } : {}) } : a));
  };
  const delegate = async (from: string, to: string, task: string) => {
    if (API_URL) {
      const res = await fetch(`${API_URL}/tasks`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fromAgentId: from, toAgentId: to, task }) });
      if (!res.ok) throw new Error(`Não foi possível delegar (${res.status})`);
    }
    pushEvent({ agentId: from, toAgentId: to, kind: "info", message: `Delegou: ${task}${API_URL ? "" : " · demonstração"}` });
    setStatus(to, "researching", task);
  };
  const recordOperation = (operation: Omit<Operation, "id">) => setOperations(prev => [{ openedAt: Date.now(), ...operation, id: uid() }, ...prev]);
  /** Close a paper (simulated) position at a real market price. Backend positions are closed by the backend. */
  const closeOperation = (id: string, marketPrice: number) =>
    setOperations(prev => prev.map(o => o.id === id && o.simulated && o.status === "open" ? { ...o, ...closePaper(o, marketPrice), status: "closed", closedAt: Date.now() } : o));
  const resetPaper = () => setOperations(prev => prev.filter(o => !o.simulated));

  // Paper positions and risk limits persist locally (swap createStore for a DB later).
  const [limits, setLimitsState] = useState<RiskLimits>(DEFAULT_LIMITS);
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    const ops = createStore<Operation[]>(STORE_KEYS.paperOps).load();
    if (ops?.length) setOperations(prev => [...prev.filter(o => !o.simulated), ...ops]);
    const l = createStore<RiskLimits>(STORE_KEYS.riskLimits).load();
    if (l) setLimitsState({ ...DEFAULT_LIMITS, ...l });
    setHydrated(true);
  }, []);
  useEffect(() => { if (hydrated) createStore<Operation[]>(STORE_KEYS.paperOps).save(operations.filter(o => o.simulated)); }, [operations, hydrated]);
  const setLimits = (l: RiskLimits) => { setLimitsState(l); createStore<RiskLimits>(STORE_KEYS.riskLimits).save(l); };

  // live backend
  useEffect(() => {
    if (!WS_URL) return;
    const ws = new WebSocket(WS_URL);
    wsRef.current = ws;
    ws.onopen = () => setConnected("live");
    ws.onclose = () => setConnected("sim");
    ws.onmessage = (m) => {
      try {
        const d = JSON.parse(m.data);
        if (d.type === "agent_status") setStatus(d.agentId, d.status, d.task);
        else if (d.type === "event") pushEvent({ agentId: d.agentId, toAgentId: d.toAgentId, kind: d.kind, message: d.message });
        else if (d.type === "operation" && d.operation?.id && Number.isFinite(d.operation.entry) && Number.isFinite(d.operation.quantity))
          setOperations(prev => [{ ...d.operation, simulated: false }, ...prev.filter(o => o.id !== d.operation.id)]);
        else if (d.type === "agent_upsert")
          setAgents((prev) => {
            const a = { hits: 0, misses: 0, ...d.agent, pos: randomPosIn(STATUS_ROOM[d.agent.status as AgentStatus] ?? "corridor") };
            return prev.some((p) => p.id === a.id) ? prev.map((p) => (p.id === a.id ? { ...p, ...a } : p)) : [...prev, a];
          });
      } catch {
        /* ignore */
      }
    };
    return () => ws.close();
  }, []);

  // simulation
  useEffect(() => {
    if (connected === "live") return;
    const t = setInterval(() => {
      const a = INITIAL_AGENTS[Math.floor(Math.random() * INITIAL_AGENTS.length)];
      const msgs = SIM_MESSAGES[a.id];
      const msg = msgs[Math.floor(Math.random() * msgs.length)];
      if (Math.random() < 0.35) setStatus(a.id, STATUSES[Math.floor(Math.random() * STATUSES.length)], msg);
      let kind: AgentEvent["kind"] = a.id === "exec" ? "trade" : a.id === "tech" || a.id === "quant" ? "signal" : "info";
      if (a.id === "exec" && msg.includes("Take")) kind = "hit";
      if (a.id === "exec" && msg.includes("Stop")) kind = "miss";
      if (kind === "hit" || kind === "miss") pushEvent({ agentId: "ceo", kind, message: `Resultado: ${msg}` });
      pushEvent({ agentId: a.id, kind, message: msg });
    }, 2600);
    return () => clearInterval(t);
  }, [connected]);

  return { agents, events, operations, connected, pushEvent, setStatus, moveAgent, delegate, recordOperation, closeOperation, resetPaper, limits, setLimits };
}
