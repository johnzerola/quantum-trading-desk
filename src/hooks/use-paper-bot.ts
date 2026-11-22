import { useEffect, useRef, useState } from 'react';
import { usePrefs } from '@/components/PrefsProvider';
import { type useAgents } from '@/lib/backend';
import { subscribeLive, type LiveState } from '@/lib/live-prices';
import { botExit, botSignal, DEFAULT_BOT, type BotSettings } from '@/lib/paper-bot';
import { fetchKlines } from '@/lib/market';

const initialMessage = 'Pausado · somente saldo virtual';

/** Browser-only virtual executors. No exchange orders and no automatic resume after reload. */
export function usePaperBot(engine: ReturnType<typeof useAgents>) {
  const { symbol } = usePrefs();
  const [agentId, setAgentId] = useState('exec');
  const [configs, setConfigs] = useState<Record<string, BotSettings>>({ exec: DEFAULT_BOT });
  const [enabledIds, setEnabledIds] = useState<string[]>([]);
  const [messages, setMessages] = useState<Record<string, string>>({});
  const [busyIds, setBusyIds] = useState<string[]>([]);
  const current = useRef({ engine, symbol, configs, enabledIds });
  current.current = { engine, symbol, configs, enabledIds };
  const live = useRef<LiveState>({ prices: {}, live: false, updatedAt: null });
  const working = useRef(new Set<string>());
  const lastEntry = useRef<Record<string, number>>({});
  const lastCheck = useRef(0);

  const note = (id: string, message: string) => setMessages(previous => ({ ...previous, [id]: message }));
  const setBusy = (id: string, busy: boolean) => setBusyIds(previous => busy ? [...new Set([...previous, id])] : previous.filter(item => item !== id));
  const settingsFor = (id: string) => configs[id] ?? DEFAULT_BOT;
  const setSettingsFor = (id: string, settings: BotSettings) => setConfigs(previous => ({ ...previous, [id]: settings }));

  const enterFor = async (id: string, side: 'LONG' | 'SHORT', override?: BotSettings, automatic = false) => {
    const c = current.current;
    if (working.current.has(id) || !c.engine.hydrated) return;
    const settings = override ?? c.configs[id] ?? DEFAULT_BOT;
    const quote = live.current.prices[c.symbol];
    if (!live.current.live || !quote || Date.now() - quote.at > 15_000) { note(id, 'Aguardando preço ao vivo atualizado'); return; }
    working.current.add(id); setBusy(id, true);
    try {
      const marks = Object.fromEntries(Object.values(live.current.prices).map(price => [price.symbol, price.price]));
      await c.engine.openVirtual(c.symbol, side, settings, marks, () => c.symbol === current.current.symbol && (!automatic || current.current.enabledIds.includes(id)), id, automatic);
      lastEntry.current[id] = Date.now();
      note(id, `Posição virtual ${side} · ${c.symbol}`);
    } catch (error) {
      note(id, error instanceof Error ? error.message : 'Falha na entrada virtual');
    } finally {
      working.current.delete(id); setBusy(id, false);
    }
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
    let cancelled = false;
    let analyzing = false;
    const analyze = async () => {
      const c = current.current;
      if (cancelled || analyzing || document.hidden) return;
      if (c.engine.limits.killSwitch) {
        for (const id of c.enabledIds) note(id, 'Trava de emergência · entradas bloqueadas');
        return;
      }
      analyzing = true;
      try {
        const pending = c.enabledIds.filter(id => !working.current.has(id) && !c.engine.operations.some(o => o.simulated && o.agentId === id && o.status === 'open') && Date.now() - (lastEntry.current[id] ?? 0) >= 60_000);
        if (!pending.length) return;
        const candles = await fetchKlines(c.symbol, '1m', 30);
        if (cancelled || c.symbol !== current.current.symbol) return;
        const side = botSignal(candles, Date.now());
        for (const id of pending) {
          if (cancelled || !current.current.enabledIds.includes(id)) continue;
          if (side) await enterRef.current(id, side, undefined, true);
          else note(id, 'Analisando médias 5/20 · aguardando sinal');
        }
      } catch {
        if (!cancelled) for (const id of c.enabledIds) note(id, 'Candles indisponíveis · nenhuma entrada');
      } finally { analyzing = false; }
    };
    void analyze();
    const timer = setInterval(() => void analyze(), 60_000);
    return () => { cancelled = true; clearInterval(timer); };
  }, [enabledIds, symbol]);

  const setAgentEnabled = (id: string, enabled: boolean, settings?: BotSettings) => {
    if (settings) setSettingsFor(id, settings);
    setEnabledIds(previous => enabled ? [...new Set([...previous, id])] : previous.filter(item => item !== id));
    note(id, enabled ? 'Analisando mercado · saldo virtual' : 'Automação pausada · posição e stop/meta preservados');
  };

  const settings = settingsFor(agentId);
  const position = engine.operations.find(o => o.simulated && o.agentId === agentId && o.status === 'open');
  const rawMessage = messages[agentId] ?? initialMessage;
  const message = !position && rawMessage.startsWith('Posição virtual') ? 'Posição encerrada · saldo e resultado atualizados' : rawMessage;
  return {
    agentId, setAgentId,
    enabled: enabledIds.includes(agentId), settings, position, message,
    busy: busyIds.includes(agentId),
    setSettings: (value: BotSettings) => setSettingsFor(agentId, value),
    setEnabled: (value: boolean) => setAgentEnabled(agentId, value),
    enter: (side: 'LONG' | 'SHORT') => enterFor(agentId, side),
    settingsFor, setSettingsFor,
    isEnabled: (id: string) => enabledIds.includes(id),
    setAgentEnabled, enterFor,
    messageFor: (id: string) => messages[id] ?? initialMessage,
    busyFor: (id: string) => busyIds.includes(id),
  };
}
