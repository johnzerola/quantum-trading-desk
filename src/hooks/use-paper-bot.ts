import { useEffect, useRef, useState } from 'react';
import { usePrefs } from '@/components/PrefsProvider';
import { type useAgents } from '@/lib/backend';
import { subscribeLive, type LiveState } from '@/lib/live-prices';
import { botExit, shouldReenter, type BotSettings } from '@/lib/paper-bot';
import { fetchKlines } from '@/lib/market';
import { evaluateLatestStrategy, strategySettings, type TradingStrategy } from '@/lib/strategies';
import { evolveTeam, type EvolutionEvent } from '@/lib/strategy-evolution';
import type { useStrategyLibrary } from './use-strategies';

const initialMessage = 'Pausado · somente saldo virtual';

const ENABLED_KEY = 'trade-office:bot-enabled:v1';
const EVOLUTION_KEY = 'trade-office:evolution:v1';
/** Analysis cadence: short enough that a freed agent re-enters ~CONTINUOUS_REENTRY_MS after closing. */
export const ANALYZE_EVERY_MS = 15_000;

/** Browser-only virtual executors. No exchange orders; enabled agents resume after reload (continuous mode). */
export function usePaperBot(engine: ReturnType<typeof useAgents>, strategyLibrary: ReturnType<typeof useStrategyLibrary>) {
  const { symbol } = usePrefs();
  const [agentId, setAgentId] = useState('exec');
  const [configs, setConfigs] = useState<Record<string, BotSettings>>({});
  const [enabledIds, setEnabledIds] = useState<string[]>([]);
  const [messages, setMessages] = useState<Record<string, string>>({});
  const [busyIds, setBusyIds] = useState<string[]>([]);
  const [evolutionLog, setEvolutionLog] = useState<EvolutionEvent[]>([]);
  const [lastCycleAt, setLastCycleAt] = useState<number | null>(null);
  const current = useRef({ engine, symbol, configs, enabledIds, strategyLibrary });
  current.current = { engine, symbol, configs, enabledIds, strategyLibrary };
  const live = useRef<LiveState>({ prices: {}, live: false, updatedAt: null });
  const working = useRef(new Set<string>());
  const lastEntry = useRef<Record<string, number>>({});
  const lastCheck = useRef(0);
  const restored = useRef(false);

  useEffect(() => {
    try { const saved = JSON.parse(localStorage.getItem(ENABLED_KEY) ?? '[]'); if (Array.isArray(saved) && saved.every(x => typeof x === 'string') && saved.length) setEnabledIds(saved); } catch { /* ignore */ }
    try { const log = JSON.parse(localStorage.getItem(EVOLUTION_KEY) ?? '[]'); if (Array.isArray(log)) setEvolutionLog(log.slice(0, 100)); } catch { /* ignore */ }
    restored.current = true;
  }, []);
  useEffect(() => { if (restored.current) localStorage.setItem(EVOLUTION_KEY, JSON.stringify(evolutionLog.slice(0, 100))); }, [evolutionLog]);
  useEffect(() => { if (restored.current) localStorage.setItem(ENABLED_KEY, JSON.stringify(enabledIds)); }, [enabledIds]);

  const note = (id: string, message: string) => setMessages(previous => ({ ...previous, [id]: message }));
  const setBusy = (id: string, busy: boolean) => setBusyIds(previous => busy ? [...new Set([...previous, id])] : previous.filter(item => item !== id));
  const settingsFor = (id: string) => configs[id] ?? strategySettings(strategyLibrary.strategyFor(id));
  const setSettingsFor = (id: string, settings: BotSettings) => setConfigs(previous => ({ ...previous, [id]: settings }));

  const enterFor = async (id: string, side: 'LONG' | 'SHORT', override?: BotSettings, automatic = false, explicitStrategy?: TradingStrategy): Promise<boolean> => {
    const c = current.current;
    if (working.current.has(id) || !c.engine.hydrated) return false;
    const strategy = explicitStrategy ?? (automatic ? c.strategyLibrary.strategyFor(id) : undefined);
    const settings = override ?? c.configs[id] ?? strategySettings(c.strategyLibrary.strategyFor(id));
    const quote = live.current.prices[c.symbol];
    // Automatic entries reuse the shared stream; explicit entries use openVirtual's fresh Binance REST fill.
    if (automatic && (!live.current.live || !quote || Date.now() - quote.at > 15_000)) { note(id, 'Aguardando preço ao vivo atualizado'); return false; }
    working.current.add(id); setBusy(id, true);
    try {
      const marks = Object.fromEntries(Object.values(live.current.prices).map(price => [price.symbol, price.price]));
      await c.engine.openVirtual(c.symbol, side, settings, marks, () => c.symbol === current.current.symbol && (!automatic || current.current.enabledIds.includes(id)), id, automatic, strategy);
      lastEntry.current[id] = Date.now();
      note(id, `Posição virtual ${side} · ${c.symbol}`);
      return true;
    } catch (error) {
      note(id, error instanceof Error ? error.message : 'Falha na entrada virtual');
      return false;
    } finally { working.current.delete(id); setBusy(id, false); }
  };
  const enterRef = useRef(enterFor); enterRef.current = enterFor;

  useEffect(() => subscribeLive(state => {
    live.current = state;
    const c = current.current;
    const now = Date.now();
    if (working.current.size || now - lastCheck.current < 1000) return;
    lastCheck.current = now;
    const operation = c.engine.operations.find(item => item.simulated && item.status === 'open' && !working.current.has(item.agentId) && botExit(item, state.prices[item.symbol]?.price ?? NaN, now));
    if (!operation) return;
    const quote = state.prices[operation.symbol];
    if (!quote || !state.live || now - quote.at > 15_000) return;
    const reason = botExit(operation, quote.price, now);
    if (!reason) return;
    working.current.add(operation.agentId); setBusy(operation.agentId, true);
    c.engine.closeOperation(operation.id, quote.price, reason)
      .then(() => { lastEntry.current[operation.agentId] = Date.now(); note(operation.agentId, `${reason} · posição virtual encerrada`); })
      .catch((error: unknown) => note(operation.agentId, error instanceof Error ? error.message : 'Falha na saída; posição mantida'))
      .finally(() => { working.current.delete(operation.agentId); setBusy(operation.agentId, false); });
  }), []);

  useEffect(() => {
    if (!enabledIds.length) return;
    let cancelled = false, analyzing = false;
    const analyze = async () => {
      const c = current.current;
      if (cancelled || analyzing) return;
      if (c.engine.limits.killSwitch) { for (const id of c.enabledIds) note(id, 'Trava de emergência · entradas bloqueadas'); return; }
      analyzing = true;
      try {
        const candles = await fetchKlines(c.symbol, '1m', 500);
        setLastCycleAt(Date.now());
        if (cancelled || c.symbol !== current.current.symbol) return;
        for (const id of c.enabledIds) {
          if (cancelled || working.current.has(id) || !current.current.enabledIds.includes(id)) continue;
          const strategy = c.strategyLibrary.strategyFor(id);
          const decision = evaluateLatestStrategy(candles, strategy);
          const open = c.engine.operations.find(o => o.simulated && o.agentId === id && o.status === 'open');
          if (open) {
            if (open.paperBot && open.strategyId === strategy.id && decision?.exit) {
              working.current.add(id); setBusy(id, true);
              try { await c.engine.closeOperation(open.id, undefined, `Sinal de saída · ${strategy.name}`); lastEntry.current[id] = Date.now(); note(id, 'Saída pelo indicador · posição virtual encerrada'); }
              catch (error) { note(id, error instanceof Error ? error.message : 'Falha na saída; posição mantida'); }
              finally { working.current.delete(id); setBusy(id, false); }
            }
            continue;
          }
          const evolved = evolveTeam(c.engine.operations, c.strategyLibrary.strategies, c.strategyLibrary.assignments, [id], Date.now());
          const event = evolved.events[0];
          if (event) {
            const target = evolved.library.find(item => item.id === event.to);
            if (target) { setEvolutionLog(previous => [event, ...previous].slice(0, 100)); c.strategyLibrary.upsert(target); c.strategyLibrary.assignMany([id], target.id); note(id, `Estratégia ruim (${event.reason}) · ${event.refined ? 'refinando para' : 'adotando a melhor da equipe:'} ${target.name}`); continue; }
          }
          if (Date.now() - (lastEntry.current[id] ?? 0) < 60_000) continue;
          // Continuous mode: a loss, a missing signal or short candle history never parks an enabled agent.
          if (decision?.entry) await enterRef.current(id, strategy.side, c.configs[id] ?? strategySettings(strategy), true, strategy);
          else if (shouldReenter(lastEntry.current[id], Date.now())) { note(id, `${strategy.name} · modo contínuo, reentrando ${strategy.side}`); await enterRef.current(id, strategy.side, c.configs[id] ?? strategySettings(strategy), true, strategy); }
          else note(id, `${strategy.name} · aguardando sinal ${strategy.side} (reentra sozinho em até 1 min)`);
        }
      } catch { if (!cancelled) for (const id of c.enabledIds) note(id, 'Candles indisponíveis · nenhuma entrada'); }
      finally { analyzing = false; }
    };
    void analyze();
    const timer = setInterval(() => void analyze(), ANALYZE_EVERY_MS);
    return () => { cancelled = true; clearInterval(timer); };
  }, [enabledIds, symbol, strategyLibrary.strategies, strategyLibrary.assignments]);

  /** Explicit collective start: one fresh-priced virtual entry per agent, never duplicates an open position. */
  const enterAllNow = async (ids: string[]) => {
    setEnabledIds(previous => [...new Set([...previous, ...ids])]);
    let opened = 0, alreadyOpen = 0, failed = 0;
    for (const id of ids) {
      const c = current.current;
      if (c.engine.operations.some(o => o.simulated && o.agentId === id && o.status === 'open')) { alreadyOpen++; continue; }
      const strategy = c.strategyLibrary.strategyFor(id);
      const ok = await enterRef.current(id, strategy.side, c.configs[id] ?? strategySettings(strategy), false, strategy);
      if (ok) opened++; else failed++;
    }
    return { opened, alreadyOpen, failed };
  };

  const setAgentEnabled = (id: string, enabled: boolean, settings?: BotSettings) => {
    if (settings) setSettingsFor(id, settings);
    setEnabledIds(previous => enabled ? [...new Set([...previous, id])] : previous.filter(item => item !== id));
    note(id, enabled ? `Analisando ${strategyLibrary.strategyFor(id).name} · saldo virtual` : 'Automação pausada · posição e stop/meta preservados');
  };

  const settings = settingsFor(agentId);
  const position = engine.operations.find(o => o.simulated && o.agentId === agentId && o.status === 'open');
  const rawMessage = messages[agentId] ?? initialMessage;
  const message = !position && rawMessage.startsWith('Posição virtual') ? 'Posição encerrada · saldo e resultado atualizados' : rawMessage;
  return {
    agentId, setAgentId, enabled: enabledIds.includes(agentId), settings, position, message, busy: busyIds.includes(agentId),
    setSettings: (value: BotSettings) => setSettingsFor(agentId, value), setEnabled: (value: boolean) => setAgentEnabled(agentId, value),
    enter: (side: 'LONG' | 'SHORT') => { const strategy = strategyLibrary.strategyFor(agentId); return enterFor(agentId, side, undefined, false, strategy.side === side ? strategy : undefined); }, settingsFor, setSettingsFor,
    isEnabled: (id: string) => enabledIds.includes(id), setAgentEnabled, enabledIds,
    setAllEnabled: (ids: string[], value: boolean) => { setEnabledIds(value ? ids : []); for (const id of ids) note(id, value ? `Analisando ${strategyLibrary.strategyFor(id).name} · saldo virtual` : 'Automação pausada'); }, enterFor, enterAllNow,
    messageFor: (id: string) => messages[id] ?? initialMessage, evolutionLog, lastCycleAt, busyFor: (id: string) => busyIds.includes(id),
  };
}
